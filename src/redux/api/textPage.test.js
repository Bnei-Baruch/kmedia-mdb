import { waitFor } from '@testing-library/react';
import { fetchSubject } from './textPage';
import { mdbApi } from './mdb';
import { createStore } from '../createStore';
import { createMemoryHistory } from 'history';
import { actions as mdbActions } from '../modules/mdb';
import { actions as settingsActions } from '../modules/settings';
import { NOTE_STATUS, actions as notesActions } from '../modules/myNotes';
import { mockServer, reply } from '../../testing/server';
import * as fx from '../../testing/fixtures';
import { changeContentLanguages } from './contentLanguages';

const docx = (id, language) => ({
  id,
  name    : `${id}_${language}.docx`,
  language,
  type    : 'text',
  mimetype: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
});

const textUnit = () => fx.unit('t1', {
  content_type     : 'ARTICLE',
  original_language: 'he',
  files            : [docx('fhe', 'he'), docx('fen', 'en')]
});

const routes = () => [
  [/content_units\/t1\?/, textUnit()],
  [/labels\?/, { labels: [{ id: 'l1', content_unit: 't1', name: 'A label' }] }]
];

const store = () => {
  const s = createStore(undefined, createMemoryHistory());
  s.dispatch(settingsActions.setContentLanguages({ contentLanguages: ['en'] }));
  return s;
};

describe('textPage fetchSubject', () => {
  let server;
  afterEach(() => server.close());

  it('loads the unit, picks the file in a content language and loads its labels', async () => {
    server  = mockServer(routes());
    const s = store();

    await s.dispatch(fetchSubject('t1'));

    // Once: dispatching mdb's fetchUnit for the wip flag also started the mdb saga's fetch.
    expect(server.calls.filter(u => u.includes('content_units/t1'))).toHaveLength(1);
    const { subject, file, wipErr } = s.getState().textPage;
    expect(subject.id).toBe('t1');
    expect(subject.languages).toEqual(['he', 'en']);
    expect(file.id).toBe('fen');
    expect(wipErr).toEqual({ wip: false, err: null });

    await new Promise(r => setTimeout(r, 0));
    const labels = server.calls.find(u => u.includes('labels?'));
    expect(labels).toContain('content_unit=t1');
    expect(labels).toContain('language=en');
    expect(s.getState().mdb.labelById.l1).toBeTruthy();
  });

  it('a source language in the call wins', async () => {
    server  = mockServer(routes());
    const s = store();

    await s.dispatch(fetchSubject('t1', 'he'));

    expect(s.getState().textPage.file.id).toBe('fhe');
  });

  it('picks the file in the user\'s languages under "Show all content"', async () => {
    server  = mockServer(routes());
    const s = store();
    s.dispatch(settingsActions.setShowAllContent(true));

    await s.dispatch(fetchSubject('t1'));

    expect(s.getState().textPage.file.id).toBe('fen');
  });

  it('does not refetch a unit mdb has in full (the saga always did)', async () => {
    server  = mockServer(routes());
    const s = store();
    s.dispatch(mdbActions.fetchUnitSuccess({ id: 't1', data: textUnit() }));

    await s.dispatch(fetchSubject('t1'));

    expect(server.calls.some(u => u.includes('content_units/t1'))).toBe(false);
    expect(s.getState().textPage.file.id).toBe('fen');
  });

  // Content languages en -> he,en -> en within keepUnusedDataFor: the en unit
  // and labels entries are still cached, but both changes wiped mdb.
  it('refetches the unit and labels after a language round trip', async () => {
    server  = mockServer(routes());
    const s = store();
    const visit = async contentLanguages => {
      s.dispatch(changeContentLanguages(contentLanguages));
      await s.dispatch(fetchSubject('t1'));
      await new Promise(r => setTimeout(r, 0)); // labels are not awaited
    };

    await visit(['en']);
    await visit(['he', 'en']);
    await visit(['en']);

    expect(server.calls.filter(u => u.includes('content_units/t1'))).toHaveLength(3);
    expect(server.calls.filter(u => u.includes('labels?'))).toHaveLength(3);
    expect(s.getState().textPage.subject.id).toBe('t1');
    expect(s.getState().mdb.labelById.l1).toBeTruthy();
  });

  it('loads the unit again when the content languages change meanwhile', async () => {
    let releaseEn;
    server  = mockServer([
      [/content_units\/t1\?.*content_languages=en(&|$)/, () => new Promise(r => (releaseEn = () => r({ ...textUnit(), name: 'EN' })))],
      [/content_units\/t1\?.*content_languages=he(&|$)/, { ...textUnit(), name: 'HE' }],
      ...routes()
    ]);
    const s = store();

    const pending = s.dispatch(fetchSubject('t1'));
    await new Promise(r => setTimeout(r, 0));
    s.dispatch(settingsActions.setContentLanguages({ contentLanguages: ['he'] }));
    releaseEn();
    await pending;
    await new Promise(r => setTimeout(r, 0));

    expect(server.calls.filter(u => u.includes('content_units/t1'))).toHaveLength(2);
    expect(s.getState().textPage.wipErr).toEqual({ wip: false, err: null });
    expect(s.getState().mdb.cuById.t1.name).toBe('HE');
    expect(server.calls.filter(u => u.includes('labels?')).every(u => /content_languages=he(&|$)/.test(u))).toBe(true);
  });

  it('drops labels that land after a content language change', async () => {
    let releaseEn;
    server  = mockServer([
      [/labels\?.*content_languages=en(&|$)/, () => new Promise(r => (releaseEn = () => r({ labels: [{ id: 'l1', name: 'EN' }] })))],
      [/labels\?.*content_languages=he(&|$)/, { labels: [{ id: 'l1', name: 'HE' }] }]
    ]);
    const s    = store();
    const args = { content_unit: 't1', uiLanguage: 'en' };

    const en = s.dispatch(mdbApi.endpoints.labels.initiate({ ...args, contentLanguages: ['en'] }));
    await new Promise(r => setTimeout(r, 0));
    s.dispatch(settingsActions.setContentLanguages({ contentLanguages: ['he'] }));
    await s.dispatch(mdbApi.endpoints.labels.initiate({ ...args, contentLanguages: ['he'] }));
    releaseEn();
    await en;

    expect(s.getState().mdb.labelById.l1.name).toBe('HE');
  });

  it('is in progress while loading and resets the note status', async () => {
    let release;
    server  = mockServer([[/content_units\/t1\?/, () => new Promise(r => (release = () => r(textUnit())))], ...routes()]);
    const s = store();
    s.dispatch(notesActions.setStatus(NOTE_STATUS.edit));

    const done = s.dispatch(fetchSubject('t1'));
    expect(s.getState().textPage.wipErr.wip).toBe(true);
    expect(s.getState().textPage.subject.id).toBe('t1');
    expect(s.getState().myNotes.noteStatus).toBe(NOTE_STATUS.none);

    await waitFor(() => expect(release).toBeDefined());
    release();
    await done;
    expect(s.getState().textPage.wipErr.wip).toBe(false);
  });

  it('a failing unit is an error on the page', async () => {
    server  = mockServer([[/content_units\/t1\?/, reply(500, {})]]);
    const s = store();

    await s.dispatch(fetchSubject('t1'));

    const { wipErr } = s.getState().textPage;
    expect(wipErr.wip).toBe(false);
    expect(wipErr.err.status).toBe(500);
    expect(s.getState().mdb.errors.units.t1).toBeTruthy();
  });
});

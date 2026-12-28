import { createMemoryHistory } from 'history';

import { createStore } from '../createStore';
import { actions as settingsActions } from './settings';
import { buildKiteiMakor, loadAbout, loadDoc2html, loadPerson, loadTimeCode, loadZipIndexes, selectors } from './assets';
import { mockServer, reply } from '../../testing/server';

const store = () => createStore(undefined, createMemoryHistory());
const assets = s => s.getState().assets;

describe('assets thunks', () => {
  let server;
  afterEach(() => server.close());

  it('loadDoc2html keeps the html by file id, or the error with its status', async () => {
    server = mockServer([
      [/doc2html\/f1$/, '<p>text</p>'],
      [/doc2html\/f2$/, () => reply(500, {})]
    ]);
    const s = store();

    await s.dispatch(loadDoc2html('f1'));
    await s.dispatch(loadDoc2html('f2'));

    expect(server.calls).toEqual(['http://assets.test/api/doc2html/f1', 'http://assets.test/api/doc2html/f2']);
    expect(assets(s).doc2htmlById.f1).toEqual({ wip: false, data: '<p>text</p>' });
    expect(assets(s).doc2htmlById.f2).toMatchObject({ wip: false, err: { message: 'Request failed with status code 500', response: { status: 500 } } });
  });

  it('loadZipIndexes keeps each zip index by uid; a failure marks every id', async () => {
    server = mockServer([[/unzip_uids\?uid=z1&uid=z2$/, [{ uid: 'z1', full: [] }, { uid: 'z2', full: [] }]]]);
    const s = store();

    await s.dispatch(loadZipIndexes(['z1', 'z2']));
    expect(assets(s).zipIndexById.z2).toEqual({ wip: false, data: { uid: 'z2', full: [] } });

    await s.dispatch(loadZipIndexes(['z3']));
    expect(assets(s).zipIndexById.z3).toMatchObject({ wip: false, err: { response: { status: 404 } } });
  });

  it('loadAbout asks in the content languages and the default one', async () => {
    server = mockServer([[/cms\.test\/about\?/, { content: 'about' }]]);
    const s = store();
    s.dispatch(settingsActions.setContentLanguages({ contentLanguages: ['ru'] }));

    await s.dispatch(loadAbout());

    expect(server.calls).toEqual(['http://cms.test/about?content_languages=ru&content_languages=en']);
    expect(assets(s).about).toMatchObject({ data: { content: 'about' }, wip: false, err: null });
  });

  // As takeLatest did: the person page's languages changed while loading.
  it('loadPerson keeps the latest answer, not the last to come', async () => {
    let answerFirst;
    server = mockServer([
      [/persons\/p1\?content_languages=he$/, () => new Promise(r => (answerFirst = () => r({ name: 'old' })))],
      [/persons\/p1\?content_languages=en$/, { name: 'new' }]
    ]);
    const s = store();

    const first = s.dispatch(loadPerson({ sourceId: 'p1', contentLanguages: ['he'] }));
    await s.dispatch(loadPerson({ sourceId: 'p1', contentLanguages: ['en'] }));
    answerFirst();
    await first;

    expect(assets(s).person.data).toEqual({ name: 'new' });
  });

  it('loadPerson keeps a 404 so the page shows "not found", and resolves with its status', async () => {
    server = mockServer([]);
    const s = store();

    expect(await s.dispatch(loadPerson({ sourceId: 'nobody', contentLanguages: ['en'] }))).toEqual({ status: 404 });
    expect(assets(s).person.err).toMatchObject({ response: { status: 404 } });
    expect(JSON.parse(JSON.stringify(assets(s).person.err))).toEqual(assets(s).person.err);
  });

  // Two server renders at once: each store keeps its own answers.
  it('person, about and time codes of one store do not drop another store\'s', async () => {
    const answers = [];
    const slow    = body => () => new Promise(r => answers.push(() => r(body)));
    server        = mockServer([
      [/persons\/p1\?/, slow({ name: 'one' })],
      [/persons\/p2\?/, { name: 'two' }],
      [/about\?content_languages=he/, slow({ content: 'about he' })],
      [/about\?/, { content: 'about b' }],
      [/time_code\?uid=u1/, slow([{ index: 0, timeCode: 1 }])],
      [/time_code\?uid=u2/, [{ index: 0, timeCode: 2 }]]
    ]);
    const a = store();
    const b = store();
    a.dispatch(settingsActions.setContentLanguages({ contentLanguages: ['he'] }));

    const aDone = Promise.all([
      a.dispatch(loadPerson({ sourceId: 'p1', contentLanguages: ['en'] })),
      a.dispatch(loadAbout()),
      a.dispatch(loadTimeCode('u1', 'he'))
    ]);
    await Promise.all([
      b.dispatch(loadPerson({ sourceId: 'p2', contentLanguages: ['en'] })),
      b.dispatch(loadAbout()),
      b.dispatch(loadTimeCode('u2', 'he'))
    ]);
    answers.forEach(answer => answer());
    await aDone;

    expect(assets(a).person.data).toEqual({ name: 'one' });
    expect(assets(b).person.data).toEqual({ name: 'two' });
    expect(assets(a).about.data).toEqual({ content: 'about he' });
    expect(assets(b).about.data).toEqual({ content: 'about b' });
    expect(assets(a).timeCode).toEqual({ 0: 1 });
    expect(assets(b).timeCode).toEqual({ 0: 2 });
  });

  it('loadTimeCode keeps times by text position', async () => {
    server = mockServer([[/time_code\?uid=u1&language=he$/, [{ index: 0, timeCode: 1.5 }, { index: 3, timeCode: 7 }]]]);
    const s = store();

    await s.dispatch(loadTimeCode('u1', 'he'));

    expect(selectors.getTimeCode(assets(s))).toEqual({ 0: 1.5, 3: 7 });
  });

  // The play-by-text button shows while there are times: another unit's must not stay.
  it('loadTimeCode drops the times of the previous unit, also when the new request fails', async () => {
    server = mockServer([
      [/time_code\?uid=u1&language=he$/, [{ index: 0, timeCode: 1.5 }]],
      [/time_code\?uid=u2&language=he$/, () => Promise.reject(new TypeError('network'))]
    ]);
    const s = store();
    await s.dispatch(loadTimeCode('u1', 'he'));
    expect(selectors.getTimeCode(assets(s))).toEqual({ 0: 1.5 });

    await s.dispatch(loadTimeCode('u2', 'he'));

    expect(selectors.getTimeCode(assets(s))).toEqual({});
  });

  // On the likut's text page: the built audio becomes its mp3.
  it('buildKiteiMakor keeps the build status by id and language', async () => {
    server = mockServer([[/km_audio\/build\/l1\?language=he$/, { status: 'ok' }]]);
    const state    = JSON.parse(JSON.stringify(store().getState()));
    state.textPage = { ...state.textPage, subject: { ...state.textPage.subject, id: 'l1' }, file: { language: 'he' } };
    const s        = createStore(state, createMemoryHistory());

    const done = s.dispatch(buildKiteiMakor({ id: 'l1', language: 'he' }));
    expect(selectors.getMergeStatus(assets(s))('l1', 'he')).toBe('wip');
    await done;

    expect(selectors.getMergeStatus(assets(s))('l1', 'he')).toBe('ok');
    expect(s.getState().textPage.mp3).toBe('http://assets.test/api/km_audio/file/l1?language=he');
  });

  // The assets backend answers a built audio with the plain text "ok", not JSON.
  it('buildKiteiMakor reads a plain-text "ok" as built', async () => {
    server = mockServer([[/km_audio\/build\/l1\?language=he$/, 'ok']]);
    const state    = JSON.parse(JSON.stringify(store().getState()));
    state.textPage = { ...state.textPage, subject: { ...state.textPage.subject, id: 'l1' }, file: { language: 'he' } };
    const s        = createStore(state, createMemoryHistory());

    await s.dispatch(buildKiteiMakor({ id: 'l1', language: 'he' }));

    expect(selectors.getMergeStatus(assets(s))('l1', 'he')).toBe('ok');
    expect(s.getState().textPage.mp3).toBe('http://assets.test/api/km_audio/file/l1?language=he');
  });

  // Most likutim answer 500 ("max() arg is an empty sequence"): no audio button, and no retry,
  // since the likut page builds only while there is no status.
  it('buildKiteiMakor keeps a failure as the status and leaves the likut without audio', async () => {
    server = mockServer([[/km_audio\/build\/l1\?language=he$/, () => reply(500, { error: 'max() arg is an empty sequence' })]]);
    const state    = JSON.parse(JSON.stringify(store().getState()));
    state.textPage = { ...state.textPage, subject: { ...state.textPage.subject, id: 'l1' }, file: { language: 'he' } };
    const s        = createStore(state, createMemoryHistory());
    const errors   = vi.spyOn(console, 'error').mockImplementation(() => {});

    await s.dispatch(buildKiteiMakor({ id: 'l1', language: 'he' }));

    expect(selectors.getMergeStatus(assets(s))('l1', 'he')).toBe('Request failed with status code 500');
    expect(s.getState().textPage.mp3).toBeFalsy();
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });
});

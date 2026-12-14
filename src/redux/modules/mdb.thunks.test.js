import { createMemoryHistory } from 'history';
import dayjs from '../../helpers/dayjs';

import { createStore } from '../createStore';
import { actions as authActions } from './auth';
import { actions as settingsActions } from './settings';
import {
  addLabel,
  loadCollection,
  loadDatepickerCO,
  loadLabels,
  loadLatestLesson,
  loadSQData,
  loadUnit,
  loadUnitsByIDs,
  loadWindow
} from './mdb';
import { latestLesson } from '../../route/routesSSRData';
import { groupRabash } from './sources';
import { mockServer, reply } from '../../testing/server';
import * as fx from '../../testing/fixtures';

vi.mock('../../helpers/i18nnext', () => ({ default: { changeLanguage: vi.fn() } }));

const store = () => {
  const s = createStore(undefined, createMemoryHistory(), { trackPromises: true });
  s.dispatch(settingsActions.setContentLanguages({ contentLanguages: ['en'] }));
  return s;
};

const mdb   = s => s.getState().mdb;
const later = body => () => new Promise(r => setTimeout(() => r(body), 20));

const sqdata = name => fx.sqdata([{ id: 'p1', name }], groupRabash);

describe('mdb thunks', () => {
  let server;
  // Failed requests are logged.
  beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => {}));
  afterEach(() => {
    server.close();
    dayjs.locale('en');
  });

  it('loadUnit keeps the unit, or the status of a failure', async () => {
    server = mockServer([
      [/content_units\/u1\?/, fx.unit('u1')],
      [/content_units\/u2\?/, () => reply(404, {})]
    ]);
    const s = store();

    await s.dispatch(loadUnit('u1'));
    await s.dispatch(loadUnit('u2'));

    expect(mdb(s).cuById.u1.name).toBe('Unit u1');
    expect(mdb(s).wip.units.u1).toBe(false);
    expect(mdb(s).fetched.units.u1).toBe(true);
    expect(mdb(s).errors.units.u2).toBe('404 404');
    expect(mdb(s).wip.units.u2).toBe(false);
  });

  it('loadCollection and loadUnitsByIDs keep what they load', async () => {
    server = mockServer([
      [/collections\/c1\?/, fx.collection('c1')],
      [/content_units\?/, { content_units: [fx.unit('u1'), fx.unit('u2')] }]
    ]);
    const s = store();

    await s.dispatch(loadCollection('c1'));
    await s.dispatch(loadUnitsByIDs({ id: ['u1', 'u2'], with_files: true }));

    expect(mdb(s).cById.c1).toBeTruthy();
    expect(mdb(s).fetched.collections.c1).toBe(true);
    expect(server.calls[1]).toMatch(/page_size=2.*id=u1&id=u2.*with_files=true/);
    expect(mdb(s).wip.units).toMatchObject({ u1: false, u2: false });
  });

  it('loadUnitsByIDs stops loading ids the answer leaves out, so loadUnit still asks for them', async () => {
    server = mockServer([
      [/content_units\?/, { content_units: [fx.unit('a')] }],
      [/content_units\/b\?/, () => reply(404, {})]
    ]);
    const s = store();

    await s.dispatch(loadUnitsByIDs({ id: ['a', 'b'], with_files: true }));
    expect(mdb(s).wip.units).toMatchObject({ a: false, b: false });
    expect(mdb(s).fetched.units.b).toBeUndefined();

    await s.dispatch(loadUnit('b'));
    expect(mdb(s).errors.units.b).toBe('404 404');
  });

  it('loadWindow and loadDatepickerCO ask daily and special lessons with units', async () => {
    server = mockServer([[/collections\?/, { collections: [fx.collection('c2', { number: 2 }), fx.collection('c1', { number: 1 })] }]]);
    const s = store();

    await s.dispatch(loadWindow({ id: 'c0', start_date: '2026-03-01', end_date: '2026-03-07' }));
    await s.dispatch(loadDatepickerCO({ start_date: '2026-03-01', end_date: '2026-03-01' }));

    ['start_date=2026-03-01', 'end_date=2026-03-07', 'content_type=DAILY_LESSON&content_type=SPECIAL_LESSON', 'with_units=true']
      .forEach(p => expect(server.calls[0]).toContain(p));
    expect(server.calls[0]).not.toContain('id=c0');
    expect(mdb(s).cWindow).toEqual({ id: 'c0', data: ['c2', 'c1'] });
    expect(mdb(s).datepickerCO).toBe('c1');
  });

  it('loadLatestLesson keeps the lesson and asks its history only with a token', async () => {
    const lesson = fx.collection('l1', { content_units: [fx.unit('lp1')] });
    server       = mockServer([
      [/latestLesson\?/, lesson],
      [/rest\/history\?/, { items: [{ id: 9, content_unit_uid: 'lp1' }] }],
      [/content_units\?/, { content_units: [] }]
    ]);

    const anon = store();
    await anon.dispatch(loadLatestLesson());
    expect(mdb(anon).lastLessonId).toBe('l1');
    expect(server.calls.some(u => u.includes('history'))).toBe(false);

    const s = store();
    s.dispatch(authActions.updateToken('tkn'));
    await s.dispatch(loadLatestLesson());
    expect(server.calls.find(u => u.includes('history'))).toContain('cu_uids=lp1');
    expect(s.getState().my.history.keys).toEqual([9]);
  });

  it('loadSQData keeps the latest request\'s answer; an older one is dropped', async () => {
    let calls = 0;
    server    = mockServer([[/sqdata\?/, () => (++calls === 1 ? later(sqdata('old'))() : sqdata('new'))]]);
    const s   = store();

    const first = s.dispatch(loadSQData());
    await s.dispatch(loadSQData());
    await first;

    expect(server.calls).toHaveLength(2);
    expect(mdb(s).personById.p1.name).toBe('new');
    expect(mdb(s).wip.sqData).toBe(false);
  });

  // The server sets the UI language (the listener starts sqdata), then the
  // content languages, which wipe mdb: the answer must still land.
  it('loadSQData keeps its answer across a content languages change', async () => {
    server  = mockServer([[/sqdata\?/, later(sqdata('kept'))]]);
    const s = store();

    const done = s.dispatch(loadSQData());
    s.dispatch(settingsActions.setContentLanguages({ contentLanguages: ['he'] }));
    expect(mdb(s).wip.sqData).toBe(true);
    await done;

    expect(server.calls).toHaveLength(1);
    expect(mdb(s).personById.p1.name).toBe('kept');
    expect(s.getState().tags).toBeTruthy();
    expect(mdb(s).wip.sqData).toBe(false);
  });

  it('loadSQData keeps its answer when settings change with no new request', async () => {
    server  = mockServer([[/sqdata\?/, later(sqdata('only'))]]);
    const s = store();

    const done = s.dispatch(loadSQData());
    s.dispatch(settingsActions.setShowAllContent(true));
    await done;

    expect(server.calls).toHaveLength(1);
    expect(mdb(s).personById.p1.name).toBe('only');
    expect(mdb(s).wip.sqData).toBe(false);
  });

  // The UI language starts sqdata; a content languages change right after
  // must not drop its answer.
  it('a UI language, then content languages: sqdata lands', async () => {
    document.body.innerHTML = '<div id="root"></div>';
    server  = mockServer([[/sqdata\?/, later(sqdata('P'))]]);
    const s = createStore(undefined, createMemoryHistory(), { trackPromises: true });

    s.dispatch(settingsActions.setUILanguage({ uiLang: 'en' }));
    s.dispatch(settingsActions.setContentLanguages({ contentLanguages: ['en'] }));
    await s.settled();

    expect(server.calls.filter(u => u.includes('sqdata'))).toHaveLength(1);
    expect(mdb(s).personById.p1.name).toBe('P');
    expect(s.getState().sources.loaded).toBe(true);
  });

  it('loadLabels keeps labels; addLabel without a token sends nothing', async () => {
    server = mockServer([[/labels\?/, { labels: [{ id: 'l1', name: 'L' }] }]]);
    const s = store();

    await s.dispatch(loadLabels({ content_unit: 'u1' }));
    expect(server.calls[0]).toMatch(/labels\?content_unit=u1&ui_language=en&content_languages=en/);
    expect(mdb(s).labelById.l1.name).toBe('L');

    await s.dispatch(addLabel({ content_unit: 'u1' }));
    expect(server.calls).toHaveLength(1);
  });
});

describe('server waits for every fetch', () => {
  let server;
  afterEach(() => server.close());

  it('settled resolves once thunks nobody awaited, and what they started, are done', async () => {
    server = mockServer([
      [/collections\/c1\?/, later(fx.collection('c1', { cuIDs: ['u1'] }))],
      [/content_units\/u1\?/, later(fx.unit('u1'))]
    ]);
    const s = store();

    s.dispatch(loadCollection('c1')).then(() => s.dispatch(loadUnit('u1')));
    await s.settled();

    expect(mdb(s).cById.c1).toBeTruthy();
    expect(mdb(s).cuById.u1).toBeTruthy();
  });

  it('settled gives up on a request that never answers', async () => {
    server  = mockServer([]);
    const s = store();

    s.dispatch(() => new Promise(() => {}));

    expect(await s.settled(20)).toBe(false);
  });

  it('a browser store does not track promises', () => {
    server = mockServer([]);
    expect(createStore(undefined, createMemoryHistory()).settled).toBeUndefined();
  });

  it('the latest lesson loader resolves with the lesson and its first part', async () => {
    server = mockServer([
      [/latestLesson\?/, later(fx.collection('l1', { content_units: [fx.unit('lp1')] }))],
      [/content_units\/lp1\?/, later(fx.unit('lp1', { name: 'Full part' }))]
    ]);
    const s = store();

    await latestLesson(s);

    expect(mdb(s).lastLessonId).toBe('l1');
    expect(mdb(s).cuById.lp1.name).toBe('Full part');
  });
});

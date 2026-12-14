import { createMemoryHistory } from 'history';

import { recommendedApi } from './recommended';
import { createStore } from '../createStore';
import { mockServer, recordBodies } from '../../testing/server';
import * as fx from '../../testing/fixtures';
import { actions as settings } from '../modules/settings';
import { actions as mdbActions } from '../modules/mdb';
import { AB_RECOMMEND_NEW, AB_RECOMMEND_RANDOM } from '../../helpers/ab-testing';

const item = (uid, content_type = 'LESSON_PART', suggester = 'Default') => ({ uid, content_type, suggester });

const args = (extra = {}) => ({
  id              : 'cu0',
  contentType     : 'LESSON_PART',
  tags            : [],
  sources         : [],
  collections     : [],
  size            : 12,
  skip            : ['played'],
  variant         : '',
  uiLanguage      : 'en',
  contentLanguages: ['en'],
  ...extra
});

describe('recommendedApi.recommended', () => {
  let server;
  afterEach(() => server.close());

  it('names the default feed and loads what it points at', async () => {
    server = mockServer([
      [/feed\.test\/recommend/, { feeds: [[item('u1'), item('c1', 'DAILY_LESSON'), item('u2')]] }],
      [/content_units\?/, { content_units: [fx.unit('u1')], total: 1 }],
      [/collections\?/, { collections: [fx.collection('c1')], total: 1 }],
      [/feed\.test\/views/, { views: [7, 8] }]
    ]);
    const bodies = recordBodies(/feed\.test\/recommend/);
    const store  = createStore(undefined, createMemoryHistory());
    store.dispatch(mdbActions.receiveContentUnits([fx.unit('u2')]));

    const { data } = await store.dispatch(recommendedApi.endpoints.recommended.initiate(args()));

    expect(Object.keys(data.feeds)).toEqual(['default']);
    expect(data.feeds.default.map(x => x.uid)).toEqual(['u1', 'c1', 'u2']);
    expect(data.requestData.options.skip_uids).toEqual(['played']);
    expect(bodies[0]).toEqual(data.requestData);
    expect(bodies[0].options.specs).toEqual([{ name: 'Default' }]);

    // Only the entities mdb doesn't have yet.
    expect(server.calls.filter(u => u.includes('content_units'))).toEqual([
      'http://api.test/content_units?page_size=1&id=u1&ui_language=en&content_languages=en'
    ]);
    expect(store.getState().mdb.cuById.u1).toBeDefined();
    expect(store.getState().mdb.cById.c1).toBeDefined();
    expect(store.getState().recommended.views).toEqual({ u1: 7, c1: 8 });
    expect(server.calls.some(u => u.includes('watchingnow'))).toBe(false);
  });

  // The new variant asks one feed per source and source collection (a
  // lesson), adds the constant series feed one before the default one, and
  // loads watching now counts.
  it('the new variant names its feeds in the order it asked them', async () => {
    server = mockServer([
      [/feed\.test\/recommend/, { feeds: [[item('p1', 'VIDEO_PROGRAM_CHAPTER')], [item('s1')], [item('d1')]] }],
      [/content_units\?/, { content_units: [fx.unit('p1'), fx.unit('s1'), fx.unit('d1')], total: 3 }],
      [/collections\?/, { collections: [], total: 0 }],
      [/feed\.test\/views/, { views: [] }],
      [/feed\.test\/watchingnow/, { watching_now: [60, 0, 0, 0, 0, 0] }]
    ]);
    const bodies = recordBodies(/feed\.test\/recommend/);
    const store  = createStore(undefined, createMemoryHistory());

    const { data } = await store.dispatch(recommendedApi.endpoints.recommended.initiate(args({
      variant: AB_RECOMMEND_NEW,
      sources: ['src1']
    })));

    expect(Object.keys(data.feeds)).toEqual(['random-programs', 'same-source-src1', 'series', 'default']);
    expect(data.feeds.series.map(x => x.uid)).toEqual(['sxxboapw', 'dbPOMK0R', 'ReQUUOtN']);
    expect(bodies[0].options.specs.map(s => s.name)).toEqual(['DataContentUnitsSuggester', 'RoundRobinSuggester', 'Default']);
    expect(bodies[0].options.specs[1].specs[1].filters).toEqual([{ filter_selector: 3, args: ['src1'] }]);
    expect(store.getState().recommended.watchingNow.p1).toBe(60);
  });

  it('the random variant has only random units', async () => {
    server = mockServer([
      [/feed\.test\/recommend/, { feeds: [[item('r1')]] }],
      [/content_units\?/, { content_units: [fx.unit('r1')], total: 1 }],
      [/feed\.test\/(views|watchingnow)/, {}]
    ]);
    const store = createStore(undefined, createMemoryHistory());

    const { data } = await store.dispatch(recommendedApi.endpoints.recommended.initiate(args({ variant: AB_RECOMMEND_RANDOM })));

    expect(Object.keys(data.feeds)).toEqual(['random-units']);
  });

  it('an answer with the wrong number of feeds is an error', async () => {
    server = mockServer([[/feed\.test\/recommend/, { feeds: [[item('u1')], [item('u2')]] }]]);
    const store = createStore(undefined, createMemoryHistory());

    const { error } = await store.dispatch(recommendedApi.endpoints.recommended.initiate(args()));

    expect(error.error).toBe('Expected recommended feeds size to be 1');
  });

  it('drops units that land after a content language change', async () => {
    let releaseEn;
    const enUnits = new Promise(r => {
      releaseEn = () => r({ content_units: [fx.unit('u1', { name: 'EN' })], total: 1 });
    });
    server = mockServer([
      [/feed\.test\/recommend/, { feeds: [[item('u1')]] }],
      [/content_units\?.*content_languages=en(&|$)/, () => enUnits],
      [/content_units\?.*content_languages=he(&|$)/, { content_units: [fx.unit('u1', { name: 'HE' })], total: 1 }],
      [/feed\.test\/views/, {}]
    ]);
    const store = createStore(undefined, createMemoryHistory());
    store.dispatch(settings.setContentLanguages({ contentLanguages: ['en'] }));

    const en = store.dispatch(recommendedApi.endpoints.recommended.initiate(args()));
    await new Promise(r => setTimeout(r, 0));
    store.dispatch(settings.setContentLanguages({ contentLanguages: ['he'] }));
    await store.dispatch(recommendedApi.endpoints.recommended.initiate(args({ contentLanguages: ['he'] })));
    releaseEn();
    await en;

    expect(store.getState().mdb.cuById.u1.name).toBe('HE');
  });
});

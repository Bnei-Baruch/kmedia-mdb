import { configureStore } from '@reduxjs/toolkit';
import { createMemoryHistory } from 'history';

import { backendApi } from './backendApi';
import { lessonsListArgs, listsApi, SECTION_UNITS, sectionListArgs, unitListArgs } from './lists';
import mdb from '../modules/mdb';
import settings, { actions as settingsActions } from '../modules/settings';
import recommended from '../modules/recommended';
import { createStore } from '../createStore';
import { mockServer } from '../../testing/server';
import * as fx from '../../testing/fixtures';
import {
  CT_DAILY_LESSON,
  CT_LESSON_PART,
  FN_CONTENT_TYPE,
  FN_TOPICS_MULTI,
  LESSON_AS_COLLECTION,
  LESSON_AS_UNIT
} from '../../helpers/consts';

const langs = { uiLanguage: 'en', contentLanguages: ['en'] };

// A store that records the actions the queries dispatch.
const recordingStore = () => {
  const seen  = [];
  const store = configureStore({
    reducer   : { [backendApi.reducerPath]: backendApi.reducer, mdb, settings, recommended },
    middleware: gdm => gdm({ serializableCheck: false, immutableCheck: false })
      .concat(backendApi.middleware, () => next => action => {
        seen.push(action);
        return next(action);
      })
  });
  return { store, seen };
};

describe('listsApi.unitList', () => {
  let server;
  afterEach(() => server.close());

  // The views come later than the units: the server renders once the
  // queries settle, so the query waits for the views.
  it('asks for the page with the list params and filters, units into mdb, with views', async () => {
    server = mockServer([
      [/content_units\?/, { content_units: [fx.unit('u1'), fx.unit('u2')], total: 42 }],
      [/feed\.test\/views/, () => new Promise(r => setTimeout(() => r({ views: [5, 6] }), 20))]
    ]);
    const store = createStore(undefined, createMemoryHistory());

    const { data } = await store.dispatch(listsApi.endpoints.unitList.initiate(unitListArgs({
      params   : { collection: 'c1' },
      filters  : [{ name: 'date-filter', values: [{ from: new Date(2026, 0, 1), to: new Date(2026, 1, 1) }] }],
      withViews: true,
      pageNo   : 2,
      pageSize : 10,
      ...langs
    })));

    expect(data).toEqual({ ids: ['u1', 'u2'], total: 42 });
    expect(server.calls[0]).toBe('http://api.test/content_units?page_no=2&page_size=10&collection=c1&start_date=2026-01-01&end_date=2026-02-01&ui_language=en&content_languages=en');
    expect(store.getState().mdb.cuById.u2).toBeDefined();
    expect(store.getState().recommended.views).toEqual({ u1: 5, u2: 6 });
  });

  it('asks no views unless told to', async () => {
    server = mockServer([[/content_units\?/, { content_units: [fx.unit('u1')], total: 1 }]]);
    const store = createStore(undefined, createMemoryHistory());

    await store.dispatch(listsApi.endpoints.unitList.initiate(unitListArgs({ pageNo: 1, pageSize: 10, ...langs })));

    expect(server.calls.some(u => u.includes('views'))).toBe(false);
  });

  it('drops units that land after a content language change', async () => {
    let releaseEn;
    const enUnits = new Promise(r => {
      releaseEn = () => r({ content_units: [fx.unit('u1', { name: 'EN' })], total: 1 });
    });
    server = mockServer([
      [/content_units\?.*content_languages=en(&|$)/, () => enUnits],
      [/content_units\?.*content_languages=he(&|$)/, { content_units: [fx.unit('u1', { name: 'HE' })], total: 1 }]
    ]);
    const store = createStore(undefined, createMemoryHistory());
    store.dispatch(settingsActions.setContentLanguages({ contentLanguages: ['en'] }));

    const en = store.dispatch(listsApi.endpoints.unitList.initiate(unitListArgs({ pageNo: 1, pageSize: 10, ...langs })));
    await new Promise(r => setTimeout(r, 0));
    store.dispatch(settingsActions.setContentLanguages({ contentLanguages: ['he'] }));
    await store.dispatch(listsApi.endpoints.unitList.initiate(unitListArgs({ pageNo: 1, pageSize: 10, uiLanguage: 'en', contentLanguages: ['he'] })));
    releaseEn();
    await en;

    expect(store.getState().mdb.cuById.u1.name).toBe('HE');
  });
});

describe('listsApi.sectionList', () => {
  let server;
  afterEach(() => server.close());

  it('loads the units and collections the items point at, and lists their units for the history', async () => {
    server = mockServer([
      [/api\.test\/lessons\?/, { items: [{ id: 'c1', content_type: CT_DAILY_LESSON, extra: 1 }, { id: 'u1', content_type: CT_LESSON_PART }], total: 2 }],
      [/content_units\?/, { content_units: [fx.unit('u1')], total: 1 }],
      [/collections\?/, { collections: [fx.collection('c1', { content_units: [fx.unit('u9')] })], total: 1 }],
      [/feed\.test\/views/, { views: [3] }]
    ]);
    const { store } = recordingStore();

    const { data } = await store.dispatch(listsApi.endpoints.sectionList.initiate(lessonsListArgs({ pageNo: 1, pageSize: 10, ...langs })));

    expect(data).toEqual({
      items      : [{ id: 'c1', content_type: CT_DAILY_LESSON }, { id: 'u1', content_type: CT_LESSON_PART }],
      total      : 2,
      historyUids: ['u1', 'u9']
    });
    expect(server.calls[0]).toContain(`lessons?page_no=1&page_size=10&${LESSON_AS_COLLECTION.map(ct => `content_type=${ct}`).join('&')}&`);
    expect(server.calls).toContain('http://api.test/content_units?page_size=1&id=u1&ui_language=en&content_languages=en');
    expect(server.calls).toContain('http://api.test/collections?page_size=1&id=c1&ui_language=en&content_languages=en');
    expect(store.getState().mdb.cuById.u1).toBeDefined();
    expect(store.getState().mdb.cById.c1).toBeDefined();
    expect(store.getState().recommended.views.u1).toBe(3);
  });

  // Sketches: content_units come whole, nothing more to fetch for them.
  it('takes whole units from the content units endpoint', async () => {
    server = mockServer([[/api\.test\/content_units\?/, { content_units: [fx.unit('s1', { files: [{ id: 'f1' }] })], total: 1 }]]);
    const { store } = recordingStore();

    const { data } = await store.dispatch(listsApi.endpoints.sectionList.initiate(sectionListArgs({
      section: SECTION_UNITS, params: { media_type: 'image' }, pageNo: 1, pageSize: 10, ...langs
    })));

    expect(data.items).toEqual([{ id: 's1', content_type: CT_LESSON_PART }]);
    expect(server.calls).toHaveLength(1);
    expect(store.getState().mdb.cuById.s1.files).toEqual([{ id: 'f1' }]);
  });

  it('a failing follow-up keeps the list', async () => {
    server = mockServer([
      [/api\.test\/events\?/, { items: [{ id: 'c1', content_type: 'CONGRESS' }], total: 1 }],
      [/collections\?/, () => ({ status: 500, body: {} })]
    ]);
    const { store } = recordingStore();

    const { data, error } = await store.dispatch(listsApi.endpoints.sectionList.initiate(sectionListArgs({
      section: 'events', pageNo: 1, pageSize: 10, ...langs
    })));

    expect(error).toBeUndefined();
    expect(data.items).toHaveLength(1);
  });
});

describe('lessonsListArgs', () => {
  const ctFilter = { name: FN_CONTENT_TYPE, values: [CT_LESSON_PART] };

  it('lists daily lessons as collections', () => {
    const args = lessonsListArgs({ filters: [ctFilter], pageNo: 1, pageSize: 10, ...langs });

    expect(args.params.content_type).toEqual(LESSON_AS_COLLECTION);
    expect(args.filterParams.content_type).toEqual([CT_DAILY_LESSON]);
  });

  it('lists lesson parts when a filter only units have is set', () => {
    const args = lessonsListArgs({ filters: [ctFilter, { name: FN_TOPICS_MULTI, values: ['t1'] }], pageNo: 1, pageSize: 10, ...langs });

    expect(args.params.content_type).toEqual(LESSON_AS_UNIT);
    expect(args.filterParams.content_type).toEqual([CT_LESSON_PART]);
  });
});

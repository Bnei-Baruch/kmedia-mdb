import { tagsApi } from './tags';
import { createStore } from '../createStore';
import { createMemoryHistory } from 'history';
import { mockServer } from '../../testing/server';
import * as fx from '../../testing/fixtures';
import { actions as settings } from '../modules/settings';

const dashboard = items => ({ items, media_total: 7, text_total: 3 });
const item      = (cu, extra = {}) => ({ content_unit_id: cu, is_text: false, ...extra });
const args      = { tag: 'tag1', pageNo: 2, pageSize: 10, filterParams: { content_type: 'LESSON_PART' }, uiLanguage: 'en', contentLanguages: ['en'] };

describe('tagsApi.tagDashboard', () => {
  let server;
  afterEach(() => server.close());

  it('loads the dashboard and what its items point at', async () => {
    server = mockServer([
      [/tags\/dashboard\?/, dashboard([item('u1'), item('u2', { is_text: true, label_id: 'l1' }), item('u3', { collection_id: 'c1' })])],
      [/content_units\?/, { content_units: [fx.unit('u1'), fx.unit('u2'), fx.unit('u3')], total: 3 }],
      [/collections\?/, { collections: [fx.collection('c1')], total: 1 }],
      [/labels\?/, { labels: [{ id: 'l1', content_unit: 'u2', name: 'A label' }] }],
      [/feed\.test\/views/, { views: [11, 12] }]
    ]);
    const store = createStore(undefined, createMemoryHistory());

    const { data } = await store.dispatch(tagsApi.endpoints.tagDashboard.initiate(args));

    expect(data).toEqual({
      items     : [
        { cuID: 'u1', cID: undefined, lID: undefined, isText: false },
        { cuID: 'u2', cID: undefined, lID: 'l1', isText: true },
        { cuID: 'u3', cID: 'c1', lID: undefined, isText: false }
      ],
      mediaTotal: 7,
      textTotal : 3
    });
    const url = server.calls.find(u => u.includes('tags/dashboard'));
    ['tag=tag1', 'page_no=2', 'page_size=10', 'content_type=LESSON_PART', 'ui_language=en'].forEach(p => expect(url).toContain(p));

    const state = store.getState();
    expect(Object.keys(state.mdb.cuById)).toEqual(expect.arrayContaining(['u1', 'u2', 'u3']));
    expect(state.mdb.cById.c1).toBeTruthy();
    expect(state.mdb.labelById.l1).toBeTruthy();
    // Views only for media items.
    expect(server.calls.filter(u => u.includes('views'))).toHaveLength(1);
    expect(state.recommended.views).toMatchObject({ u1: 11, u3: 12 });
  });

  it('skips follow-ups it has nothing for (the saga asked for all labels)', async () => {
    server = mockServer([
      [/tags\/dashboard\?/, dashboard([item('u1', { is_text: true })])],
      [/content_units\?/, { content_units: [fx.unit('u1')], total: 1 }]
    ]);
    const store = createStore(undefined, createMemoryHistory());

    await store.dispatch(tagsApi.endpoints.tagDashboard.initiate(args));

    expect(server.calls.some(u => /labels|collections|views/.test(u))).toBe(false);
  });

  it('a failing follow-up keeps the dashboard', async () => {
    server = mockServer([
      [/tags\/dashboard\?/, dashboard([item('u1', { collection_id: 'c1' })])],
      [/content_units\?/, { content_units: [fx.unit('u1')], total: 1 }],
      [/collections\?/, { status: 500, body: {} }],
      [/feed\.test\/views/, { views: [1] }]
    ]);
    const store = createStore(undefined, createMemoryHistory());
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const { data } = await store.dispatch(tagsApi.endpoints.tagDashboard.initiate(args));

    expect(data.items).toHaveLength(1);
    expect(store.getState().mdb.cuById.u1).toBeTruthy();
    console.error.mockRestore();
  });

  it('a failing dashboard is an error', async () => {
    server = mockServer([[/tags\/dashboard\?/, { status: 500, body: {} }]]);
    const store = createStore(undefined, createMemoryHistory());

    const res = await store.dispatch(tagsApi.endpoints.tagDashboard.initiate(args));

    expect(res.error.status).toBe(500);
  });

  // Content languages en -> he,en -> en within keepUnusedDataFor: the en entry
  // is still cached, but both language changes wiped the units it points at.
  it('refetches after a language round trip', async () => {
    server = mockServer([
      [/tags\/dashboard\?/, dashboard([item('u1')])],
      [/content_units\?/, { content_units: [fx.unit('u1')], total: 1 }],
      [/feed\.test\/views/, { views: [1] }]
    ]);
    const store = createStore(undefined, createMemoryHistory());
    const visit = async contentLanguages => {
      const sub = store.dispatch(tagsApi.endpoints.tagDashboard.initiate({ ...args, contentLanguages }));
      await sub;
      sub.unsubscribe();
    };

    await visit(['en']);
    store.dispatch(settings.setContentLanguages({ contentLanguages: ['he', 'en'] }));
    await visit(['he', 'en']);
    store.dispatch(settings.setContentLanguages({ contentLanguages: ['en'] }));
    await visit(['en']);

    expect(server.calls.filter(u => u.includes('tags/dashboard'))).toHaveLength(3);
    expect(store.getState().mdb.cuById.u1).toBeDefined();
  });

  it('drops units that land after a content language change', async () => {
    let releaseEn;
    const enUnits = new Promise(r => {
      releaseEn = () => r({ content_units: [fx.unit('u1', { name: 'EN' })], total: 1 });
    });
    server = mockServer([
      [/tags\/dashboard\?/, dashboard([item('u1')])],
      [/content_units\?.*content_languages=en(&|$)/, () => enUnits],
      [/content_units\?.*content_languages=he(&|$)/, { content_units: [fx.unit('u1', { name: 'HE' })], total: 1 }],
      [/feed\.test\/views/, { views: [1] }]
    ]);
    const store = createStore(undefined, createMemoryHistory());
    store.dispatch(settings.setContentLanguages({ contentLanguages: ['en'] }));

    const en = store.dispatch(tagsApi.endpoints.tagDashboard.initiate(args));
    await new Promise(r => setTimeout(r, 0));
    store.dispatch(settings.setContentLanguages({ contentLanguages: ['he'] }));
    const he = await store.dispatch(tagsApi.endpoints.tagDashboard.initiate({ ...args, contentLanguages: ['he'] }));
    releaseEn();
    await en;

    expect(he.error).toBeUndefined();
    expect(store.getState().mdb.cuById.u1.name).toBe('HE');
  });
});

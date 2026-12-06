import { searchApi } from './search';
import { selectors as lessons } from '../modules/lessons';
import { makeStore } from './testing/store';
import { actions as settings } from '../modules/settings';
import { mockServer } from '../../testing/server';

const hit = (uid, type) => ({ _index: 'prod_results_en', _type: 'result', _source: { mdb_uid: uid, result_type: type } });

const searchResponse = hits => ({
  language     : 'en',
  search_result: { hits: { total: hits.length, max_score: 1, hits }, took: 3, timed_out: false }
});

const arg = { q: 'love', sortBy: 'relevance', uiLanguage: 'en', contentLanguages: ['en'], deb: false, pageNo: 1 };

const routes = hits => [
  [/api\.test\/search\?/, searchResponse(hits)],
  [/api\.test\/content_units\?/, { content_units: [{ id: 'u1', name: 'Unit one' }], total: 1 }],
  [/api\.test\/collections\?.*content_type=LESSONS_SERIES/, { collections: [{ id: 'ser1', name: 'Series' }], total: 1 }],
  [/api\.test\/collections\?/, { collections: [{ id: 'c1', name: 'Coll one' }], total: 1 }],
  [/api\.test\/posts\?/, { posts: [{ blog: 'laitman-com', wp_id: 5, title: 'Post' }], total: 1 }],
  [/feed\.test\/views/, { views: [42] }]
];

describe('searchApi.search', () => {
  let server;
  afterEach(() => server.close());

  it('loads everything the hits point at', async () => {
    server = mockServer(routes([hit('u1', 'units'), hit('c1', 'collections'), hit('p5', 'posts'), hit('src9', 'sources')]));
    const store = makeStore();

    const { data } = await store.dispatch(searchApi.endpoints.search.initiate(arg));

    expect(data.search_result.searchId).toBeUndefined(); // per shown search, not per fetch (SearchResults)
    const state = store.getState();
    expect(state.mdb.cuById.u1.name).toBe('Unit one');
    expect(state.mdb.cById.c1.name).toBe('Coll one');
    expect(state.mdb.cById.ser1).toBeDefined();
    expect(lessons.getSeriesLoaded(state.lessons)).toBe(true);
    expect(state.recommended.views.u1).toBe(42);
    expect(Object.keys(state.publications.blog.byID)).toHaveLength(1);

    const search = server.calls.find(u => u.includes('/search?'));
    expect(search).toBe('http://api.test/search?q=love&ui_language=en&content_languages=en&page_no=1&page_size=20&sort_by=relevance&deb=false');
    // units and sources hits are both content units
    expect(server.calls.find(u => u.includes('content_units?'))).toContain('id=u1&id=src9');
    expect(server.unmatched).toEqual([]);
  });

  it('skips follow-ups when there are no hits', async () => {
    server = mockServer(routes([]));
    const store = makeStore();

    const { data } = await store.dispatch(searchApi.endpoints.search.initiate(arg));

    expect(data.search_result.hits.total).toBe(0);
    expect(server.calls).toHaveLength(1);
  });

  it('does not reload series once loaded, nor views it has', async () => {
    server = mockServer(routes([hit('u1', 'units')]));
    const store = makeStore();
    await store.dispatch(searchApi.endpoints.search.initiate(arg));
    const before = server.calls.length;

    await store.dispatch(searchApi.endpoints.search.initiate({ ...arg, pageNo: 2 }));

    const newCalls = server.calls.slice(before);
    expect(newCalls.some(u => u.includes('LESSONS_SERIES'))).toBe(false);
    expect(newCalls.some(u => u.includes('views'))).toBe(false);
  });

  it('fails when a follow-up fails, like the saga did', async () => {
    server = mockServer([[/content_units/, { status: 502, body: {} }], ...routes([hit('u1', 'units')])]);
    const store = makeStore();

    const { error } = await store.dispatch(searchApi.endpoints.search.initiate(arg));

    expect(error.status).toBe(502);
  });

  it('a failing views service only loses the counts', async () => {
    server = mockServer([[/views/, { status: 500, body: {} }], ...routes([hit('u1', 'units')])]);
    const store = makeStore();
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const { data } = await store.dispatch(searchApi.endpoints.search.initiate(arg));

    expect(data).toBeDefined();
    console.error.mockRestore();
  });

  it('a views service answering 200 with no body only loses the counts', async () => {
    server = mockServer([[/views/, null], ...routes([hit('u1', 'units')])]);
    const store = makeStore();

    const { data, error } = await store.dispatch(searchApi.endpoints.search.initiate(arg));

    expect(error).toBeUndefined();
    expect(data.search_result.hits.hits).toHaveLength(1);
    expect(store.getState().mdb.cuById.u1).toBeDefined();
  });

  // Content languages en -> he,en -> en within keepUnusedDataFor: the en result
  // is still cached, but both language changes wiped the units it points at.
  it('drops units that land after a content language change', async () => {
    let releaseEn;
    const enUnits = new Promise(r => {
      releaseEn = () => r({ content_units: [{ id: 'u1', name: 'EN' }], total: 1 });
    });
    server = mockServer([
      [/content_units\?.*content_languages=en(&|$)/, () => enUnits],
      [/content_units\?.*content_languages=he(&|$)/, { content_units: [{ id: 'u1', name: 'HE' }], total: 1 }],
      ...routes([hit('u1', 'units')])
    ]);
    const store = makeStore();
    store.dispatch(settings.setContentLanguages({ contentLanguages: ['en'] }));

    const en = store.dispatch(searchApi.endpoints.search.initiate(arg));
    await new Promise(r => setTimeout(r, 0));
    store.dispatch(settings.setContentLanguages({ contentLanguages: ['he'] }));
    const he = await store.dispatch(searchApi.endpoints.search.initiate({ ...arg, contentLanguages: ['he'] }));
    releaseEn();
    await en;

    expect(he.error).toBeUndefined();
    expect(store.getState().mdb.cuById.u1.name).toBe('HE');
  });

  it('refetches after a language round trip', async () => {
    server = mockServer(routes([hit('u1', 'units')]));
    const store = makeStore();
    const visit = async contentLanguages => {
      const sub = store.dispatch(searchApi.endpoints.search.initiate({ ...arg, contentLanguages }));
      await sub;
      sub.unsubscribe();
    };

    await visit(['en']);
    store.dispatch(settings.setContentLanguages({ contentLanguages: ['he', 'en'] }));
    await visit(['he', 'en']);
    store.dispatch(settings.setContentLanguages({ contentLanguages: ['en'] }));
    await visit(['en']);

    expect(server.calls.filter(u => u.includes('/search?'))).toHaveLength(3);
    expect(store.getState().mdb.cuById.u1).toBeDefined();
  });
});

describe('searchApi.autocomplete', () => {
  let server;
  afterEach(() => server.close());

  it('asks for suggestions in the current languages', async () => {
    server = mockServer([[/autocomplete\?/, { suggest: { title_suggest: [] } }]]);
    const store = makeStore();

    const { data } = await store.dispatch(searchApi.endpoints.autocomplete.initiate({ q: 'lo', uiLanguage: 'he', contentLanguages: ['he', 'en'] }));

    expect(data).toEqual({ suggest: { title_suggest: [] }, autocompleteId: expect.any(String) });
    expect(server.calls).toEqual(['http://api.test/autocomplete?q=lo&ui_language=he&content_languages=he&content_languages=en']);
  });
});

import { changeContentLanguages } from './contentLanguages';
import { homeApi } from './home';
import { deferredFetch, fetchedUrl, makeStore, respond } from './testing/store';
import { actions as settingsActions } from '../modules/settings';

// The real fetch, put back after each test.
const originalFetch = global.fetch;

const homeData = n => ({
  latest_daily_lesson: { id: `lesson${n}`, content_units: [] },
  latest_cos         : [],
  latest_units       : [{ id: `unit${n}` }]
});

const args = { uiLanguage: 'en', contentLanguages: ['en'] };

describe('homeApi', () => {
  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('keeps ids in the cache and puts entities in mdb', async () => {
    global.fetch = vi.fn(() => respond(200, homeData(1)));
    const store  = makeStore();

    const result = await store.dispatch(homeApi.endpoints.home.initiate(args));

    expect(result.data).toEqual({ latestLessonID: 'lesson1', latestUnitIDs: ['unit1'], latestCoIDs: [] });
    expect(store.getState().mdb.cById.lesson1).toBeDefined();
    expect(store.getState().mdb.cuById.unit1).toBeDefined();
    expect(fetchedUrl(global.fetch)).toContain('home?ui_language=en&content_languages=en');
  });

  it('returns the HTTP error and leaves mdb alone', async () => {
    global.fetch = vi.fn(() => respond(500, { error: 'boom' }));
    const store  = makeStore();

    const result = await store.dispatch(homeApi.endpoints.home.initiate(args));

    expect(result.error).toEqual({ status: 500, data: { error: 'boom' } });
    expect(store.getState().mdb.cById.lesson1).toBeUndefined();
  });

  it('dedupes concurrent requests with the same args', async () => {
    global.fetch = vi.fn(() => respond(200, homeData(1)));
    const store  = makeStore();

    await Promise.all([
      store.dispatch(homeApi.endpoints.home.initiate(args)),
      store.dispatch(homeApi.endpoints.home.initiate(args))
    ]);

    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  describe('cached ids after mdb was wiped', () => {
    const visit = async (store, contentLanguages) => {
      const sub = store.dispatch(homeApi.endpoints.home.initiate({ uiLanguage: 'en', contentLanguages }));
      await sub;
      sub.unsubscribe();
    };

    it('reuses the cache while mdb still has the entities', async () => {
      global.fetch = vi.fn(() => respond(200, homeData(1)));
      const store  = makeStore();

      await visit(store, ['en']);
      await visit(store, ['en']);

      expect(global.fetch).toHaveBeenCalledTimes(1);
    });

    // Content languages en -> he,en -> en within keepUnusedDataFor: both
    // language changes emptied mdb, and the mdb tag dropped the unused en entry.
    it('refetches after a language round trip', async () => {
      global.fetch = vi.fn(() => respond(200, homeData(1)));
      const store  = makeStore();

      await visit(store, ['en']);
      store.dispatch(changeContentLanguages(['he', 'en']));
      await visit(store, ['he', 'en']);
      store.dispatch(changeContentLanguages(['en']));
      await visit(store, ['en']);

      expect(global.fetch).toHaveBeenCalledTimes(3);
      expect(store.getState().mdb.cById.lesson1).toBeDefined();
      expect(store.getState().mdb.cuById.unit1).toBeDefined();
    });
  });

  // The entry may come from the server render, fetched on another clock.
  it('refetches after a language round trip when the entry came from a clock ahead', async () => {
    global.fetch = vi.fn(() => respond(200, homeData(1)));
    const store  = makeStore();
    const visit  = async contentLanguages => {
      const sub = store.dispatch(homeApi.endpoints.home.initiate({ uiLanguage: 'en', contentLanguages }));
      await sub;
      sub.unsubscribe();
    };

    const realNow = Date.now;
    Date.now      = () => realNow() + 2 * 60 * 1000;
    try {
      await visit(['en']);
    } finally {
      Date.now = realNow;
    }

    store.dispatch(changeContentLanguages(['he', 'en']));
    await visit(['he', 'en']);
    store.dispatch(changeContentLanguages(['en']));
    await visit(['en']);

    expect(global.fetch).toHaveBeenCalledTimes(3);
    expect(store.getState().mdb.cById.lesson1).toBeDefined();
  });

  // The language menu changes the list while the page is mounted with the old
  // languages; the tag's refetch of that subscription is not sent.
  it('does not refetch a subscription with the old languages', async () => {
    global.fetch = vi.fn(() => respond(200, homeData(1)));
    const store  = makeStore();
    store.dispatch(changeContentLanguages(['en']));
    const sub = store.dispatch(homeApi.endpoints.home.initiate({ uiLanguage: 'en', contentLanguages: ['en'] }));
    await sub;

    store.dispatch(changeContentLanguages(['he']));
    await new Promise(r => setTimeout(r, 0));

    expect(global.fetch).toHaveBeenCalledTimes(1);
    sub.unsubscribe();
  });

  // Selectors over mdb recompute only when mdb changes; a finished query that
  // puts nothing there must leave it as it was.
  it('a finished query that writes nothing leaves mdb as it was', async () => {
    global.fetch = vi.fn(() => respond(200, [{ id: 'b1' }]));
    const store  = makeStore();
    const mdb    = store.getState().mdb;

    await store.dispatch(homeApi.endpoints.banners.initiate({ contentLanguages: ['en'] }));

    expect(store.getState().mdb).toBe(mdb);
  });

  describe('a response that lands after a content language change', () => {
    const named = name => ({
      latest_daily_lesson: { id: 'lesson1', name, content_units: [] },
      latest_cos         : [],
      latest_units       : [{ id: 'unit1', name }]
    });

    it('does not write the old language over the new one', async () => {
      const { fetch, answer } = deferredFetch();
      global.fetch = fetch;
      const store  = makeStore();
      store.dispatch(settingsActions.setContentLanguages({ contentLanguages: ['en'] }));

      const en = store.dispatch(homeApi.endpoints.home.initiate({ uiLanguage: 'en', contentLanguages: ['en'] }));
      await new Promise(r => setTimeout(r, 0));
      store.dispatch(settingsActions.setContentLanguages({ contentLanguages: ['he'] }));
      const he = store.dispatch(homeApi.endpoints.home.initiate({ uiLanguage: 'en', contentLanguages: ['he'] }));
      await new Promise(r => setTimeout(r, 0));

      await answer(/content_languages=he$/, named('HE'));
      await answer(/content_languages=en$/, named('EN'));
      await Promise.all([en, he]);

      const { mdb } = store.getState();
      expect(mdb.cuById.unit1.name).toBe('HE');
      expect(mdb.cById.lesson1.name).toBe('HE');
      expect((await he).data.latestUnitIDs).toEqual(['unit1']);
      expect((await en).error).toBeDefined();
    });

    // "Show all content": the args are all languages before and after the wipe.
    it('writes a response whose languages are still the current ones', async () => {
      const { fetch, answer } = deferredFetch();
      global.fetch = fetch;
      const store  = makeStore();
      store.dispatch(settingsActions.setContentLanguages({ contentLanguages: ['en'] }));

      const sub = store.dispatch(homeApi.endpoints.home.initiate({ uiLanguage: 'en', contentLanguages: ['en'] }));
      await new Promise(r => setTimeout(r, 0));
      store.dispatch(settingsActions.setContentLanguages({ contentLanguages: ['en'] }));
      await answer(/content_languages=en$/, named('EN'));

      expect((await sub).data.latestUnitIDs).toEqual(['unit1']);
      expect(store.getState().mdb.cuById.unit1.name).toBe('EN');
    });
  });

  it('fetches banners from the CMS host', async () => {
    global.fetch = vi.fn(() => respond(200, [{ id: 'b1' }]));
    const store  = makeStore();

    const result = await store.dispatch(homeApi.endpoints.banners.initiate({ contentLanguages: ['he'] }));

    expect(result.data).toEqual([{ id: 'b1' }]);
    expect(fetchedUrl(global.fetch)).toBe('http://cms.test/banners-list?content_languages=he');
  });

  it('fetches banners once under a relative API_BACKEND with no CMS_BACKEND (Docker build)', async () => {
    vi.stubEnv('REACT_APP_API_BACKEND', '/backend/');
    vi.stubEnv('REACT_APP_CMS_BACKEND', undefined);
    vi.resetModules();
    // Node's Request rejects relative urls; a browser resolves them against the page.
    const NodeRequest = global.Request;
    vi.stubGlobal('Request', class extends NodeRequest {
      constructor(input, init) {
        super(typeof input === 'string' ? new URL(input, window.location.href).href : input, init);
      }
    });
    try {
      const api       = (await import('./home')).homeApi;
      const testStore = await import('./testing/store');
      global.fetch = vi.fn(() => respond(200, [{ id: 'b1' }]));
      const store  = testStore.makeStore();

      const result = await store.dispatch(api.endpoints.banners.initiate({ contentLanguages: ['he'] }));

      expect(result.data).toEqual([{ id: 'b1' }]);
      expect(fetchedUrl(global.fetch)).toBe(new URL('/backend/cms/banners-list?content_languages=he', window.location.href).href);
    } finally {
      vi.unstubAllEnvs();
      vi.unstubAllGlobals();
      vi.resetModules();
    }
  });
});

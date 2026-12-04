import { homeApi } from './home';
import { fetchedUrl, makeStore, respond } from './testing/store';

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
    global.fetch = jest.fn(() => respond(200, homeData(1)));
    const store  = makeStore();

    const result = await store.dispatch(homeApi.endpoints.home.initiate(args));

    expect(result.data).toEqual({ latestLessonID: 'lesson1', latestUnitIDs: ['unit1'], latestCoIDs: [] });
    expect(store.getState().mdb.cById.lesson1).toBeDefined();
    expect(store.getState().mdb.cuById.unit1).toBeDefined();
    expect(fetchedUrl(global.fetch)).toContain('home?ui_language=en&content_languages=en');
  });

  it('returns the HTTP error and leaves mdb alone', async () => {
    global.fetch = jest.fn(() => respond(500, { error: 'boom' }));
    const store  = makeStore();

    const result = await store.dispatch(homeApi.endpoints.home.initiate(args));

    expect(result.error).toEqual({ status: 500, data: { error: 'boom' } });
    expect(store.getState().mdb.cById.lesson1).toBeUndefined();
  });

  it('dedupes concurrent requests with the same args', async () => {
    global.fetch = jest.fn(() => respond(200, homeData(1)));
    const store  = makeStore();

    await Promise.all([
      store.dispatch(homeApi.endpoints.home.initiate(args)),
      store.dispatch(homeApi.endpoints.home.initiate(args))
    ]);

    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it('fetches banners from the CMS host', async () => {
    global.fetch = jest.fn(() => respond(200, [{ id: 'b1' }]));
    const store  = makeStore();

    const result = await store.dispatch(homeApi.endpoints.banners.initiate({ contentLanguages: ['he'] }));

    expect(result.data).toEqual([{ id: 'b1' }]);
    expect(fetchedUrl(global.fetch)).toContain('banners-list?content_languages=he');
  });
});

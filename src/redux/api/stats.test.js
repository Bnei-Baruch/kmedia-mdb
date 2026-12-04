import { statsApi } from './stats';
import { fetchedUrl, makeStore, respond } from './testing/store';

// The real fetch, put back after each test.
const originalFetch = global.fetch;

const params = { start_date: '2026-01-01', end_date: '2026-01-02', count_only: true, collection: ['c1'] };

describe('statsApi.unitsStats', () => {
  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('builds the cu_class url and returns the counts', async () => {
    global.fetch = jest.fn(() => respond(200, { total: 3 }));
    const store  = makeStore();

    const result = await store.dispatch(statsApi.endpoints.unitsStats.initiate({ ...params, contentTypes: ['LESSON_PART'] }));

    expect(result.data).toEqual({ total: 3 });
    const url = fetchedUrl(global.fetch);
    expect(url).toContain('stats/cu_class?');
    expect(url).toContain('content_type=LESSON_PART');
    expect(url).toContain('collection=c1');
    expect(url).toContain('count_only=true');
  });

  it('fetches once per params while cached (the saga did this by hand)', async () => {
    global.fetch = jest.fn(() => respond(200, { total: 1 }));
    const store  = makeStore();

    await store.dispatch(statsApi.endpoints.unitsStats.initiate(params));
    await store.dispatch(statsApi.endpoints.unitsStats.initiate({ ...params }));
    expect(global.fetch).toHaveBeenCalledTimes(1);

    await store.dispatch(statsApi.endpoints.unitsStats.initiate({ ...params, collection: ['c2'] }));
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });
});

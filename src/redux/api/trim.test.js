import { trimApi } from './trim';
import { fetchedUrl, makeStore, respond } from './testing/store';

// The real fetch, put back after each test.
const originalFetch = global.fetch;

const params = { sstart: '00m10s', send: '01m00s', uid: 'u1' };

describe('trimApi.trim + trim slice', () => {
  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('tracks the job while it runs and lists the result', async () => {
    global.fetch = jest.fn(() => respond(200, { download: 'd', link: 'https://x/y/file.mp4' }));
    const store  = makeStore();

    const pending = store.dispatch(trimApi.endpoints.trim.initiate(params));
    expect(store.getState().trim.wips).toHaveLength(1);
    await pending;

    expect(store.getState().trim.wips).toHaveLength(0);
    expect(store.getState().trim.list).toEqual([{ download: 'd', link: 'https://x/y/file.mp4', name: 'file.mp4' }]);
    expect(fetchedUrl(global.fetch)).toContain('sstart=00m10s&send=01m00s&uid=u1');
  });

  it('does not dedupe: two identical clicks are two jobs', async () => {
    global.fetch = jest.fn(() => respond(200, { download: 'd', link: 'https://x/f' }));
    const store  = makeStore();

    await Promise.all([
      store.dispatch(trimApi.endpoints.trim.initiate(params)),
      store.dispatch(trimApi.endpoints.trim.initiate(params))
    ]);

    expect(global.fetch).toHaveBeenCalledTimes(2);
    expect(store.getState().trim.list).toHaveLength(2);
  });

  it('records a failure and clears the job', async () => {
    global.fetch = jest.fn(() => respond(500, { error: 'nope' }));
    const store  = makeStore();

    await store.dispatch(trimApi.endpoints.trim.initiate(params));

    expect(store.getState().trim.wips).toHaveLength(0);
    expect(store.getState().trim.errors).toHaveLength(1);
  });
});

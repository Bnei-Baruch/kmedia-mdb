import { vi } from 'vitest';

vi.mock('../Api', async importOriginal => ({
  ...(await importOriginal()),
  CHRONICLES_BACKEND      : 'https://chronicles.test/',
  chroniclesBackendEnabled: true
}));

const { default: ClientChronicles } = await import('../clientChronicles');

const memoryStorage = () => {
  const m = new Map();
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) };
};

const setup = pathname => {
  window.history.replaceState({}, '', pathname);
  let listener;
  const history = { listen: fn => (listener = fn) };
  const store   = { getState: () => ({ auth: {} }), dispatch: vi.fn() };
  const chronicles = new ClientChronicles(history, store);
  const types   = () => chronicles.timestampedAppends.map(({ append }) => append.client_event_type);
  const navigate = url => {
    window.history.pushState({}, '', url);
    listener({ action: 'PUSH', location: { pathname: window.location.pathname, search: window.location.search } });
  };
  return { chronicles, types, navigate, store };
};

describe('ClientChronicles', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    Object.defineProperty(window, 'localStorage', { value: memoryStorage(), configurable: true });
    Object.defineProperty(window, 'sessionStorage', { value: memoryStorage(), configurable: true });
    global.fetch = vi.fn(() => Promise.resolve(new Response('{}')));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test('collection page sends collection_uid', () => {
    const { chronicles } = setup('/en/publications/articles/c/qWEUE1Wg');
    const [{ append }]   = chronicles.timestampedAppends;
    expect(append.client_event_type).toBe('collection-page-enter');
    expect(append.data.collection_uid).toBe('qWEUE1Wg');
  });

  test('/latest keeps collection_uid "latest"', () => {
    const { chronicles } = setup('/en/lessons/daily/latest');
    expect(chronicles.timestampedAppends[0].append.data.collection_uid).toBe('latest');
  });

  test('query-only change does not send page leave/enter', () => {
    const { navigate, types } = setup('/en/sources');
    navigate('/en/sources?activeTab=x');
    expect(types()).toEqual(['page-enter']);
  });

  test('pathname change sends page leave/enter', () => {
    const { navigate, types } = setup('/en/sources');
    navigate('/en/topics');
    expect(types()).toEqual(['page-enter', 'page-leave', 'page-enter']);
  });

  test('pagehide sends pending appends with keepalive', () => {
    setup('/en/sources');
    window.dispatchEvent(new Event('pagehide'));

    // Instances from earlier tests also listen to pagehide: every call must use keepalive.
    expect(global.fetch).toHaveBeenCalled();
    const sent = global.fetch.mock.calls.map(([url, options]) => {
      expect(url).toBe('https://chronicles.test/appends');
      expect(options.keepalive).toBe(true);
      return JSON.parse(options.body).append_requests.map(({ append }) => append.client_event_type);
    });
    expect(sent).toContainEqual(['page-enter', 'page-leave', 'user-inactive']);
  });
});

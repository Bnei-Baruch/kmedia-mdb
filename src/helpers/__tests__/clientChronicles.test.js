import { vi } from 'vitest';
import { actions, SEARCH_TYPES } from '../../redux/modules/search';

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

  test('a page back from the bfcache enters again, in a new session', () => {
    const { chronicles, types } = setup('/en/sources');
    window.dispatchEvent(new Event('pagehide'));
    const sessionId = chronicles.sessionId;

    window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }));

    expect(types().at(-1)).toBe('page-enter');
    expect(chronicles.sessionId).not.toBe(sessionId);
  });

  test('a regular page load does not enter twice', () => {
    const { types } = setup('/en/sources');
    window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: false }));
    expect(types()).toEqual(['page-enter']);
  });
});

// The constructor needs a chronicles backend; onAction only depends on append.
const onAction = action => {
  const chronicles = { append: vi.fn() };
  ClientChronicles.prototype.onAction.call(chronicles, action);
  return chronicles.append;
};

describe('clientChronicles reasoning search events', () => {
  test('appends a compact reasoning-search event for a completed run', () => {
    const append = onAction(actions.reasoningSearchSuccess({
      query        : 'what is light',
      searchType   : SEARCH_TYPES.AGENTIC_RAPID,
      requestKind  : 'followup',
      restored     : false,
      searchResults: {
        session_id         : 'session-1',
        query              : 'backend query',
        cache_hit          : true,
        no_results         : false,
        followups_used     : 1,
        followups_remaining: 2,
        summary            : 'summary text',
        reasoning_summary  : [{ thoughts: 'secret' }],
        results            : [{
          mdb_uid     : 'abc12345',
          result_type : 'units',
          content_type: 'LESSON_PART',
          relevance   : 'high',
          title       : 'Title',
          reason      : 'Because',
          highlights  : [{ field: 'content', text: 'text' }]
        }]
      }
    }));

    expect(append).toHaveBeenCalledTimes(1);
    expect(append).toHaveBeenCalledWith('reasoning-search', {
      state         : 'completed',
      session_id    : 'session-1',
      query         : 'what is light',
      is_rapid      : true,
      request_kind  : 'followup',
      restored      : false,
      cache_hit     : true,
      no_results    : false,
      followups_used: 1,
      results       : [{ mdb_uid: 'abc12345', result_type: 'units', content_type: 'LESSON_PART', relevance: 'high' }]
    });
  });

  test('appends canceled and failed terminal states', () => {
    expect(onAction(actions.reasoningCanceled({ sessionId: 'session-2' })))
      .toHaveBeenCalledWith('reasoning-search', { state: 'canceled', session_id: 'session-2' });
    expect(onAction(actions.reasoningFailure({ sessionId: 'session-3' })))
      .toHaveBeenCalledWith('reasoning-search', { state: 'failed', session_id: 'session-3' });
    // A run that failed before it got a session.
    expect(onAction(actions.reasoningFailure({ sessionId: undefined })))
      .toHaveBeenCalledWith('reasoning-search', { state: 'failed', session_id: '' });
  });

  test('ignores a cancel or failure without a run', () => {
    expect(onAction(actions.reasoningCanceled())).not.toHaveBeenCalled();
    expect(onAction(actions.reasoningFailure())).not.toHaveBeenCalled();
  });

  test('appends reasoning-search-selected clicks', () => {
    const chronicles = { append: vi.fn() };
    const data       = { session_id: 's', mdb_uid: 'abc12345', rank: 0, source: 'final', link: '/en/lessons/cu/abc12345' };
    ClientChronicles.prototype.reasoningSearchSelected.call(chronicles, data);
    expect(chronicles.append).toHaveBeenCalledWith('reasoning-search-selected', data);
  });
});

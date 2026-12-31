import { vi } from 'vitest';
import { actions, SEARCH_TYPES } from '../../redux/modules/search';

vi.mock('../urls', async importOriginal => ({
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

  test('a click on an AI answer joins the run it came from, not the latest one', () => {
    const { chronicles } = setup('/en/search');
    const run = (followups_used, query) => chronicles.onAction(actions.reasoningSearchSuccess({
      query, searchResults: { session_id: 's1', followups_used, results: [] }
    }));
    const last  = () => chronicles.timestampedAppends.at(-1).append;
    const click = data => {
      chronicles.reasoningSearchSelected({ session_id: 's1', mdb_uid: 'abc12345', rank: 0, source: 'previous', ...data });
      return last();
    };

    run(0, 'love');
    const first = last().client_event_id;
    run(1, 'and peace?');
    const followup = last().client_event_id;
    chronicles.onAction(actions.reasoningCanceled({ sessionId: 's1' }));

    expect(click({ followups_used: 0 })).toMatchObject({ client_flow_id: first, client_flow_type: 'reasoning-search' });
    expect(click({ followups_used: 1 })).toMatchObject({ client_flow_id: followup, client_flow_type: 'reasoning-search' });
    // A rapid preview: its run isn't logged yet.
    expect(click({ session_id: 's2', source: 'rapid_preview' })).toMatchObject({ client_flow_id: '', client_flow_type: '' });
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
      finished_early: false,
      cache_hit     : true,
      no_results    : false,
      followups_used: 1,
      results       : [{ mdb_uid: 'abc12345', result_type: 'units', content_type: 'LESSON_PART', relevance: 'high' }]
    });
  });

  test('marks a run the user finished early', () => {
    const append = onAction(actions.reasoningSearchSuccess({ query: 'q', searchResults: {}, finishedEarly: true }));
    expect(append.mock.calls[0][1].finished_early).toBe(true);
  });

  test.each([
    ['started', actions.reasoningStarted({ sessionId: 's1', query: 'q', requestKind: 'initial', searchType: SEARCH_TYPES.AGENTIC_RAPID }),
      { session_id: 's1', query: 'q', request_kind: 'initial', is_rapid: true }],
    ['canceled', actions.reasoningCanceled({ sessionId: 's1', query: 'q', requestKind: 'followup' }),
      { session_id: 's1', query: 'q', request_kind: 'followup' }],
    ['failed', actions.reasoningFailure({ sessionId: 's1', query: 'q', requestKind: 'followup', restored: true }),
      { session_id: 's1', query: 'q', request_kind: 'followup', restored: true }],
    ['failed', actions.reasoningFailure({ sessionId: undefined }),
      { session_id: '', query: '', request_kind: 'initial', restored: false }]
  ])('appends a %s run as reasoning-search-state', (state, action, data) => {
    const append = onAction(action);
    expect(append).toHaveBeenCalledTimes(1);
    expect(append).toHaveBeenCalledWith('reasoning-search-state', { state, ...data });
  });

  test('ignores a cancel or failure without a run', () => {
    expect(onAction(actions.reasoningCanceled())).not.toHaveBeenCalled();
    expect(onAction(actions.reasoningFailure())).not.toHaveBeenCalled();
  });
});

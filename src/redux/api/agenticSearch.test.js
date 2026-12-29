import { createMemoryHistory } from 'history';

import { createStore } from '../createStore';
import { mockServer, reply } from '../../testing/server';
import { getQuery } from '../../helpers/url';
import { actions, SEARCH_TYPES } from '../modules/search';
import { agenticSearch, cancelAgenticSearch, finishAgenticSearchNow, timing } from './agenticSearch';

const reasoning = store => store.getState().search.reasoning;
const urlQuery  = history => getQuery(history.location);

const makeStore = (path = '/en/search?q=love&search_type=agentic_rapid') => {
  const history = createMemoryHistory({ initialEntries: [path] });
  const store   = createStore(undefined, history);
  return { store, history };
};

// Resolves once the store matches (the session polls in the background).
const waitFor = async (store, check) => {
  for (let i = 0; i < 200; i++) {
    if (check(store.getState())) {
      return;
    }

    await new Promise(r => setTimeout(r, 0));
  }

  throw new Error('store never matched');
};

const completed = sessionId => ({ session_id: sessionId, state: 'completed', phase: 'done', done: true });

const resultFor = (sessionId, query, extra = {}) => ({
  session_id         : sessionId,
  query,
  followups_remaining: 2,
  results            : [{ mdb_uid: `${sessionId}-hit` }],
  ...extra
});

describe('agentic search', () => {
  let server;
  const pollInterval = timing.statusPollIntervalMs;

  beforeEach(() => {
    timing.statusPollIntervalMs = 0;
  });

  afterEach(() => {
    timing.statusPollIntervalMs = pollInterval;
    server?.close();
  });

  const requestsTo = path => server.requests.filter(r => r.url.includes(`/search/reasoning/${path}`));

  it('starts a session, polls it to the end and shows the result', async () => {
    let polls = 0;
    server    = mockServer([
      [/reasoning\/start/, { session_id: 's1' }],
      [/reasoning\/status/, () => (++polls < 2
        ? { session_id: 's1', state: 'running', phase: 'thinking', done: false }
        : completed('s1'))],
      [/reasoning\/result/, resultFor('s1', 'love')]
    ]);
    const { store, history } = makeStore('/en/search?q=love&search_type=agentic');

    await store.dispatch(agenticSearch({ query: 'love', searchType: SEARCH_TYPES.AGENTIC, deb: false }));
    expect(urlQuery(history).session_id).toBe('s1');
    expect(reasoning(store).wip).toBe(true);

    await waitFor(store, s => s.search.reasoning.result);
    expect(reasoning(store)).toMatchObject({
      wip   : false,
      result: { session_id: 's1', display_query: 'love', is_rapid: false },
      status: { state: 'completed', query: 'love' }
    });
    expect(requestsTo('start')[0]).toMatchObject({
      method: 'POST',
      body  : { q: 'love', ui_language: 'en', deb: false, is_rapid: false }
    });
    expect(polls).toBe(2);
  });

  it('answers a rapid search from the cache', async () => {
    server = mockServer([
      [/reasoning\/cache/, { cache_hit: true, session_id: 'cached' }],
      [/reasoning\/result/, resultFor('cached', 'love')]
    ]);
    const { store, history } = makeStore();

    await store.dispatch(agenticSearch({ query: 'love', searchType: SEARCH_TYPES.AGENTIC_RAPID }));

    expect(reasoning(store).result).toMatchObject({ session_id: 'cached', is_rapid: true });
    expect(urlQuery(history).session_id).toBe('cached');
    expect(requestsTo('cache')[0].body).toEqual({ q: 'love', ui_language: 'en', is_rapid: true });
    expect(requestsTo('start')).toHaveLength(0);
  });

  it('keeps the entry\'s state and hash when it puts the session in the url', async () => {
    server        = mockServer([
      [/reasoning\/cache/, { cache_hit: true, session_id: 'cached' }],
      [/reasoning\/result/, resultFor('cached', 'love')]
    ]);
    const history = createMemoryHistory({
      initialEntries: [{ pathname: '/en/search', search: '?q=love&search_type=agentic_rapid', hash: '#r', state: { from: 'home' } }]
    });
    const store   = createStore(undefined, history);

    await store.dispatch(agenticSearch({ query: 'love', searchType: SEARCH_TYPES.AGENTIC_RAPID }));

    expect(urlQuery(history).session_id).toBe('cached');
    expect(history.location).toMatchObject({ hash: '#r', state: { from: 'home' } });
  });

  it('restores the url session instead of starting one', async () => {
    server = mockServer([
      [/reasoning\/status/, completed('url-session')],
      [/reasoning\/result/, resultFor('url-session', 'love')]
    ]);
    const { store } = makeStore('/en/search?q=love&search_type=agentic_rapid&session_id=url-session');

    await store.dispatch(agenticSearch({ query: 'love', searchType: SEARCH_TYPES.AGENTIC_RAPID, restoreSessionId: 'url-session' }));

    expect(reasoning(store).result.session_id).toBe('url-session');
    expect(requestsTo('cache')).toHaveLength(0);
    expect(requestsTo('start')).toHaveLength(0);
  });

  it('starts over when the url session expired', async () => {
    server = mockServer([
      [/reasoning\/status\?session_id=old/, reply(404, { error: 'not found' })],
      [/reasoning\/cache/, { cache_hit: false }],
      [/reasoning\/start/, { session_id: 'new' }],
      [/reasoning\/status\?session_id=new/, completed('new')],
      [/reasoning\/result/, resultFor('new', 'love')]
    ]);
    const { store, history } = makeStore('/en/search?q=love&search_type=agentic_rapid&session_id=old');

    await store.dispatch(agenticSearch({ query: 'love', searchType: SEARCH_TYPES.AGENTIC_RAPID, restoreSessionId: 'old' }));
    await waitFor(store, s => s.search.reasoning.result);

    expect(reasoning(store).result.session_id).toBe('new');
    expect(urlQuery(history).session_id).toBe('new');
    expect(requestsTo('start')[0].body.cancel_session_id).toBeUndefined();
  });

  it('shows a failed search, with the backend\'s error code', async () => {
    server = mockServer([
      [/reasoning\/start/, reply(400, { error: 'too long', code: 'reasoning_search_query_too_long', max_characters: 10 })]
    ]);
    const { store } = makeStore('/en/search?q=love&search_type=agentic');

    await store.dispatch(agenticSearch({ query: 'a long question', searchType: SEARCH_TYPES.AGENTIC }));

    expect(reasoning(store).wip).toBe(false);
    expect(reasoning(store).status).toMatchObject({
      state         : 'failed',
      message       : 'too long',
      code          : 'reasoning_search_query_too_long',
      max_characters: 10,
      http_status   : 400
    });
  });

  describe('follow-ups', () => {
    const withResult = (store, extra) => {
      store.dispatch(actions.reasoningSearchStart({ query: 'love' }));
      store.dispatch(actions.reasoningSearchSuccess({
        searchResults: resultFor('s1', 'love', extra),
        query        : 'love',
        searchType   : SEARCH_TYPES.AGENTIC_RAPID
      }));
    };

    it('asks on the same session and keeps the earlier turn', async () => {
      server = mockServer([
        [/reasoning\/start/, { session_id: 's1' }],
        [/reasoning\/status/, completed('s1')],
        [/reasoning\/result/, resultFor('s1', 'and peace?')]
      ]);
      const { store } = makeStore();
      withResult(store);

      await store.dispatch(agenticSearch({ query: 'love', searchType: SEARCH_TYPES.AGENTIC, followupQuery: 'and peace?' }));
      expect(reasoning(store).requestKind).toBe('followup');
      await waitFor(store, s => s.search.reasoning.previousSearches.length === 1);

      expect(requestsTo('start')[0].body).toMatchObject({ q: 'and peace?', session_id: 's1', is_rapid: false });
      expect(reasoning(store).previousSearches[0].query).toBe('love');
      expect(reasoning(store).result.query).toBe('and peace?');
    });

    it('does nothing when no follow-ups remain', async () => {
      server = mockServer([]);
      const { store } = makeStore();
      withResult(store, { followups_remaining: 0 });

      await store.dispatch(agenticSearch({ query: 'love', searchType: SEARCH_TYPES.AGENTIC, followupQuery: 'more' }));

      expect(server.calls).toEqual([]);
    });

    it('recovers an expired session from the cache, in the original search\'s mode', async () => {
      let starts = 0;
      server     = mockServer([
        [/reasoning\/start/, () => (++starts === 1 ? reply(404, {}) : { session_id: 'recovered' })],
        [/reasoning\/cache/, { cache_hit: true, session_id: 'recovered' }],
        [/reasoning\/status/, completed('recovered')],
        [/reasoning\/result/, resultFor('recovered', 'and peace?')]
      ]);
      const { store } = makeStore();
      withResult(store);

      await store.dispatch(agenticSearch({ query: 'love', searchType: SEARCH_TYPES.AGENTIC, followupQuery: 'and peace?' }));
      await waitFor(store, s => s.search.reasoning.previousSearches.length === 1);

      expect(requestsTo('cache')[0].body).toEqual({ q: 'love', ui_language: 'en', is_rapid: true });
      expect(requestsTo('start')[1].body).toMatchObject({ q: 'and peace?', session_id: 'recovered', is_rapid: false });
    });

    it('starts over with both questions when the cache has nothing', async () => {
      let starts = 0;
      server     = mockServer([
        [/reasoning\/start/, () => (++starts === 1 ? reply(404, {}) : { session_id: 'fresh' })],
        [/reasoning\/cache/, { cache_hit: false }],
        [/reasoning\/status/, completed('fresh')],
        [/reasoning\/result/, resultFor('fresh', 'love; and peace?')]
      ]);
      const { store, history } = makeStore();
      withResult(store);

      await store.dispatch(agenticSearch({ query: 'love', searchType: SEARCH_TYPES.AGENTIC_RAPID, followupQuery: 'and peace?' }));
      await waitFor(store, s => s.search.reasoning.result?.session_id === 'fresh');

      expect(requestsTo('start')[1].body).toMatchObject({ q: 'love; and peace?', is_rapid: true });
      expect(requestsTo('start')[1].body.session_id).toBeUndefined();
      expect(urlQuery(history)).toMatchObject({ q: 'love; and peace?', session_id: 'fresh' });
      expect(reasoning(store).previousSearches).toEqual([]);
    });
  });

  it('a newer search stops an older one between requests', async () => {
    let releaseCache;
    server = mockServer([
      [/reasoning\/cache/, (url, { body }) => (body.q === 'old'
        ? new Promise(r => {
          releaseCache = () => r({ cache_hit: true, session_id: 'old-cached' });
        })
        : { cache_hit: true, session_id: 'new-cached' })],
      [/reasoning\/result/, url => resultFor(url.includes('new-cached') ? 'new-cached' : 'old-cached', 'q')]
    ]);
    const { store } = makeStore();

    const older = store.dispatch(agenticSearch({ query: 'old', searchType: SEARCH_TYPES.AGENTIC_RAPID }));
    await new Promise(r => setTimeout(r, 0));
    await store.dispatch(agenticSearch({ query: 'new', searchType: SEARCH_TYPES.AGENTIC_RAPID }));
    releaseCache();
    await older;

    expect(reasoning(store).result.session_id).toBe('new-cached');
    expect(server.calls.filter(u => u.includes('result'))).toHaveLength(1);
  });

  it('an older cached result landing after a newer search started is dropped', async () => {
    let releaseOldResult, releaseNewCache;
    server = mockServer([
      [/reasoning\/cache/, (url, { body }) => (body.q === 'old'
        ? { cache_hit: true, session_id: 'old-cached' }
        : new Promise(r => {
          releaseNewCache = () => r({ cache_hit: true, session_id: 'new-cached' });
        }))],
      [/reasoning\/result/, url => (url.includes('old-cached')
        ? new Promise(r => {
          releaseOldResult = () => r(resultFor('old-cached', 'old'));
        })
        : resultFor('new-cached', 'new'))]
    ]);
    const { store } = makeStore();

    const older = store.dispatch(agenticSearch({ query: 'old', searchType: SEARCH_TYPES.AGENTIC_RAPID }));
    const until = async check => {
      for (let i = 0; i < 100 && !check(); i++) {
        // eslint-disable-next-line no-await-in-loop
        await new Promise(r => setTimeout(r, 0));
      }
    };
    await until(() => releaseOldResult);
    // The newer search is waiting for its cache answer: the store still holds the old session.
    const newer = store.dispatch(agenticSearch({ query: 'new', searchType: SEARCH_TYPES.AGENTIC_RAPID }));
    await until(() => releaseNewCache);
    releaseOldResult();
    await older;

    expect(reasoning(store).result).toBeFalsy();
    expect(reasoning(store).wip).toBe(true);

    releaseNewCache();
    await newer;
    expect(reasoning(store).result.session_id).toBe('new-cached');
  });

  it('finishing now fetches the draft for the running follow-up\'s question', async () => {
    server = mockServer([
      [/reasoning\/finish-now/, { result_ready: true }],
      [/reasoning\/result/, resultFor('s1', 'draft')]
    ]);
    const { store } = makeStore();
    store.dispatch(actions.reasoningSearchStart({ keepResult: true, requestKind: 'followup', sessionId: 's1', query: 'active follow-up' }));

    await store.dispatch(finishAgenticSearchNow(SEARCH_TYPES.AGENTIC));

    expect(requestsTo('finish-now')[0].body).toEqual({ session_id: 's1' });
    expect(reasoning(store).result.display_query).toBe('active follow-up');
  });

  it('the result is delivered once when finish-now and the polling both fetch it', async () => {
    server = mockServer([
      [/reasoning\/finish-now/, { result_ready: true }],
      [/reasoning\/result/, resultFor('s1', 'draft')]
    ]);
    const { store } = makeStore();
    store.dispatch(actions.reasoningSearchStart({ sessionId: 's1', query: 'love' }));
    // Chronicles logs every delivered result.
    const delivered = () => store.getState().chronicles.actionsCount;
    const before    = delivered();

    await Promise.all([
      store.dispatch(finishAgenticSearchNow(SEARCH_TYPES.AGENTIC)),
      store.dispatch(finishAgenticSearchNow(SEARCH_TYPES.AGENTIC))
    ]);

    expect(requestsTo('result')).toHaveLength(2);
    expect(delivered() - before).toBe(1);
  });

  it('a result that lands after cancel is dropped', async () => {
    server = mockServer([
      [/reasoning\/finish-now/, { result_ready: true }],
      [/reasoning\/result/, resultFor('s1', 'draft')],
      [/reasoning\/cancel/, { canceled: true }]
    ]);
    const { store } = makeStore();
    store.dispatch(actions.reasoningSearchStart({ sessionId: 's1', query: 'love' }));

    const finishing = store.dispatch(finishAgenticSearchNow(SEARCH_TYPES.AGENTIC));
    store.dispatch(actions.reasoningCanceled({ sessionId: 's1' }));
    await finishing;

    expect(reasoning(store)).toMatchObject({ result: null, status: { state: 'canceled' } });
  });

  it('cancel stops the session and drops it from the url', async () => {
    server = mockServer([[/reasoning\/cancel/, { canceled: true }]]);
    const { store, history } = makeStore('/en/search?q=love&search_type=agentic&session_id=s1');
    store.dispatch(actions.reasoningSearchStart({ sessionId: 's1', query: 'love' }));

    await store.dispatch(cancelAgenticSearch());

    expect(reasoning(store)).toMatchObject({ wip: false, status: { state: 'canceled', session_id: 's1' } });
    expect(requestsTo('cancel')[0].body).toEqual({ session_id: 's1' });
    expect(urlQuery(history).session_id).toBeUndefined();
  });

  describe('what Chronicles gets', () => {
    // Every action the chronicles slice forwards, as [type, payload].
    const recordActions = store => {
      const sent = [];
      let count  = store.getState().chronicles.actionsCount;
      store.subscribe(() => {
        const { actionsCount, lastAction } = store.getState().chronicles;
        if (actionsCount !== count) {
          count = actionsCount;
          sent.push([lastAction.type.replace('search/', ''), lastAction.payload]);
        }
      });
      return sent;
    };

    const running = sessionId => ({ session_id: sessionId, state: 'running', phase: 'thinking', done: false });
    const search  = (query, extra) => agenticSearch({ query, searchType: SEARCH_TYPES.AGENTIC_RAPID, ...extra });

    it('a run: started, then the result', async () => {
      server = mockServer([
        [/reasoning\/cache/, { cache_hit: false }],
        [/reasoning\/start/, { session_id: 's1' }],
        [/reasoning\/status/, completed('s1')],
        [/reasoning\/result/, resultFor('s1', 'love')]
      ]);
      const { store } = makeStore();
      const sent      = recordActions(store);

      await store.dispatch(search('love'));
      await waitFor(store, s => s.search.reasoning.result);

      expect(sent).toMatchObject([
        ['reasoningStarted', { sessionId: 's1', query: 'love', requestKind: 'initial', searchType: SEARCH_TYPES.AGENTIC_RAPID }],
        ['reasoningSearchSuccess', { finishedEarly: false, restored: false }]
      ]);
    });

    it('a cached answer has no started event', async () => {
      server = mockServer([
        [/reasoning\/cache/, { cache_hit: true, session_id: 'cached' }],
        [/reasoning\/result/, resultFor('cached', 'love')]
      ]);
      const { store } = makeStore();
      const sent      = recordActions(store);

      await store.dispatch(search('love'));

      expect(sent.map(([type]) => type)).toEqual(['reasoningSearchSuccess']);
    });

    it.each([
      ['a new run', { cache_hit: false }],
      ['a cached answer', { cache_hit: true, session_id: 'new' }]
    ])('a running search replaced by %s is canceled', async (_, cache) => {
      server = mockServer([
        [/reasoning\/cache/, (url, { body }) => (body.q === 'old' ? { cache_hit: false } : cache)],
        [/reasoning\/start/, (url, { body }) => ({ session_id: body.q })],
        [/reasoning\/status\?session_id=old/, running('old')],
        [/reasoning\/status\?session_id=new/, completed('new')],
        [/reasoning\/result/, resultFor('new', 'new')],
        [/reasoning\/cancel/, {}]
      ]);
      const { store } = makeStore();
      const sent      = recordActions(store);

      await store.dispatch(search('old'));
      await store.dispatch(search('new'));
      await waitFor(store, s => s.search.reasoning.result);

      expect(sent.filter(([type]) => type === 'reasoningCanceled'))
        .toEqual([['reasoningCanceled', { sessionId: 'old', query: 'old', requestKind: 'initial' }]]);
      expect(sent.at(-1)[0]).toBe('reasoningSearchSuccess');
      expect(reasoning(store).result.session_id).toBe('new');
    });

    it('a run that ended while the new search checked the cache is not canceled', async () => {
      let releaseCache;
      let oldStatus = running('old');
      server        = mockServer([
        [/reasoning\/cache/, (url, { body }) => (body.q === 'old' ? { cache_hit: false } : new Promise(r => {
          releaseCache = () => r({ cache_hit: false });
        }))],
        [/reasoning\/start/, (url, { body }) => ({ session_id: body.q })],
        [/reasoning\/status\?session_id=old/, () => oldStatus],
        [/reasoning\/status\?session_id=new/, completed('new')],
        [/reasoning\/result\?session_id=old/, resultFor('old', 'old')],
        [/reasoning\/result\?session_id=new/, resultFor('new', 'new')]
      ]);
      const { store } = makeStore();
      const sent      = recordActions(store);

      await store.dispatch(search('old'));
      const newer = store.dispatch(search('new'));
      oldStatus   = completed('old');
      await waitFor(store, s => s.search.reasoning.result?.session_id === 'old');
      releaseCache();
      await newer;
      await waitFor(store, s => s.search.reasoning.result?.session_id === 'new');

      expect(sent.map(([type]) => type))
        .toEqual(['reasoningStarted', 'reasoningSearchSuccess', 'reasoningStarted', 'reasoningSearchSuccess']);
    });

    it('a failed follow-up says so', async () => {
      server = mockServer([[/reasoning\/start/, reply(409, { error: 'busy' })]]);
      const { store } = makeStore();
      store.dispatch(actions.reasoningSearchStart({ query: 'love' }));
      store.dispatch(actions.reasoningSearchSuccess({ searchResults: resultFor('s1', 'love'), query: 'love' }));
      const sent = recordActions(store);

      await store.dispatch(search('love', { followupQuery: 'and peace?' }));

      expect(sent).toEqual([
        ['reasoningFailure', { sessionId: 's1', query: 'and peace?', requestKind: 'followup', restored: false }]
      ]);
    });

    it('a failed restore says so', async () => {
      server = mockServer([
        [/reasoning\/status/, completed('url-session')],
        [/reasoning\/result/, reply(422, { error: 'no result' })]
      ]);
      const { store } = makeStore();
      const sent      = recordActions(store);

      await store.dispatch(search('love', { restoreSessionId: 'url-session' }));

      expect(sent).toEqual([
        ['reasoningFailure', { sessionId: 'url-session', query: 'love', requestKind: 'initial', restored: true }]
      ]);
    });

    it('finish now marks the run, also when the polling delivers the result', async () => {
      let status = running('s1');
      server     = mockServer([
        [/reasoning\/cache/, { cache_hit: false }],
        [/reasoning\/start/, { session_id: 's1' }],
        [/reasoning\/status/, () => status],
        [/reasoning\/finish-now/, () => {
          status = completed('s1');
          return new Promise(() => {});
        }],
        [/reasoning\/result/, resultFor('s1', 'love')]
      ]);
      const { store } = makeStore();
      const sent      = recordActions(store);

      await store.dispatch(search('love'));
      store.dispatch(finishAgenticSearchNow(SEARCH_TYPES.AGENTIC));
      await waitFor(store, s => s.search.reasoning.result);

      expect(sent.at(-1)).toMatchObject(['reasoningSearchSuccess', { finishedEarly: true }]);
      store.dispatch(actions.reasoningSearchStart({ query: 'next' }));
      expect(reasoning(store).finishedEarly).toBe(false);
    });

    it('a cancel whose request fails is logged once, and the error is shown', async () => {
      server = mockServer([
        [/reasoning\/cache/, { cache_hit: false }],
        [/reasoning\/start/, { session_id: 's1' }],
        [/reasoning\/status/, running('s1')],
        [/reasoning\/cancel/, reply(500, { error: 'boom' })]
      ]);
      const { store } = makeStore();
      const sent      = recordActions(store);

      await store.dispatch(search('love'));
      await store.dispatch(cancelAgenticSearch());
      await new Promise(r => setTimeout(r, 20));   // the polling wakes up

      expect(sent.map(([type]) => type)).toEqual(['reasoningStarted', 'reasoningCanceled']);
      expect(sent[1][1]).toEqual({ sessionId: 's1', query: 'love', requestKind: 'initial' });
      expect(reasoning(store)).toMatchObject({ wip: false, status: { state: 'failed', message: 'boom' } });
    });

    it.each([
      ['is running', () => running('s1'), 'status'],
      ['is canceled', () => ({ session_id: 's1', state: 'canceled', done: true }), 'status'],
      ['expired', () => reply(404, {}), 'cache']
    ])('a restore canceled by the user stays canceled when the session %s', async (_, status, pending) => {
      let release;
      const hold = answer => () => new Promise(r => {
        release = () => r(answer);
      });
      server = mockServer([
        [/reasoning\/status/, pending === 'status' ? hold(status()) : status()],
        [/reasoning\/cache/, hold({ cache_hit: false })],
        [/reasoning\/cancel/, {}]
      ]);
      const { store } = makeStore();
      const sent      = recordActions(store);

      const restoring = store.dispatch(search('love', { restoreSessionId: 's1' }));
      await waitFor(store, () => release);
      await store.dispatch(cancelAgenticSearch());
      release();
      await restoring;
      await new Promise(r => setTimeout(r, 10));

      expect(sent.map(([type]) => type)).toEqual(['reasoningCanceled']);
      expect(requestsTo('start')).toHaveLength(0);
    });

    it('a url session that was canceled before starts over', async () => {
      server = mockServer([
        [/reasoning\/status\?session_id=old/, { session_id: 'old', state: 'canceled', done: true }],
        [/reasoning\/cache/, { cache_hit: false }],
        [/reasoning\/start/, { session_id: 'new' }],
        [/reasoning\/status\?session_id=new/, completed('new')],
        [/reasoning\/result/, resultFor('new', 'love')]
      ]);
      const { store } = makeStore();

      await store.dispatch(search('love', { restoreSessionId: 'old' }));
      await waitFor(store, s => s.search.reasoning.result?.session_id === 'new');
    });

    it('a run canceled in another tab is canceled', async () => {
      server = mockServer([
        [/reasoning\/cache/, { cache_hit: false }],
        [/reasoning\/start/, { session_id: 's1' }],
        [/reasoning\/status/, { session_id: 's1', state: 'canceled', phase: 'canceled', done: true }]
      ]);
      const { store } = makeStore();
      const sent      = recordActions(store);

      await store.dispatch(search('love'));
      await waitFor(store, s => !s.search.reasoning.wip);

      expect(sent.map(([type]) => type)).toEqual(['reasoningStarted', 'reasoningCanceled']);
    });

    it.each([
      ['search', 'new'],
      ['follow-up', 'old']
    ])('a cancel that succeeds late keeps the next %s in the url', async (_, sessionId) => {
      let endCancel;
      server = mockServer([
        [/reasoning\/cancel/, () => new Promise(r => {
          endCancel = () => r({});
        })]
      ]);
      const { store, history } = makeStore('/en/search?q=love&search_type=agentic&session_id=old');
      store.dispatch(actions.reasoningSearchStart({ sessionId: 'old', query: 'old' }));

      const canceling = store.dispatch(cancelAgenticSearch());
      await waitFor(store, () => endCancel);
      store.dispatch(actions.reasoningSearchStart({ sessionId, query: 'next' }));
      history.replace(`/en/search?q=love&search_type=agentic&session_id=${sessionId}`);
      endCancel();
      await canceling;

      expect(urlQuery(history).session_id).toBe(sessionId);
    });

    it('a cancel that fails late does not touch the next search', async () => {
      let failCancel;
      server = mockServer([
        [/reasoning\/cancel/, () => new Promise(r => {
          failCancel = () => r(reply(500, { error: 'boom' }));
        })]
      ]);
      const { store } = makeStore();
      store.dispatch(actions.reasoningSearchStart({ sessionId: 'old', query: 'old' }));

      const canceling = store.dispatch(cancelAgenticSearch());
      await waitFor(store, () => failCancel);
      store.dispatch(actions.reasoningSearchStart({ sessionId: 'new', query: 'new' }));
      failCancel();
      await canceling;

      expect(reasoning(store)).toMatchObject({ wip: true, status: { session_id: 'new', state: 'pending' } });
    });

    it('a finish-now that fails after the result is in changes nothing', async () => {
      let failFinish;
      server = mockServer([
        [/reasoning\/finish-now/, () => new Promise(r => {
          failFinish = () => r(reply(409, { error: 'done' }));
        })]
      ]);
      const { store } = makeStore();
      store.dispatch(actions.reasoningSearchStart({ sessionId: 's1', query: 'love' }));
      const sent = recordActions(store);

      const finishing = store.dispatch(finishAgenticSearchNow(SEARCH_TYPES.AGENTIC));
      await waitFor(store, () => failFinish);
      store.dispatch(actions.reasoningSearchSuccess({ searchResults: resultFor('s1', 'love'), query: 'love' }));
      failFinish();
      await finishing;

      expect(sent.map(([type]) => type)).toEqual(['reasoningSearchSuccess']);
      expect(reasoning(store).status.state).toBe('completed');
    });

    it('a search replaced before it got its session does not cancel the earlier, completed one', async () => {
      let releaseStart;
      server = mockServer([
        [/reasoning\/cache/, { cache_hit: false }],
        [/reasoning\/start/, (url, { body }) => (body.q === 'second'
          ? new Promise(r => {
            releaseStart = () => r({ session_id: 'second' });
          })
          : { session_id: body.q })],
        [/reasoning\/status/, url => completed(url.includes('first') ? 'first' : 'third')],
        [/reasoning\/result/, url => (url.includes('first') ? resultFor('first', 'first') : resultFor('third', 'third'))]
      ]);
      const { store } = makeStore();
      const sent      = recordActions(store);

      await store.dispatch(search('first'));
      await waitFor(store, s => s.search.reasoning.result?.session_id === 'first');
      const second = store.dispatch(search('second'));
      await waitFor(store, () => releaseStart);
      await store.dispatch(search('third'));
      await waitFor(store, s => s.search.reasoning.result?.session_id === 'third');
      releaseStart();
      await second;

      expect(sent.map(([type]) => type))
        .toEqual(['reasoningStarted', 'reasoningSearchSuccess', 'reasoningStarted', 'reasoningSearchSuccess']);
    });

    describe('a follow-up on a delivered run', () => {
      const withRun = () => {
        const { store } = makeStore();
        store.dispatch(actions.reasoningSearchStart({ query: 'love' }));
        store.dispatch(actions.reasoningSearchSuccess({ searchResults: resultFor('s1', 'love'), query: 'love' }));
        return { store, sent: recordActions(store) };
      };

      it.each([
        ['answers', { session_id: 's1' }],
        ['says the session expired', reply(404, {})]
      ])('canceled before /start %s stays canceled', async (_, answer) => {
        let releaseStart;
        server = mockServer([
          [/reasoning\/start/, () => new Promise(r => {
            releaseStart = () => r(answer);
          })],
          [/reasoning\/cancel/, {}]
        ]);
        const { store, sent } = withRun();

        const asking = store.dispatch(search('love', { followupQuery: 'more' }));
        await waitFor(store, () => releaseStart);
        await store.dispatch(cancelAgenticSearch());
        releaseStart();
        await asking;

        expect(sent.map(([type]) => type)).toEqual(['reasoningCanceled']);
        expect(reasoning(store)).toMatchObject({ wip: false, status: { state: 'canceled' } });
        expect(requestsTo('start')).toHaveLength(1);
      });

      it('canceled while an expired session is recovered does not start again', async () => {
        let releaseCache;
        server = mockServer([
          [/reasoning\/start/, reply(404, {})],
          [/reasoning\/cache/, () => new Promise(r => {
            releaseCache = () => r({ cache_hit: false });
          })],
          [/reasoning\/cancel/, {}]
        ]);
        const { store, sent } = withRun();

        const asking = store.dispatch(search('love', { followupQuery: 'more' }));
        await waitFor(store, () => releaseCache);
        await store.dispatch(cancelAgenticSearch());
        releaseCache();
        await asking;

        expect(sent.map(([type]) => type)).toEqual(['reasoningCanceled']);
        expect(requestsTo('start')).toHaveLength(1);
      });

      it('asked right after a canceled one is not touched by the old polling', async () => {
        const answers = [];
        server = mockServer([
          [/reasoning\/start/, { session_id: 's1' }],
          [/reasoning\/status/, () => new Promise(r => answers.push(r))],
          [/reasoning\/result/, resultFor('s1', 'two')],
          [/reasoning\/cancel/, {}]
        ]);
        const { store, sent } = withRun();

        await store.dispatch(search('love', { followupQuery: 'one' }));
        await waitFor(store, () => answers.length === 1);
        await store.dispatch(cancelAgenticSearch());
        await store.dispatch(search('love', { followupQuery: 'two' }));
        await waitFor(store, () => answers.length === 2);
        answers[0]({ session_id: 's1', state: 'canceled', phase: 'canceled', done: true });
        await new Promise(r => setTimeout(r, 10));
        answers[1](completed('s1'));
        await waitFor(store, s => s.search.reasoning.result?.query === 'two');

        expect(sent.map(([type, { query }]) => [type, query])).toEqual([
          ['reasoningStarted', 'one'], ['reasoningCanceled', 'one'], ['reasoningStarted', 'two'], ['reasoningSearchSuccess', 'two']
        ]);
      });

      it('is not failed by the late cancel error of the one before', async () => {
        let failCancel;
        server = mockServer([
          [/reasoning\/cancel/, () => new Promise(r => {
            failCancel = () => r(reply(500, { error: 'boom' }));
          })]
        ]);
        const { store } = withRun();
        const ask       = query => store.dispatch(actions.reasoningSearchStart({ keepResult: true, requestKind: 'followup', sessionId: 's1', query }));

        ask('one');
        const canceling = store.dispatch(cancelAgenticSearch());
        await waitFor(store, () => failCancel);
        ask('two');
        failCancel();
        await canceling;

        expect(reasoning(store)).toMatchObject({ wip: true, status: { state: 'pending', query: 'two' } });
      });
    });

    it('a running search left for another session from the url is canceled', async () => {
      server = mockServer([
        [/reasoning\/status/, completed('a')],
        [/reasoning\/result/, resultFor('a', 'a')]
      ]);
      const { store } = makeStore();
      store.dispatch(actions.reasoningSearchStart({ sessionId: 'b', query: 'b' }));
      const sent = recordActions(store);

      await store.dispatch(search('a', { restoreSessionId: 'a' }));

      expect(sent).toMatchObject([
        ['reasoningCanceled', { sessionId: 'b', query: 'b' }],
        ['reasoningSearchSuccess', { restored: true }]
      ]);
    });
  });
});

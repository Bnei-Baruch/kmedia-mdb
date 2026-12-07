import { vi } from 'vitest';
import reducer, { actions, SEARCH_TYPES } from '../search';

describe('search mode availability', () => {
  const originalMode = process.env.REACT_APP_AGENTIC_SEARCH_MODE;

  afterEach(() => {
    if (originalMode === undefined) {
      delete process.env.REACT_APP_AGENTIC_SEARCH_MODE;
    } else {
      process.env.REACT_APP_AGENTIC_SEARCH_MODE = originalMode;
    }
  });

  test.each([
    ['both', SEARCH_TYPES.AGENTIC_RAPID, SEARCH_TYPES.AGENTIC, SEARCH_TYPES.AGENTIC_RAPID],
    ['non-rapid', SEARCH_TYPES.AGENTIC, SEARCH_TYPES.AGENTIC, SEARCH_TYPES.AGENTIC],
    ['rapid', SEARCH_TYPES.AGENTIC_RAPID, SEARCH_TYPES.AGENTIC_RAPID, SEARCH_TYPES.AGENTIC_RAPID],
    ['none', SEARCH_TYPES.REGULAR, SEARCH_TYPES.REGULAR, SEARCH_TYPES.REGULAR],
    [undefined, SEARCH_TYPES.AGENTIC_RAPID, SEARCH_TYPES.AGENTIC, SEARCH_TYPES.AGENTIC_RAPID],
    ['invalid', SEARCH_TYPES.REGULAR, SEARCH_TYPES.REGULAR, SEARCH_TYPES.REGULAR]
  ])('mode=%s resolves entry points and restored modes', async (mode, defaultType, nonRapidType, rapidType) => {
    if (mode === undefined) {
      delete process.env.REACT_APP_AGENTIC_SEARCH_MODE;
    } else {
      process.env.REACT_APP_AGENTIC_SEARCH_MODE = mode;
    }

    vi.resetModules();
    {
      const search = await import('../search');
      expect(search.DEFAULT_AGENTIC_SEARCH_TYPE).toBe(defaultType);
      expect(search.AGENTIC_SEARCH_ENABLED).toBe(nonRapidType === SEARCH_TYPES.AGENTIC);
      expect(search.AGENTIC_RAPID_SEARCH_ENABLED).toBe(rapidType === SEARCH_TYPES.AGENTIC_RAPID);
      [
        [SEARCH_TYPES.AGENTIC, nonRapidType],
        [SEARCH_TYPES.AGENTIC_RAPID, rapidType],
        [SEARCH_TYPES.REGULAR, SEARCH_TYPES.REGULAR]
      ].forEach(([requested, expected]) => {
        expect(search.default(undefined, search.actions.setSearchType(requested)).searchType).toBe(expected);
        expect(search.default(undefined, search.actions.hydrateUrlSuccess({ searchType: requested })).searchType).toBe(expected);
        // Also cover state restored from SSR or persisted before flags changed.
        expect(search.selectors.getSearchType({ searchType: requested })).toBe(expected);
      });
    }
  });
});

const reasoningState = state => state.reasoningByType[SEARCH_TYPES.AGENTIC];

const completeReasoningSearch = (state, searchType, query, results = []) => reducer(
  state,
  actions.reasoningSearchSuccess({
    searchType,
    query,
    searchResults: {
      session_id: 'reasoning-session',
      query,
      followups_remaining: 2,
      results
    }
  })
);

describe('search reasoning conversation', () => {
  test('keeps rapid and non-rapid follow-ups in one conversation', () => {
    let state = reducer(undefined, { type: 'test/init' });
    state = reducer(state, actions.setSearchType(SEARCH_TYPES.AGENTIC_RAPID));
    state = reducer(state, actions.reasoningSearchStart({
      searchType: SEARCH_TYPES.AGENTIC_RAPID,
      requestKind: 'initial',
      query: 'initial query'
    }));
    state = completeReasoningSearch(state, SEARCH_TYPES.AGENTIC_RAPID, 'initial query', [{ mdb_uid: 'initial-result' }]);

    state = reducer(state, actions.setSearchType(SEARCH_TYPES.AGENTIC));
    state = reducer(state, actions.reasoningSearchStart({
      keepResult : true,
      searchType : SEARCH_TYPES.AGENTIC,
      requestKind: 'followup',
      query      : 'follow-up query'
    }));
    state = completeReasoningSearch(state, SEARCH_TYPES.AGENTIC, 'follow-up query', [{ mdb_uid: 'followup-result' }]);

    expect(reasoningState(state).previousSearches).toHaveLength(1);
    expect(reasoningState(state).previousSearches[0]).toMatchObject({
      query        : 'initial query',
      display_query: 'initial query',
      is_rapid     : true
    });
    expect(reasoningState(state).result).toMatchObject({
      query        : 'follow-up query',
      display_query: 'follow-up query',
      is_rapid     : false
    });
    expect(reasoningState(state).requestKind).toBeNull();
  });

  test('retains follow-up request context after failure or cancellation', () => {
    let state = reducer(undefined, { type: 'test/init' });
    state = reducer(state, actions.setSearchType(SEARCH_TYPES.AGENTIC_RAPID));
    state = reducer(state, actions.reasoningSearchStart({
      keepResult : true,
      searchType : SEARCH_TYPES.AGENTIC_RAPID,
      requestKind: 'followup',
      query      : 'retry this follow-up'
    }));
    state = reducer(state, actions.searchFailure({
      error     : new Error('failed'),
      searchType: SEARCH_TYPES.AGENTIC_RAPID
    }));

    expect(reasoningState(state).requestKind).toBe('followup');
    expect(reasoningState(state).wip).toBe(false);

    state = reducer(state, actions.reasoningCancel());
    expect(reasoningState(state).requestKind).toBe('followup');
    expect(reasoningState(state).status).toMatchObject({ state: 'canceled', phase: 'canceled' });
  });

  test('regular search success does not clear the reasoning conversation', () => {
    let state = reducer(undefined, { type: 'test/init' });
    state = reducer(state, actions.reasoningSearchStart({
      searchType: SEARCH_TYPES.AGENTIC_RAPID,
      requestKind: 'initial',
      query: 'agentic query'
    }));
    state = completeReasoningSearch(state, SEARCH_TYPES.AGENTIC_RAPID, 'agentic query');
    state = reducer(state, actions.setSearchType(SEARCH_TYPES.REGULAR));
    state = reducer(state, actions.searchSuccess({
      searchResults: { search_result: { hits: { hits: [], total: 0 } } },
      searchRequest: { q: 'regular query' },
      filterParams : '',
      query        : 'regular query',
      pageNo       : 1
    }));

    expect(state.queryResult.search_result).toBeDefined();
    expect(state.prevQuery).toBe('regular query');
    expect(reasoningState(state).result.query).toBe('agentic query');
  });
});

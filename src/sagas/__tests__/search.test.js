import { vi } from 'vitest';
import { call, put, select } from 'redux-saga/effects';
import { replace } from '@lagunovsky/redux-react-router';

import Api from '../../helpers/Api';
import * as searchModule from '../../redux/modules/search';
import { actions, SEARCH_TYPES } from '../../redux/modules/search';
import {
  searchGetReasoningRequestKindSelector,
  searchGetReasoningResultSelector,
  searchGetReasoningStatusSelector,
  searchGetSearchTypeSelector
} from '../../redux/selectors';
import { fetchReasoningResult, finishReasoningSearchNow, hydrateUrl, recoverFollowupRequest } from '../search';

vi.mock('../../helpers/Api', () => ({
  __esModule: true,
  default: {
    reasoningSearchCache    : vi.fn(),
    reasoningSearchFinishNow: vi.fn(),
    reasoningSearchResult   : vi.fn()
  }
}));
vi.mock('../../redux/modules/mdb', () => ({ actions: {} }));
vi.mock('../../redux/selectors', () => ({
  searchGetQuerySelector          : vi.fn(),
  searchGetReasoningRequestKindSelector: vi.fn(),
  searchGetReasoningResultSelector: vi.fn(),
  searchGetReasoningStatusSelector: vi.fn(),
  searchGetSearchTypeSelector     : vi.fn()
}));

describe('reasoning search sagas', () => {
  test.each([SEARCH_TYPES.AGENTIC, SEARCH_TYPES.REGULAR])('clears a disabled rapid session when falling back to %s', fallback => {
    const availability = vi.spyOn(searchModule, 'availableSearchType').mockReturnValue(fallback);
    try {
      const router = { location: { pathname: '/en/search', search: '?q=test&search_type=agentic_rapid&session_id=old-session' } };
      const generator = hydrateUrl();
      generator.next();
      generator.next(router);
      expect(generator.next(router).value).toEqual(put(actions.hydrateUrlSuccess({
        query: 'test', pageNo: 1, deb: false, searchType: fallback
      })));

      generator.next();
      const update = generator.next(router).value;
      const search = fallback === SEARCH_TYPES.REGULAR ? 'q=test' : 'q=test&search_type=agentic';
      expect(update).toEqual(put(replace({ search, state: window.location.state, hash: window.location.hash })));
      expect(generator.next().done).toBe(true);
    } finally {
      availability.mockRestore();
    }
  });

  test('recovers from the original cache mode and follows up in the selected mode', () => {
    const generator = recoverFollowupRequest(
      'initial query',
      'follow-up query',
      'en',
      false,
      true,
      false
    );

    expect(generator.next().value).toEqual(call(Api.reasoningSearchCache, {
      q          : 'initial query',
      ui_language: 'en',
      is_rapid   : true
    }));

    expect(generator.next({ data: { cache_hit: true, session_id: 'recovered-session' } })).toEqual({
      done : true,
      value: {
        keepResult: true,
        resultQuery: 'follow-up query',
        request: {
          q          : 'follow-up query',
          session_id : 'recovered-session',
          ui_language: 'en',
          deb        : false,
          is_rapid   : false
        }
      }
    });
  });

  test('uses the selected mode when cache recovery falls back to a new search', () => {
    const generator = recoverFollowupRequest(
      'initial query',
      'follow-up query',
      'en',
      false,
      false,
      true
    );

    generator.next();
    expect(generator.next({ data: { cache_hit: false } }).value).toMatchObject({
      keepResult: false,
      resultQuery: 'initial query; follow-up query',
      request: {
        q       : 'initial query; follow-up query',
        is_rapid: true
      }
    });
  });

  test('uses the active follow-up query when finishing early', () => {
    const generator = finishReasoningSearchNow();

    expect(generator.next().value).toEqual(select(searchGetSearchTypeSelector));
    expect(generator.next(SEARCH_TYPES.AGENTIC).value).toEqual(select(searchGetReasoningStatusSelector));
    expect(generator.next({ session_id: 'session', query: 'active follow-up' }).value)
      .toEqual(call(Api.reasoningSearchFinishNow, 'session'));
    expect(generator.next({ data: { result_ready: true }, status: 200 }).value)
      .toEqual(select(searchGetReasoningResultSelector));

    const fetchResultEffect = generator.next({ query: 'previous query' }).value;
    expect(fetchResultEffect.payload.fn.name).toBe('fetchReasoningResult');
    expect(fetchResultEffect.payload.args).toEqual(['session', 'active follow-up', SEARCH_TYPES.AGENTIC]);
  });

  test.each([
    [false, 'followup'],
    [true, 'initial']
  ])('delivers the request kind with the final result (restored=%s)', (restored, requestKind) => {
    const generator = fetchReasoningResult('session', 'query', SEARCH_TYPES.AGENTIC_RAPID, restored);
    const searchResults = { session_id: 'session', results: [] };

    generator.next();
    expect(generator.next({ session_id: 'session' }).value).toEqual(call(Api.reasoningSearchResult, 'session'));
    generator.next({ data: searchResults, status: 200 });
    expect(generator.next({ session_id: 'session' }).value).toEqual(select(searchGetReasoningRequestKindSelector));
    expect(generator.next(requestKind).value).toEqual(put(actions.reasoningSearchSuccess({
      searchResults,
      query     : 'query',
      searchType: SEARCH_TYPES.AGENTIC_RAPID,
      requestKind,
      restored
    })));
    expect(generator.next().done).toBe(true);
  });

  test('includes the session ID when finishing early fails', () => {
    const generator = finishReasoningSearchNow();

    generator.next();
    generator.next(SEARCH_TYPES.AGENTIC);
    generator.next({ session_id: 'session', query: 'q' });
    generator.next({ data: { result_ready: false }, status: 409 });
    const failure = generator.next().value;
    expect(failure.payload.action).toMatchObject({
      type   : actions.searchFailure.type,
      payload: { searchType: SEARCH_TYPES.AGENTIC, sessionId: 'session' }
    });
  });
});

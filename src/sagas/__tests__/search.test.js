import { vi } from 'vitest';
import { call, put, select } from 'redux-saga/effects';
import { replace } from '@lagunovsky/redux-react-router';

import Api from '../../helpers/Api';
import * as searchModule from '../../redux/modules/search';
import { actions, SEARCH_TYPES } from '../../redux/modules/search';
import {
  searchGetReasoningResultSelector,
  searchGetReasoningStatusSelector,
  searchGetSearchTypeSelector
} from '../../redux/selectors';
import { finishReasoningSearchNow, hydrateUrl, recoverFollowupRequest } from '../search';

// Keep the module's other exports (API_BACKEND...): the saga imports RTK Query endpoints that read them.
vi.mock('../../helpers/Api', async () => ({
  ...(await vi.importActual('../../helpers/Api')),
  default: {
    reasoningSearchCache    : vi.fn(),
    reasoningSearchFinishNow: vi.fn()
  }
}));
vi.mock('../../redux/modules/mdb', () => ({ actions: {} }));
vi.mock('../../redux/selectors', () => ({
  searchGetQuerySelector          : vi.fn(),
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
});

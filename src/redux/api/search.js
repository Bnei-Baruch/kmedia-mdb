import { backendApi, MDB_TAG } from './backendApi';
import { Requests } from '../../helpers/Api';
import { byIdsUrl, fetchViews } from './helpers';
import { mdbWriteGuard, STALE_RESPONSE } from './mdbCache';
import { GenerateSearchId } from '../../helpers/search';
import { actions as mdbActions } from '../modules/mdb';
import { actions as postsActions } from '../modules/publications';
import { selectors as lessonsSelectors } from '../modules/lessons';
import { lessonsApi } from './lessons';

const idsOfType = (hits, types) => hits
  .filter(h => types.includes(h._source.result_type))
  .map(h => h._source.mdb_uid);

export const searchApi = backendApi.injectEndpoints({
  endpoints: builder => ({
    autocomplete: builder.query({
      query            : ({ q, uiLanguage, contentLanguages }) => `autocomplete?${Requests.makeParams({
        q,
        ui_language      : uiLanguage,
        content_languages: contentLanguages
      })}`,
      // Not part of the request (it would break caching); identifies it in analytics.
      transformResponse: data => ({ ...data, autocompleteId: GenerateSearchId() })
    }),

    /**
     * Search, then load what the hits point at (units, collections, posts,
     * views, lesson series) so the results page can render them from mdb.
     * Returns the search response. Its searchId (analytics) is per search
     * the user runs, not per fetch: SearchResults makes it.
     */
    search: builder.query({
      providesTags: [MDB_TAG],

      queryFn: async (arg, api, _extra, baseQuery) => {
        const { q, sortBy, uiLanguage, contentLanguages, deb, pageNo, pageSize = 20 } = arg;
        const guard = mdbWriteGuard(api, contentLanguages);
        if (guard.stale()) {
          return STALE_RESPONSE;
        }

        const res = await baseQuery(`search?${Requests.makeParams({
          q,
          ui_language      : uiLanguage,
          content_languages: contentLanguages,
          page_no          : pageNo,
          page_size        : pageSize,
          sort_by          : sortBy,
          deb
        })}`);
        if (res.error) {
          return res;
        }

        const { data } = res;
        const hits = data.search_result.hits?.hits;
        if (!Array.isArray(hits) || hits.length === 0) {
          return { data };
        }

        const cIDs    = idsOfType(hits, ['collections']);
        const cuIDs   = idsOfType(hits, ['units', 'sources']);
        const postIDs = idsOfType(hits, ['posts']);
        const langs   = { uiLanguage, contentLanguages };

        const [units, collections, posts] = await Promise.all([
          cuIDs.length ? baseQuery(byIdsUrl('content_units', cuIDs, langs, { with_files: true, with_derivations: true })) : null,
          cIDs.length ? baseQuery(byIdsUrl('collections', cIDs, langs)) : null,
          postIDs.length ? baseQuery(byIdsUrl('posts', postIDs, langs)) : null,
          lessonsSelectors.getSeriesLoaded(api.getState().lessons)
            ? null
            : api.dispatch(lessonsApi.endpoints.allSeries.initiate({ ...langs, withUnits: true }, { subscribe: false })),
          cuIDs.length ? fetchViews(cuIDs, api) : null
        ]);

        const failed = [units, collections, posts].find(r => r?.error);
        if (failed) {
          return failed;
        }

        if (guard.stale()) {
          return STALE_RESPONSE;
        }

        units && api.dispatch(mdbActions.receiveContentUnits(units.data.content_units));
        collections && api.dispatch(mdbActions.receiveCollections(collections.data.collections));
        posts && api.dispatch(postsActions.fetchBlogListSuccess(posts.data));

        return { data };
      }
    }),

    // Agentic (reasoning) search, run by the thunks in agenticSearch.js.
    // Mutations: every call is a new request, never a cached result.
    reasoningStart   : builder.mutation({ query: body => ({ url: 'search/reasoning/start', method: 'POST', body }) }),
    reasoningCache   : builder.mutation({ query: body => ({ url: 'search/reasoning/cache', method: 'POST', body }) }),
    reasoningCancel  : builder.mutation({
      query: sessionId => ({ url: 'search/reasoning/cancel', method: 'POST', body: { session_id: sessionId } })
    }),
    reasoningFinishNow: builder.mutation({
      query: sessionId => ({ url: 'search/reasoning/finish-now', method: 'POST', body: { session_id: sessionId } })
    }),
    reasoningStatus: builder.mutation({
      query: sessionId => `search/reasoning/status?${Requests.makeParams({ session_id: sessionId, _: Date.now() })}`
    }),
    reasoningResult: builder.mutation({
      query: sessionId => `search/reasoning/result?${Requests.makeParams({ session_id: sessionId, _: Date.now() })}`
    })
  })
});

export const { useSearchQuery, useAutocompleteQuery, useLazyAutocompleteQuery } = searchApi;

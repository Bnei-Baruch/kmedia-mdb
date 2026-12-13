import { anyUrlQuery, backendApi, MDB_TAG } from './backendApi';
import { cmsUrl, Requests } from '../../helpers/Api';
import { actions as mdbActions } from '../modules/mdb';
import { mdbWriteGuard, STALE_RESPONSE } from './mdbCache';

// The home page refreshes every 10 minutes; its data stays cached as long, so
// coming back to the page within that time shows it at once (as the old
// home slice's fetch timestamp did).
export const HOME_REFRESH_MS = 10 * 60 * 1000;

export const homeApi = backendApi.injectEndpoints({
  endpoints: builder => ({
    home: builder.query({
      keepUnusedDataFor: HOME_REFRESH_MS / 1000,
      providesTags     : [MDB_TAG],

      // queryFn, not query: the entities go to the mdb slice (the page's
      // denormalizing selectors read them there) before the query resolves,
      // so SSR, which waits for running queries, renders them. The cache keeps
      // only the ids, as the old home slice did.
      queryFn: async ({ uiLanguage, contentLanguages }, api, _extra, baseQuery) => {
        const guard = mdbWriteGuard(api, contentLanguages);
        if (guard.stale()) {
          return STALE_RESPONSE;
        }

        const res = await baseQuery(`home?${Requests.makeParams({
          ui_language      : uiLanguage,
          content_languages: contentLanguages
        })}`);
        if (res.error) {
          return res;
        }

        if (guard.stale()) {
          return STALE_RESPONSE;
        }

        const { dispatch } = api;
        const { latest_daily_lesson, latest_cos, latest_units } = res.data;
        dispatch(mdbActions.receiveCollections([latest_daily_lesson, ...latest_cos]));
        dispatch(mdbActions.receiveContentUnits(latest_units));
        return {
          data: {
            latestLessonID: latest_daily_lesson.id,
            latestUnitIDs : latest_units.map(x => x.id),
            latestCoIDs   : latest_cos.map(x => x.id)
          }
        };
      }
    }),

    banners: builder.query({
      keepUnusedDataFor: HOME_REFRESH_MS / 1000,

      // cmsUrl is not under API_BACKEND, and in the Docker build it is relative.
      queryFn: ({ contentLanguages }, api, extraOptions) => anyUrlQuery(
        `${cmsUrl('banners-list')}?${Requests.makeParams({ content_languages: contentLanguages })}`,
        api,
        extraOptions
      )
    })
  })
});

export const { useHomeQuery, useBannersQuery } = homeApi;

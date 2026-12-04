import { backendApi } from './backendApi';
import { cmsUrl, Requests } from '../../helpers/Api';
import { actions as mdbActions } from '../modules/mdb';
import { refetchIfMdbWiped } from './mdbCache';

export const homeApi = backendApi.injectEndpoints({
  endpoints: builder => ({
    home: builder.query({
      forceRefetch: refetchIfMdbWiped,

      // queryFn, not query: the entities go to the mdb slice (the page's
      // denormalizing selectors read them there) before the query resolves,
      // so SSR, which waits for running queries, renders them. The cache keeps
      // only the ids, as the old home slice did.
      queryFn: async ({ uiLanguage, contentLanguages }, { dispatch }, _extra, baseQuery) => {
        const res = await baseQuery(`home?${Requests.makeParams({
          ui_language      : uiLanguage,
          content_languages: contentLanguages
        })}`);
        if (res.error) {
          return res;
        }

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
      // CMS lives on another host; fetchBaseQuery uses an absolute url as is.
      query: ({ contentLanguages }) =>
        `${cmsUrl('banners-list')}?${Requests.makeParams({ content_languages: contentLanguages })}`
    })
  })
});

export const { useHomeQuery, useBannersQuery } = homeApi;

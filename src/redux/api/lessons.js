import { backendApi } from './backendApi';
import { Requests } from '../../helpers/Api';
import { CT_LESSONS_SERIES } from '../../helpers/consts';
import { actions as mdbActions } from '../modules/mdb';
import { refetchIfMdbWiped } from './mdbCache';

export const lessonsApi = backendApi.injectEndpoints({
  endpoints: builder => ({
    // All lesson series. Entities go to mdb; the cache and the lessons slice
    // (via its matchers) keep the ids.
    allSeries: builder.query({
      forceRefetch: refetchIfMdbWiped,

      queryFn: async ({ uiLanguage, contentLanguages, withUnits = false }, { dispatch }, _extra, baseQuery) => {
        const res = await baseQuery(`collections?${Requests.makeParams({
          content_type     : CT_LESSONS_SERIES,
          ui_language      : uiLanguage,
          content_languages: contentLanguages,
          page_no          : 1,
          page_size        : 1000, // NOTE: we need to get all, and the endpoint lets us fetch only with pagination
          with_units       : withUnits
        })}`);
        if (res.error) {
          return res;
        }

        dispatch(mdbActions.receiveCollections(res.data.collections));
        return { data: res.data.collections.map(x => x.id) };
      }
    })
  })
});

export const { useAllSeriesQuery } = lessonsApi;

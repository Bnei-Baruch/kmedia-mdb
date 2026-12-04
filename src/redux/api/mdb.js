import { backendApi } from './backendApi';
import { Requests } from '../../helpers/Api';
import { actions as mdbActions } from '../modules/mdb';
import { langParams } from './helpers';
import { refetchIfMdbWiped } from './mdbCache';

// mdb entities are stored in the mdb slice (the cache keeps only ids), so
// selectors keep working and SSR serializes them once.
export const mdbApi = backendApi.injectEndpoints({
  endpoints: builder => ({
    /** A full unit (files, derived units...): content_units/:id. */
    unit: builder.query({
      forceRefetch: refetchIfMdbWiped,

      queryFn: async ({ id, ...langs }, api, _extra, baseQuery) => {
        api.dispatch(mdbActions.unitRequested(id));
        const res = await baseQuery(`content_units/${id}?${Requests.makeParams(langParams(langs))}`);
        if (res.error) {
          api.dispatch(mdbActions.fetchUnitFailure({ id, err: `${res.error.status}` }));
          return res;
        }

        api.dispatch(mdbActions.fetchUnitSuccess({ id, data: res.data }));
        return { data: id };
      }
    }),

    /** Labels by any labels api filter (id, content_unit, language...). */
    labels: builder.query({
      forceRefetch: refetchIfMdbWiped,

      queryFn: async ({ uiLanguage, contentLanguages, ...params }, api, _extra, baseQuery) => {
        const res = await baseQuery(`labels?${Requests.makeParams({
          ...params,
          ...langParams({ uiLanguage, contentLanguages })
        })}`);
        if (res.error) {
          return res;
        }

        const labels = res.data.labels || [];
        api.dispatch(mdbActions.receiveLabels(labels));
        return { data: labels.map(l => l.id) };
      }
    })
  })
});

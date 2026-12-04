import { backendApi } from './backendApi';
import { Requests } from '../../helpers/Api';

export const statsApi = backendApi.injectEndpoints({
  endpoints: builder => ({
    // Content unit counts. The cache is keyed by params, which replaces the
    // saga's per-namespace "fetch once" bookkeeping.
    unitsStats: builder.query({
      query: ({ contentTypes, ...rest }) =>
        `stats/cu_class?${Requests.makeParams({ content_type: contentTypes, ...rest })}`
    })
  })
});

export const { useUnitsStatsQuery } = statsApi;

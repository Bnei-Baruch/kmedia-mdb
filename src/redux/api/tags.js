import { backendApi, MDB_TAG } from './backendApi';
import { Requests } from '../../helpers/Api';
import { actions as mdbActions } from '../modules/mdb';
import { byIdsUrl, fetchViews, langParams } from './helpers';
import { mdbWriteGuard, STALE_RESPONSE } from './mdbCache';
import logger from '../../logger/logger.js';

const NAMESPACE = 'api_tags';

export const tagsApi = backendApi.injectEndpoints({
  endpoints: builder => ({
    /**
     * A topic's page: tags/dashboard, then the units, collections, labels and
     * view counts it points at (into mdb / recommended).
     * Returns { items: [{ cuID, cID, lID, isText }], mediaTotal, textTotal }.
     */
    tagDashboard: builder.query({
      providesTags: [MDB_TAG],

      queryFn: async ({ tag, pageNo, pageSize, filterParams = {}, ...langs }, api, _extra, baseQuery) => {
        const guard = mdbWriteGuard(api, langs.contentLanguages);
        if (guard.stale()) {
          return STALE_RESPONSE;
        }

        const res = await baseQuery(`tags/dashboard?${Requests.makeParams({
          tag,
          page_no  : pageNo,
          page_size: pageSize,
          ...filterParams,
          ...langParams(langs)
        })}`);
        if (res.error) {
          return res;
        }

        const { items = [], media_total: mediaTotal, text_total: textTotal } = res.data;

        const cuIDs    = items.map(x => x.content_unit_id).filter(x => !!x);
        const cIDs     = items.map(x => x.collection_id).filter(x => !!x);
        const labelIDs = items.map(x => x.label_id).filter(x => !!x);
        const mediaIDs = items.filter(x => !x.is_text).map(x => x.content_unit_id).filter(x => !!x);

        // Like the saga: a failed follow-up only leaves its items unrendered.
        const [units, collections, labels] = await Promise.all([
          cuIDs.length ? baseQuery(byIdsUrl('content_units', cuIDs, langs)) : null,
          cIDs.length ? baseQuery(byIdsUrl('collections', cIDs, langs)) : null,
          labelIDs.length ? baseQuery(`labels?${Requests.makeParams({ id: labelIDs, ...langParams(langs) })}`) : null,
          mediaIDs.length ? fetchViews(mediaIDs, api) : null
        ]);

        if (guard.stale()) {
          return STALE_RESPONSE;
        }

        units?.data && api.dispatch(mdbActions.fetchUnitsByIDsSuccess({ data: units.data.content_units }));
        collections?.data && api.dispatch(mdbActions.receiveCollections(collections.data.collections));
        labels?.data && api.dispatch(mdbActions.receiveLabels(labels.data.labels));
        [units, collections, labels].filter(r => r?.error).forEach(r => logger.error(NAMESPACE, 'tag dashboard follow-up', r.error));

        return {
          data: {
            items: items.map(({ content_unit_id, label_id, collection_id, is_text }) => ({
              cuID  : content_unit_id,
              cID   : collection_id,
              lID   : label_id,
              isText: is_text
            })),
            mediaTotal,
            textTotal
          }
        };
      }
    })
  })
});

export const { useTagDashboardQuery } = tagsApi;

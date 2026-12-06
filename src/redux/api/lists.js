import { backendApi, MDB_TAG } from './backendApi';
import { Requests } from '../../helpers/Api';
import {
  CT_COLLECTIONS,
  CT_DAILY_LESSON,
  CT_LESSON_PART,
  CT_LESSONS,
  CT_UNITS,
  FN_CONTENT_TYPE,
  FN_SHOW_LESSON_AS_UNITS,
  LESSON_AS_COLLECTION,
  LESSON_AS_UNIT,
  UNIT_PROGRAMS_TYPE
} from '../../helpers/consts';
import { isEmpty } from '../../helpers/utils';
import logger from '../../logger/logger.js';
import { filtersTransformer } from '../../filters';
import { actions as mdbActions, selectors as mdbSelectors } from '../modules/mdb';
import { byIdsUrl, fetchViews, langParams } from './helpers';
import { mdbWriteGuard, STALE_RESPONSE } from './mdbCache';

const NAMESPACE = 'api_lists';

const listUrl = (path, { params = {}, filterParams = {}, pageNo = 1, pageSize, uiLanguage, contentLanguages }) => `${path}?${Requests.makeParams({
  page_no  : pageNo,
  page_size: pageSize,
  ...params,
  ...filterParams,
  ...langParams({ uiLanguage, contentLanguages })
})}`;

// The section pages' endpoints.
export const SECTION_LESSONS = 'lessons';
export const SECTION_EVENTS  = 'events';
export const SECTION_UNITS   = 'content_units';

export const listsApi = backendApi.injectEndpoints({
  endpoints: builder => ({
    /**
     * A page of content units (into mdb), optionally with their views.
     * params: the list's own (content_type, collection, tag...); filterParams:
     * the user's filters. Returns { ids, total }.
     */
    unitList: builder.query({
      providesTags: [MDB_TAG],

      queryFn: async (args, api, _extra, baseQuery) => {
        const guard = mdbWriteGuard(api, args.contentLanguages);
        if (guard.stale()) {
          return STALE_RESPONSE;
        }

        const res   = await baseQuery(listUrl('content_units', args));
        if (res.error) {
          return res;
        }

        const units = Array.isArray(res.data.content_units) ? res.data.content_units : [];
        if (args.withViews && units.length) {
          await fetchViews(units.map(x => x.id), api);
        }

        if (guard.stale()) {
          return STALE_RESPONSE;
        }

        api.dispatch(mdbActions.receiveContentUnits(units));
        return { data: { ids: units.map(x => x.id), total: res.data.total || 0 } };
      }
    }),

    /**
     * A section page (lessons, events, sketches): units and collections
     * mixed. Loads what the items point at (into mdb) and the units' views.
     * Returns { items: [{ id, content_type }], total, historyUids }:
     * historyUids are the units whose watch history the page loads
     * (useSectionHistory), in the browser, where the user's token is.
     */
    sectionList: builder.query({
      providesTags: [MDB_TAG],

      queryFn: async ({ section, ...args }, api, _extra, baseQuery) => {
        const guard = mdbWriteGuard(api, args.contentLanguages);
        if (guard.stale()) {
          return STALE_RESPONSE;
        }

        const res   = await baseQuery(listUrl(section, args));
        if (res.error) {
          return res;
        }

        const { total = 0, content_units: units } = res.data;
        const items = (res.data.items || units || []).map(({ id, content_type }) => ({ id, content_type }));
        const langs = { uiLanguage: args.uiLanguage, contentLanguages: args.contentLanguages };

        // content_units come whole; items of the other endpoints are ids only.
        const cuIDs = units?.length ? [] : items.filter(x => CT_UNITS.includes(x.content_type)).map(x => x.id);
        const cIDs  = items.filter(x => CT_COLLECTIONS.includes(x.content_type)).map(x => x.id);

        // Like the saga: a failed follow-up only leaves its items unrendered.
        const [unitsRes, collectionsRes] = await Promise.all([
          cuIDs.length ? baseQuery(byIdsUrl('content_units', cuIDs, langs)) : null,
          cIDs.length ? baseQuery(byIdsUrl('collections', cIDs, langs)) : null,
          cuIDs.length ? fetchViews(cuIDs, api) : null
        ]);

        if (guard.stale()) {
          return STALE_RESPONSE;
        }

        const { dispatch } = api;
        unitsRes?.data && dispatch(mdbActions.fetchUnitsByIDsSuccess({ data: unitsRes.data.content_units }));
        units?.length && dispatch(mdbActions.fetchUnitsByIDsSuccess({ data: units }));
        collectionsRes?.data && dispatch(mdbActions.receiveCollections(collectionsRes.data.collections));
        [unitsRes, collectionsRes].filter(r => r?.error).forEach(r => logger.error(NAMESPACE, 'section list follow-up', r.error));

        // The listed units and the collections' units.
        const denorm      = mdbSelectors.nestedGetDenormCollection(api.getState().mdb);
        const historyUids = [...cuIDs, ...cIDs.map(denorm).filter(Boolean).flatMap(c => c.cuIDs || [])];

        return { data: { items, total, historyUids } };
      }
    })
  })
});

export const { useUnitListQuery, useSectionListQuery } = listsApi;

/*
 * Args builders. A page and its SSR loader both build its args here, from
 * the url (page, filters) and the settings, so the page reuses the server's
 * result.
 */
const common = ({ filters = [], pageNo, pageSize, uiLanguage, contentLanguages }) => ({
  filterParams: filtersTransformer.toApiParams(filters),
  pageNo      : pageNo > 1 ? pageNo : 1,
  pageSize,
  uiLanguage,
  contentLanguages
});

export const unitListArgs = ({ params = {}, withViews = false, ...rest }) => ({ params, withViews, ...common(rest) });

export const sectionListArgs = ({ section, params = {}, ...rest }) => ({ section, params, ...common(rest) });

// Lessons show as collections (daily lessons) unless a filter only units
// have is set; the content type filter's "lessons" value follows.
export const lessonsListArgs = ({ filters = [], ...rest }) => {
  const asCollection = !filters.some(f => FN_SHOW_LESSON_AS_UNITS.includes(f.name) && !isEmpty(f.values));
  const patched      = filters.map(f => (f.name === FN_CONTENT_TYPE && !isEmpty(f.values)
    ? { ...f, values: f.values.map(ct => (CT_LESSONS.includes(ct) ? (asCollection ? CT_DAILY_LESSON : CT_LESSON_PART) : ct)) }
    : f));
  return sectionListArgs({
    section: SECTION_LESSONS,
    params : { content_type: asCollection ? LESSON_AS_COLLECTION : LESSON_AS_UNIT },
    filters: patched,
    ...rest
  });
};

export const collectionListArgs = cID => rest => unitListArgs({ params: { collection: cID }, withViews: true, ...rest });

export const programsListArgs = rest => unitListArgs({ params: { content_type: UNIT_PROGRAMS_TYPE }, withViews: true, ...rest });

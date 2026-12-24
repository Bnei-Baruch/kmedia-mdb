import { createSlice } from '@reduxjs/toolkit';
import uniq from 'lodash/uniq';

import Api from '../../helpers/Api';
import logger from '../../logger/logger.js';
import { isEmpty } from '../../helpers/utils';
import { filtersTransformer } from '../../filters';
import { selectors as filterSelectors } from './filters';
import { selectors as settingsSelectors } from './settings';
import { actions as mdbActions } from './mdb';
import {
  CT_LESSONS,
  FN_SHOW_LESSON_AS_UNITS,
  PAGE_NS_LESSONS,
  FN_COLLECTION_MULTI,
  FN_CONTENT_TYPE,
  FN_DATE_FILTER,
  FN_LANGUAGES,
  FN_LOCATIONS,
  FN_MEDIA_TYPE,
  FN_ORIGINAL_LANGUAGES,
  FN_PERSON,
  FN_SOURCES_MULTI,
  FN_TOPICS_MULTI,
  FN_PART_OF_DAY
} from '../../helpers/consts';

const NAMESPACE = 'filtersAside';

const fieldNameByFilter = {
  [FN_SOURCES_MULTI]     : 'sources',
  [FN_TOPICS_MULTI]      : 'tags',
  [FN_CONTENT_TYPE]      : 'content_types',
  [FN_DATE_FILTER]       : 'dates',
  [FN_LANGUAGES]         : 'languages',
  [FN_PERSON]            : 'persons',
  [FN_MEDIA_TYPE]        : 'media_types',
  [FN_ORIGINAL_LANGUAGES]: 'original_languages',
  [FN_PART_OF_DAY]       : 'day_part'
};

const FILTER_NAMES = [
  FN_TOPICS_MULTI,
  FN_SOURCES_MULTI,
  FN_CONTENT_TYPE,
  FN_DATE_FILTER,
  FN_PERSON,
  FN_MEDIA_TYPE,
  FN_ORIGINAL_LANGUAGES,
  FN_LANGUAGES,
  FN_PART_OF_DAY
];

const onFetchStatsSuccess = (state, { payload: { dataCU, dataC, dataL, namespace, isPrepare } }) => {
  const ns = state[namespace] || FILTER_NAMES.reduce((acc, fn) => {
    acc[fn] = {};
    return acc;
  }, {});

  FILTER_NAMES.forEach(fn => {
    const acc = ns[fn] || { tree: [], byId: {} };
    const dcu = dataCU[fieldNameByFilter[fn]] || {};
    const dc  = dataC[fieldNameByFilter[fn]] || {};
    const dl  = dataL[fieldNameByFilter[fn]] || {};
    if (isPrepare) {
      [...Object.keys({ ...dcu, ...dc, ...dl })]
        .filter(id => !!id)
        .forEach(id => {
          if (!(id in acc.byId)) {
            acc.tree.push(id);
          }

          acc.byId[id] = (dcu[id] || 0) + (dc[id] || 0) + (dl[id] || 0);
          if (!acc.tree.includes(id)) {
            acc.tree.push(id);
          }
        });
    } else if (fn !== FN_LANGUAGES) {
      // Languages counts come in their own answer, later (loadLanguageStats).
      acc.tree.forEach(id => {
        acc.byId[id] = (dcu[id] || 0) + (dc[id] || 0) + (dl[id] || 0);
      });
    }

    ns[fn] = acc;
  });

  state[namespace] = { ...ns, wip: false, err: null, isReady: true };
};

const onFetchElasticStatsSuccess = (state, { payload: { data, namespace } }) => {
  const ns = state[namespace] || FILTER_NAMES.reduce((acc, fn) => {
    acc[fn] = {};
    return acc;
  }, {});

  FILTER_NAMES.forEach(fn => {
    const acc = { tree: [], byId: {} };
    const d   = data[fieldNameByFilter[fn]] || {};
    Object.keys(d)
      .filter(id => !!id)
      .forEach(id => {
        if (!(id in acc.byId)) {
          acc.tree.push(id);
        }

        acc.byId[id] = d[id];
      });

    ns[fn] = acc;
  });

  state[namespace] = { ...ns, wip: false, err: null, isReady: true };
};

const onReceiveSingleTypeStats = (state, {
  payload: {
    dataCU = {},
    dataC = {},
    dataL = {},
    namespace,
    isPrepare,
    fn
  }
}) => {
  const statsByFN = state[namespace]?.[fn] || { byId: {}, tree: [] };

  if (isPrepare) {
    [...Object.keys({ ...dataCU, ...dataC, ...dataL })]
      .filter(id => !!id)
      .forEach(id => {
        if (!(id in statsByFN.byId)) {
          statsByFN.tree.push(id);
        }

        statsByFN.byId[id] = (dataCU[id] || 0) + (dataC[id] || 0) + (dataL[id] || 0);
        if (!statsByFN.tree.includes(id)) {
          statsByFN.tree.push(id);
        }
      });
  } else {
    statsByFN.tree.forEach(id => {
      statsByFN.byId[id] = (dataCU[id] || 0) + (dataC[id] || 0) + (dataL[id] || 0);
    });
  }

  state[namespace] = { ...state[namespace], [fn]: statsByFN };
};

// byId counts cities, byCountry their countries: a city may have its country's name (Turkey).
const onReceiveLocationsStats = (status, { payload: { locations, namespace, isPrepare } }) => {
  const stats = status[namespace]?.[FN_LOCATIONS] || { byId: {}, byCountry: {}, citiesByCountry: {}, tree: [] };

  if (isPrepare && locations) {
    Object.values(locations)
      .filter(x => !!x.city)
      .forEach(({ city, country, count }) => {
        stats.byId[city] = count;
        if (!stats.citiesByCountry[country]) {
          stats.citiesByCountry[country] = [];
          stats.tree.push(country);
        }

        !stats.citiesByCountry[country].includes(city) && stats.citiesByCountry[country].push(city);
      });
  } else {
    Object.keys(stats.byId).forEach(id => {
      stats.byId[id] = locations?.[id]?.count || 0;
    });
  }

  stats.byCountry = {};
  for (const k in stats.citiesByCountry) {
    stats.byCountry[k] = stats.citiesByCountry[k].reduce((acc, v) => acc + stats.byId[v], 0);
  }

  status[namespace] = { ...status[namespace], [FN_LOCATIONS]: stats };
};

const getStats = (state, ns, fn) => id => state[ns]?.[fn]?.byId[id] || 0;

const filtersAsideSlice = createSlice({
  name        : 'filters_aside',
  initialState: {},

  reducers: {
    fetchElasticStatsSuccess: onFetchElasticStatsSuccess,
    fetchElasticStatsFailure: {
      prepare: (namespace, err) => ({ payload: { namespace, err } }),
      // The namespace may have no state yet (the first stats request failed).
      reducer: (state, { payload: { namespace, err } }) => {
        state[namespace] = { ...state[namespace], wip: false, err };
      }
    },

    fetchStats       : {
      prepare: (namespace, request) => ({ payload: { namespace, request } }),
      reducer: (state, { payload: { namespace, request } }) => {
        const ns         = state[namespace] || {};
        ns.wip           = true;
        ns.err           = null;
        ns.request       = request;
        state[namespace] = ns;
      }
    },
    fetchStatsSuccess: onFetchStatsSuccess,
    fetchStatsFailure: {
      prepare: (namespace, err) => ({ payload: { namespace, err } }),
      reducer: (state, { payload: { namespace, err } }) => {
        state[namespace].wip     = false;
        state[namespace].err     = err;
        state[namespace].request = null;
      }
    },

    receiveLocationsStats : onReceiveLocationsStats,
    receiveSingleTypeStats: onReceiveSingleTypeStats,

    collectionsByCt: (state, action) => {
      if (!state[action.payload.namespace]) {
        state[action.payload.namespace] = { [FN_COLLECTION_MULTI]: { byId: {}, tree: [] } };
      } else if (!state[action.payload.namespace][FN_COLLECTION_MULTI]) {
        state[action.payload.namespace][FN_COLLECTION_MULTI] = { byId: {}, tree: [] };
      }
    },
  },

  selectors: {
    getTree         : (state, ns, fn) => state[ns]?.[fn]?.tree || [],
    getWipErr       : (state, ns) => ({ wip: state[ns]?.wip || false, err: state[ns]?.err || null }),
    isReady         : (state, ns) => !!state[ns]?.isReady,
    citiesByCountry : (state, ns) => id => state[ns]?.[FN_LOCATIONS]?.citiesByCountry[id] || [],
    countryStats    : (state, ns) => id => state[ns]?.[FN_LOCATIONS]?.byCountry?.[id] || 0,
    getMultipleStats: (state, ns, fn) => ids => {
      const func = getStats(state, ns, fn);
      return ids.map(id => func(id));
    },
    getStats
  }
});

export default filtersAsideSlice.reducer;

export const { actions } = filtersAsideSlice;

export const selectors = filtersAsideSlice.getSelectors();

/*
 * Thunks (what the filtersAside saga did): the counts shown next to each
 * filter value, for the namespace's current filters.
 */

const RESULT_NAME_BY_PARAM = {
  'tag': 'tags', 'source': 'sources', 'author': 'sources', 'content_type': 'content_types'
};
const defaultStatParams    = {
  with_sources           : true,
  with_tags              : true,
  with_collections       : false,
  with_languages         : true,
  with_content_types     : true,
  with_persons           : false,
  with_original_languages: false,
  with_media             : false,
  with_locations         : false,
  with_day_part          : false,
};

const setAllStatParamsFalse = params => {
  params.with_sources            = false;
  params.with_tags               = false;
  params.with_collections        = false;
  params.with_persons            = false;
  params.with_media              = false;
  params.with_original_languages = false;
  params.with_locations          = false;
  params.with_languages          = false;
  params.with_content_types      = false;
  params.with_day_part           = false;
  params.media_language && delete params.media_language;
  return params;
};

const checkIsLessonAsCollection = filters => !filters?.some(f => FN_SHOW_LESSON_AS_UNITS.includes(f.name) && !isEmpty(f.values));

const filtersOf = (getState, namespace) => filterSelectors.getFilters(getState().filters, namespace);

const languagesOf = getState => {
  const { settings } = getState();
  return {
    ui_language      : settingsSelectors.getUILang(settings),
    content_languages: settingsSelectors.getContentLanguages(settings)
  };
};

// Requests.get hands back an error answer too, and undefined when there was no answer at all (a
// network error). Neither has counts: every filter value would show 0 and be disabled. Throw
// instead, so the counts on the page stay. null stands for a request that was not made.
const assertAnswered = responses => {
  const failed = responses.findIndex(r => r === undefined || r?.status >= 400);
  if (failed === -1) {
    return;
  }

  const { status } = responses[failed] ?? {};
  throw new Error(status ? `Request failed with status code ${status}` : 'Request got no answer');
};

/*
 * Languages stats of units are slow, so they come after the rest.
 * dataL: the labels languages, when labels were counted.
 */
const loadLanguageStats = async (dispatch, params, namespace, dataL = {}, isPrepare, countCU, countC) => {
  setAllStatParamsFalse(params);
  params.with_languages = true;
  try {
    const [resCU, resC] = await Promise.all([
      countCU ? Api.unitsStats(params) : null,
      countC ? Api.collectionsStats({ ...params, id: params.collection }) : null
    ]);
    !isPrepare && assertAnswered([resCU, resC]);

    const dataCU = countCU ? resCU.data.languages : undefined;
    const dataC  = countC ? resC.data.languages : undefined;

    dispatch(actions.receiveSingleTypeStats({ dataCU, dataC, dataL, namespace, isPrepare, fn: FN_LANGUAGES }));
  } catch (err) {
    dispatch(actions.fetchStatsFailure(namespace, err));
  }
};

/**
 * Counts of units (and collections, labels with countC, countL) by filter
 * value. params: the page's base params (a topic, a content type...).
 * isPrepare: counts without the current filters, to build the filter lists.
 * The counts for the current filters are not asked again when the latest
 * request was the same: no filter selected, right after isPrepare.
 * A failed answer keeps the counts there are; isPrepare has none yet, so it
 * builds the lists from the answers that did come.
 */
export const loadStats = (namespace, params, options = {}) => async (dispatch, getState) => {
  const { isPrepare }                   = options;
  let { countC = false, countL = false } = options;

  let filterParams       = {};
  let lessonAsCollection = false;

  const filters = filtersOf(getState, namespace);
  if (!isPrepare) {
    filterParams = filtersTransformer.toApiParams(filters) || {};
  }

  if (namespace === PAGE_NS_LESSONS) {
    lessonAsCollection        = checkIsLessonAsCollection(filters);
    filterParams.content_type = [...params.content_type, ...CT_LESSONS];
  }

  // Filtered by a base param too (a topic filter on the topic page).
  let isFilteredByBase = false;
  Object.keys(params).forEach(p => {
    if (filterParams[p]) {
      filterParams[p]  = filterParams[p].filter(x => params[p] !== x);
      isFilteredByBase = filterParams[p].length > 0;
    } else {
      filterParams[p] = params[p];
    }
  });

  filterParams  = { ...defaultStatParams, ...filterParams, for_filter: true };
  const countCU = !filterParams.location;
  countC        = countC && !filterParams.person;
  countL        = countL && !filterParams.person;

  const request = JSON.stringify([filterParams, countC, countL, lessonAsCollection]);
  if (!isPrepare && getState().filtersAside[namespace]?.request === request) {
    return;
  }

  dispatch(actions.fetchStats(namespace, request));

  try {
    const requests = [];
    countCU && requests.push(Api.unitsStats({ ...filterParams, with_languages: false }));
    countC && requests.push(Api.collectionsStats({ id: filterParams.collection, ...filterParams, with_languages: false }));
    countL && requests.push(Api.labelsStats(filterParams));

    if (isFilteredByBase) {
      const paramsPart = { ...filterParams, ...params, with_languages: false };
      countCU && requests.push(Api.unitsStats(paramsPart));
      countC && requests.push(Api.collectionsStats(paramsPart));
      countL && requests.push(Api.labelsStats(paramsPart));
    }

    const responses = await Promise.all(requests);
    !isPrepare && assertAnswered(responses);

    const dataCU                            = countCU ? responses.shift()?.data : {};
    const { data: { locations, ...dataC } } = countC ? responses.shift() : { data: {} };
    const dataL                             = countL ? responses.shift()?.data : {};

    if (isFilteredByBase) {
      const dataCUPart                            = countCU ? responses.shift()?.data : {};
      // eslint-disable-next-line no-unused-vars
      const { data: { locations: _locations, ...dataCPart } } = countC ? responses.shift() : { data: {} };
      const dataLPart                             = countL ? responses.shift()?.data : {};

      uniq(Object.keys(params).map(x => RESULT_NAME_BY_PARAM[x])).forEach(n => {
        dataCU[n] = dataCUPart[n];
        dataC[n]  = dataCPart[n];
        dataL[n]  = dataLPart[n];
      });
    }

    if (lessonAsCollection) {
      dataCU['day_part'] = {};
    } else if (namespace === PAGE_NS_LESSONS) {
      dataC['day_part'] = {};
    }

    dispatch(actions.receiveLocationsStats({ locations, namespace, isPrepare }));
    dispatch(actions.fetchStatsSuccess({ dataCU, dataC, dataL, namespace, isPrepare }));

    if (filterParams.with_languages) {
      await loadLanguageStats(dispatch, { ...filterParams }, namespace, dataL.languages, isPrepare, countCU, countC);
    }
  } catch (err) {
    dispatch(actions.fetchStatsFailure(namespace, err));
  }
};

// The latest search stats request wins: an earlier answer that comes later is dropped.
let lastElastic = 0;

/** Search stats for a query and the url's filter params (as the hits). */
export const loadElasticStats = (namespace, query = '', filterParams = '') => async (dispatch, getState) => {
  const mine = ++lastElastic;
  const q    = query.trim() ? `${query.trim()}${filterParams}` : filterParams;

  try {
    const response = await Api.elasticStats({ q, ...languagesOf(getState) });
    assertAnswered([response]);
    const { data } = response;
    mine === lastElastic && dispatch(actions.fetchElasticStatsSuccess({ data, namespace: 'search' }));
  } catch (err) {
    mine === lastElastic && dispatch(actions.fetchElasticStatsFailure('search', err));
  }
};

/** The collections of a content type, and their unit counts for the current filters. */
export const loadCollectionsByCt = ({ namespace, content_type }) => async (dispatch, getState) => {
  dispatch(actions.collectionsByCt({ namespace, content_type }));
  try {
    const { data: { collections } } = await Api.collections({
      namespace,
      content_type,
      ...languagesOf(getState),
      page_size: 1000
    });
    dispatch(mdbActions.receiveCollections(collections));
    dispatch(mdbActions.receiveCollectionsByCt({ collections, content_type }));

    const params            = setAllStatParamsFalse(filtersTransformer.toApiParams(filtersOf(getState, namespace)) || {});
    params.with_collections = true;
    params.collection       = collections.map(x => x.id);
    const { data }          = await Api.unitsStats(params);
    dispatch(actions.receiveSingleTypeStats({ dataCU: data.collections, namespace, isPrepare: true, fn: FN_COLLECTION_MULTI }));
  } catch (err) {
    logger.error(NAMESPACE, err);
  }
};

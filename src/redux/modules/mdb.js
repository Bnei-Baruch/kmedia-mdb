import groupBy from 'lodash/groupBy';
import mapValues from 'lodash/mapValues';
import minBy from 'lodash/minBy';
import { createSlice, nanoid } from '@reduxjs/toolkit';

import Api from '../../helpers/Api';
import logger from '../../logger/logger.js';
import MediaHelper from '../../helpers/media';
import { CT_DAILY_LESSON, CT_SPECIAL_LESSON, MY_NAMESPACE_HISTORY } from '../../helpers/consts';
import { actions as settingsActions, selectors as settingsSelectors } from './settings';
import { selectors as authSelectors } from './auth';
import { actions as publicationsActions } from './publications';
import { actions as sourcesActions } from './sources';
import { actions as tagsActions } from './tags';
import { loadMy } from './my';
import { actions as ssrActions } from './ssr';
import { isEmpty } from '../../helpers/utils';
// Import the endpoint modules themselves: matching on the shared api's
// endpoints only worked if something else had injected them first.
import { simpleModeApi } from '../api/simpleMode';
import { change } from '../api/personalApi';
import { musicApi } from '../api/music';
import { backendApi } from '../api/backendApi';

const NAMESPACE = 'mdb';

const freshStore = () => ({
  cById       : {},
  cByCt       : {},
  cuById      : {},
  labelById   : {},
  cWindow     : {},
  countCU     : {},
  labelsByCU  : {},
  personById  : {},
  datepickerCO: null,
  // RTK requests (requestId) that finished since mdb was last wiped; see api/mdbCache.js.
  loadedSinceWipe: {},
  // Counts wipes, so a query can tell one happened while it was loading.
  wipes          : 0,
  wip         : {
    units       : {},
    collections : {},
    cWindow     : {},
    datepickerCO: false,
    lastLesson  : false,
    sqData      : false,
    countCU     : false
  },
  errors      : {
    units       : {},
    collections : {},
    cWindow     : {},
    datepickerCO: null,
    lastLesson  : null,
    sqData      : null,
    countCU     : null
  },
  fetched     : {
    units      : {},
    collections: {}
  }
});

// We remove old wmv and flv files which have been converted to mp4
const stripOldFiles = unit => {
  const { files } = unit;

  // no files in unit
  if (!Array.isArray(files)) {
    return unit;
  }

  // no old files in unit
  if (!files.some(x => MediaHelper.IsWmv(x) || MediaHelper.IsFlv(x))) {
    return unit;
  }

  // group by language and type
  const sMap = groupBy(files, x => `${x.language}_${x.type}`.toLowerCase());

  // filter old files which have been converted
  const nFiles = Object.values(sMap).reduce((acc, val) => {
    // not interesting - only video files have been converted.
    if (val.length < 2 || !MediaHelper.IsVideo(val[0])) {
      return acc.concat(val);
    }

    // find mp4 file if present
    const mp4Files = val.filter(MediaHelper.IsMp4);
    if (mp4Files.length > 0) {
      return acc.concat(mp4Files); // we have some, take only them
    }

    return acc.concat(val);
  }, []).map(f => f.duration ? f : { ...f, duration: unit.duration });

  return { ...unit, files: nFiles };
};

const normalizeLinkedUnits = (linkedUnits, type, parentId, state) => {
  const typeKey       = type === 'derived_units' ? 'sduIDs' : 'dduIDs';
  const updatedCuById = { ...state.cuById };
  const ids           = Object.entries(linkedUnits).reduce((acc, val) => {
    const [k, v]          = val;
    const [cuID, relName] = k.split('____');

    // make a copy of linked unit and set parent unit as relation name
    const updatedLU     = { ...v, ...state.cuById[v.id] };
    updatedLU[typeKey]  = { ...updatedLU[typeKey], [parentId]: relName };
    updatedCuById[v.id] = stripOldFiles(updatedLU);

    acc[k] = cuID;
    return acc;
  }, {});

  return { ids, updatedCuById };
};

const onReceiveCollections = (state, items = []) => {
  if (items.length === 0) {
    return;
  }

  const cById = { ...state.cById };
  let cuById  = { ...state.cuById };

  items.forEach(x => {
    // make a copy of incoming data since we're about to mutate it
    const y = { ...x };

    // normalize content units
    if (y.content_units) {

      y.ccuNames = y.ccuNames || {};
      y.cuIDs    = y.content_units.filter(cu => !!cu).map(cu => {
        const ccuName     = cu.name_in_collection;
        y.ccuNames[cu.id] = ccuName;

        // make a copy of content unit and set this collection ccuName
        const updatedCU = { ...cu, ...state.cuById[cu.id] };
        updatedCU.cIDs  = { ...updatedCU.cIDs, [`${y.id}____${ccuName || ''}`]: y.id };

        // normalize derived content units
        if (cu.derived_units) {
          const { ids, updatedCuById } = normalizeLinkedUnits(cu.derived_units, 'derived_units', cu.id, state);
          updatedCU.dduIDs             = ids;
          cuById                       = { ...cuById, ...updatedCuById };
          delete updatedCU.derived_units;
        }

        // normalize source content units
        if (cu.source_units) {
          const { ids, updatedCuById } = normalizeLinkedUnits(cu.source_units, 'source_units', cu.id, state);
          updatedCU.sduIDs             = ids;
          cuById                       = { ...cuById, ...updatedCuById };
          delete updatedCU.source_units;
        }

        // we delete its name_in_collection
        // as it might be overridden by successive calls from different collections
        delete updatedCU.name_in_collection;

        cuById[cu.id] = stripOldFiles(updatedCU);

        return cu.id;
      });
      delete y.content_units;
    }

    // update collection in store
    cById[y.id] = { ...state.cById[y.id], ...y };
  });

  state.cById  = cById;
  state.cuById = cuById;
};

const onReceiveContentUnits = (state, items = []) => {
  if (items.length === 0) {
    return;
  }

  const cById = { ...state.cById };
  let cuById  = { ...state.cuById };
  items.forEach(x => {
    // make a copy of incoming data since we're about to mutate it
    const y = { ...x };

    // normalize collections
    if (y.collections) {
      y.cIDs = Object.entries(y.collections).reduce((acc, val) => {
        const [k, v]         = val;
        const [cID, ccuName] = k.split('____');

        // make a copy of collection and set this unit ccuName
        const updatedC = { ...v, ...cById[v.id] };
        if (updatedC.cuIDs) {
          if (updatedC.cuIDs.findIndex(z => z === y.id) === -1) {
            updatedC.cuIDs = [...updatedC.cuIDs, y.id];
          }
        } else {
          updatedC.cuIDs = [y.id];
        }

        updatedC.ccuNames = { ...updatedC.ccuNames, [y.id]: ccuName };
        cById[v.id]       = updatedC;

        acc[k] = cID;
        return acc;
      }, {});
      delete y.collections;
    }

    // normalize derived content units
    if (y.derived_units) {
      const { ids, updatedCuById } = normalizeLinkedUnits(y.derived_units, 'derived_units', y.id, state);
      y.dduIDs                     = ids;
      cuById                       = { ...cuById, ...updatedCuById };
      delete y.derived_units;
    }

    // normalize source content units
    if (y.source_units) {
      const { ids, updatedCuById } = normalizeLinkedUnits(y.source_units, 'source_units', y.id, state);
      y.sduIDs                     = ids;
      cuById                       = { ...cuById, ...updatedCuById };
      delete y.source_units;
    }

    cuById[y.id] = stripOldFiles({ ...state.cuById[y.id], ...y });
  });

  state.cById  = cById;
  state.cuById = cuById;
};

const onReceiveLabels = (state, action) => {
  const labels = action.payload;
  if (isEmpty(labels)) {
    return;
  }

  const labelsByCU = { ...state.labelsByCU };
  const labelById  = { ...state.labelById };
  for (const i in labels) {
    const { content_unit, id } = labels[i];

    labelById[id] = labels[i];
    if (!labelsByCU[content_unit]?.includes(id)) {
      labelsByCU[content_unit] = [...(labelsByCU[content_unit] || []), id];
    }
  }

  state.labelsByCU = labelsByCU;
  state.labelById  = labelById;
};

const onReceivePersons = (state, action) => {
  if (action.payload === 0) {
    return;
  }

  state.personById = action.payload.reduce((acc, { id, name }) => {
    if (id) {
      acc[id] = { id, name };
    }

    return acc;
  }, {});
};

const onFetchWindow = (state, action) => {
  const { id, data } = action.payload;

  state.cWindow = {
    id,
    data: (data.collections || []).map(x => x.id)
  };
};

const onSSRPrepare = state => {
  state.wip                = freshStore().wip;
  state.errors.units       = mapValues(state.errors.units, x => (x ? x.toString() : x));
  state.errors.collections = mapValues(state.errors.collections, x => (x ? x.toString() : x));
  state.errors.lastLesson  = state.errors.lastLesson ? state.errors.lastLesson.toString() : state.errors.lastLesson;
};

const onCountCU = (state, action) => {
  state.countCU[action.payload.namespace] ||= {};
  state.countCU[action.payload.namespace].wip = true;
};

const onCountCUSuccess = (state, action) => {
  state.wip.countCU    = false;
  state.errors.countCU = null;

  state.countCU[action.payload.namespace] = action.payload.total;
};

const getCollectionById = (state, id) => state.cById[id];

const getErrors = state => state.errors;

const getWip = state => state.wip;

const getDenormCollection = (state, id) => {
  let c = state.cById[id];
  if (c && Array.isArray(c.cuIDs)) {
    // make a fresh copy, so we won't mess up normalized storage
    c = { ...c };

    c.content_units = c.cuIDs.map(x => state.cuById[x]).filter(x => !!x);
  }

  return c;
};

const denormalizeObject = (byID, obj) => (
  Object.entries(obj || {}).reduce((acc, val) => {
    const [k, v] = val;
    const c      = byID[v];
    if (c) {
      acc[k] = c;
    }

    return acc;
  }, {})
);

const getDenormContentUnit = (state, id) => {
  let cu = state.cuById[id];

  if (cu) {
    // make a fresh copy, so we won't mess up normalized storage
    cu = { ...cu };

    // denormalize collections
    cu.collections = denormalizeObject(state.cById, cu.cIDs);

    // denormalize derived units
    cu.derived_units = denormalizeObject(state.cuById, cu.dduIDs);

    // denormalize source units
    cu.source_units = denormalizeObject(state.cuById, cu.sduIDs);
  }

  return cu;
};

const getDenormCollectionWUnits = (state, id) => {
  let c = state.cById[id];
  if (c && Array.isArray(c.cuIDs)) {
    // make a fresh copy, so we won't mess up normalized storage
    c = { ...c };

    c.content_units = c.cuIDs.map(x => getDenormContentUnit(state, x)).filter(x => !!x);
  }

  return c;
};

const mdbSlice = createSlice({
  name        : 'mdb',
  initialState: freshStore(),

  reducers     : {
    fetchUnit       : (state, action) => {
      state.wip.units ||= {};
      state.wip.units[action.payload] = true;
    },
    // Same wip flag as fetchUnit, for mdbApi.unit, which fetches itself.
    unitRequested   : (state, action) => {
      state.wip.units ||= {};
      state.wip.units[action.payload] = true;
    },
    fetchUnitSuccess: (state, action) => {
      onReceiveContentUnits(state, [action.payload.data]);
      state.wip.units[action.payload.id]     = false;
      state.errors.units[action.payload.id]  = null;
      state.fetched.units[action.payload.id] = true;
    },
    fetchUnitFailure: (state, action) => {
      state.wip.units[action.payload.id]    = false;
      state.errors.units[action.payload.id] = action.payload.err;
    },

    fetchUnitsByIDs       : (state, action) => {
      const units     = action.payload.id?.reduce((acc, id) => ({ ...acc, [id]: true }), {});
      state.wip.units = { ...state.wip.units, ...units };
    },
    // id: the requested ids. One the answer leaves out (hidden, deleted) stops
    // loading too, so loading it alone (loadUnit) still runs.
    fetchUnitsByIDsSuccess: (state, action) => {
      const data      = action.payload.data || [];
      const requested = action.payload.id || [];
      onReceiveContentUnits(state, data);
      const units        = data.reduce((acc, { id }) => ({
        wip   : { ...acc.wip, [id]: false },
        errors: { ...acc.errors, [id]: null }
      }), { wip: Object.fromEntries(requested.map(id => [id, false])), errors: {} });
      state.wip.units    = { ...state.wip.units, ...units.wip };
      state.errors.units = { ...state.errors.units, ...units.errors };
    },
    fetchUnitsByIDsFailure: (state, action) => {
      const units        = action.payload.id?.reduce((acc, id) => ({
        wip   : { ...acc.wip, [id]: false },
        errors: { ...acc.errors, [id]: action.payload.err }
      }), { wip: {}, errors: {} });
      state.wip.units    = { ...state.wip.units, ...units.wip };
      state.errors.units = { ...state.errors.units, ...units.errors };
    },

    fetchCollection             : (state, action) => {
      state.collections ||= {};
      state.collections[action.payload] = true;
    },
    fetchCollectionSuccess      : (state, action) => {
      onReceiveCollections(state, [action.payload.data]);
      state.wip.collections[action.payload.id]     = false;
      state.errors.collections[action.payload.id]  = null;
      state.fetched.collections[action.payload.id] = true;
    },
    fetchCollectionFailure      : (state, action) => {
      state.wip.collections[action.payload.id]    = false;
      state.errors.collections[action.payload.id] = action.payload.err;
    },
    fetchCollectionsByIDsFailure: (state, action) => {
      const collections        = action.payload.id?.reduce((acc, id) => ({
        wip   : { ...acc.wip, [id]: false },
        errors: { ...acc.errors, [id]: action.payload.err }
      }), { wip: {}, errors: {} });
      state.wip.collections    = { ...state.wip.collections, ...collections.wip };
      state.errors.collections = { ...state.errors.collections, ...collections.errors };
    },

    fetchLatestLesson       : state => void (state.wip.lastLesson = true),
    fetchLatestLessonSuccess: (state, { payload: { data } }) => {
      onReceiveCollections(state, [data]);
      state.lastLessonId                 = data.id;
      state.wip.lastLesson               = false;
      state.errors.lastLesson            = null;
      state.wip.collections[data.id]     = false;
      state.errors.collections[data.id]  = null;
      state.fetched.collections[data.id] = true;
    },
    fetchLatestLessonFailure: (state, action) => {
      state.wip.lastLesson    = false;
      state.errors.lastLesson = action.payload.err;
    },

    fetchWindow       : (state, action) => {
      state.wip.cWindow ||= {};
      state.wip.cWindow[action.payload.id] = true;
    },
    fetchWindowSuccess: (state, action) => {
      onReceiveCollections(state, action.payload.data?.collections);
      onFetchWindow(state, action);
      state.wip.cWindow[action.payload.id]    = false;
      state.errors.cWindow[action.payload.id] = null;
    },
    fetchWindowFailure: (state, action) => {
      state.wip.cWindow    = false;
      state.errors.cWindow = action.payload.err;
    },

    fetchDatepickerCO       : state => void (state.wip.datepickerCO = true),
    fetchDatepickerCOSuccess: (state, { payload: { data: { collections } } }) => {
      onReceiveCollections(state, collections);
      state.datepickerCO        = minBy(collections, a => a.number)?.id;
      state.wip.datepickerCO    = false;
      state.errors.datepickerCO = null;
    },
    fetchDatepickerCOFailure: (state, action) => {
      state.datepickerCO        = null;
      state.wip.datepickerCO    = false;
      state.errors.datepickerCO = action.payload.err;
    },
    nullDatepickerCO        : state => void (state.datepickerCO = null),

    // requestId: the latest sqdata request; an older one's answer is dropped.
    fetchSQData       : {
      prepare: () => ({ payload: { requestId: nanoid() } }),
      reducer: (state, { payload }) => {
        state.wip.sqData      = true;
        state.sqDataRequestId = payload.requestId;
      }
    },
    fetchSQDataSuccess: state => {
      state.wip.sqData    = false;
      state.errors.sqData = null;
    },
    fetchSQDataFailure: {
      prepare: (id, err) => ({ payload: { id, err } }),
      reducer: (state, action) => {
        const { payload = { id: 0 } }  = action;
        state.wip.units[payload.id]    = false;
        state.errors.units[payload.id] = payload.err;
      }
    },

    countCU       : {
      prepare: (type, { namespace, params }) => ({ payload: { namespace, params } }),
      reducer: onCountCU
    },
    countCUSuccess: onCountCUSuccess,
    countCUFailure: (state, action) => {
      state.wip.countCU    = false;
      state.errors.countCU = action.payload.err;
    },

    receiveCollections    : (state, action) => onReceiveCollections(state, action.payload),
    receiveCollectionsByCt: (state, action) => {
      state.cByCt[action.payload.content_type] = action.payload.collections.map(x => x.id);
    },
    receiveContentUnits   : (state, action) => onReceiveContentUnits(state, action.payload),

    receivePersons: onReceivePersons,

    receiveLabels: onReceiveLabels,
  },
  extraReducers: builder => {
    builder
      .addCase(ssrActions.prepare, onSSRPrepare)
      // An sqdata request in flight still lands: a content languages change
      // starts no new one (only a UI or url language change does).
      .addCase(settingsActions.setContentLanguages, state => {
        const fresh = freshStore();
        return {
          ...fresh,
          wip            : { ...fresh.wip, sqData: state.wip.sqData },
          sqDataRequestId: state.sqDataRequestId,
          wipes          : (state.wipes || 0) + 1
        };
      })
      .addMatcher(
        simpleModeApi.endpoints.simpleMode.matchFulfilled,
        (state, { payload }) => {
          const { lessons, others } = payload;
          onReceiveCollections(state, lessons);
          onReceiveContentUnits(state, others);
        }
      )
      .addMatcher(
        action => action.type === `${backendApi.reducerPath}/executeQuery/fulfilled`,
        (state, { meta }) => void (state.loadedSinceWipe[meta.requestId] = true)
      )
      .addMatcher(
        musicApi.endpoints.music.matchFulfilled,
        (state, { payload }) => {
          // The endpoint returns the /collections response as is.
          onReceiveCollections(state, payload.collections);
        }
      );
  },

  selectors: {
    getCollectionById,
    getWip,
    getErrors,
    nestedGetCollectionById     : state => id => getCollectionById(state, id),
    getUnitById                 : (state, id) => state.cuById[id],
    getLastLessonId             : state => state.lastLessonId,
    getFullUnitFetched          : state => state.fetched.units,
    getFullCollectionFetched    : state => state.fetched.collections,
    getCollections              : state => state.items,
    getWindow                   : state => state.cWindow,
    getDatepickerCO             : state => state.datepickerCO,
    getSQDataWipErr             : state => !(getWip(state).sqData || getErrors(state).sqData),
    getDenormLabel              : state => id => state.labelById[id],
    getCountCu                  : (state, namespace) => state.countCU[namespace],
    skipFetchedCO               : (state, ids) => ids.filter(id => !getDenormCollection(state, id)),
    getLabelsByCU               : (state, id) => state.labelsByCU[id],
    getPersonById               : state => id => state.personById[id],
    getLabelById                : state => state.labelById,
    skipFetchedCU               : (state, ids, with_files) => ids.filter(id => {
      const cu = getDenormContentUnit(state, id);
      if (!with_files) return !cu;
      return !cu?.files?.length;
    }),
    getDenormContentUnit,
    getDenormCollection,
    nestedGetDenormCollection   : state => id => getDenormCollection(state, id),
    getDenormCollectionWUnits,
    nestedGetDenormContentUnit  : state => id => getDenormContentUnit(state, id),
    nestedDenormCollectionWUnits: state => id => getDenormCollectionWUnits(state, id),
    getCollectionIdsByCt        : (state, ct) => state.cByCt[ct] ?? []
  }
});

export default mdbSlice.reducer;

export const { actions } = mdbSlice;

export const selectors = mdbSlice.getSelectors();

/*
 * Thunks (what the mdb saga did). Each dispatches the start action (wip
 * flags), then the success or failure one, and resolves when its result is
 * in the store, so SSR loaders and the playlist thunks can wait for it.
 */

const languagesOf = getState => {
  const { settings } = getState();
  return {
    ui_language      : settingsSelectors.getUILang(settings),
    content_languages: settingsSelectors.getContentLanguages(settings)
  };
};

// Requests.get hands back an error response instead of rejecting.
const dataOf = res => {
  if (!res) {
    throw new Error('no response');
  }

  if (res.status >= 400) {
    const err   = new Error(`${res.status} ${res.statusText}`);
    err.isHttp  = true;
    throw err;
  }

  return res.data;
};

// HTTP failures keep the "status text" string, as before; others the error.
const errOf = err => (err.isHttp ? err.message : err);

export const loadUnit = id => async (dispatch, getState) => {
  dispatch(actions.fetchUnit(id));
  try {
    const data = dataOf(await Api.unit({ id, ...languagesOf(getState), with_derivations: true }));
    dispatch(actions.fetchUnitSuccess({ id, data }));
  } catch (err) {
    dispatch(actions.fetchUnitFailure({ id, err: errOf(err) }));
  }
};

// payload: { id: [unit ids], ...more units params }
export const loadUnitsByIDs = payload => async (dispatch, getState) => {
  const { id } = payload;
  dispatch(actions.fetchUnitsByIDs(payload));
  try {
    const data = dataOf(await Api.units({ ...payload, ...languagesOf(getState), page_size: id.length }));
    dispatch(actions.fetchUnitsByIDsSuccess({ id, data: data.content_units }));
  } catch (err) {
    dispatch(actions.fetchUnitsByIDsFailure({ id, err: errOf(err) }));
  }
};

export const loadCollection = id => async (dispatch, getState) => {
  dispatch(actions.fetchCollection(id));
  try {
    const data = dataOf(await Api.collection({ id, ...languagesOf(getState) }));
    dispatch(actions.fetchCollectionSuccess({ id, data }));
  } catch (err) {
    dispatch(actions.fetchCollectionFailure({ id, err: errOf(err) }));
  }
};

const lessonsArgs = (getState, params) => ({
  ...params,
  ...languagesOf(getState),
  content_type: [CT_DAILY_LESSON, CT_SPECIAL_LESSON],
  with_units  : true
});

// Daily lessons between dates, for the lesson playlist: { id, start_date, end_date }.
export const loadWindow = ({ id, ...params }) => async (dispatch, getState) => {
  dispatch(actions.fetchWindow({ id, ...params }));
  try {
    const data = dataOf(await Api.collections(lessonsArgs(getState, params)));
    dispatch(actions.fetchWindowSuccess({ id, data }));
  } catch (err) {
    dispatch(actions.fetchWindowFailure({ id, err: errOf(err) }));
  }
};

// The lesson of a date picked in the lesson playlist.
export const loadDatepickerCO = params => async (dispatch, getState) => {
  dispatch(actions.fetchDatepickerCO(params));
  try {
    const data = dataOf(await Api.collections(lessonsArgs(getState, params)));
    dispatch(actions.fetchDatepickerCOSuccess({ data }));
  } catch (err) {
    dispatch(actions.fetchDatepickerCOFailure(errOf(err)));
  }
};

// The latest daily lesson, and which of its parts the user watched.
export const loadLatestLesson = () => async (dispatch, getState) => {
  dispatch(actions.fetchLatestLesson());
  try {
    const data    = dataOf(await Api.latestLesson(languagesOf(getState)));
    const cu_uids = data.content_units.map(cu => cu.id);
    await dispatch(loadMy(MY_NAMESPACE_HISTORY, { cu_uids, page_size: cu_uids.length }));
    dispatch(actions.fetchLatestLessonSuccess({ id: cu_uids, data }));
  } catch (err) {
    dispatch(actions.fetchLatestLessonFailure(errOf(err)));
  }
};

/**
 * Sources, tags, publishers and persons in the current languages. A newer
 * request (the settings listener starts one on a language change) wins: an
 * older one's answer is dropped, as takeLatest did. The latest request is
 * kept in the store, so concurrent server renders don't share it.
 */
export const loadSQData = () => async (dispatch, getState) => {
  const { payload: { requestId } } = dispatch(actions.fetchSQData());
  const languages                  = languagesOf(getState);
  const latest                     = () => getState().mdb.sqDataRequestId === requestId;

  try {
    const data = dataOf(await Api.sqdata(languages));
    if (!latest()) return;

    dispatch(sourcesActions.receiveSources({ sources: data.sources, uiLang: languages.ui_language }));
    dispatch(tagsActions.receiveTags(data.tags));
    dispatch(publicationsActions.receivePublishers(data.publishers));
    dispatch(actions.receivePersons(data.persons));
    dispatch(actions.fetchSQDataSuccess());
  } catch (err) {
    latest() && dispatch(actions.fetchSQDataFailure(errOf(err)));
  }
};

// Labels (by content unit, language...).
export const loadLabels = params => async (dispatch, getState) => {
  try {
    const data = dataOf(await Api.labels({ ...params, ...languagesOf(getState) }));
    dispatch(actions.receiveLabels(data.labels));
  } catch (err) {
    logger.error(NAMESPACE, 'fetchLabels errors', err);
  }
};

// A new label in mdb (needs the user's token), then the unit's labels again.
export const addLabel = params => async (dispatch, getState) => {
  try {
    const token = authSelectors.getToken(getState().auth);
    if (!token) {
      throw new Error('token is required');
    }

    await change(dispatch, 'createLabel', params);
    await dispatch(loadLabels({ content_unit: params.content_unit, language: settingsSelectors.getUILang(getState().settings) }));
  } catch (err) {
    logger.error(NAMESPACE, err);
  }
};

import { createSlice } from '@reduxjs/toolkit';
import mapValues from 'lodash/mapValues';

import Api from '../../helpers/Api';
import logger from '../../logger/logger.js';
import { DEFAULT_CONTENT_LANGUAGE } from '../../helpers/consts';
import { actions as ssrActions } from './ssr';
import { selectors as settingsSelectors } from './settings';

const NAMESPACE = 'assets';

const initialState = {
  zipIndexById   : {},
  doc2htmlById   : {},
  sourceIndexById: {},
  asset          : {
    data: null,
    wip : false,
    err : null
  },
  person         : {
    data: null,
    wip : false,
    err : null
  },
  about          : {
    data: null,
    wip : false,
    err : null
  },
  timeCode       : {},
  mergedStatus   : {}
};

const buildKey = (uid, lang) => `${uid}_${lang}`;

const prepare = (type, payload) => {
  const key = getActionKey(type);
  return { payload, key };
};

const onFetchById = (state, action) => {
  const { payload, type } = action;
  const key               = getActionKey(type);
  state[key][payload] ||= {};
  state[key][payload].wip = true;
};

const onFetchByIdSuccess = (state, action) => {
  const { payload, type } = action;
  const { id, data }      = payload;
  const key               = getActionKey(type);
  state[key][id] ||= {};
  state[key][id].data     = data;
  state[key][id].wip      = false;
};

const onFetchByIdFailure = (state, action) => {
  const { payload, type } = action;
  const { id, err }       = payload;
  const key               = getActionKey(type);
  state[key][id] ||= {};
  state[key][id].err      = err;
  state[key][id].wip      = false;
};

const onFetchList = (state, action) => {
  const { payload, type } = action;
  payload.forEach(p => onFetchById(state, {
    type,
    payload: p
  }));
};

const onFetchListSuccess = (state, action) => {
  const { payload, type } = action;
  (payload?.data || []).forEach(p => onFetchByIdSuccess(state, {
    type,
    payload: { id: p.uid, data: p }
  }));
};

const onFetchListFailure = (state, action) => {
  const { payload, type } = action;
  payload.forEach(p => onFetchByIdFailure(state, {
    type,
    payload: { id: p.uid, err: p.err }
  }));
};

const onSSRPrepare = state => {
  state.zipIndexById    = mapValues(state.zipIndexById, x => ({ ...x, err: x.err ? x.err.toString() : x.err }));
  state.doc2htmlById    = mapValues(state.doc2htmlById, x => ({ ...x, err: x.err ? x.err.toString() : x.err }));
  state.sourceIndexById = mapValues(state.sourceIndexById, x => ({ ...x, err: x.err ? x.err.toString() : x.err }));
  state.asset.err       = state.asset.err ? state.asset.err.toString() : state.asset.err;
  state.person.err      = state.person.err ? state.person.err.toString() : state.person.err;
  state.about.err       = state.about.err ? state.about.err.toString() : state.about.err;
};

const assetsSlice = createSlice({
  name: 'assets',
  initialState,

  reducers     : {
    unzip       : (state, action) => onFetchById(state, action),
    unzipSuccess: {
      prepare,
      reducer: (state, action) => onFetchByIdSuccess(state, action)
    },
    unzipFailure: {
      prepare,
      reducer: (state, action) => onFetchByIdFailure(state, action)
    },

    unzipList       : (state, action) => onFetchList(state, action),
    unzipListSuccess: {
      prepare,
      reducer: (state, action) => onFetchListSuccess(state, action)
    },
    unzipListFailure: {
      prepare,
      reducer: (state, action) => onFetchListFailure(state, action)
    },

    doc2html       : (state, action) => onFetchById(state, action),
    doc2htmlSuccess: {
      prepare,
      reducer: (state, action) => onFetchByIdSuccess(state, action)
    },
    doc2htmlFailure: {
      prepare,
      reducer: (state, action) => onFetchByIdFailure(state, action)
    },

    sourceIndex       : (state, action) => onFetchById(state, action),
    sourceIndexSuccess: {
      prepare,
      reducer: (state, action) => onFetchByIdSuccess(state, action)
    },
    sourceIndexFailure: {
      prepare,
      reducer: (state, action) => onFetchByIdFailure(state, action)
    },

    fetchAsset       : state => void (state.asset.wip = true),
    fetchAssetSuccess: (state, action) => {
      state.asset.data = action.payload;
      state.asset.wip  = false;
      state.asset.err  = null;
    },
    fetchAssetFailure: (state, action) => {
      state.asset.wip = false;
      state.asset.err = action.payload;
    },

    fetchPerson           : state => void (state.person.wip = true),
    fetchPersonSuccess    : (state, action) => {
      state.person.data = action.payload;
      state.person.wip  = false;
      state.person.err  = null;
    },
    fetchPersonFailure    : (state, action) => {
      state.person.wip = false;
      state.person.err = action.payload;
    },
    fetchAbout            : state => void (state.about.wip = true),
    fetchAboutSuccess     : (state, action) => {
      state.about.data = action.payload;
      state.about.wip  = false;
      state.about.err  = null;
    },
    fetchAboutFailure     : (state, action) => {
      state.about.wip = false;
      state.about.err = action.payload;
    },
    fetchTimeCode         : {
      prepare: (uid, language) => ({ payload: { uid, language } }),
      reducer: void (state => state.timeCode = {})
    },
    fetchTimeCodeSuccess  : (state, { payload }) => {
      state.timeCode = {};
      for (const idx in payload) {
        const { index, timeCode: tc } = payload[idx];
        state.timeCode[index]         = tc;
      }
    },
    mergeKiteiMakor       : (state, { payload }) => {
      const { id, language }                     = payload;
      state.mergedStatus[buildKey(id, language)] = 'wip';
    },
    mergeKiteiMakorSuccess: (state, { payload }) => {
      const { id, language, status = 'ok' }      = payload;
      state.mergedStatus[buildKey(id, language)] = status;
    },
    mergeKiteiMakorFailure: (state, { payload }) => {
      const { id, language, status = 'none' }    = payload;
      state.mergedStatus[buildKey(id, language)] = status;
    }
  },
  extraReducers: builder => {
    builder.addCase(ssrActions.prepare, onSSRPrepare);
  },

  selectors: {
    getZipIndexById   : state => state.zipIndexById,
    nestedGetZipById  : state => id => state.zipIndexById[id],
    getDoc2htmlById   : state => state.doc2htmlById,
    getSourceIndexById: state => state.sourceIndexById,
    getAsset          : state => state.asset,
    getPerson         : state => state.person,
    getAbout          : state => state.about,
    getTimeCode       : state => state.timeCode,
    getMergeStatus    : state => (id, lang) => state.mergedStatus[buildKey(id, lang)]
  }
});

const getActionKey = type => {
  switch (type) {
    case 'assets/unzip':
    case 'assets/unzipSuccess':
    case 'assets/unzipFailrue':
    case 'assets/unzipList':
    case 'assets/unzipListSuccess':
    case 'assets/unzipListFailure':
      return 'zipIndexById';
    case 'assets/doc2html':
    case 'assets/doc2htmlSuccess':
    case 'assets/doc2htmlFailure':
      return 'doc2htmlById';
    case 'assets/sourceIndex':
    case 'assets/sourceIndexSuccess':
    case 'assets/sourceIndexFailure':
      return 'sourceIndexById';
    default:
      throw new Error(`Unknown action key: ${type}`);
  }
};

export default assetsSlice.reducer;

export const { actions } = assetsSlice;

export const types = Object.fromEntries(new Map(
  Object.values(assetsSlice.actions).map(a => [a.type, a.type])
));

export const selectors = assetsSlice.getSelectors();

/*
 * Thunks (what the assets saga did). Each resolves when its result is in the
 * store, so SSR loaders can wait for it.
 */

// A failed request keeps what WipErr reads (message and the response's
// status, e.g. 404 shows "not found"), not the axios error: the store is
// serialized for the client.
const errText = err => (err?.response
  ? {
    message : err.message,
    response: { status: err.response.status, statusText: err.response.statusText, data: err.response.data }
  }
  : err?.message || String(err));

// The latest call of a kind wins: an earlier answer that comes later is dropped.
const latest = () => {
  let last = 0;
  return () => {
    const mine = ++last;
    return () => mine === last;
  };
};

// The html of a doc file, by file id.
export const loadDoc2html = id => async dispatch => {
  dispatch(actions.doc2html(id));
  try {
    const { data } = await Api.getAsset(`api/doc2html/${id}`);
    dispatch(actions.doc2htmlSuccess('assets/doc2html', { id, data }));
  } catch (err) {
    dispatch(actions.doc2htmlFailure('assets/doc2html', { id, err: errText(err) }));
  }
};

// The image lists of zip files (sketches), by file ids.
export const loadZipIndexes = ids => async dispatch => {
  dispatch(actions.unzipList(ids));
  try {
    const { data } = await Api.getUnzipUIDs({ path: 'api/unzip_uids', ids });
    dispatch(actions.unzipListSuccess('assets/unzipList', { ids, data }));
  } catch (err) {
    dispatch(actions.unzipListFailure('assets/unzipList', ids.map(uid => ({ uid, err: errText(err) }))));
  }
};

const personCall = latest();
// Resolves with { status } of a failed request.
export const loadPerson = ({ sourceId, contentLanguages }) => async dispatch => {
  const isLatest = personCall();
  dispatch(actions.fetchPerson());
  try {
    const { data } = await Api.getCMS('person', { contentLanguages, id: sourceId });
    isLatest() && dispatch(actions.fetchPersonSuccess(data));
  } catch (err) {
    isLatest() && dispatch(actions.fetchPersonFailure(errText(err)));
    // The state keeps the text; the SSR loader needs the status for a 404.
    return { status: err?.response?.status };
  }

  return {};
};

const aboutCall = latest();
export const loadAbout = () => async (dispatch, getState) => {
  const isLatest = aboutCall();
  const langs    = settingsSelectors.getContentLanguages(getState().settings);
  dispatch(actions.fetchAbout());
  try {
    const { data } = await Api.getCMS('about', { contentLanguages: [...langs, DEFAULT_CONTENT_LANGUAGE] });
    isLatest() && dispatch(actions.fetchAboutSuccess(data));
  } catch (err) {
    isLatest() && dispatch(actions.fetchAboutFailure(errText(err)));
  }
};

// The text positions' times in a unit's audio (play from the text).
const timeCodeCall = latest();
export const loadTimeCode = (uid, language) => async dispatch => {
  const isLatest = timeCodeCall();
  try {
    const { data } = await Api.getAsset(`api/time_code?uid=${uid}&language=${language}`);
    isLatest() && dispatch(actions.fetchTimeCodeSuccess(data));
  } catch (err) {
    logger.error(NAMESPACE, 'fetch time code', err);
  }
};

// Builds a likut's sources audio in a language.
export const buildKiteiMakor = ({ id, language }) => async dispatch => {
  dispatch(actions.mergeKiteiMakor({ id, language }));
  try {
    const { data } = await Api.getAsset(`api/km_audio/build/${id}?language=${language}`);
    dispatch(actions.mergeKiteiMakorSuccess({ id, language, status: data.status }));
  } catch (err) {
    dispatch(actions.mergeKiteiMakorFailure({ id, language, status: err.message }));
  }
};

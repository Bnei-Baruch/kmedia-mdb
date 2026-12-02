import { createSlice } from '@reduxjs/toolkit';
import mapValues from 'lodash/mapValues';

import { actions as ssrActions } from './ssr';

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
  mergedStatus   : {},
  markupById     : {}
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
    fetchMarkup           : (state, { payload: uid }) => {
      state.markupById ||= {};
      state.markupById[uid] = { wip: true, data: null, err: null };
    },
    fetchMarkupSuccess    : (state, { payload }) => {
      const { uid, data }   = payload;
      state.markupById ||= {};
      state.markupById[uid] = { wip: false, data, err: null };
    },
    fetchMarkupFailure    : (state, { payload }) => {
      const { uid, err }    = payload;
      state.markupById ||= {};
      state.markupById[uid] = { wip: false, data: null, err };
    },
    fetchAnnotations       : (state, { payload: uid }) => {
      state.annotationsById ||= {};
      state.annotationsById[uid] = { wip: true, data: null, err: null };
    },
    fetchAnnotationsSuccess: (state, { payload }) => {
      const { uid, data }        = payload;
      state.annotationsById ||= {};
      state.annotationsById[uid] = { wip: false, data, err: null };
    },
    fetchAnnotationsFailure: (state, { payload }) => {
      const { uid, err }         = payload;
      state.annotationsById ||= {};
      state.annotationsById[uid] = { wip: false, data: null, err };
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
    getMarkupById     : state => state.markupById || {},
    getAnnotationsById: state => state.annotationsById || {},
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

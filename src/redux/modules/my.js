import { createSlice } from '@reduxjs/toolkit';

import Api from '../../helpers/Api';
import { ask, change } from '../api/personalApi';
import logger from '../../logger/logger.js';
import {
  IsCollectionContentType,
  MY_NAMESPACE_BOOKMARKS,
  MY_NAMESPACE_HISTORY,
  MY_NAMESPACE_PLAYLISTS,
  MY_NAMESPACE_REACTIONS,
  MY_NAMESPACE_SUBSCRIPTIONS,
  MY_NAMESPACES
} from '../../helpers/consts';
import { getMyItemKey } from '../../helpers/my';
import { storedError } from '../../helpers/utils';
import { selectors as authSelectors } from './auth';
import { actions as mdbActions, selectors as mdbSelectors } from './mdb';
import { selectors as settingsSelectors } from './settings';
import { loadViews } from '../api/helpers';

const NAMESPACE = 'my';

const newNamespace      = {
  keys   : [],
  byKey  : {},
  total  : 0,
  wip    : false,
  errors : null,
  pageNo : 0,
  deleted: false
};
const initialNamespaces = MY_NAMESPACES.reduce((acc, n) => {
  acc[n] = { ...newNamespace };
  return acc;
}, {});

const onFetch = (state, { namespace, addToList = true }) => {
  if (!state[namespace]) state[namespace] = { ...newNamespace };

  addToList && (state[namespace].total = 0);
  state[namespace].wip     = true;
  state[namespace].errors  = false;
  state[namespace].fetched = false;
};

const onFetchSuccess = (state, { namespace, addToList = true, items, total = 0 }) => {
  state[namespace].total   = total;
  state[namespace].wip     = false;
  state[namespace].errors  = false;
  state[namespace].fetched = true;

  const keys = addToList ? [] : state[namespace].keys;
  Object.values(items).forEach(x => {
    const { key } = getMyItemKey(namespace, x);
    addToList && keys.push(key);
    state[namespace].byKey[key] = x;
  });

  state[namespace].keys = keys;
};

const onFetchFailure = (state, { namespace, err }) => {
  state[namespace].wip     = false;
  state[namespace].errors  = err;
  state[namespace].fetched = true;
};

const onFetchOne = (state, { namespace }) => {
  state[namespace].wip    = true;
  state[namespace].errors = false;
};

const onFetchOneSuccess = (state, { namespace, item }) => {
  const { key }               = getMyItemKey(namespace, item);
  state[namespace].byKey[key] = item;

  state[namespace].wip    = false;
  state[namespace].errors = false;
};

const onAddSuccess = (state, { namespace, item }) => {
  const { key }               = getMyItemKey(namespace, item);
  state[namespace].byKey[key] = item;
  state[namespace].keys       = [key, ...state[namespace].keys];
  state[namespace].total      = state[namespace].total + 1;
  state[namespace].wip        = false;
  state[namespace].errors     = false;
  if (namespace === MY_NAMESPACE_REACTIONS) {
    state.reactionsCount[key] = state.reactionsCount[key] ? state.reactionsCount[key] + 1 : 1;
  }
};

const onEditSuccess = (state, { namespace, item, changeItems }) => {
  const { key } = getMyItemKey(namespace, item);
  const byKey   = { ...state[namespace].byKey[key], ...item };
  if (namespace === MY_NAMESPACE_PLAYLISTS && !changeItems) {
    byKey.total_items = state[namespace].byKey[key].total_items;
    byKey.items       = state[namespace].byKey[key].items;
  }

  state[namespace].byKey[key] = byKey;

  state[namespace].wip    = false;
  state[namespace].errors = false;
};

const onRemoveSuccess = (state, { namespace, key }) => {
  state[namespace].keys       = state[namespace].keys.filter(k => k !== key);
  state[namespace].byKey[key] = null;
  state[namespace].deleted    = true;
  state[namespace].total      = state[namespace].total - 1;
  state[namespace].wip        = false;
  state[namespace].errors     = false;
  if (namespace === MY_NAMESPACE_REACTIONS) {
    state.reactionsCount[key] = state.reactionsCount[key] ? state.reactionsCount[key] - 1 : 0;
  }
};

const onSetDeleted = (state, { namespace, deleted }) => {
  state[namespace].deleted = deleted;
};

const onReactionsCountSuccess = (state, data) => {
  if (Array.isArray(data)) {
    data.reduce((acc, x) => {
      const { key } = getMyItemKey(MY_NAMESPACE_REACTIONS, x);
      acc[key]      = x.total;
      return acc;
    }, state.reactionsCount);
  }
};

const getItemByKey = (state, namespace, key) => state[namespace].byKey[key];

const mySlice = createSlice({
  name        : 'my',
  initialState: {
    reactionsCount: {},
    ...initialNamespaces
  },

  reducers: {
    setPage: {
      prepare: (namespace, pageNo) => ({ payload: { namespace, pageNo } }),
      reducer: (state, { payload: { namespace, pageNo } }) => void (state[namespace].pageNo = pageNo)
    },

    fetch       : {
      prepare: (namespace, params) => ({ payload: { namespace, ...params } }),
      reducer: (state, { payload }) => void (onFetch(state, payload))
    },
    fetchSuccess: (state, { payload }) => void (onFetchSuccess(state, payload)),
    fetchFailure: (state, { payload }) => void (onFetchFailure(state, payload)),

    fetchOne       : {
      prepare: (namespace, params) => ({ payload: { namespace, ...params } }),
      reducer: (state, { payload }) => void (onFetchOne(state, payload))
    },
    fetchOneSuccess: (state, { payload }) => void (onFetchOneSuccess(state, payload)),

    addSuccess   : (state, { payload }) => void (onAddSuccess(state, payload)),
    editSuccess  : (state, { payload }) => void (onEditSuccess(state, payload)),
    removeSuccess: (state, { payload }) => void (onRemoveSuccess(state, payload)),

    setDeleted: {
      prepare: (namespace, deleted) => ({ payload: { namespace, deleted } }),
      reducer: (state, { payload }) => void (onSetDeleted(state, payload))
    },

    reactionsCountSuccess: (state, { payload }) => void (onReactionsCountSuccess(state, payload))
  },

  selectors: {
    getList          : (state, namespace) => state[namespace]?.keys.map(key => getItemByKey(state, namespace, key)),
    getItemByKey,
    getWIP           : (state, namespace) => state[namespace]?.wip || false,
    getErr           : (state, namespace) => state[namespace]?.errors || null,
    getDeleted       : (state, namespace) => state[namespace].deleted,
    getPageNo        : (state, namespace) => state[namespace].pageNo,
    getTotal         : (state, namespace) => state[namespace].total,
    getReactionsCount: (state, key) => state.reactionsCount[key],
    getInfo          : (state, namespace) => (
      {
        err    : state[namespace]?.errors || null,
        wip    : state[namespace]?.wip || false,
        fetched: state[namespace]?.fetched || false
      }
    )
  }
});

export default mySlice.reducer;

export const { actions } = mySlice;

export const selectors = mySlice.getSelectors();

/*
 * Thunks (what the my saga did). The personal API needs the user's token;
 * the content units and collections the items point to come from mdb.
 */

const tokenOf = getState => authSelectors.getToken(getState().auth);

// The personal API adds the token; a failure rejects.
const callMy = (dispatch, namespace, params, method = 'GET') => (
  method === 'GET'
    ? ask(dispatch, 'my', { namespace, params })
    : change(dispatch, 'changeMy', { namespace, params, method })
);

const languagesOf = getState => {
  const { settings } = getState();
  return {
    ui_language      : settingsSelectors.getUILang(settings),
    content_languages: settingsSelectors.getContentLanguages(settings)
  };
};

const loadUnits = async (dispatch, getState, ids, params) => {
  if (ids.length === 0) return;

  const { data: { content_units } } = await Api.units({ id: ids, pageSize: ids.length, ...params, ...languagesOf(getState) });
  dispatch(mdbActions.receiveContentUnits(content_units));
};

const loadCollections = async (dispatch, getState, ids) => {
  if (ids.length === 0) return;

  const { data: { collections } } = await Api.collections({ id: ids, pageSize: ids.length, ...languagesOf(getState) });
  dispatch(mdbActions.receiveCollections(collections));
};

// The content units and collections a namespace's items point to (some items point to none).
const referencedIds = (namespace, items) => {
  switch (namespace) {
    case MY_NAMESPACE_HISTORY:
      return { cuIds: items.map(x => x.content_unit_uid) };
    case MY_NAMESPACE_REACTIONS:
      return { cuIds: items.filter(x => !IsCollectionContentType(x.subject_type)).map(x => x.subject_uid) };
    case MY_NAMESPACE_PLAYLISTS:
      return { cuIds: items.filter(p => p.items).flatMap(p => p.items.map(x => x.poster_unit_uid)) };
    case MY_NAMESPACE_SUBSCRIPTIONS:
      return {
        cuIds: items.map(x => x.content_unit_uid),
        coIds: items.filter(s => s.collection_uid).map(s => s.collection_uid)
      };
    case MY_NAMESPACE_BOOKMARKS:
      return { cuIds: items.map(x => x.subject_uid), withDerivations: true };
    default:
      return {};
  }
};

/**
 * A page of a namespace's items, with the units and collections they point
 * to. addToList: false keeps the list and only adds the items by key (to
 * know if this unit is liked or subscribed to). Without a token the list is
 * empty.
 */
export const loadMy = (namespace, params = {}) => async (dispatch, getState) => {
  dispatch(actions.fetch(namespace, params));
  const { with_files = false, addToList = true, ...query } = params;

  const token = tokenOf(getState);
  if (!token) {
    dispatch(actions.fetchSuccess({ namespace, items: [] }));
    return;
  }

  let viewIds;
  try {
    const data = await callMy(dispatch, namespace, query);
    if (!data?.items) {
      dispatch(actions.fetchSuccess({ namespace, items: [] }));
      return;
    }

    const refs    = referencedIds(namespace, data.items);
    const { mdb } = getState();
    const coIds   = mdbSelectors.skipFetchedCO(mdb, refs.coIds || []);
    viewIds       = (refs.cuIds || []).filter(Boolean);
    const cuIds   = mdbSelectors.skipFetchedCU(mdb, viewIds, with_files);

    await loadUnits(dispatch, getState, cuIds, { with_files, with_derivations: !!refs.withDerivations });
    await loadCollections(dispatch, getState, coIds);

    dispatch(actions.fetchSuccess({ namespace, addToList, ...data }));
  } catch (err) {
    logger.error(NAMESPACE, err);
    dispatch(actions.fetchFailure({ namespace, err: storedError(err) }));
    return;
  }

  // Every unit's views, also of units already loaded: loadViews asks only for counts it lacks.
  try {
    await dispatch(loadViews(viewIds));
  } catch (err) {
    logger.error(NAMESPACE, 'error on recommendation service', err);
  }
};

// One item by id (a playlist with its units).
export const loadMyOne = (namespace, params) => async (dispatch, getState) => {
  dispatch(actions.fetchOne(namespace, params));
  const token = tokenOf(getState);
  if (!token || !params?.id) return;

  try {
    const item  = await callMy(dispatch, namespace, params);
    const cuIds = namespace === MY_NAMESPACE_PLAYLISTS ? (item.items?.map(x => x.content_unit_uid) || []) : [];
    await loadUnits(dispatch, getState, cuIds, { with_files: true });
    dispatch(actions.fetchOneSuccess({ namespace, item }));
    await dispatch(loadViews(cuIds));
  } catch (err) {
    logger.error(NAMESPACE, err);
    dispatch(actions.fetchFailure({ namespace, err: storedError(err) }));
  }
};

export const addMy = (namespace, params) => async (dispatch, getState) => {
  const token = tokenOf(getState);
  if (!token) return;

  try {
    const item = await callMy(dispatch, namespace, params, 'POST');
    dispatch(actions.addSuccess({ namespace, item }));
  } catch (err) {
    logger.error(NAMESPACE, err);
  }
};

// changeItems: a playlist's items change, not its name.
export const editMy = (namespace, params) => async (dispatch, getState) => {
  const token = tokenOf(getState);
  if (!token) return;

  try {
    const item = await callMy(dispatch, namespace, params, 'PUT');
    dispatch(actions.editSuccess({ namespace, item, changeItems: params.changeItems }));
  } catch (err) {
    logger.error(NAMESPACE, err);
  }
};

// key: the item's key in the list. Removing playlist items gives the playlist back.
export const removeMy = (namespace, { key, ...params }) => async (dispatch, getState) => {
  const token = tokenOf(getState);
  if (!token) return;

  try {
    const data = await callMy(dispatch, namespace, params, 'DELETE');
    if (namespace === MY_NAMESPACE_PLAYLISTS && params.changeItems) {
      dispatch(actions.fetchOneSuccess({ namespace, item: data }));
    } else {
      dispatch(actions.removeSuccess({ namespace, key }));
    }
  } catch (err) {
    logger.error(NAMESPACE, err);
  }
};

// How many reactions units have: { uids, type }. Needs no token.
export const loadReactionsCount = params => async dispatch => {
  try {
    const data = await ask(dispatch, 'reactionsCount', params);
    dispatch(actions.reactionsCountSuccess(data));
  } catch (err) {
    logger.error(NAMESPACE, err);
  }
};

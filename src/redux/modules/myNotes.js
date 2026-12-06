import { createSlice } from '@reduxjs/toolkit';

import Api from '../../helpers/Api';
import logger from '../../logger/logger.js';
import { FETCH_SUBJECT } from './textPage';
import { selectors as authSelectors } from './auth';

const NAMESPACE = 'myNotes';

export const NOTE_STATUS = {
  edit     : 1,
  remove   : 2,
  none     : 3,
  modal    : 4,
  editModal: 5
};

const myNotesService = createSlice({
  name        : 'myNotes',
  initialState: {
    ids       : [],
    byId      : {},
    wip       : false,
    errors    : null,
    noteStatus: NOTE_STATUS.none,
    selected  : null
  },

  reducers     : {
    fetch       : state => {
      state.wip    = true;
      state.errors = false;
      state.ids    = [];
      state.byId   = {};
    },
    fetchSuccess: (state, { payload: { items } }) => {
      state.wip    = false;
      state.errors = false;

      state.ids  = [];
      state.byId = {};
      Object.values(items).forEach(x => {
        state.ids.push(x.id);
        state.byId[x.id] = x;
      });
    },
    fetchFailure: state => {
      state.wip    = false;
      state.errors = true;
    },

    addSuccess   : (state, { payload: { item } }) => {
      state.byId[item.id] = item;
      state.ids           = [item.id, ...state.ids];
      state.wip           = false;
      state.errors        = false;
      state.selected      = null;
      state.noteStatus    = NOTE_STATUS.none;
    },
    editSuccess  : (state, { payload: { item } }) => {
      state.byId[item.id] = item;
      state.wip           = false;
      state.errors        = false;
      state.selected      = null;
      state.noteStatus    = NOTE_STATUS.none;
    },
    removeSuccess: (state, { payload }) => {
      state.ids           = state.ids.filter(k => k !== payload);
      state.byId[payload] = null;
      state.deleted       = true;
      state.wip           = false;
      state.errors        = false;
      state.selected      = null;
      state.noteStatus    = NOTE_STATUS.none;
    },
    setSelected  : (state, { payload }) => void (state.selected = payload),
    setStatus    : (state, { payload }) => void (state.noteStatus = payload ?? NOTE_STATUS.none)
  },
  extraReducers: builder => {
    builder.addCase(`${FETCH_SUBJECT}/pending`, state => void (state.noteStatus = NOTE_STATUS.none));
  },

  selectors: {
    getList    : state => state.ids || [],
    getById    : state => state.byId,
    getWIP     : state => state.wip,
    getErr     : state => state.errors,
    getStatus  : state => state.noteStatus,
    getSelected: state => state.selected
  }
});

export default myNotesService.reducer;

export const { actions } = myNotesService;

export const selectors = myNotesService.getSelectors();

/*
 * Thunks (what the myNotes saga did). Notes live in the personal API, so
 * each needs the user's token and does nothing without one.
 */

const tokenOf = getState => authSelectors.getToken(getState().auth);

// Requests.auth hands back a failed request instead of rejecting.
const callNotes = async (params, token, method) => {
  const res = await Api.myNotes({ ...params }, token, method);
  if (res instanceof Error) {
    throw res;
  }

  return res.data;
};

// The user's notes on a text: { subject_uid, language }.
export const loadNotes = params => async (dispatch, getState) => {
  dispatch(actions.fetch());
  const token = tokenOf(getState);
  if (!token) return;

  try {
    const { items = [] } = await callNotes(params, token);
    dispatch(actions.fetchSuccess({ items }));
  } catch (err) {
    logger.error(NAMESPACE, err);
    dispatch(actions.fetchFailure());
  }
};

// A new note: its content and where it is (subject, language, position...).
export const addNote = (content, properties) => async (dispatch, getState) => {
  const token = tokenOf(getState);
  if (!token) return;

  try {
    const item = await callNotes({ content, ...properties }, token, 'POST');
    dispatch(actions.addSuccess({ item }));
  } catch (err) {
    logger.error(NAMESPACE, err);
  }
};

export const editNote = (content, id) => async (dispatch, getState) => {
  const token = tokenOf(getState);
  if (!token) return;

  try {
    const item = await callNotes({ content, id }, token, 'PUT');
    dispatch(actions.editSuccess({ item }));
  } catch (err) {
    logger.error(NAMESPACE, err);
  }
};

export const removeNote = id => async (dispatch, getState) => {
  const token = tokenOf(getState);
  if (!token) return;

  try {
    await callNotes({ id }, token, 'DELETE');
    dispatch(actions.removeSuccess(id));
  } catch (err) {
    logger.error(NAMESPACE, err);
  }
};

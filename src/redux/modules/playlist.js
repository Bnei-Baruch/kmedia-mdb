import { createSlice, nanoid } from '@reduxjs/toolkit';
import i18n from 'i18next';

import { actions as settingsActions, selectors as settingsSelectors } from './settings';
import { actions as playerActions } from './player';
import { selectors as authSelectors } from './auth';
import { loadMy, loadMyOne, selectors as mySelectors } from './my';
import { loadCollection, loadLabels, loadUnit, loadUnitsByIDs, selectors as mdbSelectors } from './mdb';
import { loadViews } from '../api/helpers';

import {
  DEFAULT_CONTENT_LANGUAGE,
  IsCollectionContentType,
  MY_NAMESPACE_HISTORY,
  MY_NAMESPACE_PLAYLISTS,
  MY_NAMESPACE_REACTIONS,
  VS_DEFAULT
} from '../../helpers/consts';
import { saveTimeOnLocalstorage } from '../../components/Player/Controls/helper';
import { getQualitiesFromLS } from '../../pkg/jwpAdapter/adapter';
import { selectSuitableLanguage } from '../../helpers/language';
import { canonicalCollection } from '../../helpers/utils';
import { getMyItemKey } from '../../helpers/my';
import { assetUrl } from '../../helpers/urls';
import {
  calcAvailableLanguages,
  getActivePartFromQuery,
  getLanguageFromQuery,
  getMediaTypeFromQuery,
  playableItem,
  playlist as playlistBuilder
} from '../../helpers/player';

export const SHOWED_PLAYLIST_ITEMS = 7;

const onBuildSuccess = (state, payload) => {
  const { cuId, id: _id, items, fetched = {}, ...info } = payload;

  const id     = _id || cuId;
  let language = state.info.language || payload.language || DEFAULT_CONTENT_LANGUAGE;

  //use curId - fix for my playlists
  state.itemById = Object.fromEntries(items.map(x => [x.id, x]));
  const curItem  = state.itemById?.[id];
  if (curItem && !curItem.isHLS && (curItem.languages && !curItem.languages.includes(language))) {
    language = curItem.languages[0];
  }

  let { quality } = state.info;
  const qualities = curItem?.isHLS ? curItem.qualities : curItem?.qualityByLang?.[language] || [];
  if (!quality && qualities) {
    const idx = qualities.findIndex(x => {
      const y = getQualitiesFromLS();
      return x === y;
    });
    quality   = qualities[idx];
  }

  if (!quality) quality = VS_DEFAULT;
  const playlist = items.map(({ id }) => ({ id }));
  const selIndex = playlist.findIndex(x => x.id === (cuId || id));
  state.playlist = playlist.map((x, i) => {
    const showImg = i > selIndex - 2 && i < selIndex + SHOWED_PLAYLIST_ITEMS;
    const f       = i >= fetched.from && i <= fetched.to;
    return { ...x, showImg, fetched: f };
  });
  state.info     = { ...info, cuId, id, language, subsLanguage: language, quality, isReady: true, wip: false };
  state.fetched  = fetched;
};

// Nothing to play: the list is empty, or it did not load (err). pId stays, so the page does not build it again and again.
const onBuildFailure = (state, { pId, err = null }) => {
  state.playlist = [];
  state.itemById = {};
  state.fetched  = {};
  state.info     = { pId, err, isReady: false, wip: false };
};

// Lets a list that had nothing to play be built again.
const onForgetFailure = state => {
  const { isReady, wip, pId } = state.info;
  if (pId && !isReady && !wip) state.info = { isReady: false };
};

const onComplete = state => {
  const idx     = state.playlist.findIndex(x => x.id === state.info.id);
  const lastIdx = state.playlist.length - 1;
  if (idx === lastIdx) return;
  const nextId = state.playlist[(idx < lastIdx) ? idx + 1 : lastIdx]?.id;
  saveTimeOnLocalstorage(1, nextId);
  state.info.nextUnitId = nextId;
};

const onUpdateMediaType = (state, payload) => {
  state.info.mediaType = payload;

  const item = state.itemById[state.info.id] || false;
  if (item.isHLS) {
    state.itemById[state.info.id].id = `${item?.file.id}_${state.info.mediaType}`;
  }
};

const onShowImages = (state, idx) => {
  state.playlist.forEach((x, i) => {
    if (x.showImg) return;
    x.showImg = i > idx - 2 && i < idx + SHOWED_PLAYLIST_ITEMS;
  });
};

const onFetchShowDataSuccess = (state, { items, fetched }) => {
  items.forEach(x => {
    state.itemById[x.id] = x;
  });
  state.fetched = fetched;
  state.playlist.forEach((x, i) => {
    if (i > fetched.from && i < fetched.to)
      x.fetched = true;
  });
};

// A new build: only its answers land (an older build still running is dropped).
// requestId sits outside info, which a content languages change resets mid-build.
const onBuild = (state, { payload }) => {
  state.info      = { isReady: false, wip: true };
  state.requestId = payload.requestId;
};

const playlistSlice = createSlice(
  {
    name        : 'playlist',
    initialState: {
      playlist: [],
      itemById: {},
      info    : {},
      fetched : {},
      requestId: null
    },

    reducers     : {
      build           : {
        prepare: (cId, cuId) => ({ payload: { cId, cuId, requestId: nanoid() } }),
        reducer: onBuild
      },
      buildSuccess    : (state, { payload }) => onBuildSuccess(state, payload),
      buildFailure    : (state, { payload }) => onBuildFailure(state, payload),
      forgetFailure   : state => onForgetFailure(state),
      singleMediaBuild: {
        prepare: cuId => ({ payload: { cuId, requestId: nanoid() } }),
        reducer: onBuild
      },
      myPlaylistBuild : {
        prepare: pId => ({ payload: { pId, requestId: nanoid() } }),
        reducer: onBuild
      },

      select: (state, { payload }) => void (state.info = { ...state.info, ...payload }),

      setQuality          : (state, { payload }) => void (state.info.quality = payload),
      setLanguage         : (state, { payload }) => void (state.info.language = payload),
      setSubsLanguage     : (state, { payload }) => void (state.info.subsLanguage = payload),
      setMediaType        : (state, { payload }) => void (onUpdateMediaType(state, payload)),
      nullNextUnit        : (state, { payload = null }) => void (state.info.nextUnitId = payload),
      showImages          : (state, { payload }) => onShowImages(state, payload),
      fetchShowDataSuccess: (state, { payload }) => onFetchShowDataSuccess(state, payload)
    },
    extraReducers: builder => {
      builder
        .addCase(settingsActions.setContentLanguages, state => void (state.info = { isReady: false }))
        .addCase(playerActions.playerComplete, onComplete);
    },

    selectors: {
      getPlaylist : state => state.playlist,
      getPlayed   : state => state.itemById[state.info.id] || false,
      getInfo     : state => state.info,
      getIndexById: (state, id) => state.playlist.findIndex(x => x.id === id),
      getItemById : state => id => state.itemById[id] || false,
      getFetched  : state => state.fetched,
      getNextId   : state => {
        const curIdx = state.playlist.findIndex(x => x.id === state.info.id);
        if (state.playlist.length <= curIdx) return false;
        const idx = curIdx + 1;
        return state.playlist[idx]?.id;
      },
      getPrevId   : state => {
        const curIdx = state.playlist.findIndex(x => x.id === state.info.id);
        if (1 > curIdx) return false;
        const idx = curIdx - 1;
        return state.playlist[idx]?.id;
      }
    }
  }
);

export default playlistSlice.reducer;

export const { actions } = playlistSlice;

export const selectors = playlistSlice.getSelectors();

const ONE_FETCH_SIZE = 50;

const contentLanguagesOf = getState => settingsSelectors.getContentLanguages(getState().settings);
const denormUnit         = (getState, id) => mdbSelectors.getDenormContentUnit(getState().mdb, id);

// Starts a build; the returned check tells whether it is still the latest one.
const startBuild = (dispatch, getState, action) => {
  const { payload: { requestId } } = dispatch(action);
  return () => getState().playlist.requestId === requestId;
};

// The unit with its files, loaded if needed.
const fullUnit = async (dispatch, getState, cuId) => {
  const cu = denormUnit(getState, cuId);
  if (cu?.files) return cu;

  await dispatch(loadUnit(cuId));
  return denormUnit(getState, cuId);
};

// Units of a part of the playlist, with their views and history.
const loadItems = async (dispatch, getState, uids, fetched, latest) => {
  if (uids.length > 0) {
    await dispatch(loadUnitsByIDs({ id: uids, with_files: true }));
  }

  if (!latest()) return;

  const denormCU = mdbSelectors.nestedGetDenormContentUnit(getState().mdb);
  const items    = uids.map(uid => playableItem(denormCU(uid)));
  dispatch(actions.fetchShowDataSuccess({ items, fetched }));
  await dispatch(loadViews(uids));
  await dispatch(loadMy(MY_NAMESPACE_HISTORY, { uids, page_size: uids.length }));
};

// A collection's playlist, starting at cuId or at the part in the url.
export const buildPlaylist = (cId, cuId) => async (dispatch, getState, { history }) => {
  const latest       = startBuild(dispatch, getState, actions.build(cId, cuId));
  const { location } = history;

  // TODO: big collections (e.g. CLIPS 6XxpgzJ7 has ~12.6k units) are fetched in full here:
  //  /collections/:id returns every unit (~2MB JSON), and with SSR (cuPage) it ends up in window.__data (~4.4MB HTML).
  //  The playlist only shows a window of ONE_FETCH_SIZE units around the current one; the full list is used just
  //  to find the current position and the up/down bounds. Need a backend API that returns only a window
  //  (units around cuId + position + total count), or a lightweight id-only list / pagination, and build the playlist from it.
  if (!mdbSelectors.getFullCollectionFetched(getState().mdb)?.[cId]) {
    await dispatch(loadCollection(cId));
  }

  const data = playlistBuilder(mdbSelectors.getDenormCollection(getState().mdb, cId));
  if (!cuId) {
    cuId = data.items[getActivePartFromQuery(location)]?.id;
  }

  const cu       = await fullUnit(dispatch, getState, cuId);
  const language = getLanguageFromQuery(location)
    || selectSuitableLanguage(contentLanguagesOf(getState), calcAvailableLanguages(cu), cu?.original_language || '');

  const idx     = data.items.findIndex(x => x.id === cuId);
  const fetched = {
    from: Math.max(0, idx - (ONE_FETCH_SIZE / 2)),
    to  : Math.min(data.items.length, idx + (ONE_FETCH_SIZE / 2))
  };
  if (!latest()) return;
  dispatch(actions.buildSuccess({ ...data, language, mediaType: getMediaTypeFromQuery(location), cuId, cId, fetched }));

  const uids = data.items.slice(fetched.from, fetched.to).map(x => x.id);
  await loadItems(dispatch, getState, uids, fetched, latest);
  await dispatch(loadLabels({ content_unit: cuId, language }));
};

// The next (dir 1) or previous (dir -1) page of the playlist's units.
export const loadMoreItems = dir => async (dispatch, getState) => {
  const { requestId } = getState().playlist;
  const fetched       = { ...selectors.getFetched(getState().playlist) };
  if (dir === -1)
    fetched.from = Math.max(0, fetched.from - ONE_FETCH_SIZE);
  else
    fetched.to = Math.max(0, fetched.to + ONE_FETCH_SIZE);

  const uids = selectors.getPlaylist(getState().playlist)
    .slice(fetched.from, fetched.to)
    .filter(x => !x.fetched)
    .map(x => x.id);

  await loadItems(dispatch, getState, uids, fetched, () => getState().playlist.requestId === requestId);
};

// A unit played alone, with its canonical collection's logo.
export const buildSingleMediaPlaylist = cuId => async (dispatch, getState, { history }) => {
  const latest       = startBuild(dispatch, getState, actions.singleMediaBuild(cuId));
  const { location } = history;

  const cu = await fullUnit(dispatch, getState, cuId);
  const c  = canonicalCollection(cu) || false;

  // This should also take into account files languages, not just content languages.
  const language    = getLanguageFromQuery(location)
    || selectSuitableLanguage(contentLanguagesOf(getState), calcAvailableLanguages(cu), cu.original_language);
  const preImageUrl = c ? assetUrl(`logos/collections/${c.id}.jpg`) : null;
  const item        = playableItem(cu, preImageUrl);

  if (!latest()) return;
  dispatch(actions.buildSuccess({
    items    : [item],
    language,
    mediaType: getMediaTypeFromQuery(location),
    cuId,
    cId      : c.id,
    isSingleMedia: true
  }));
  await dispatch(loadViews([cuId]));
  await dispatch(loadMy(MY_NAMESPACE_HISTORY, { cu_uids: [cuId], page_size: 1 }));
  await dispatch(loadLabels({ content_unit: cuId, language }));
};

const myPlaylistData = async (dispatch, getState, id) => {
  const { key } = getMyItemKey(MY_NAMESPACE_PLAYLISTS, { id });
  const item    = () => mySelectors.getItemByKey(getState().my, MY_NAMESPACE_PLAYLISTS, key);
  // The list of playlists stores them without their items.
  if (!item()?.items) {
    await dispatch(loadMyOne(MY_NAMESPACE_PLAYLISTS, { id }));
  }

  return item()?.items ? item() : { err: mySelectors.getErr(getState().my, MY_NAMESPACE_PLAYLISTS) };
};

const myReactionsData = async (dispatch, getState) => {
  await dispatch(loadMy(MY_NAMESPACE_REACTIONS, { params: { page_no: 1, page_size: 100, with_files: true } }));
  const err = mySelectors.getErr(getState().my, MY_NAMESPACE_REACTIONS);
  if (err) return { err };

  const id = mySelectors.getList(getState().my, MY_NAMESPACE_REACTIONS)
    .filter(x => !IsCollectionContentType(x.subject_type))
    .map(x => x.subject_uid);

  if (id.length > 0) await dispatch(loadUnitsByIDs({ id, with_files: true }));
  // eslint-disable-next-line import/no-named-as-default-member
  return { items: id.map(x => ({ content_unit_uid: x })), name: i18n.t('personal.reactions') };
};

// A personal playlist, or the units the user reacted to (pId: reactions).
export const buildMyPlaylist = pId => async (dispatch, getState, { history }) => {
  const latest = startBuild(dispatch, getState, actions.myPlaylistBuild(pId));
  if (!authSelectors.getToken(getState().auth)) return;

  const { items: data, name, err } = pId === MY_NAMESPACE_REACTIONS
    ? await myReactionsData(dispatch, getState)
    : await myPlaylistData(dispatch, getState, pId);

  if (!data?.length) {
    latest() && dispatch(actions.buildFailure({ pId, err }));
    return;
  }

  const content_units = data.map(x => ({
    ...denormUnit(getState, x.content_unit_uid),
    name      : x.name,
    properties: x.properties
  }));

  const { location } = history;
  const items    = content_units
    .map(cu => playableItem(cu))
    // A personal playlist can hold one unit a few times: ids are by position.
    .map((x, i) => ({ ...x, id: `${x.id}_${i}`, cuId: x.id, ap: i }));
  const { cuId, id } = items[getActivePartFromQuery(location)] || items[0];

  const cu       = items.find(item => item?.cuId === cuId);
  const language = getLanguageFromQuery(location)
    || selectSuitableLanguage(contentLanguagesOf(getState), calcAvailableLanguages(cu), cu.original_language);

  if (!latest()) return;
  dispatch(actions.buildSuccess({
    items,
    id,
    cuId,
    name,
    language,
    mediaType: getMediaTypeFromQuery(location),
    pId,
    baseLink : `/${MY_NAMESPACE_PLAYLISTS}/${pId}`,
    isMy     : true
  }));

  const cu_uids = content_units.map(c => c.id);
  await dispatch(loadViews(cu_uids));
  await dispatch(loadMy(MY_NAMESPACE_HISTORY, { cu_uids, page_size: cu_uids.length }));
  await dispatch(loadLabels({ content_unit: cuId, language }));
};

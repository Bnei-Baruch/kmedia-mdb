import i18n from 'i18next';
import { call, put, putResolve, select, takeEvery } from 'redux-saga/effects';

import { assetUrl } from '../helpers/Api';
import {
  IsCollectionContentType,
  MY_NAMESPACE_HISTORY,
  MY_NAMESPACE_PLAYLISTS,
  MY_NAMESPACE_REACTIONS
} from '../helpers/consts';
import { selectSuitableLanguage } from '../helpers/language';
import { getMyItemKey } from '../helpers/my';
import {
  calcAvailableLanguages,
  getActivePartFromQuery,
  getLanguageFromQuery,
  getMediaTypeFromQuery,
  playableItem,
  playlist as playlistBuilder
} from '../helpers/player';
import { canonicalCollection } from '../helpers/utils';
import { selectors as authSelectors } from '../redux/modules/auth';
import { selectors as mdb } from '../redux/modules/mdb';
import { selectors as my, selectors } from '../redux/modules/my';
import { actions, selectors as playlist, types } from '../redux/modules/playlist';
import { loadViews } from '../redux/api/helpers';
import { mdbGetDenormContentUnitSelector, settingsGetContentLanguagesSelector } from '../redux/selectors';
import { fetchCollection, fetchLabels, fetchUnit, fetchUnitsByIDs } from './mdb';
import { fetch as fetchMy, fetchOne } from './my';

const ONE_FETCH_SIZE = 50;

export function* build(action) {
  const { cId } = action.payload;
  let { cuId }  = action.payload;

  const { location } = yield select(state => state.router);

  // TODO: big collections (e.g. CLIPS 6XxpgzJ7 has ~12.6k units) are fetched in full here:
  //  /collections/:id returns every unit (~2MB JSON), and with SSR (cuPage) it ends up in window.__data (~4.4MB HTML).
  //  The playlist only shows a window of ONE_FETCH_SIZE units around the current one; the full list is used just
  //  to find the current position and the up/down bounds. Need a backend API that returns only a window
  //  (units around cuId + position + total count), or a lightweight id-only list / pagination, and build the playlist from it.
  const fetchedC = yield select(state => mdb.getFullCollectionFetched(state.mdb));
  if (!fetchedC?.[cId]) {
    yield call(fetchCollection, { payload: cId });
  }

  const c    = yield select(state => mdb.getDenormCollection(state.mdb, cId));
  const data = playlistBuilder(c);
  if (!cuId) {
    cuId = data.items[getActivePartFromQuery(location)]?.id;
  }

  let cu = yield select(state => mdbGetDenormContentUnitSelector(state, cuId));
  if (!cu || !cu.files) {
    yield call(fetchUnit, { payload: cuId });
    cu = yield select(state => mdbGetDenormContentUnitSelector(state, cuId));
  }

  const contentLanguages = yield select(settingsGetContentLanguagesSelector);
  const mediaType        = getMediaTypeFromQuery(location);
  const language         = getLanguageFromQuery(location) || selectSuitableLanguage(contentLanguages, calcAvailableLanguages(cu), (cu && cu.original_language) || '');

  const idx     = data.items.findIndex(x => x.id === cuId);
  const fetched = {
    from: Math.max(0, idx - (ONE_FETCH_SIZE / 2)),
    to  : Math.min(data.items.length, idx + (ONE_FETCH_SIZE / 2))
  };
  yield put(actions.buildSuccess({ ...data, language, mediaType, cuId, cId, fetched }));
  const uids = data.items.slice(fetched.from, fetched.to).map(x => x.id);
  yield call(fetchPlaylistDataByCUs, { uids, fetched });
  yield fetchLabels({ content_unit: cuId, language });
}

function* fetchShowData(action) {
  const dir            = action.payload;
  const { ...fetched } = yield select(state => playlist.getFetched(state.playlist));

  if (dir === -1)
    fetched.from = Math.max(0, fetched.from - ONE_FETCH_SIZE);
  else
    fetched.to = Math.max(0, fetched.to + ONE_FETCH_SIZE);

  const _playlist = yield select(state => playlist.getPlaylist(state.playlist));
  const uids      = _playlist.slice(fetched.from, fetched.to).filter(x => !x.fetched).map(x => x.id);

  yield call(fetchPlaylistDataByCUs, { uids, fetched });
}

function* fetchPlaylistDataByCUs({ uids, fetched }) {
  if (uids.length > 0) {
    yield call(fetchUnitsByIDs, { payload: { id: uids, with_files: true } });
  }

  const denormCU = yield select(state => mdb.nestedGetDenormContentUnit(state.mdb));
  const x        = uids.map(uid => denormCU(uid));
  const items    = x.map(cu => playableItem(cu));
  yield put(actions.fetchShowDataSuccess({ items, fetched }));
  yield putResolve(loadViews(uids));
  yield fetchMy({ payload: { namespace: MY_NAMESPACE_HISTORY, uids, page_size: uids.length } });
}

function* singleMediaBuild(action) {
  const cuId = action.payload;

  const { location } = yield select(state => state.router);

  let cu = yield select(state => mdbGetDenormContentUnitSelector(state, cuId));
  if (!cu || !cu.files) {
    yield call(fetchUnit, { payload: cuId });
    cu = yield select(state => mdbGetDenormContentUnitSelector(state, cuId));
  }

  const c = canonicalCollection(cu) || false;

  const contentLanguages = yield select(settingsGetContentLanguagesSelector);

  const mediaType   = getMediaTypeFromQuery(location);
  // DONT COMMIT: This should also take into account files languages, not just content languages.
  const language    = getLanguageFromQuery(location) || selectSuitableLanguage(contentLanguages, calcAvailableLanguages(cu), cu.original_language);
  const preImageUrl = c ? assetUrl(`logos/collections/${c.id}.jpg`) : null;
  const item        = playableItem(cu, preImageUrl);

  yield put(actions.buildSuccess({ items: [item], language, mediaType, cuId, cId: c.id, isSingleMedia: true }));
  yield putResolve(loadViews([cuId]));
  yield fetchMy({ payload: { namespace: MY_NAMESPACE_HISTORY, cu_uids: [cuId], page_size: 1 } });
  yield fetchLabels({ content_unit: cuId, language });

}

function* myPlaylistBuild(action) {
  const token = yield select(state => authSelectors.getToken(state.auth));
  if (!token) return;

  const { pId } = action.payload;

  const { items: data, name } = (pId === MY_NAMESPACE_REACTIONS) ?
    yield fetchMyReactions() : yield fetchMyPlaylist(pId);

  const content_units = yield select(state => data?.map(x =>
    ({
      ...mdbGetDenormContentUnitSelector(state, x.content_unit_uid),
      name      : x.name,
      properties: x.properties
    })
  ).filter(x => !!x)) || [];

  const contentLanguages = yield select(settingsGetContentLanguagesSelector);

  const { location } = yield select(state => state.router);
  const mediaType    = getMediaTypeFromQuery(location);
  const ap           = getActivePartFromQuery(location);
  const items        = content_units
    .map(cu => playableItem(cu))
    //change cu id cause on personal playlist item can save few items of one CU
    .map((x, i) => ({ ...x, id: `${x.id}_${i}`, cuId: x.id, ap: i }));
  const { cuId, id } = items[ap] || items[0];
  const baseLink     = `/${MY_NAMESPACE_PLAYLISTS}/${pId}`;

  const cu       = items.find(item => item?.cuId === cuId);
  const language = getLanguageFromQuery(location) || selectSuitableLanguage(contentLanguages, calcAvailableLanguages(cu), cu.original_language);

  yield put(actions.buildSuccess({ items, id, cuId, name, language, mediaType, pId, baseLink, isMy: true }));

  const cu_uids = content_units.map(c => c.id);
  yield putResolve(loadViews(cu_uids));
  yield fetchMy({ payload: { namespace: MY_NAMESPACE_HISTORY, cu_uids, page_size: cu_uids.length } });
  yield fetchLabels({ content_unit: cuId, language });
}

function* fetchMyPlaylist(id) {
  const { key }    = getMyItemKey(MY_NAMESPACE_PLAYLISTS, { id });
  let playlistData = yield select(state => my.getItemByKey(state.my, MY_NAMESPACE_PLAYLISTS, key));

  if (!playlistData) {
    yield call(fetchOne, { payload: { namespace: MY_NAMESPACE_PLAYLISTS, id } });
    playlistData = yield select(state => my.getItemByKey(state.my, MY_NAMESPACE_PLAYLISTS, key));
  }

  return playlistData;
}

function* fetchMyReactions() {
  yield call(fetchMy, {
    payload: {
      namespace: MY_NAMESPACE_REACTIONS,
      params   : { page_no: 1, page_size: 100, with_files: true }
    }
  });
  const data = yield select(state => selectors.getList(state.my, MY_NAMESPACE_REACTIONS));
  const id   = data.filter(x => !IsCollectionContentType(x.subject_type))
    .map(x => x.subject_uid);

  yield call(fetchUnitsByIDs, { payload: { id, with_files: true } });
  // eslint-disable-next-line import/no-named-as-default-member
  const name  = i18n.t('personal.reactions');
  const items = id.map(x => ({ content_unit_uid: x }));
  return { items, name };

}

function* watchBuild() {
  yield takeEvery(types['playlist/build'], build);
}

function* watchFetchShowData() {
  yield takeEvery(types['playlist/fetchShowData'], fetchShowData);
}

function* watchSingleMediaBuild() {
  yield takeEvery(types['playlist/singleMediaBuild'], singleMediaBuild);
}

function* watchMyPlaylistBuild() {
  yield takeEvery(types['playlist/myPlaylistBuild'], myPlaylistBuild);
}

export const sagas = [watchBuild, watchFetchShowData, watchSingleMediaBuild, watchMyPlaylistBuild];

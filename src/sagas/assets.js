import { call, put, takeEvery, takeLatest, select } from 'redux-saga/effects';

import Api from '../helpers/Api';
import logger from '../logger/logger.js';
import { types, actions } from '../redux/modules/assets';
import { settingsGetContentLanguagesSelector } from '../redux/selectors';
import { DEFAULT_CONTENT_LANGUAGE } from '../helpers/consts';

const NAMESPACE = 'assets_sagas';

function* unzip(action) {
  const id = action.payload;

  try {
    const { data } = yield call(Api.getAsset, `api/unzip/${id}`);
    const payload  = { id, data };
    yield put(actions.unzipSuccess(action.type, payload));
  } catch (err) {
    const payload = { id, err };
    yield put(actions.unzipFailure(action.type, payload));
  }
}

function* unzipList(action) {
  const ids = action.payload;

  try {
    const { data } = yield call(Api.getUnzipUIDs, { path: 'api/unzip_uids', ids });
    const payload  = { ids, data };
    yield put(actions.unzipListSuccess(action.type, payload));
  } catch (err) {
    const payload = { ids, err };
    yield put(actions.unzipListFailure(action.type, payload));
  }
}

export function* doc2Html(action) {
  const id = action.payload;

  try {
    const { data } = yield call(Api.getAsset, `api/doc2html/${id}`);
    const payload  = { id, data };
    yield put(actions.doc2htmlSuccess(action.type, payload));
  } catch (err) {
    const payload = { id, err };
    yield put(actions.doc2htmlFailure(action.type, payload));
  }
}

export function* fetchAsset(action) {
  try {
    const { data } = yield call(Api.getAsset, action.payload);
    yield put(actions.fetchAssetSuccess(data));
  } catch (err) {
    yield put(actions.fetchAssetFailure(err));
  }
}

export function* fetchPerson(action) {
  try {
    const { data } = yield call(Api.getCMS, 'person', {
      contentLanguages: action.payload.contentLanguages,
      id              : action.payload.sourceId
    });
    yield put(actions.fetchPersonSuccess(data));
  } catch (err) {
    yield put(actions.fetchPersonFailure(err));
  }
}

export function* fetchAbout() {
  const langs = yield select(settingsGetContentLanguagesSelector);
  try {
    const { data } = yield call(Api.getCMS, 'about', { contentLanguages: [...langs, DEFAULT_CONTENT_LANGUAGE] });
    yield put(actions.fetchAboutSuccess(data));
  } catch (err) {
    yield put(actions.fetchAboutFailure(err));
  }
}

function* fetchTimeCode(action) {
  const { uid, language } = action.payload;

  try {
    const { data } = yield call(Api.getAsset, `api/time_code?uid=${uid}&language=${language}`);
    yield put(actions.fetchTimeCodeSuccess(data));
  } catch (e) {
    logger.error(NAMESPACE, 'fetch time code', e);
  }
}

function* fetchMarkup(action) {
  const uid = action.payload;

  try {
    const { data } = yield call(Api.getLessonMarkup, uid);
    if (!Array.isArray(data?.chapters)) throw new Error('invalid markup');
    yield put(actions.fetchMarkupSuccess({ uid, data }));
  } catch (e) {
    // 404 / network error = lesson has no markup; the page stays unchanged
    yield put(actions.fetchMarkupFailure({ uid, err: e?.message || 'error' }));
  }
}

function* fetchAnnotations(action) {
  const uid = action.payload;

  try {
    const { data } = yield call(Api.getLessonAnnotations, uid);
    if (!Array.isArray(data)) throw new Error('invalid annotations');
    yield put(actions.fetchAnnotationsSuccess({ uid, data }));
  } catch (e) {
    // 404 / network error = no annotations; the page stays unchanged
    yield put(actions.fetchAnnotationsFailure({ uid, err: e?.message || 'error' }));
  }
}

function* mergeKiteiMakor(action) {
  const { id, language } = action.payload;

  try {
    const { data } = yield call(Api.getAsset, `api/km_audio/build/${id}?language=${language}`);
    yield put(actions.mergeKiteiMakorSuccess({ id, language, status: data.status }));
  } catch (e) {
    yield put(actions.mergeKiteiMakorFailure({ id, language, status: e.message }));
  }
}

function* watchUnzip() {
  yield takeLatest(types['assets/unzip'], unzip);
}

function* watchUnzipList() {
  yield takeLatest(types['assets/unzipList'], unzipList);
}

function* watchDoc2Html() {
  yield takeLatest([types['assets/doc2html']], doc2Html);
}

function* watchFetchAsset() {
  yield takeLatest([types['assets/fetchAsset']], fetchAsset);
}

function* watchFetchPerson() {
  yield takeLatest([types['assets/fetchPerson']], fetchPerson);
}

function* watchFetchAbout() {
  yield takeLatest([types['assets/fetchAbout']], fetchAbout);
}

function* watchFetchTimeCode() {
  yield takeLatest([types['assets/fetchTimeCode']], fetchTimeCode);
}

function* watchFetchMarkup() {
  yield takeEvery(types['assets/fetchMarkup'], fetchMarkup);
}

function* watchFetchAnnotations() {
  yield takeEvery(types['assets/fetchAnnotations'], fetchAnnotations);
}

function* watchMergeKiteiMakor() {
  yield takeLatest(types['assets/mergeKiteiMakor'], mergeKiteiMakor);
}

export const sagas = [
  watchUnzip,
  watchUnzipList,
  watchDoc2Html,
  watchFetchAsset,
  watchFetchPerson,
  watchFetchAbout,
  watchFetchTimeCode,
  watchFetchMarkup,
  watchFetchAnnotations,
  watchMergeKiteiMakor
];

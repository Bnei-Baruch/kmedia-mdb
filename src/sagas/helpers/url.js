import { put, select } from 'redux-saga/effects';
import { push, replace } from '@lagunovsky/redux-react-router';

import { getQuery as urlGetQuery, stringify } from '../../helpers/url';

export function* getQuery() {
  const router = yield select(state => state.router);
  return urlGetQuery(router.location);
}

export function* updateQuery(updater) {
  const query = yield* getQuery();

  const { state, hash } = (typeof window !== 'undefined') && window.location;
  yield put(replace({ search: stringify(updater(query)), state, hash }));
}

export function* pushQuery(updater) {
  const query = yield* getQuery();
  yield put(push({ search: stringify(updater(query)) }));
}

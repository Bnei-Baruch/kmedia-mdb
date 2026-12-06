import { all } from 'redux-saga/effects';

import { sagas as playlist } from './playlist';

const allSagas = [
  ...playlist
];

export function* rootSaga() {
  yield all(allSagas.map(s => s()));
}

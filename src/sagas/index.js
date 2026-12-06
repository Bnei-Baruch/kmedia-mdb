import { all } from 'redux-saga/effects';

import { sagas as mdb } from './mdb';
import { sagas as playlist } from './playlist';

const allSagas = [
  ...mdb,
  ...playlist
];

export function* rootSaga() {
  yield all(allSagas.map(s => s()));
}

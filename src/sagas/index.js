import { all } from 'redux-saga/effects';

import { sagas as mdb } from './mdb';
import { sagas as filters } from './filters';
import { sagas as filtersAside } from './filtersAside';
import { sagas as my } from './my';
import { sagas as myNotes } from './myNotes';
import { sagas as playlist } from './playlist';

const allSagas = [
  ...mdb,
  ...filters,
  ...filtersAside,
  ...my,
  ...myNotes,
  ...playlist
];

export function* rootSaga() {
  yield all(allSagas.map(s => s()));
}

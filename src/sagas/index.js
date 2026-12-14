import { all } from 'redux-saga/effects';

import { sagas as mdb } from './mdb';
import { sagas as filters } from './filters';
import { sagas as filtersAside } from './filtersAside';
import { sagas as assets } from './assets';
import { sagas as my } from './my';
import { sagas as myNotes } from './myNotes';
import { sagas as playlist } from './playlist';
import { sagas as fetchImage } from './fetchImage';

const allSagas = [
  ...mdb,
  ...filters,
  ...filtersAside,
  ...assets,
  ...my,
  ...myNotes,
  ...playlist,
  ...fetchImage
];

export function* rootSaga() {
  yield all(allSagas.map(s => s()));
}

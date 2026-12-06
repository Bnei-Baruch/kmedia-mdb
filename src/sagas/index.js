import { all } from 'redux-saga/effects';

import { sagas as mdb } from './mdb';
import { sagas as preparePage } from './preparePage';
import { sagas as filters } from './filters';
import { sagas as filtersAside } from './filtersAside';
import { sagas as settings } from './settings';
import { sagas as assets } from './assets';
import { sagas as my } from './my';
import { sagas as myNotes } from './myNotes';
import { sagas as playlist } from './playlist';
import { sagas as fetchImage } from './fetchImage';

const allSagas = [
  ...mdb,
  ...preparePage,
  ...filters,
  ...filtersAside,
  ...settings,
  ...assets,
  ...my,
  ...myNotes,
  ...playlist,
  ...fetchImage
];

export function* rootSaga() {
  yield all(allSagas.map(s => s()));
}

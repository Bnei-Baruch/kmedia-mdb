import { takeLatest } from 'redux-saga/effects';

import { setTab } from './helpers/url';
import { types } from '../redux/modules/events';

function* watchSetTab() {
  yield takeLatest(types['events/setTab'], setTab);
}

export const sagas = [
  watchSetTab
];

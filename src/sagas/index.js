import { all } from 'redux-saga/effects';

const allSagas = [];

export function* rootSaga() {
  yield all(allSagas.map(s => s()));
}

import { configureStore } from '@reduxjs/toolkit';
import logger from 'redux-logger';
import createSagaMiddleware, { END } from 'redux-saga';

import { rootSaga } from '../sagas';
import sagaMonitor from '../sagas/helpers/sagaMonitor';

import { createPromiseTracker } from './middleware/trackPromises';
import { createRouterReducer as connectRouter } from '@lagunovsky/redux-react-router';
import { backendApi } from './api/backendApi';
import { chroniclesApi } from './api/chronicles';
import createMultiLanguageRouterMiddleware from './middleware/multiLanguageRouterMiddleware';
import assets from './modules/assets';
import auth from './modules/auth';
import bookmarkFilter from './modules/bookmarkFilter';
import chronicles from './modules/chronicles';
import fetchImage from './modules/fetchImage';
import filters from './modules/filters';
import filtersAside from './modules/filtersAside';
import lessons from './modules/lessons';
import mdb from './modules/mdb';
import my from './modules/my';
import myNotes from './modules/myNotes';
import player from './modules/player';
import playlist from './modules/playlist';
import publications from './modules/publications';
import recommended from './modules/recommended';
import search from './modules/search';
import settings from './modules/settings';
import sources from './modules/sources';
import tags from './modules/tags';
import textPage from './modules/textPage';
import trim from './modules/trim';
import { createListeners } from './listeners';

const isProduction = process.env.NODE_ENV === 'production';
const verboseDebug = false;

const setupMiddleware = (history, sagaMiddleware, tracker) => getDefaultMiddleware => {
  const middleware = getDefaultMiddleware({
    serializableCheck : false,
    immutableCheck    : false,
    actionCreatorCheck: false
  }).prepend(tracker ? [tracker.middleware] : []).concat(
    createMultiLanguageRouterMiddleware(history),
    backendApi.middleware,
    chroniclesApi.middleware,
    createListeners(),
    sagaMiddleware
  );
  // Conditionally add another middleware in dev
  if (verboseDebug) {
    middleware.push(logger);
  }

  return middleware;
};

const setupReducers = history => ({
  router                     : connectRouter(history),
  [backendApi.reducerPath]   : backendApi.reducer,
  [chroniclesApi.reducerPath]: chroniclesApi.reducer,

  settings,
  lessons,
  publications,
  filters,
  filtersAside,
  sources,
  tags,
  mdb,
  search,
  assets,
  recommended,
  chronicles,
  auth,
  my,
  myNotes,
  bookmarkFilter,
  trim,
  player,
  playlist,
  fetchImage,
  textPage
});

// trackPromises: keep dispatched promises for `store.settled()`; on by default on the server only.
export function createStore(preloadedState, history, { trackPromises = typeof window === 'undefined' } = {}) {
  console.log('configureStore, apply middleware');
  const sagaMiddleware = createSagaMiddleware(
    verboseDebug ? { sagaMonitor: sagaMonitor(), logger: console.log } : {}
  );
  const tracker = trackPromises ? createPromiseTracker() : null;
  const store   = configureStore({
    preloadedState,
    reducer   : setupReducers(history),
    middleware: setupMiddleware(history, sagaMiddleware, tracker),
    // Turn off devtools in prod, or pass options in dev
    devTools: !isProduction
  });

  // used server side
  store.settled         = tracker?.settled;
  store.rootSagaPromise = sagaMiddleware.run(rootSaga).toPromise();
  store.stopSagas       = () => store.dispatch(END);
  store.sagaMiddleWare  = sagaMiddleware;
  return store;
}

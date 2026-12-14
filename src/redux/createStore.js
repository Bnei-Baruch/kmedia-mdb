import { configureStore } from '@reduxjs/toolkit';
import logger from 'redux-logger';

import { createPromiseTracker } from './middleware/trackPromises';
import { backendApi } from './api/backendApi';
import { chroniclesApi } from './api/chronicles';
import { personalApi } from './api/personalApi';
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

const setupMiddleware = (history, tracker) => getDefaultMiddleware => {
  const middleware = getDefaultMiddleware({
    serializableCheck : false,
    immutableCheck    : false,
    actionCreatorCheck: false,
    // Thunks read and change the url through history (their third argument).
    thunk             : { extraArgument: { history } }
  }).prepend(tracker ? [tracker.middleware] : []).concat(
    backendApi.middleware,
    chroniclesApi.middleware,
    personalApi.middleware,
    createListeners(history)
  );
  // Conditionally add another middleware in dev
  if (verboseDebug) {
    middleware.push(logger);
  }

  return middleware;
};

const setupReducers = () => ({
  [backendApi.reducerPath]   : backendApi.reducer,
  [chroniclesApi.reducerPath]: chroniclesApi.reducer,
  [personalApi.reducerPath]  : personalApi.reducer,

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
  const tracker = trackPromises ? createPromiseTracker() : null;
  const store   = configureStore({
    preloadedState,
    reducer   : setupReducers(),
    middleware: setupMiddleware(history, tracker),
    // Turn off devtools in prod, or pass options in dev
    devTools: !isProduction
  });

  // The server renders once every fetch started for the page is done.
  store.settled = tracker?.settled;
  // The url, for the SSR loaders (components use react-router's hooks).
  store.history = history;
  return store;
}

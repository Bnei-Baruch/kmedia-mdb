import { createListenerMiddleware } from '@reduxjs/toolkit';

import { startAuthListeners } from './auth';
import { startFiltersListeners } from './filters';
import { startMyListeners } from './my';
import { startSettingsListeners } from './settings';

/**
 * Side effects of actions (what small sagas did), one middleware per store.
 * Effects read and change the url through extra.history.
 */
export const createListeners = history => {
  const listeners = createListenerMiddleware({ extra: { history } });
  startSettingsListeners(listeners.startListening);
  startAuthListeners(listeners.startListening);
  startFiltersListeners(listeners.startListening);
  startMyListeners(listeners.startListening);
  return listeners.middleware;
};

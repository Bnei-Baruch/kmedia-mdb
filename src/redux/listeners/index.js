import { createListenerMiddleware } from '@reduxjs/toolkit';

import { startFiltersListeners } from './filters';
import { startSettingsListeners } from './settings';

/** Side effects of actions (what small sagas did), one middleware per store. */
export const createListeners = () => {
  const listeners = createListenerMiddleware();
  startSettingsListeners(listeners.startListening);
  startFiltersListeners(listeners.startListening);
  return listeners.middleware;
};

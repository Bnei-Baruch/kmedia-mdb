import isEqual from 'lodash/isEqual';

import { actions, selectors as settings } from '../modules/settings';
import { backendApi } from './backendApi';
import { wholeMusic } from './music';
import { wholeSimpleMode } from './simpleMode';

/**
 * The one way to change the content language list (language menu, server
 * render). A list equal to the current one changes nothing: setContentLanguages
 * empties mdb and other slices, and queries whose args stay the same would not
 * fetch again. Otherwise it sets the list and refetches what depends on it.
 */
export const changeContentLanguages = contentLanguages => (dispatch, getState) => {
  if (isEqual(contentLanguages, settings.getContentLanguages(getState().settings, true /* skipFlags */))) {
    return;
  }

  dispatch(actions.setContentLanguages({ contentLanguages }));
  dispatch(backendApi.util.invalidateTags([wholeSimpleMode, wholeMusic]));
};

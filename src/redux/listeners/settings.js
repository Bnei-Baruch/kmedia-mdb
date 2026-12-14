import { setDayjsLocale } from '../../helpers/dayjs';
import { changeDirection, getCurrentDirection, getLanguageDirection } from '../../helpers/i18n-utils';
import i18n from '../../helpers/i18nnext';
import logger from '../../logger/logger.js';
import { actions as settingsActions } from '../modules/settings';
import { actions as mdbActions } from '../modules/mdb';
import { settingsGetUILangSelector } from '../selectors';

const NAMESPACE = 'settings_listeners';

const changeDirectionIfNeeded = language => {
  const currentDirection = getCurrentDirection() || 'ltr';
  const newDirection     = getLanguageDirection(language);

  if (currentDirection !== newDirection) {
    changeDirection(newDirection);
  }
};

/**
 * A new UI language (from the settings or the url) switches i18n, the dates'
 * locale and the page direction, and reloads sources, tags and persons in it.
 * On the server the renderer loads those itself (and i18n per request), so
 * only the dates' locale changes there.
 */
export const startSettingsListeners = startListening => startListening({
  predicate: action => settingsActions.setUILanguage.match(action) || settingsActions.setURLLanguage.match(action),
  effect   : (action, { dispatch, getState }) => {
    const uiLang    = settingsGetUILangSelector(getState());
    const newUILang = (settingsActions.setURLLanguage.match(action) ? action.payload : action.payload.uiLang) || uiLang;
    const isClient  = typeof window !== 'undefined';

    if (isClient) {
      i18n.changeLanguage(newUILang, err => {
        if (err) {
          logger.error(NAMESPACE, `Error switching to ${newUILang}: ${err}`);
        }
      });
    }

    setDayjsLocale(newUILang);
    changeDirectionIfNeeded(newUILang);

    if (isClient) {
      dispatch(mdbActions.fetchSQData());
    }
  }
});

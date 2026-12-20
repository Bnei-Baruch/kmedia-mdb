import { COOKIE_CONTENT_LANGS, COOKIE_LOGGED_IN, COOKIE_SHOW_ALL_CONTENT, COOKIE_UI_LANG } from '../src/helpers/consts';
import { initialState as settingsInitialState, onSetUrlLanguage } from '../src/redux/modules/settings';

/**
 * Languages a server render starts from. The UI and content languages come
 * from the cookies; the path language becomes the URL language only when it
 * differs from the cookie UI language, as LanguageRouter does in the browser.
 * Otherwise the server would ask for the path language only and the browser,
 * right after hydration, for the cookie languages: a second request with other
 * args, and the page swaps its content.
 */
export const ssrSettings = (uiLang, cookies) => {
  const cookieUILang         = cookies[COOKIE_UI_LANG] || uiLang;
  let cookieContentLanguages = cookies[COOKIE_CONTENT_LANGS] || [uiLang];
  if (typeof cookieContentLanguages === 'string' || cookieContentLanguages instanceof String) {
    cookieContentLanguages = cookieContentLanguages.split(',');
  }

  const settings = {
    ...settingsInitialState,
    showAllContent: cookies[COOKIE_SHOW_ALL_CONTENT] === 'true' || false
  };
  if (uiLang !== cookieUILang) {
    onSetUrlLanguage(settings, uiLang);
  }

  // The server never knows the user; the cookie says whether one was logged in last time.
  const auth = { user: undefined, token: null, likelyLoggedIn: cookies[COOKIE_LOGGED_IN] === 'true' };

  return { settings, auth, cookieUILang, cookieContentLanguages };
};

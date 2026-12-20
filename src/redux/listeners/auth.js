import { COOKIE_LOGGED_IN } from '../../helpers/consts';
import { actions as authActions } from '../modules/auth';

/**
 * The logged-in cookie follows the user Keycloak gave: set while there is one, removed when there is
 * none. The server reads it to render the header logged in (see auth.likelyLoggedIn).
 */
export const startAuthListeners = startListening => startListening({
  predicate: action => authActions.updateUser.match(action) || authActions.updateToken.match(action),
  effect   : (action, { getState }) => {
    if (typeof document === 'undefined') {
      return;
    }

    // Secure only over https: the dev servers are plain http, where the browser drops a Secure cookie.
    const secure = window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = getState().auth.user
      ? `${COOKIE_LOGGED_IN}=true; path=/; Max-Age=${30 * 24 * 60 * 60}; SameSite=Lax${secure}`
      : `${COOKIE_LOGGED_IN}=; path=/; Max-Age=0; SameSite=Lax${secure}`;
  }
});

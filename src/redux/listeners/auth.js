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

    document.cookie = getState().auth.user
      ? `${COOKIE_LOGGED_IN}=true; path=/; Max-Age=${30 * 24 * 60 * 60}; SameSite=Lax`
      : `${COOKIE_LOGGED_IN}=; path=/; Max-Age=0; SameSite=Lax`;
  }
});

import { createMemoryHistory } from 'history';

import { createStore } from '../createStore';
import { actions as authActions } from '../modules/auth';
import { COOKIE_LOGGED_IN } from '../../helpers/consts';

const loggedInCookie = () => document.cookie.split('; ').find(c => c.startsWith(`${COOKIE_LOGGED_IN}=`));

describe('auth listeners', () => {
  afterEach(() => {
    document.cookie = `${COOKIE_LOGGED_IN}=; path=/; Max-Age=0`;
  });

  it('the logged-in cookie is set with a user and removed without one', () => {
    const store = createStore({ auth: { user: { id: 'u1', name: 'User' }, token: null } }, createMemoryHistory());

    store.dispatch(authActions.updateToken('token'));
    expect(loggedInCookie()).toBe(`${COOKIE_LOGGED_IN}=true`);

    store.dispatch(authActions.updateUser(null));
    expect(loggedInCookie()).toBeUndefined();
  });

  // initKC answered without a user: the app dispatches the null token.
  it('a null token removes the cookie', () => {
    document.cookie = `${COOKIE_LOGGED_IN}=true; path=/`;
    const store = createStore(undefined, createMemoryHistory());

    store.dispatch(authActions.updateToken(null));

    expect(loggedInCookie()).toBeUndefined();
  });
});

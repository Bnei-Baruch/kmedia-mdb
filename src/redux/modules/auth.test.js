import { selectors } from './auth';

const user = { id: 'u1', name: 'User' };
const state = (auth, isClient) => selectors.getLoginState(auth, isClient);

describe('auth getLoginState', () => {
  // The server render and the hydrating one: only the cookie's guess, never the user.
  it.each([
    [{ user: undefined, likelyLoggedIn: true }, 'pending'],
    [{ user: undefined, likelyLoggedIn: false }, false],
    [{ user, likelyLoggedIn: true }, 'pending'],
    [{ user, likelyLoggedIn: false }, false]
  ])('before hydration %o is %s', (auth, expected) => {
    expect(state(auth, false)).toBe(expected);
  });

  it.each([
    [{ user, likelyLoggedIn: true }, true],
    [{ user, likelyLoggedIn: false }, true],
    [{ user: null, likelyLoggedIn: true }, false],
    [{ user: undefined, likelyLoggedIn: true }, false]
  ])('after hydration %o is %s', (auth, expected) => {
    expect(state(auth, true)).toBe(expected);
  });
});

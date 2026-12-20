import { createSlice } from '@reduxjs/toolkit';

const authSlice = createSlice({
  name        : 'auth',
  // likelyLoggedIn: the server render's guess from the logged-in cookie, until Keycloak answers.
  initialState: { user: undefined, token: null, likelyLoggedIn: false },

  reducers: {
    updateUser : (state, { payload }) => {
      state.user = payload;
      if (!payload) {
        state.token = null;
      }
    },
    updateToken: (state, { payload }) => {
      state.token = payload;
      if (!payload) {
        state.user = null;
      }
    }
  },

  selectors: {
    getUser : state => state.user,
    getToken: state => state.token,
    // In the browser after hydration: whether there is a user. In the server render and the
    // hydrating one (which must match it): 'pending' when the cookie says logged in, else false.
    getLoginState: (state, isClient) => {
      if (isClient) return !!state.user;
      return state.likelyLoggedIn ? 'pending' : false;
    }
  }
});

export default authSlice.reducer;

export const { actions } = authSlice;

export const types = Object.fromEntries(new Map(
  Object.values(authSlice.actions).map(a => [a.type, a.type])
));

export const selectors = authSlice.getSelectors();

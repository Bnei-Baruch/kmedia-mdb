import { createSlice } from '@reduxjs/toolkit';
import { actions as player } from './player';
import { actions as search } from './search';
import { searchApi } from '../api/search';

// clientChronicles.onAction keys on these. They keep the shape the search saga
// used to dispatch, now built from searchApi results.
// A search event is per search the user sees (SearchResults sends searchShown),
// not per fetch: a cached result is a search too, as each saga run was.
export const CHRONICLES_SEARCH       = 'search/searchSuccess';
export const CHRONICLES_AUTOCOMPLETE = 'search/autocompleteSuccess';
// Per fetch: the recommendations widget fetches on each mount.
export const CHRONICLES_RECOMMEND    = 'recommended/fetchRecommendedSuccess';

const onAction = (state, action) => {
  state.actionsCount += 1;
  state.lastAction   = action;
};

// Resolved per action: importing searchApi here is part of an import cycle.
// (Endpoints are shared by all injections; recommended may not be injected yet.)
const fulfilled = name => action => !!searchApi.endpoints[name]?.matchFulfilled(action);

const onSearch = (state, { payload: { args: a, result } }) => onAction(state, {
  type   : CHRONICLES_SEARCH,
  payload: {
    searchResults: result,
    searchRequest: {
      q                : a.q,
      sortBy           : a.sortBy,
      ui_language      : a.uiLanguage,
      content_languages: a.contentLanguages,
      deb              : a.deb,
      pageNo           : a.pageNo,
      pageSize         : a.pageSize,
      searchId         : result.search_result?.searchId
    }
  }
});

const onAutocomplete = (state, { payload, meta: { arg: { originalArgs: a } } }) => onAction(state, {
  type   : CHRONICLES_AUTOCOMPLETE,
  payload: {
    suggestions: payload,
    request    : {
      q                : a.q,
      ui_language      : a.uiLanguage,
      content_languages: a.contentLanguages,
      autocomplete_id  : payload.autocompleteId
    }
  }
});

const onRecommend = (state, { payload: { feeds, requestData } }) => onAction(state, {
  type   : CHRONICLES_RECOMMEND,
  payload: { feeds, requestData }
});

const chronicles = createSlice({
  name        : 'chronicles',
  initialState: {
    actionsCount: 0,
    lastAction  : null,
    event       : null
  },

  reducers     : {
    userInactive: () => ({}),
    pauseOnLeave: state => void (state.event = 'player-stop'),
    searchShown : onSearch
  },
  extraReducers: builder => {
    builder
      .addCase(player.playerPlay, state => void (state.event = 'player-play'))
      .addCase(player.playerPause, state => void (state.event = 'player-stop'))
      .addCase(player.playerComplete, state => void (state.event = 'player-stop'))   // the end of the file ends the play
      .addCase(player.playerRemove, state => void (state.event = 'player-stop'))
      .addCase(player.playerToggleMute, state => void (state.event = 'mute-unmute'))

      // AI (reasoning) search: a start, a delivered result, a cancel and a failure.
      .addCase(search.reasoningStarted, onAction)
      .addCase(search.reasoningSearchSuccess, onAction)
      .addCase(search.reasoningCanceled, onAction)
      .addCase(search.reasoningFailure, onAction)

      .addMatcher(fulfilled('autocomplete'), onAutocomplete)
      .addMatcher(fulfilled('recommended'), onRecommend);
  },
  selectors    : {
    getLastAction  : state => state.lastAction,
    getActionsCount: state => state.actionsCount,
    getEvent       : state => state.event
  }
});

export default chronicles.reducer;

export const { actions } = chronicles;

export const types = Object.fromEntries(new Map(
  Object.values(chronicles.actions).map(a => [a.type, a.type])
));

export const selectors = chronicles.getSelectors();

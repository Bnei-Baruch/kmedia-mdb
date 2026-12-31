import { createSlice } from '@reduxjs/toolkit';

// Regular search is searchApi (RTK Query) driven by the url. This slice keeps
// what the url can't: the agentic (reasoning) conversation, run by the thunks
// in redux/api/agenticSearch.js, and the last search type picked on the
// results page, so the header search box keeps it on other pages.

export const SEARCH_TYPES = {
  REGULAR: 'regular',
  AGENTIC: 'agentic',
  AGENTIC_RAPID: 'agentic_rapid'
};

export const REASONING_QUERY_TOO_LONG_ERROR = 'reasoning_search_query_too_long';

export const isAgenticSearchType = searchType => (
  searchType === SEARCH_TYPES.AGENTIC || searchType === SEARCH_TYPES.AGENTIC_RAPID
);

// Build-time setting: both (default), rapid, non-rapid, or none.
const agenticSearchMode = process.env.REACT_APP_AGENTIC_SEARCH_MODE || 'both';
export const AGENTIC_SEARCH_ENABLED = ['both', 'non-rapid'].includes(agenticSearchMode);
export const AGENTIC_RAPID_SEARCH_ENABLED = ['both', 'rapid'].includes(agenticSearchMode);
export const DEFAULT_AGENTIC_SEARCH_TYPE = AGENTIC_RAPID_SEARCH_ENABLED
  ? SEARCH_TYPES.AGENTIC_RAPID
  : AGENTIC_SEARCH_ENABLED ? SEARCH_TYPES.AGENTIC : SEARCH_TYPES.REGULAR;

export const availableSearchType = searchType => {
  if (!isAgenticSearchType(searchType)) {
    return SEARCH_TYPES.REGULAR;
  }

  const enabled = searchType === SEARCH_TYPES.AGENTIC_RAPID ? AGENTIC_RAPID_SEARCH_ENABLED : AGENTIC_SEARCH_ENABLED;
  return enabled ? searchType : DEFAULT_AGENTIC_SEARCH_TYPE;
};

const initialState = {
  searchType: SEARCH_TYPES.REGULAR,
  reasoning : {
    result          : null,
    previousSearches: [],
    status          : null,
    requestKind     : null,
    finishedEarly   : false,
    runId           : 0,
    wip             : false
  }
};

const searchSlice = createSlice({
  name: 'search',
  initialState,

  reducers: {
    setSearchType       : (state, { payload }) => void (state.searchType = availableSearchType(payload)),
    reasoningSearchStart: (state, { payload } = {}) => {
      const r = state.reasoning;
      r.wip   = true;
      r.runId += 1;   // follow-ups share a session_id, not a run
      if (!payload?.keepResult) {
        r.result           = null;
        r.previousSearches = [];
      }

      r.requestKind   = payload?.requestKind || 'initial';
      r.finishedEarly = false;
      r.status        = {
        session_id: payload?.sessionId,
        state     : 'pending',
        phase     : 'pending',
        done      : false,
        query     : payload?.query
      };
    },
    // Only for Chronicles: the backend started the run.
    reasoningStarted      : () => {},
    reasoningFinishPressed: state => void (state.reasoning.finishedEarly = true),
    reasoningCanceled     : state => {
      const r  = state.reasoning;
      r.wip    = false;
      r.status = { ...r.status, state: 'canceled', phase: 'canceled', done: true };
    },
    reasoningSearchSuccess: (state, { payload }) => {
      const r = state.reasoning;
      if (r.requestKind === 'followup' && r.result) {
        r.previousSearches.push(r.result);
      } else if (r.requestKind !== 'followup') {
        r.previousSearches = [];
      }

      r.wip    = false;
      r.result = {
        ...payload.searchResults,
        display_query: payload.query || payload.searchResults.query,
        is_rapid     : payload.searchType === SEARCH_TYPES.AGENTIC_RAPID
      };
      r.requestKind = null;
      r.status      = {
        session_id: payload.searchResults.session_id || r.status?.session_id,
        state     : 'completed',
        phase     : 'done',
        done      : true,
        query     : payload.query || r.status?.query
      };
    },
    reasoningStatusUpdate: (state, { payload }) => {
      const r  = state.reasoning;
      r.status = { ...payload, query: payload.query || r.status?.query };
      if (payload?.state === 'canceled' || payload?.phase === 'canceled') {
        r.wip = false;
      }
    },
    reasoningFailure: state => void (state.reasoning.wip = false)
  },

  selectors: {
    getSearchType               : state => availableSearchType(state.searchType),
    getReasoningPreviousSearches: state => state.reasoning.previousSearches,
    getReasoningRequestKind     : state => state.reasoning.requestKind,
    getReasoningResult          : state => state.reasoning.result,
    getReasoningStatus          : state => state.reasoning.status,
    getReasoningWip             : state => state.reasoning.wip
  }
});

export default searchSlice.reducer;

export const { actions } = searchSlice;

export const selectors = searchSlice.getSelectors();

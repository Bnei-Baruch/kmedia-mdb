
import { getQuery, toSearch } from '../../helpers/url';
import { actions, isAgenticSearchType, SEARCH_TYPES, selectors } from '../modules/search';
import { settingsGetUILangSelector } from '../selectors';
import { searchApi } from './search';

/*
 * Agentic (reasoning) search: start a session on the backend, poll its status
 * until it is done, then fetch the result. The conversation (result, earlier
 * turns, status) lives in the search slice; the url keeps search_type and
 * session_id, so a reload or a shared link restores the session.
 *
 * Client only: it needs a signed-in user.
 */

// Tests shorten the wait between status polls.
export const timing = { statusPollIntervalMs: 2500 };

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

const connectionRefusedMessage = 'Connection refused. No response from server';

const isDebEnabled = deb => deb === true || deb === 'true';

const reasoningStatusCompleted = status => !!status && (status.done || status.state === 'completed');
const reasoningStatusFailed    = status => !!status && (status.state === 'failed' || status.phase === 'error');
const reasoningStatusCanceled  = status => !!status && (status.state === 'canceled' || status.phase === 'canceled');
/** The session ended without a result: canceled, or failed. */
export const reasoningStatusEnded = status => reasoningStatusFailed(status) || reasoningStatusCanceled(status);
const reasoningStatusTerminal  = status => reasoningStatusCompleted(status) || reasoningStatusFailed(status) || reasoningStatusCanceled(status);
const reasoningSearchIsRapid   = searchType => searchType === SEARCH_TYPES.AGENTIC_RAPID;

const isConnectionRefused  = err => err?.code === 'ERR_CONNECTION_REFUSED';
const responseStatus       = value => value?.http_status || value?.status || value?.response?.status;
const isNotFound           = value => responseStatus(value) === 404;
const combineFollowupQuery = (originalQuery, followupQuery) => [originalQuery, followupQuery].filter(Boolean).join('; ');

export const sameSearchQuery = (a, b) => (a || '').trim() === (b || '').trim();

const reasoningState  = getState => getState().search.reasoning;
const reasoningStatus = getState => selectors.getReasoningStatus(getState().search);

// What Chronicles logs about the run in the store.
const currentRun = getState => {
  const { status, requestKind } = reasoningState(getState);
  return { sessionId: status?.session_id, query: status?.query, requestKind };
};

const isRunning = (getState, sessionId) => reasoningState(getState).wip && reasoningStatus(getState)?.session_id === sessionId;

const reasoningErrorMessage = err => {
  if (isConnectionRefused(err)) {
    return connectionRefusedMessage;
  }

  return err?.response?.data?.error || err?.message || 'Reasoning search failed';
};

const failedReasoningStatus = (sessionId, error, httpStatus) => {
  const data = typeof error === 'string' ? {} : error?.response?.data || {};

  return {
    session_id       : sessionId,
    state            : 'failed',
    phase            : 'error',
    done             : true,
    http_status      : httpStatus,
    message          : typeof error === 'string' ? error : reasoningErrorMessage(error),
    code             : data.code,
    field            : data.field,
    max_characters   : data.max_characters,
    actual_characters: data.actual_characters
  };
};

const buildReasoningError = (message, response = null) => {
  const error = new Error(message || 'Reasoning search failed');

  error.response = response || {
    status    : 500,
    statusText: 'Reasoning search failed',
    data      : { error: message || 'Reasoning search failed' }
  };

  return error;
};

// RTK Query errors ({ status, data } or { status: 'FETCH_ERROR' }) as the
// Error with a response that the status and messages above read.
const toReasoningError = e => {
  if (typeof e?.status === 'number') {
    return buildReasoningError(e.data?.error || `Request failed with status code ${e.status}`, {
      status    : e.status,
      statusText: `${e.status}`,
      data      : e.data
    });
  }

  if (e?.status === 'FETCH_ERROR') {
    const error = new Error(connectionRefusedMessage);
    error.code  = 'ERR_CONNECTION_REFUSED';
    return error;
  }

  return e instanceof Error ? e : buildReasoningError(e?.error);
};

// track: false keeps the polls out of the store's mutation cache.
const request = (dispatch, endpoint, arg) => dispatch(searchApi.endpoints[endpoint].initiate(arg, { track: false }))
  .unwrap()
  .catch(e => {
    throw toReasoningError(e);
  });

// Replace parts of the url query, as the user's own url changes do.
// history keeps the entry's state only as replace's second argument.
const updateUrlQuery = patch => (dispatch, getState, { history }) => {
  const { location } = history;
  history.replace({ search: toSearch({ ...getQuery(location), ...patch }), hash: location.hash }, location.state);
};

const setUrlSession = sessionId => updateUrlQuery({ session_id: sessionId });

// The status, or a failed status when the backend answers an error. Never throws.
const fetchReasoningStatus = async (dispatch, sessionId) => {
  try {
    return (await request(dispatch, 'reasoningStatus', sessionId)) || null;
  } catch (err) {
    if (isConnectionRefused(err)) {
      return failedReasoningStatus(sessionId, connectionRefusedMessage);
    }

    const httpStatus = err?.response?.status;
    return httpStatus ? failedReasoningStatus(sessionId, err, httpStatus) : null;
  }
};

/**
 * A follow-up whose session expired: find the original search in the cache
 * and follow up on it, or start over with both questions in one query.
 */
export const recoverFollowupRequest = async (dispatch, { originalQuery, followupQuery, uiLang, deb, originalIsRapid, followupIsRapid }) => {
  let cacheData = null;
  try {
    cacheData = await request(dispatch, 'reasoningCache', { q: originalQuery, ui_language: uiLang, is_rapid: originalIsRapid });
  } catch {
    cacheData = null;
  }

  if (cacheData?.cache_hit && cacheData.session_id) {
    return {
      keepResult : true,
      resultQuery: followupQuery,
      request    : {
        q          : followupQuery,
        session_id : cacheData.session_id,
        ui_language: uiLang,
        deb        : isDebEnabled(deb),
        is_rapid   : followupIsRapid
      }
    };
  }

  const fallbackQuery = combineFollowupQuery(originalQuery, followupQuery);
  return {
    keepResult : false,
    resultQuery: fallbackQuery,
    request    : {
      q          : fallbackQuery,
      ui_language: uiLang,
      deb        : isDebEnabled(deb),
      is_rapid   : followupIsRapid
    }
  };
};

// Polls until the session is done; null when another session took over.
const pollReasoningStatus = async (dispatch, getState, sessionId) => {
  for (;;) {
    const current = reasoningStatus(getState);
    if (current?.session_id !== sessionId) {
      return null;
    }

    if (reasoningStatusTerminal(current)) {
      return current;
    }

    // Polling: each request waits for the one before.
    // eslint-disable-next-line no-await-in-loop
    const status = await fetchReasoningStatus(dispatch, sessionId);
    if (status) {
      const next = reasoningStatus(getState);
      if (next?.session_id !== sessionId) {
        return null;
      }

      if (reasoningStatusTerminal(next)) {
        return next;
      }

      dispatch(actions.reasoningStatusUpdate(status));
      if (reasoningStatusCanceled(status)) {
        // Canceled elsewhere, e.g. in another tab.
        dispatch(actions.reasoningCanceled(currentRun(getState)));
      }

      if (reasoningStatusTerminal(status)) {
        return status;
      }
    }

    // eslint-disable-next-line no-await-in-loop
    await delay(timing.statusPollIntervalMs);
  }
};

// stale: a newer search started (it may not have reached the store yet).
// restored: the session came from the url (a reload, a shared link) already done. One still running is not
// restored: its answer was not logged yet.
const fetchReasoningResult = async (dispatch, getState, sessionId, query, searchType, stale = () => false, restored = false) => {
  if (stale() || reasoningStatus(getState)?.session_id !== sessionId) {
    return;
  }

  const data = await request(dispatch, 'reasoningResult', sessionId);
  if (stale()) {
    return;
  }

  if (!data) {
    throw buildReasoningError('Failed to fetch reasoning search result');
  }

  // !wip: the result is already in (finish-now and the polling both fetch it),
  // or the run was canceled or failed meanwhile.
  if (!isRunning(getState, sessionId)) {
    return;
  }

  // requestKind, restored and finishedEarly are for Chronicles (the reducer reads the kind from the state).
  const { requestKind, finishedEarly } = reasoningState(getState);
  dispatch(actions.reasoningSearchSuccess({ searchResults: data, query, searchType, requestKind, restored, finishedEarly }));
};

// Only the run in progress can fail: not one that was delivered, canceled or replaced meanwhile.
const reportFailure = (dispatch, getState, sessionId, err, restored = false) => {
  if (!isRunning(getState, sessionId)) {
    return;
  }

  dispatch(actions.reasoningStatusUpdate(failedReasoningStatus(sessionId, err, responseStatus(err))));
  // The payload is for Chronicles: it logs the failed run.
  dispatch(actions.reasoningFailure({ ...currentRun(getState), restored }));
};

// A new search replaces the running one: Chronicles logs the old run as canceled,
// unless it ended while the new search was checking the cache.
const cancelReplacedRun = (dispatch, getState, sessionId) => {
  if (sessionId && isRunning(getState, sessionId)) {
    dispatch(actions.reasoningCanceled(currentRun(getState)));
  }
};

// Polls a started session to its result. Runs on its own: a newer search
// doesn't stop it, it stops when the store moves to another session.
const runReasoningSession = async (dispatch, getState, sessionId, query, searchType) => {
  try {
    const finalStatus = await pollReasoningStatus(dispatch, getState, sessionId);
    // Not running: canceled, replaced, or finish-now already delivered it.
    if (!isRunning(getState, sessionId)) {
      return;
    }

    if (reasoningStatusFailed(finalStatus)) {
      throw buildReasoningError(finalStatus?.message || 'Reasoning search failed');
    }

    await fetchReasoningResult(dispatch, getState, sessionId, query, searchType);
  } catch (err) {
    reportFailure(dispatch, getState, sessionId, err);
  }
};

// Like the saga's takeLatest: a newer search or follow-up makes an older one
// stop at its next step. Sessions it already started poll on.
let latestRun = 0;

/**
 * Runs an agentic search for query, or a follow-up question on the current
 * result. Resolves when the session is started (or restored, or answered
 * from the cache); polling goes on in the background.
 *
 * restoreSessionId: the url's session to show instead of starting one (a
 * reload, a shared link). It starts over when the session is gone.
 */
export const agenticSearch = ({ query, searchType, deb, followupQuery, restoreSessionId }) => async (dispatch, getState) => {
  const run      = ++latestRun;
  const stale    = () => run !== latestRun;
  const isFollowup = followupQuery !== undefined;
  const uiLang   = settingsGetUILangSelector(getState());
  const { result: previousResult, previousSearches, status: previousStatus } = reasoningState(getState);

  const sessionIdFromPrevious = previousResult?.session_id;
  const runningSessionId      = !reasoningStatusTerminal(previousStatus) ? previousStatus?.session_id : null;
  const originalResult        = previousSearches?.[0] || previousResult;
  const originalQuery         = originalResult?.query || query?.trim();
  const originalIsRapid       = typeof originalResult?.is_rapid === 'boolean'
    ? originalResult.is_rapid
    : reasoningSearchIsRapid(searchType);
  const q                     = isFollowup ? followupQuery?.trim() : query?.trim();
  let resultQuery             = isFollowup ? q : query;
  let req                     = {
    q,
    session_id       : isFollowup ? sessionIdFromPrevious : undefined,
    cancel_session_id: !isFollowup && !restoreSessionId ? runningSessionId : undefined,
    ui_language      : uiLang,
    deb              : isDebEnabled(deb),
    is_rapid         : reasoningSearchIsRapid(searchType)
  };

  if (!isAgenticSearchType(searchType) || !q) {
    return;
  }

  if (isFollowup && (!sessionIdFromPrevious || previousResult.followups_remaining <= 0)) {
    return;
  }

  try {
    if (restoreSessionId && !isFollowup) {
      if (runningSessionId !== restoreSessionId) {
        cancelReplacedRun(dispatch, getState, runningSessionId);
      }

      dispatch(actions.reasoningSearchStart({ sessionId: restoreSessionId, query: resultQuery }));
      const status = await fetchReasoningStatus(dispatch, restoreSessionId);
      if (stale()) {
        return;
      }

      // Url sessions expire on the backend: a 404 starts the search over.
      if (status && !isNotFound(status)) {
        dispatch(actions.reasoningStatusUpdate(status));
        if (reasoningStatusCompleted(status)) {
          try {
            await fetchReasoningResult(dispatch, getState, restoreSessionId, query, searchType, stale, true);
            return;
          } catch (err) {
            if (!isNotFound(err)) {
              throw err;
            }
          }
        }

        if (!reasoningStatusFailed(status) && !reasoningStatusCanceled(status)) {
          runReasoningSession(dispatch, getState, restoreSessionId, query, searchType);
          return;
        }
      }

      dispatch(setUrlSession(null));
    }

    if (!isFollowup && reasoningSearchIsRapid(searchType)) {
      let cacheData = null;
      try {
        cacheData = await request(dispatch, 'reasoningCache', { q, ui_language: uiLang, is_rapid: true });
      } catch {
        cacheData = null;
      }

      if (stale()) {
        return;
      }

      const cacheSessionId = cacheData?.cache_hit ? cacheData.session_id : null;
      if (cacheSessionId) {
        if (runningSessionId && runningSessionId !== cacheSessionId) {
          // Best effort: the cached result is good either way.
          request(dispatch, 'reasoningCancel', runningSessionId).catch(() => null);
          cancelReplacedRun(dispatch, getState, runningSessionId);
        }

        dispatch(actions.reasoningSearchStart({ sessionId: cacheSessionId, query: resultQuery }));
        dispatch(setUrlSession(cacheSessionId));
        await fetchReasoningResult(dispatch, getState, cacheSessionId, query, searchType, stale);
        return;
      }
    }

    cancelReplacedRun(dispatch, getState, req.cancel_session_id);
    dispatch(actions.reasoningSearchStart({
      keepResult : isFollowup,
      sessionId  : req.session_id,
      requestKind: isFollowup ? 'followup' : 'initial',
      query      : resultQuery
    }));

    // A follow-up has its session from the start, so it can be canceled before /start answers.
    const stopped = () => stale() || !reasoningState(getState).wip;
    let startData;
    try {
      startData = await request(dispatch, 'reasoningStart', req);
    } catch (err) {
      if (!isFollowup || !isNotFound(err)) {
        throw err;
      }

      if (stopped()) {
        return;
      }

      // The follow-up's session expired.
      const recovery = await recoverFollowupRequest(dispatch, {
        originalQuery,
        followupQuery  : q,
        uiLang,
        deb,
        originalIsRapid,
        followupIsRapid: reasoningSearchIsRapid(searchType)
      });
      if (stopped()) {
        return;
      }

      ({ request: req, resultQuery } = recovery);
      if (!recovery.keepResult) {
        dispatch(updateUrlQuery({ q: resultQuery, session_id: null }));
        dispatch(actions.reasoningSearchStart({ query: resultQuery }));
      }

      startData = await request(dispatch, 'reasoningStart', req);
    }

    if (stopped()) {
      return;
    }

    const sessionId = startData?.session_id || req.session_id || sessionIdFromPrevious;
    if (!sessionId) {
      throw buildReasoningError('Reasoning search did not return a session ID');
    }

    dispatch(setUrlSession(sessionId));
    dispatch(actions.reasoningStatusUpdate({ session_id: sessionId, state: 'pending', phase: 'pending', done: false, query: resultQuery }));
    dispatch(actions.reasoningStarted({ ...currentRun(getState), searchType }));
    runReasoningSession(dispatch, getState, sessionId, resultQuery, searchType);
  } catch (err) {
    if (!stale()) {
      const sessionId = reasoningStatus(getState)?.session_id;
      reportFailure(dispatch, getState, sessionId, err, !!restoreSessionId && sessionId === restoreSessionId);
    }
  }
};

export const cancelAgenticSearch = () => async (dispatch, getState, { history }) => {
  const sessionId = reasoningStatus(getState)?.session_id;
  if (!sessionId) {
    return;
  }

  // Shown at once; the polling sees it and stops.
  // The payload is for Chronicles: it logs the canceled run.
  dispatch(actions.reasoningCanceled(currentRun(getState)));
  try {
    await request(dispatch, 'reasoningCancel', sessionId);
    // A newer search may have put its own session there.
    if (getQuery(history.location).session_id === sessionId) {
      dispatch(setUrlSession(null));
    }
  } catch (err) {
    // Shows the error only: Chronicles already has the run as canceled.
    // Not over a newer search, or a follow-up on the same session.
    const { status, wip } = reasoningState(getState);
    if (!wip && status?.session_id === sessionId) {
      dispatch(actions.reasoningStatusUpdate(failedReasoningStatus(sessionId, err, responseStatus(err))));
    }
  }
};

// Ends the session with the draft result it has so far.
export const finishAgenticSearchNow = searchType => async (dispatch, getState, { history }) => {
  const status    = reasoningStatus(getState);
  const sessionId = status?.session_id;
  if (!sessionId) {
    return;
  }

  // Before the request: the polling may deliver the result first.
  dispatch(actions.reasoningFinishPressed());
  try {
    const data = await request(dispatch, 'reasoningFinishNow', sessionId);
    if (!data?.result_ready) {
      throw buildReasoningError(data?.error || 'Reasoning search draft result is not ready');
    }

    const { result } = reasoningState(getState);
    const query      = status.query || result?.display_query || result?.query || getQuery(history.location).q;
    await fetchReasoningResult(dispatch, getState, sessionId, query, searchType);
  } catch (err) {
    reportFailure(dispatch, getState, sessionId, err);
  }
};

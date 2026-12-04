import { useEffect } from 'react';
import { useSelector } from 'react-redux';
import isEqual from 'lodash/isEqual';

import { selectors as settings } from '../modules/settings';

/**
 * For endpoints whose cache keeps only ids while the entities live in the mdb
 * slice. A content language change wipes mdb, but RTK can still hold a
 * finished entry for the same args (keepUnusedDataFor) and would hand back ids
 * that point at nothing.
 *
 * mdb records the requestId of every query that finished since its last wipe
 * (loadedSinceWipe). As forceRefetch, this fetches again when the cached entry
 * came from an earlier request. No clocks: the SSR state carries the server's
 * request ids along with its cache entries.
 */
export const refetchIfMdbWiped = ({ endpointState, state }) =>
  !!endpointState?.fulfilledTimeStamp && !state.mdb.loadedSinceWipe?.[endpointState.requestId];

/**
 * forceRefetch only runs when a query is initiated. A content language change
 * with the same query args (e.g. "Show all content" on, where the args are all
 * languages) wipes mdb under a mounted query and starts nothing. Pass the
 * useQuery result: it refetches when its finished entry predates the wipe.
 */
export const useRefetchIfMdbWiped = ({ requestId, isSuccess, isFetching, refetch }) => {
  const wiped = useSelector(state => !!requestId && !state.mdb.loadedSinceWipe?.[requestId]);

  useEffect(() => {
    if (wiped && isSuccess && !isFetching) {
      refetch();
    }
  }, [wiped, isSuccess, isFetching, refetch]);
};

/**
 * RTK doesn't abort a request whose subscription went away (the sagas'
 * takeLatest did). Call at the start of a queryFn; after each await, stale()
 * says the response must not go into mdb: mdb was wiped since the start and
 * these content languages are no longer the current ones. ("Show all content"
 * keeps the same languages across a wipe; that response is still right.)
 */
export const mdbWriteGuard = ({ getState }, contentLanguages) => {
  const wipes = getState().mdb.wipes;
  return {
    stale: () => {
      const state = getState();
      return state.mdb.wipes !== wipes && !isEqual(contentLanguages, settings.getContentLanguages(state.settings));
    }
  };
};

const STALE_MESSAGE         = 'content languages changed while loading';
export const STALE_RESPONSE = { error: { status: 'CUSTOM_ERROR', error: STALE_MESSAGE } };

/** For slices that match a query's rejection: a dropped stale response is no error. */
export const isStaleResponse = payload => payload?.status === 'CUSTOM_ERROR' && payload.error === STALE_MESSAGE;

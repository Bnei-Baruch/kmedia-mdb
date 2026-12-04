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

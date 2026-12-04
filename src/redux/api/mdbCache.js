/**
 * For endpoints whose cache keeps only ids while the entities live in the mdb
 * slice. A content language change wipes mdb, but RTK can still hold a
 * finished entry for the same args (keepUnusedDataFor) and would hand back ids
 * that point at nothing. As forceRefetch, this fetches again when the entry is
 * older than the last wipe.
 */
export const refetchIfMdbWiped = ({ endpointState, state }) =>
  !!endpointState?.fulfilledTimeStamp && endpointState.fulfilledTimeStamp <= (state.mdb.wipedAt || 0);

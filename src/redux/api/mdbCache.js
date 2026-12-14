import isEqual from 'lodash/isEqual';

import { selectors as settings } from '../modules/settings';

/**
 * For endpoints whose cache keeps only ids while the entities live in the mdb
 * slice: they provide MDB_TAG (backendApi.js). A content language change
 * empties mdb, and changeContentLanguages invalidates the tag with it, so RTK
 * refetches the subscribed ones and drops the others instead of handing back
 * ids that point at nothing.
 *
 * RTK doesn't abort a request whose subscription went away (the sagas'
 * takeLatest did), and the invalidation also refetches a query still
 * subscribed with the old languages until its component renders with the new
 * ones. Call at the start of a queryFn: stale() says these content languages
 * are no longer the current ones, so the request is not worth sending and its
 * response must not go into mdb. Check it before the request and after each
 * await.
 */
export const mdbWriteGuard = ({ getState }, contentLanguages) => ({
  stale: () => !isEqual(contentLanguages, settings.getContentLanguages(getState().settings))
});

const STALE_MESSAGE         = 'content languages changed while loading';
export const STALE_RESPONSE = { error: { status: 'CUSTOM_ERROR', error: STALE_MESSAGE } };

/** For slices that match a query's rejection: a dropped stale response is no error. */
export const isStaleResponse = payload => payload?.status === 'CUSTOM_ERROR' && payload.error === STALE_MESSAGE;

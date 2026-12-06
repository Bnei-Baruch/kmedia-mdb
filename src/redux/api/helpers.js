import { feedUrl, Requests } from '../../helpers/Api';
import { actions as recommendedActions, selectors as recommendedSelectors } from '../modules/recommended';
import logger from '../../logger/logger.js';
import { anyUrlQuery } from './backendApi';

const NAMESPACE = 'api_helpers';

// Shared pieces of queryFns that load mdb entities by id.

export const langParams = ({ uiLanguage, contentLanguages }) => ({
  ui_language      : uiLanguage,
  content_languages: contentLanguages
});

export const byIdsUrl = (path, ids, { uiLanguage, contentLanguages }, extra = {}) => `${path}?${Requests.makeParams({
  page_size        : ids.length,
  id               : ids,
  ui_language      : uiLanguage,
  content_languages: contentLanguages,
  ...extra
})}`;

// Feed counts (views, watching now) for uids we don't have yet. Failures only
// lose the counts: this runs in other queries' Promise.all, so nothing may throw.
const fetchFeedCounts = async ({ uids, api, path, field, getCount, receive }) => {
  const { dispatch, getState } = api;
  const state   = getState();
  const missing = uids.filter(uid => getCount(state.recommended, uid) === -1);
  if (missing.length === 0) {
    return;
  }

  try {
    // The feed is not under API_BACKEND. A relative url works in the browser
    // only; on the server building the request throws (caught here).
    const res = await anyUrlQuery({ url: feedUrl(path), method: 'POST', body: { uids: missing } }, api, {});
    if (res.error) {
      logger.error(NAMESPACE, `error load ${path}`, res.error);
      return;
    }

    const counts = res.data?.[field];
    if (Array.isArray(counts) && counts.length > 0) {
      dispatch(receive(Object.fromEntries(missing.map((uid, i) => [uid, counts[i]]))));
    }
  } catch (err) {
    logger.error(NAMESPACE, `error load ${path}`, err);
  }
};

export const fetchViews = (uids, api) => fetchFeedCounts({
  uids, api, path: 'views', field: 'views', getCount: recommendedSelectors.getViews, receive: recommendedActions.receiveViews
});

export const fetchWatchingNow = (uids, api) => fetchFeedCounts({
  uids,
  api,
  path    : 'watchingnow',
  field   : 'watching_now',
  getCount: recommendedSelectors.getWatchingNow,
  receive : recommendedActions.receiveWatchingNow
});

/** fetchViews as a thunk, for components and thunks outside a queryFn. */
export const loadViews = uids => (dispatch, getState) => fetchViews(uids || [], { dispatch, getState });

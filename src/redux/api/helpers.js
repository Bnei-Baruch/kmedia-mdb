import { feedUrl, Requests } from '../../helpers/Api';
import { actions as recommendedActions, selectors as recommendedSelectors } from '../modules/recommended';
import logger from '../../helpers/logger';
import { anyUrlQuery } from './backendApi';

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

// View counts for units we don't have yet. Failures only lose the counts.
export const fetchViews = async (uids, api) => {
  const { dispatch, getState } = api;
  const state   = getState();
  const missing = uids.filter(uid => recommendedSelectors.getViews(state.recommended, uid) === -1);
  if (missing.length === 0) {
    return;
  }

  // The feed is not under API_BACKEND; its url may be relative.
  const res = await anyUrlQuery({ url: feedUrl('views'), method: 'POST', body: { uids: missing } }, api, {});
  if (res.error) {
    logger.error('error load views', res.error);
    return;
  }

  const { views } = res.data;
  if (Array.isArray(views) && views.length > 0) {
    dispatch(recommendedActions.receiveViews(Object.fromEntries(missing.map((uid, i) => [uid, views[i]]))));
  }
};

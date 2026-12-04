import { feedUrl, Requests } from '../../helpers/Api';
import { actions as recommendedActions, selectors as recommendedSelectors } from '../modules/recommended';
import logger from '../../helpers/logger';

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
export const fetchViews = async (uids, { dispatch, getState }, baseQuery) => {
  const state   = getState();
  const missing = uids.filter(uid => recommendedSelectors.getViews(state.recommended, uid) === -1);
  if (missing.length === 0) {
    return;
  }

  const res = await baseQuery({ url: feedUrl('views'), method: 'POST', body: { uids: missing } });
  if (res.error) {
    logger.error('error load views', res.error);
    return;
  }

  const { views } = res.data;
  if (Array.isArray(views) && views.length > 0) {
    dispatch(recommendedActions.receiveViews(Object.fromEntries(missing.map((uid, i) => [uid, views[i]]))));
  }
};

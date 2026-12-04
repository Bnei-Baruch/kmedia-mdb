import React, { useCallback, useEffect, useRef } from 'react';
import PropTypes from 'prop-types';
import { useDispatch, useSelector } from 'react-redux';
import { withTranslation } from 'react-i18next';

import {
  LANG_ENGLISH,
  LANG_HEBREW,
  LANG_RUSSIAN,
  LANG_SPANISH,
  LANG_UKRAINIAN,
  DEFAULT_CONTENT_LANGUAGE
} from '../../../helpers/consts';
import { HOME_REFRESH_MS, useHomeQuery } from '../../../redux/api/home';
import { toWipErr } from '../../../redux/api/errors';
import { useRefetchIfMdbWiped } from '../../../redux/api/mdbCache';
import { actions as publicationsActions } from '../../../redux/modules/publications';
import WipErr from '../../shared/WipErr/WipErr';
import HomePage from './HomePage';
import {
  mdbLatestCosSelector,
  mdbLatestLessonSelector,
  mdbLatestUnitsSelector,
  publicationsLatestBlogPostsSelector,
  publicationsLatestTweetsSelector,
  settingsGetContentLanguagesSelector,
  settingsGetUILangSelector
} from '../../../redux/selectors';

const TWITTER_BY_LANG = new Map([
  [LANG_HEBREW, { username: 'laitman_co_il' }],
  [LANG_UKRAINIAN, { username: 'Michael_Laitman' }],
  [LANG_RUSSIAN, { username: 'Michael_Laitman' }],
  [LANG_SPANISH, { username: 'laitman_es' }],
  [LANG_ENGLISH, { username: 'laitman' }]
]);

const BLOG_BY_LANG = new Map([
  [LANG_HEBREW, { blog: 'laitman-co-il' }],
  [LANG_UKRAINIAN, { blog: 'laitman-ru' }],
  [LANG_RUSSIAN, { blog: 'laitman-ru' }],
  [LANG_SPANISH, { blog: 'laitman-es' }],
  [LANG_ENGLISH, { blog: 'laitman-com' }]
]);

const chooseSocialMediaByLanguage = (contentLanguages, socialMediaOptions) =>
  socialMediaOptions.get(contentLanguages.find(language => socialMediaOptions.has(language)) || DEFAULT_CONTENT_LANGUAGE);

export const fetchSocialMedia = (type, fetchFn, contentLanguages) => {
  fetchFn(`publications-${type}`, 1, {
    page_size: 4,
    ...chooseSocialMediaByLanguage(contentLanguages, type === 'blog' ? BLOG_BY_LANG : TWITTER_BY_LANG)
  });
};

const NO_IDS = [];

const HomePageContainer = ({ t }) => {
  const dispatch = useDispatch();

  const uiLang           = useSelector(settingsGetUILangSelector);
  const contentLanguages = useSelector(settingsGetContentLanguagesSelector);

  // Polling replaces the saga-era fetch timestamp + useInterval. A language
  // change is a new cache key, so it fetches on its own.
  const homeQuery = useHomeQuery(
    { uiLanguage: uiLang, contentLanguages },
    { pollingInterval: HOME_REFRESH_MS }
  );
  const { data, isLoading, isFetching, error } = homeQuery;
  useRefetchIfMdbWiped(homeQuery);

  const latestLesson = useSelector(state => mdbLatestLessonSelector(state, data?.latestLessonID));
  const latestUnits  = useSelector(state => mdbLatestUnitsSelector(state, data?.latestUnitIDs));
  const latestCos    = useSelector(state => mdbLatestCosSelector(state, data?.latestCoIDs || NO_IDS));

  const fetchBlogList   = useCallback((type, id, options) => dispatch(publicationsActions.fetchBlogList(type, id, options)), [dispatch]);
  const latestBlogPosts = useSelector(publicationsLatestBlogPostsSelector);

  const fetchTweetsList = useCallback((type, id, options) => dispatch(publicationsActions.fetchTweets(type, id, options)), [dispatch]);
  const latestTweets    = useSelector(publicationsLatestTweetsSelector);

  // Blog and tweets are still sagas (publications module). They refresh with
  // the home feed: after /home was fetched here, not when it came from the
  // cache or the server render (those already brought them).
  const homeWasFetching = useRef(false);
  useEffect(() => {
    if (homeWasFetching.current && !isFetching) {
      fetchSocialMedia('blog', fetchBlogList, contentLanguages);
      fetchSocialMedia('tweet', fetchTweetsList, contentLanguages);
    }

    homeWasFetching.current = isFetching;
  }, [isFetching, contentLanguages, fetchBlogList, fetchTweetsList]);

  const wipErr = WipErr({ wip: isLoading, err: toWipErr(error), t });
  if (wipErr) {
    return null;
  }

  return (
    <HomePage
      uiLang={uiLang}
      latestLesson={latestLesson}
      latestItems={[...latestUnits, ...latestCos]}
      latestBlogPosts={latestBlogPosts}
      latestTweets={latestTweets}
    />
  );
};

HomePageContainer.propTypes = {
  t: PropTypes.func.isRequired
};

export default withTranslation()(HomePageContainer);

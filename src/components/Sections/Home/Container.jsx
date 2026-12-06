import { useSelector } from 'react-redux';

import { HOME_REFRESH_MS, useHomeQuery } from '../../../redux/api/home';
import { toWipErr } from '../../../redux/api/errors';
import { useRefetchIfMdbWiped } from '../../../redux/api/mdbCache';
import { useBlogListQuery, useTweetsQuery } from '../../../redux/api/publications';
import { homeBlogArgs, homeTweetsArgs } from '../Publications/publicationsArgs';
import { getWipErr } from '../../shared/WipErr/WipErr';
import HomePage from './HomePage';
import {
  mdbLatestCosSelector,
  mdbLatestLessonSelector,
  mdbLatestUnitsSelector,
  settingsGetContentLanguagesSelector,
  settingsGetUILangSelector
} from '../../../redux/selectors';

const NONE = [];

const HomePageContainer = () => {
  const uiLang           = useSelector(settingsGetUILangSelector);
  const contentLanguages = useSelector(settingsGetContentLanguagesSelector);

  // Polling replaces the saga-era fetch timestamp + useInterval. A language
  // change is a new cache key, so it fetches on its own.
  const homeQuery = useHomeQuery(
    { uiLanguage: uiLang, contentLanguages },
    { pollingInterval: HOME_REFRESH_MS }
  );
  const { data, isLoading, error } = homeQuery;
  useRefetchIfMdbWiped(homeQuery);

  const latestLesson = useSelector(state => mdbLatestLessonSelector(state, data?.latestLessonID));
  const latestUnits  = useSelector(state => mdbLatestUnitsSelector(state, data?.latestUnitIDs));
  const latestCos    = useSelector(state => mdbLatestCosSelector(state, data?.latestCoIDs || NONE));

  // Refresh with the home feed.
  const langs           = { uiLanguage: uiLang, contentLanguages };
  const latestBlogPosts = useBlogListQuery(homeBlogArgs(langs), { pollingInterval: HOME_REFRESH_MS }).data?.posts ?? NONE;
  const latestTweets    = useTweetsQuery(homeTweetsArgs(langs), { pollingInterval: HOME_REFRESH_MS }).data?.tweets ?? NONE;

  const wipErr = getWipErr(isLoading, toWipErr(error));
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


export default HomePageContainer;

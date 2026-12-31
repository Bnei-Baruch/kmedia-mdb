import { clsx } from 'clsx';
import { Fragment, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { skipToken } from '@reduxjs/toolkit/query';
import { useDispatch, useSelector, useStore } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';

import {
  BLOGS,
  CT_ARTICLE,
  CT_BLOG_POST,
  CT_LIKUTIM,
  CT_SOURCE,
  CT_TAG,
  CT_VIDEO_PROGRAM,
  IsCollectionContentType,
  IsUnitContentType,
  SCT_TWEET,
  SEARCH_GRAMMAR_HIT_TYPES,
  SEARCH_INTENT_HIT_TYPES,
  SEARCH_INTENT_HIT_TYPE_SERIES_BY_SOURCE,
  SEARCH_INTENT_HIT_TYPE_SERIES_BY_TAG,
  iconByContentTypeMap
} from '../../helpers/consts';
import { ClientChroniclesContext } from '../../helpers/app-contexts';
import { SectionLogo } from '../../helpers/images';
import { canonicalLink } from '../../helpers/links';
import { GenerateSearchId } from '../../helpers/search';
import { getQuery, isDebMode, stringify } from '../../helpers/url';
import { isEmpty } from '../../helpers/utils';
import logger from '../../logger/logger.js';
import { login } from '../../pkg/ksAdapter/adapter';

import { agenticSearch, cancelAgenticSearch, finishAgenticSearchNow, reasoningStatusEnded, sameSearchQuery } from '../../redux/api/agenticSearch';
import { useSearchQuery } from '../../redux/api/search';
import { useTweetsQuery } from '../../redux/api/publications';
import { useFiltersFollowUrl } from '../FiltersAside/useFiltersFollowUrl';
import { actions as chroniclesActions } from '../../redux/modules/chronicles';
import {
  actions,
  AGENTIC_SEARCH_ENABLED,
  AGENTIC_RAPID_SEARCH_ENABLED,
  availableSearchType,
  DEFAULT_AGENTIC_SEARCH_TYPE,
  isAgenticSearchType,
  REASONING_QUERY_TOO_LONG_ERROR,
  SEARCH_TYPES
} from '../../redux/modules/search';

import {
  authGetUserSelector,
  mdbGetDenormCollectionSelector,
  mdbGetDenormContentUnitSelector,
  publicationsGetBlogPostSelector,
  searchGetReasoningPreviousSearchesSelector,
  searchGetReasoningRequestKindSelector,
  searchGetReasoningResultSelector,
  searchGetReasoningStatusSelector,
  searchGetReasoningWipSelector,
  settingsGetContentLanguagesSelector,
  settingsGetPageSizeSelector,
  settingsGetUILangSelector,
  sourcesAreLoadedSelector,
  tagsAreLoadedSelector
} from '../../redux/selectors';
import FilterLabels from '../FiltersAside/FilterLabels';
import Link from '../Language/MultiLanguageLink';
import Pagination from '../Pagination/Pagination';
import ResultsPageHeader from '../Pagination/ResultsPageHeader';
import TwitterFeed from '../Sections/Publications/tabs/Twitter/Feed';
import Helmets from '../shared/Helmets';
import UnitLogo from '../shared/Logo/UnitLogo';
import SectionFiltersWithMobile from '../shared/SectionFiltersWithMobile';
import UnitLogoWithDuration from '../shared/UnitLogoWithDuration';
import { getWipErr } from '../shared/WipErr/WipErr';
import DidYouMean from './DidYouMean';
import Filters from './Filters';
import { SEARCH_NAMESPACE, searchArgsFromUrl } from './searchArgs';
import { buildHighlightLinkTarget } from './highlightLink';
import ScoreDebug from './ScoreDebug';
import {
  SearchResultCU,
  SearchResultCollection,
  SearchResultIntent,
  SearchResultLandingPage,
  SearchResultOneItem,
  SearchResultPost,
  SearchResultSeries,
  SearchResultSource,
  SearchResultTweets
} from './SearchResultHooks';

const NAMESPACE = 'SearchResults';

const REASONING_STATUS_PHASES = ['pending', 'planning', 'thinking', 'verifying', 'finalizing', 'done', 'error'];
const AGENTIC_TWEET_RESULT_TYPES = new Set(['twitter', 'tweet', 'tweets', 'tweets_many']);
const SEARCH_DEEPER_HINT_DISMISS_DELAY_MS = 60 * 1000;

const MsIcon = ({ name, className }) => (
  <span className={clsx('material-symbols-outlined', className)} aria-hidden="true" data-icon={name} />
);

const getAgenticResultMeta = result => {
  const resultType = result.result_type || '';

  switch (resultType) {
    case 'sources':
    case 'source':
      return { contentType: result.content_type || CT_SOURCE, linkContentType: CT_SOURCE };
    case 'tags':
    case 'tag':
    case 'topics':
    case 'topic':
      return { contentType: result.content_type || CT_TAG, linkContentType: CT_TAG };
    case 'posts':
    case 'post':
    case 'blog_posts':
    case 'blog_post':
      return { contentType: CT_BLOG_POST, linkContentType: 'POST' };
    case 'tweets':
    case 'tweet':
    case 'tweets_many':
    case 'twitter':
      return { contentType: result.content_type || SCT_TWEET, linkContentType: SCT_TWEET };
    default:
      if (result.content_type === 'POST') {
        return { contentType: CT_BLOG_POST, linkContentType: 'POST' };
      }

      if (result.content_type === CT_BLOG_POST) {
        return { contentType: CT_BLOG_POST, linkContentType: 'POST' };
      }

      if (result.content_type === CT_TAG) {
        return { contentType: CT_TAG, linkContentType: CT_TAG };
      }

      if (result.content_type === SCT_TWEET) {
        return { contentType: SCT_TWEET, linkContentType: SCT_TWEET };
      }

      return {
        contentType: result.content_type || '',
        linkContentType: result.content_type || ''
      };
  }
};

const isAgenticTweetResult = result => !!result?.mdb_uid && (
  AGENTIC_TWEET_RESULT_TYPES.has(result?.result_type) || getAgenticResultMeta(result).contentType === SCT_TWEET
);

const cuMapFromState = (state, results) => (
  results && results.hits && Array.isArray(results.hits.hits)
    ? results.hits.hits.reduce((acc, val) => {
      if (val._source.result_type === 'units') {
        const cuID = val._source.mdb_uid;
        const cu = mdbGetDenormContentUnitSelector(state, cuID);
        if (cu) {
          acc[cuID] = cu;
        }
      }

      return acc;
    }, {})
    : {}
);

const postMapFromState = (state, results) => (
  results && results.hits && Array.isArray(results.hits.hits)
    ? results.hits.hits.reduce((acc, val) => {
      if (val._source.result_type === 'posts') {
        const ids = val._source.mdb_uid.split('-');
        const blogObj = BLOGS.find(b => b.id === parseInt(ids[0], 10));
        const p = publicationsGetBlogPostSelector(state, blogObj.name, ids[1]);
        if (p) {
          acc[val._source.mdb_uid] = p;
        }
      }

      return acc;
    }, {})
    : {}
);

const cMapFromState = (state, results) => (
  results && results.hits && Array.isArray(results.hits.hits)
    ? results.hits.hits.reduce((acc, val) => {
      if (val._source.result_type === 'collections') {
        const cID = val._source.mdb_uid;
        const c = mdbGetDenormCollectionSelector(state, cID);
        if (c && c.content_units?.length) {
          acc[cID] = c;
        }
      }

      return acc;
    }, {})
    : {}
);

// The agentic conversation is about query: its first question, or a search
// for it is running.
const isQueryConversation = ({ result, previousSearches, status, wip }, query) => (
  sameSearchQuery((previousSearches[0] || result)?.query, query)
  || sameSearchQuery(result?.query, query)
  || (wip && sameSearchQuery(status?.query, query))
);

const SearchResults = () => {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const store = useStore();

  const reasoningPreviousSearches = useSelector(searchGetReasoningPreviousSearchesSelector);
  const reasoningRequestKind = useSelector(searchGetReasoningRequestKindSelector);
  const reasoningResult = useSelector(searchGetReasoningResultSelector);
  const reasoningStatus = useSelector(searchGetReasoningStatusSelector);
  const reasoningWip = useSelector(searchGetReasoningWipSelector);
  const user = useSelector(authGetUserSelector);
  const uiLanguage = useSelector(settingsGetUILangSelector);
  const contentLanguages = useSelector(settingsGetContentLanguagesSelector);
  const pageSize = useSelector(settingsGetPageSizeSelector);

  // The url is the search: q, page, sort_by, deb, the filters (the filters
  // listener keeps them there), search_type and the agentic session_id.
  const urlQuery = getQuery(location);
  const query = urlQuery.q || '';
  const deb = isDebMode(location);
  const urlSearchType = urlQuery.search_type;
  const searchType = availableSearchType(urlSearchType);
  const isAgenticSearch = isAgenticSearchType(searchType);
  const isRapidAgenticSearch = searchType === SEARCH_TYPES.AGENTIC_RAPID;
  const canUseAgenticSearch = !!user;

  const args = useMemo(
    () => searchArgsFromUrl(getQuery(location), { uiLanguage, contentLanguages, pageSize }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [location.search, uiLanguage, contentLanguages, pageSize]
  );

  const searchQuery = useSearchQuery(!isAgenticSearch && args ? args : skipToken);
  const { data, currentData, isFetching, error } = searchQuery;

  // The same search submitted again (the search box): retry a regular search
  // that failed (a mounted query in error is not refetched by itself), or
  // start a new agentic session when the last one was canceled or failed.
  const resubmit = location.state?.resubmit;
  useEffect(() => {
    if (!resubmit) {
      return;
    }

    if (!isAgenticSearch) {
      searchQuery.isError && searchQuery.refetch();
      return;
    }

    if (canUseAgenticSearch && query && reasoningStatusEnded(store.getState().search.reasoning?.status)) {
      dispatch(agenticSearch({ query, searchType, deb }));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resubmit]);

  const queryResult = data || false;
  const searchResults = queryResult.search_result;

  const cMap = useSelector(state => cMapFromState(state, searchResults));
  const cuMap = useSelector(state => cuMapFromState(state, searchResults));
  const postMap = useSelector(state => postMapFromState(state, searchResults));

  const wip = isAgenticSearch ? reasoningWip : isFetching;
  const err = isAgenticSearch ? null : error;
  const storedAgenticResults = useMemo(() => (
    Array.isArray(reasoningResult?.results) ? reasoningResult.results : []
  ), [reasoningResult]);
  const rapidAgenticResults = Array.isArray(reasoningStatus?.rapid_results) ? reasoningStatus.rapid_results : [];
  const isShowingRapidAgenticResults = (
    isRapidAgenticSearch
    && reasoningStatus?.rapid_results_available
    && rapidAgenticResults.length > 0
  );

  // Rapid search can stream provisional results from /status before the final /result snapshot is ready.
  const currentAgenticResults = isShowingRapidAgenticResults ? rapidAgenticResults : storedAgenticResults;
  const previousAgenticSearches = useMemo(() => (
    Array.isArray(reasoningPreviousSearches) ? reasoningPreviousSearches : []
  ), [reasoningPreviousSearches]);

  const pageNo = args?.pageNo || 1;

  const chronicles = useContext(ClientChroniclesContext);
  const followupStatusRef = useRef(null);
  const followupInputRef = useRef(null);
  const currentTurnRef = useRef(null);
  const shouldScrollToCompletedFollowupRef = useRef(false);
  const followupWasRunningRef = useRef(false);
  const [followupQuery, setFollowupQuery] = useState('');
  const [hasStartedFollowupQuery, setHasStartedFollowupQuery] = useState(false);
  const [scrollToFollowupStatus, setScrollToFollowupStatus] = useState(false);
  const [blockedAgenticSearchType, setBlockedAgenticSearchType] = useState(null);
  const [showAgenticNudge, setShowAgenticNudge] = useState(true);
  const [isSearchDeeperHintVisible, setSearchDeeperHintVisible] = useState(true);
  const visibleSearchType = blockedAgenticSearchType || searchType;
  const shouldShowAgenticLoginPrompt = !canUseAgenticSearch && isAgenticSearchType(visibleSearchType);
  const isReasoningQueryTooLong = reasoningStatus?.code === REASONING_QUERY_TOO_LONG_ERROR;

  /* Requested by Mizrahi
    const [showNote, setShowNote] = useState(true);
   */
  const areSourcesLoaded = useSelector(sourcesAreLoadedSelector);
  const areTagsLoaded = useSelector(tagsAreLoadedSelector);
  const agenticTweetIds = useMemo(() => {
    if (!isAgenticSearch) {
      return [];
    }

    const previousResults = previousAgenticSearches.reduce((results, search) => (
      results.concat(search?.results || [])
    ), []);

    return [...currentAgenticResults, ...storedAgenticResults, ...previousResults]
      .filter(isAgenticTweetResult)
      .map(result => result.mdb_uid)
      .filter((mdbUid, index, ids) => ids.indexOf(mdbUid) === index);
  }, [currentAgenticResults, isAgenticSearch, previousAgenticSearches, storedAgenticResults]);
  // While more ids load, data still has the earlier ones.
  const { data: agenticTweetsData } = useTweetsQuery(agenticTweetIds.length ? {
    id      : agenticTweetIds,
    pageSize: agenticTweetIds.length,
    uiLanguage,
    contentLanguages
  } : skipToken);
  const agenticTweetsById = useMemo(() => (agenticTweetsData?.tweets || []).reduce((acc, tweet) => {
    acc[tweet.twitter_id] = tweet;
    return acc;
  }, {}), [agenticTweetsData]);

  const updateUrlQuery = (patch, { push = false } = {}) => navigate({ search: stringify({ ...getQuery(location), ...patch }) }, { replace: !push });

  // Agentic search runs for the url's query when it changes (a new search,
  // a reload, back), unless the conversation is about it already. A url
  // session_id restores that session.
  useEffect(() => {
    if (isAgenticSearchType(urlSearchType) && urlSearchType !== searchType) {
      // A url from a disabled mode must not restore a session made in it.
      updateUrlQuery({ search_type: isAgenticSearch ? searchType : null, session_id: null });
      return;
    }

    dispatch(actions.setSearchType(searchType));
    if (!isAgenticSearch || !canUseAgenticSearch || !query) {
      return;
    }

    if (isQueryConversation(store.getState().search.reasoning, query)) {
      return;
    }

    dispatch(agenticSearch({ query, searchType, deb, restoreSessionId: urlQuery.session_id }));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, urlSearchType, canUseAgenticSearch]);

  // One chronicles search event, with its own searchId, per regular search
  // the user runs: each navigation to a result (new query, the same query
  // again, page, sort, back) has its own location key, and a content
  // language change new args; from the network or the cache. A refetch for
  // the same location and args (mdb wiped under "Show all content") is not a
  // new search. Result clicks report the shown search's id.
  const [shown, setShown] = useState({ key: null, searchId: null });
  const searchKey = `${location.key}|${JSON.stringify(args)}`;
  useEffect(() => {
    if (isAgenticSearch || !args || !currentData || isFetching || shown.key === searchKey) {
      return;
    }

    const searchId = GenerateSearchId();
    setShown({ key: searchKey, searchId });
    const result = { ...currentData, search_result: { ...currentData.search_result, searchId } };
    dispatch(chroniclesActions.searchShown({ args, result }));
  }, [isAgenticSearch, args, currentData, isFetching, searchKey, shown.key, dispatch]);
  const shownSearchId = shown.key === searchKey ? shown.searchId : null;

  useFiltersFollowUrl(SEARCH_NAMESPACE);

  useEffect(() => {
    if (canUseAgenticSearch && blockedAgenticSearchType) {
      setBlockedAgenticSearchType(null);
    }
  }, [blockedAgenticSearchType, canUseAgenticSearch]);

  useEffect(() => {
    setHasStartedFollowupQuery(false);
  }, [reasoningResult?.session_id]);

  useEffect(() => {
    if (!scrollToFollowupStatus || !wip || !followupStatusRef.current) {
      return undefined;
    }

    // Wait for the follow-up banner layout after dismissing the mobile keyboard.
    const frameId = window.requestAnimationFrame(() => {
      followupStatusRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setScrollToFollowupStatus(false);
    });

    return () => window.cancelAnimationFrame(frameId);
  }, [scrollToFollowupStatus, wip]);

  useEffect(() => {
    if (!isReasoningQueryTooLong || reasoningRequestKind !== 'followup') {
      return undefined;
    }

    setFollowupQuery(reasoningStatus?.query || '');
    const frameId = window.requestAnimationFrame(() => {
      followupInputRef.current?.focus();
      followupInputRef.current?.select();
    });

    return () => window.cancelAnimationFrame(frameId);
  }, [isReasoningQueryTooLong, reasoningRequestKind, reasoningStatus?.query]);

  useEffect(() => {
    if (!shouldScrollToCompletedFollowupRef.current) {
      return;
    }

    if (wip) {
      followupWasRunningRef.current = true;
      return;
    }

    if (!followupWasRunningRef.current) {
      return;
    }

    if (reasoningStatus?.state === 'completed' && currentTurnRef.current) {
      currentTurnRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    shouldScrollToCompletedFollowupRef.current = false;
    followupWasRunningRef.current = false;
  }, [reasoningResult, reasoningStatus?.state, wip]);

  useEffect(() => {
    const shouldWaitForInteraction = (
      isSearchDeeperHintVisible
      && isAgenticSearch
      && !wip
      && reasoningStatus?.state === 'completed'
      && reasoningResult?.is_rapid
      && reasoningResult?.followups_remaining > 0
      && previousAgenticSearches.length === 0
    );
    let timeoutId;
    const removeInteractionListeners = () => {
      window.removeEventListener('pointerdown', startDismissTimer);
      window.removeEventListener('keydown', startDismissTimer);
      window.removeEventListener('scroll', startDismissTimer, true);
    };

    const startDismissTimer = () => {
      removeInteractionListeners();
      timeoutId = window.setTimeout(
        () => setSearchDeeperHintVisible(false),
        SEARCH_DEEPER_HINT_DISMISS_DELAY_MS
      );
    };

    if (shouldWaitForInteraction) {
      window.addEventListener('pointerdown', startDismissTimer);
      window.addEventListener('keydown', startDismissTimer);
      window.addEventListener('scroll', startDismissTimer, true);
    }

    return () => {
      removeInteractionListeners();
      window.clearTimeout(timeoutId);
    };
  }, [
    isAgenticSearch,
    isSearchDeeperHintVisible,
    previousAgenticSearches.length,
    reasoningResult?.followups_remaining,
    reasoningResult?.is_rapid,
    reasoningStatus?.state,
    wip
  ]);

  // A page of results is its own history entry, as on the lists: Back goes to the page before.
  // Pagination also calls this for the page it is on.
  const handlePageChange = page => {
    if (page === pageNo) {
      return;
    }

    updateUrlQuery({ page: page > 1 ? page : null }, { push: true });
  };

  // The url keeps the type and, for agentic search, the session of the
  // conversation about this query.
  const setSearchType = nextSearchType => {
    const next = availableSearchType(nextSearchType);
    const sameConversation = isQueryConversation(store.getState().search.reasoning, query);
    updateUrlQuery({
      search_type: isAgenticSearchType(next) ? next : null,
      page       : null,
      session_id : isAgenticSearchType(next) && sameConversation ? reasoningStatus?.session_id || null : null
    });
    return next;
  };

  const handleSearchTypeChange = (nextSearchType, startSearch = false) => {
    if (isAgenticSearchType(nextSearchType) && !canUseAgenticSearch) {
      setBlockedAgenticSearchType(nextSearchType);
      return;
    }

    setBlockedAgenticSearchType(null);

    // A new search type in the url starts the search from the effect above,
    // unless the query is a conversation already (the effect skips it).
    const changed = nextSearchType !== searchType;
    const startsFromUrl = changed && !isQueryConversation(store.getState().search.reasoning, query);
    const next = changed ? setSearchType(nextSearchType) : searchType;
    if (startSearch && !startsFromUrl) {
      dispatch(agenticSearch({ query, searchType: next, deb }));
    }
  };

  const renderAgenticNudge = () => {
    if (!showAgenticNudge || !isAgenticSearchType(DEFAULT_AGENTIC_SEARCH_TYPE)) {
      return null;
    }

    return (
      <div className="agentic-search__nudge">
        <span className="agentic-search__nudge-sparkle" aria-hidden="true">&#10022;</span>
        <div className="agentic-search__nudge-copy">
          <div className="agentic-search__nudge-title">{t('search.agentic.nudge.title')}</div>
          <div className="agentic-search__nudge-message">{t('search.agentic.nudge.message', { query })}</div>
        </div>
        <button
          type="button"
          className="agentic-search__nudge-button"
          onClick={() => handleSearchTypeChange(DEFAULT_AGENTIC_SEARCH_TYPE, true)}
        >
          <span className="agentic-search__nudge-button-sparkle" aria-hidden="true">&#10022;</span>
          {t('search.agentic.nudge.button')}
        </button>
        <button
          type="button"
          className="agentic-search__nudge-dismiss"
          aria-label={t('search.agentic.nudge.dismiss')}
          title={t('search.agentic.nudge.dismiss')}
          onClick={() => setShowAgenticNudge(false)}
        >
          <MsIcon name="close" className="text-[16px]!" />
        </button>
      </div>
    );
  };

  const renderHelmet = section => {
    const title = t(`${section}.header.text`);
    const description = query ? t(`${section}.header.description`, { query }) : t(`${section}.header.subtext`);
    // Search result pages are thin, unbounded (?q=anything) and duplicate the content pages — keep them out of the index.
    return (
      <>
        <Helmets.Basic title={title} description={description} />
        <Helmets.NoIndex />
      </>
    );
  };

  const renderSearchTypeSwitch = () => isAgenticSearchType(DEFAULT_AGENTIC_SEARCH_TYPE) && (
    <div className="p-[14px] text-end">
      {isAgenticSearchType(visibleSearchType) ? (
        <button
          type="button"
          className="agentic-search__type-button"
          onClick={() => handleSearchTypeChange(SEARCH_TYPES.REGULAR, true)}
        >
          <MsIcon name="arrow_back" className="text-[14px]! rtl:-scale-x-100" />
          {t('search.agentic.backToRegular')}
        </button>
      ) : (
        <div className="agentic-search__type-group">
          <button type="button" className="agentic-search__type-group-item is-active">{t('search.types.regular')}</button>
          <button
            type="button"
            className="agentic-search__type-group-item"
            onClick={() => handleSearchTypeChange(DEFAULT_AGENTIC_SEARCH_TYPE, true)}
          >
            {t('search.types.agentic')}
          </button>
        </div>
      )}
      <span className="agentic-search__beta-label">
        {t('search.types.beta')}
      </span>
      {isAgenticSearchType(visibleSearchType) && (
        <div className="text-black/60 pt-2 text-end">
          {t('search.types.agenticBeta')}
        </div>
      )}
    </div>
  );

  const renderSearchFrame = children => (
    <>
      {renderHelmet('search')}
      {renderSearchTypeSwitch()}
      {children}
    </>
  );

  const renderAgenticLoginPrompt = () => (
    <div className="p-[14px]">
      <div className="agentic-search__message is-info">
        <MsIcon name="account_circle" className="agentic-search__message-icon" />
        <div className="flex-1">
          <div className="agentic-search__message-header">{t('search.agentic.loginRequired.title')}</div>
          <p className="my-1">{t('search.agentic.loginRequired.message')}</p>
          <button type="button" className="agentic-search__login-button" onClick={login}>
            <MsIcon name="account_circle" className="text-[16px]!" />
            {t('search.agentic.loginRequired.button')}
          </button>
        </div>
      </div>
    </div>
  );

  const getAgenticStatusText = status => {
    if (!status) {
      return t('search.agentic.status.pending');
    }

    if (status.state === 'canceled' || status.phase === 'canceled') {
      return t('search.agentic.status.canceled');
    }

    if (status.phase === 'running_tool') {
      return t(`search.agentic.status.tools.${status.tool_name}`, {
        defaultValue: t('search.agentic.status.tools.usingTool')
      });
    }

    if (status.phase === 'thinking' && !status.query_analyzed) {
      return t('search.agentic.status.initializingAgent');
    }

    if (status.phase === 'thinking') {
      const variants = t('search.agentic.status.thinking', { returnObjects: true });
      return Array.isArray(variants) ? variants[Math.floor(Math.random() * variants.length)] : variants;
    }

    if (REASONING_STATUS_PHASES.includes(status.phase)) {
      return t(`search.agentic.status.${status.phase}`);
    }

    if (status.state === 'completed') {
      return t('search.agentic.status.done');
    }

    if (status.state === 'failed') {
      return t('search.agentic.status.error');
    }

    return t('search.agentic.status.working');
  };

  const getAgenticStatusLines = status => {
    const lines = [];

    if (status?.query_analyzed) {
      lines.push({ key: 'query-analyzed', text: t('search.agentic.progress.queryAnalyzed'), icon: 'check_circle', checked: true });
    }

    if (status?.has_potentially_good_results) {
      lines.push({ key: 'good-results', text: t('search.agentic.progress.goodCandidates'), icon: 'check_circle', checked: true });
    } else if (status?.has_any_results) {
      lines.push({ key: 'initial-results', text: t('search.agentic.progress.initialResults'), icon: 'search' });
    }

    if (status?.may_take_longer) {
      lines.push({ key: 'may-take-longer', text: t('search.agentic.progress.mayTakeLonger'), icon: 'info' });
    }

    if (status?.near_finish) {
      lines.push({ key: 'near-finish', text: t('search.agentic.progress.nearFinish'), icon: 'hourglass_top' });
    }

    const isFailed = status?.state === 'failed' || status?.phase === 'error';

    // Keep a live line from the current backend phase/tool so progress changes between milestone flags.
    lines.push({
      key: 'current',
      text: getAgenticStatusText(status),
      icon: isFailed ? 'warning' : 'progress_activity',
      loading: !isFailed
    });

    return lines;
  };

  const renderStatusButton = (icon, content, onClick) => (
    <button type="button" className="agentic-search__btn" onClick={onClick}>
      <MsIcon name={icon} className="text-[13px]!" />
      {content}
    </button>
  );

  const renderAgenticStatus = (isFollowup = false) => {
    const hasErrorStatus = reasoningStatus?.phase === 'error' || reasoningStatus?.state === 'failed';
    const hasCanceledStatus = reasoningStatus?.phase === 'canceled' || reasoningStatus?.state === 'canceled';
    const hasEmptyErrorStatus = !wip && !hasCanceledStatus && !!reasoningResult && !reasoningResult?.no_results && currentAgenticResults.length === 0;
    const hasTemporaryErrorStatus = hasErrorStatus || hasEmptyErrorStatus;
    const canCancel = wip && !hasErrorStatus && !hasCanceledStatus && !!reasoningStatus?.session_id;
    const canFinishNow = canCancel && !isRapidAgenticSearch && reasoningStatus?.has_draft_results;
    const canRetry = hasTemporaryErrorStatus && !isReasoningQueryTooLong;
    let statusTitle = t('search.agentic.statusTitle');
    let statusMessage = hasTemporaryErrorStatus ? t('search.agentic.summaryFallback.temporaryError') : null;
    if (hasCanceledStatus) {
      statusTitle = getAgenticStatusText(reasoningStatus);
    } else if (isReasoningQueryTooLong) {
      statusTitle = t('search.agentic.errors.queryTooLongTitle');
      statusMessage = t('search.agentic.errors.queryTooLong', {
        maxCharacters: reasoningStatus?.max_characters
      });
    }

    const statusLines = getAgenticStatusLines(reasoningStatus);

    if (!isAgenticSearch || (!wip && !hasTemporaryErrorStatus && !hasCanceledStatus)) {
      return null;
    }

    return (
      <div
        ref={isFollowup ? followupStatusRef : null}
        className={clsx('agentic-search__status-anchor', { 'agentic-search__status-anchor--followup': isFollowup })}
      >
        <div className={clsx({ 'p-[14px]': !isFollowup })}>
          <div className="agentic-search__status-message">
            <div className="agentic-search__status-visual" aria-hidden="true">
              {hasTemporaryErrorStatus ? (
                <MsIcon
                  name={isReasoningQueryTooLong ? 'edit' : 'schedule'}
                  className="agentic-search__status-error-icon"
                />
              ) : hasCanceledStatus ? (
                <MsIcon name="stop_circle" className="agentic-search__status-canceled-icon" />
              ) : (
                <>
                  <MsIcon name="menu_book" className="agentic-search__status-book" />
                  <MsIcon name="search" className="agentic-search__status-search" />
                </>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="agentic-search__status-heading">
                <div className="agentic-search__message-header">{statusTitle}</div>
                {(canFinishNow || canCancel || canRetry) && (
                  <div className="agentic-search__status-actions">
                    {canRetry && renderStatusButton('redo', t('buttons.retry'), () => dispatch(isFollowup && reasoningStatus?.query
                      ? agenticSearch({ query, searchType, deb, followupQuery: reasoningStatus.query })
                      : agenticSearch({ query, searchType, deb })))}
                    {canFinishNow && renderStatusButton('fast_forward', t('search.agentic.finishNowButton'), () => dispatch(finishAgenticSearchNow(searchType)))}
                    {canCancel && renderStatusButton('stop_circle', t('buttons.cancel'), () => dispatch(cancelAgenticSearch()))}
                  </div>
                )}
              </div>
              {!hasCanceledStatus && !hasTemporaryErrorStatus && (
                <div className="agentic-search__status-lines">
                  {statusLines.map(line => (
                    <div key={line.key} className="agentic-search__status-line">
                      <MsIcon name={line.icon} className={clsx({ 'is-checked': line.checked, 'animate-spin': line.loading })} />
                      <span>{line.text}</span>
                    </div>
                  ))}
                </div>
              )}
              {statusMessage && (
                <p className="agentic-search__status-error">{statusMessage}</p>
              )}
              {isFollowup && reasoningStatus?.query && !isReasoningQueryTooLong && (
                <p className="agentic-search__status-query">
                  <span className="agentic-search__status-query-label">{t('search.agentic.followupTitle')}:</span>
                  {' '}
                  {reasoningStatus.query}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const getAgenticLink = (result, linkContentType) => {
    const currentLink = { pathname: location.pathname, search: location.search, hash: location.hash };

    if (!result.mdb_uid) {
      return currentLink;
    }

    if (linkContentType === SCT_TWEET) {
      return { pathname: '/publications/twitter', search: '' };
    }

    if (
      linkContentType === 'POST' ||
      linkContentType === CT_SOURCE ||
      linkContentType === CT_TAG ||
      IsUnitContentType(linkContentType) ||
      IsCollectionContentType(linkContentType)
    ) {
      return canonicalLink({ id: result.mdb_uid, content_type: linkContentType });
    }

    return currentLink;
  };

  // Match the regular-search behavior: only result types that land on searchable text content get highlight deep links.
  const supportsAgenticHighlightLinks = linkContentType => (
    linkContentType === CT_SOURCE
    || IsUnitContentType(linkContentType)
    || IsCollectionContentType(linkContentType)
  );

  const renderAgenticIcon = (type, label, to, click) => {
    const icon = type === CT_TAG ? 'topics' : type === SCT_TWEET ? 'publications' : iconByContentTypeMap.get(type) || 'help';
    const content = (
      <div className="icon">
        <SectionLogo name={icon} width="70" height="70" />
        <span>{label}</span>
      </div>
    );

    return to ? <Link to={to} onClick={() => click(to)}>{content}</Link> : content;
  };

  const renderAgenticLogo = (result, contentType, contentTypeLabel, to, click) => {
    if (contentType === CT_LIKUTIM) {
      return renderAgenticIcon(CT_SOURCE, contentTypeLabel, to, click);
    }

    if (contentType === CT_BLOG_POST) {
      return renderAgenticIcon(contentType, contentTypeLabel, to, click);
    }

    if (IsUnitContentType(contentType) && contentType !== CT_ARTICLE) {
      if (result.duration) {
        return <UnitLogoWithDuration unit={{ ...result, id: result.mdb_uid }} width={144} />;
      }

      return <div style={{ minWidth: 144 }}><UnitLogo unitId={result.mdb_uid} width={144} /></div>;
    }

    if (IsCollectionContentType(contentType) && contentType === CT_VIDEO_PROGRAM) {
      return <div style={{ minWidth: 144 }}><UnitLogo collectionId={result.mdb_uid} width={144} /></div>;
    }

    const iconType = contentType === CT_SOURCE ? 'sources' : contentType;
    return renderAgenticIcon(iconType, contentTypeLabel, to, click);
  };

  const renderAgenticHighlight = highlight => {
    const text = highlight?.text || '';
    const nodes = [];
    const regex = /<em\b[^>]*>([\s\S]*?)<\/em>/gi;
    let lastIndex = 0;
    let match;

    while ((match = regex.exec(text)) !== null) {
      const [, emphasizedText] = match;
      const { index } = match;
      const { lastIndex: nextLastIndex } = regex;

      if (index > lastIndex) {
        nodes.push(text.slice(lastIndex, index));
      }

      nodes.push(<span key={nodes.length} className="agentic-search__highlight-emphasis">{emphasizedText}</span>);
      lastIndex = nextLastIndex;
    }

    if (lastIndex < text.length) {
      nodes.push(text.slice(lastIndex));
    }

    return nodes;
  };

  // Agentic highlight deep links should mirror the backend source: only transcript/source content snippets are clickable.
  const isAgenticHighlightLinkable = highlight => ['content', 'content.language', 'content_language'].includes(highlight?.field);

  const renderAgenticHighlightLink = (highlight, index, to, linkContentType, click) => {
    if (!to || !supportsAgenticHighlightLinks(linkContentType) || !isAgenticHighlightLinkable(highlight)) {
      return renderAgenticHighlight(highlight);
    }

    const highlightTo = buildHighlightLinkTarget(to, highlight.text, linkContentType);
    if (!highlightTo) {
      return renderAgenticHighlight(highlight);
    }

    const languageQuery = linkContentType === CT_SOURCE
      ? { source_language: uiLanguage }
      : (IsUnitContentType(linkContentType) || IsCollectionContentType(linkContentType))
        ? { language: uiLanguage }
        : {};

    const highlightToInUILanguage = {
      ...highlightTo,
      search: [highlightTo.search, stringify(languageQuery)].filter(Boolean).join('&')
    };

    return (
      <Link
        key={`agenticHighlightLink_${index}`}
        className="hover-under-line"
        to={highlightToInUILanguage}
        onClick={() => click(highlightToInUILanguage)}
      >
        {renderAgenticHighlight(highlight)}
      </Link>
    );
  };

  const renderAgenticContent = (result, highlights, to, linkContentType, click) => {
    if (!result.description && !result.reason && highlights.length === 0) {
      return null;
    }

    const hasHighlights = highlights.length > 0;

    return (
      <div className="agentic-search__result-content">
        {hasHighlights && (
          <div className="agentic-search__result-line">
            <span className="agentic-search__result-label">{t('search.agentic.highlights')}:</span>
            {' '}
            {highlights.slice(0, 3).map((highlight, i) => (
              <Fragment key={i}>
                {i > 0 && ' | '}
                {renderAgenticHighlightLink(highlight, i, to, linkContentType, click)}
              </Fragment>
            ))}
          </div>
        )}
        {!hasHighlights && result.description && <div className="agentic-search__result-line">{result.description}</div>}
        {result.reason && (
          <div className="agentic-search__result-line">
            <span className="agentic-search__result-label">{t('search.agentic.reason')}:</span>
            {' '}
            {result.reason}
          </div>
        )}
      </div>
    );
  };

  const getAgenticHighlights = result => (
    Array.isArray(result.highlights)
      ? result.highlights.reduce((acc, highlight) => {
        if (typeof highlight === 'string') {
          const text = highlight.trim();
          if (text) {
            acc.push({ field: '', text });
          }

          return acc;
        }

        const text = `${highlight?.text || ''}`.trim();
        if (text) {
          acc.push({ field: highlight?.field || '', text });
        }

        return acc;
      }, [])
      : []
  );

  // clickContext: { sessionId, followupsUsed, source } where source is final | rapid_preview | previous.
  // followupsUsed ties the click to the answer it came from: follow-ups share the session.
  const agenticResultClick = (result, rank, clickContext) => link => chronicles?.reasoningSearchSelected({
    session_id    : clickContext?.sessionId || '',
    followups_used: clickContext?.followupsUsed,
    mdb_uid       : result.mdb_uid,
    result_type   : result.result_type,
    content_type  : result.content_type,
    relevance     : result.relevance,
    rank,
    source        : clickContext?.source,
    link
  });

  const renderAgenticHit = (result, rank, clickContext) => {
    const { contentType, linkContentType } = getAgenticResultMeta(result);
    const to = getAgenticLink(result, linkContentType);
    const click = agenticResultClick(result, rank, clickContext);
    const contentTypeLabel = contentType
      ? t(`constants.content-types.${contentType}`, { defaultValue: contentType })
      : '';
    const programName = result.program_name ? `${result.program_name}`.trim() : '';
    const collectionTitle = [contentTypeLabel, programName].filter(Boolean).join(' | ');
    const highlights = getAgenticHighlights(result);

    return <SearchResultOneItem
      key={`${result.mdb_uid}_${rank}`}
      id={`${result.mdb_uid}_${rank}`}
      title={result.title || result.mdb_uid}
      link={to}
      logo={renderAgenticLogo(result, contentType, contentTypeLabel, to, click)}
      content={renderAgenticContent(result, highlights, to, linkContentType, click)}
      collectionTitle={collectionTitle}
      date={result.date}
      click={click}
    />;
  };

  const renderAgenticTweetGroup = (tweetResults, startRank, clickContext) => {
    const tweets = tweetResults.map(result => ({
      tweet: agenticTweetsById[result.mdb_uid],
      highlights: getAgenticHighlights(result),
      result
    }));

    if (tweets.some(item => !item.tweet)) {
      return tweetResults.map((result, offset) => renderAgenticHit(result, startRank + offset, clickContext));
    }

    return (
      <div
        key={tweetResults.map(result => result.mdb_uid).join('_')}
        className="agentic-search__tweet-result"
      >
        <div className="search__cards grid grid-cols-1 sm:grid-cols-3 gap-4">
          {tweets.map(({ tweet, highlights, result }, offset) => (
            <div
              key={result.mdb_uid}
              className="bg_hover_grey home-twitter rounded-lg border shadow-md"
              // The tweet renders its own links.
              onClickCapture={e => {
                const link = e.target.closest?.('a[href]');
                link && agenticResultClick(result, startRank + offset, clickContext)(link.getAttribute('href'));
              }}
            >
              <div className="p-4">
                <div className="min-height-200">
                  <TwitterFeed snippetVersion withDivider={false} twitter={tweet} highlight={highlights[0]?.text} />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderAgenticResultsList = (results, clickContext) => {
    const nodes = [];

    for (let index = 0; index < results.length; index += 1) {
      const result = results[index];
      if (!isAgenticTweetResult(result)) {
        nodes.push(renderAgenticHit(result, index, clickContext));
        continue;
      }

      const tweetResults = [result];
      while (index + 1 < results.length && isAgenticTweetResult(results[index + 1])) {
        tweetResults.push(results[index + 1]);
        index += 1;
      }

      const groupNode = renderAgenticTweetGroup(tweetResults, index - tweetResults.length + 1, clickContext);
      if (Array.isArray(groupNode)) {
        nodes.push(...groupNode);
      } else {
        nodes.push(groupNode);
      }
    }

    return nodes;
  };

  const handleReasoningFollowup = () => {
    const question = followupQuery.trim();
    if (!question || wip) {
      return;
    }

    followupInputRef.current?.blur();
    setScrollToFollowupStatus(true);
    shouldScrollToCompletedFollowupRef.current = true;
    dispatch(agenticSearch({ query, searchType, deb, followupQuery: question }));
    setFollowupQuery('');
  };

  const handleDeeperSearch = () => {
    const deeperQuery = t('search.agentic.searchDeeper').trim();
    if (!deeperQuery || wip) {
      return;
    }

    setSearchType(SEARCH_TYPES.AGENTIC);
    dispatch(agenticSearch({ query, searchType: SEARCH_TYPES.AGENTIC, deb, followupQuery: deeperQuery }));
    setScrollToFollowupStatus(true);
    shouldScrollToCompletedFollowupRef.current = true;
  };

  const renderAgenticFollowup = () => {
    if (wip) {
      return null;
    }

    const remaining = reasoningResult?.followups_remaining || 0;
    const canFollowup = !!reasoningResult?.session_id && remaining > 0;
    const canSearchDeeper = AGENTIC_SEARCH_ENABLED && canFollowup && reasoningResult?.is_rapid && !hasStartedFollowupQuery;
    const showSearchDeeperHint = isSearchDeeperHintVisible && canSearchDeeper && previousAgenticSearches.length === 0;

    if (!canFollowup) {
      return (
        <div className="agentic-search__message is-info mt-[1.875em]">
          {t('search.agentic.followupsExhausted')}
        </div>
      );
    }

    return (
      <div className="agentic-search__followup" onClick={() => setSearchDeeperHintVisible(false)}>
        <div className="agentic-search__followup-controls">
          <textarea
            ref={followupInputRef}
            className={clsx('agentic-search__followup-input', { 'is-error': isReasoningQueryTooLong })}
            rows="1"
            value={followupQuery}
            placeholder={t('search.agentic.followupPlaceholder')}
            onChange={e => {
              setFollowupQuery(e.target.value);
              setHasStartedFollowupQuery(true);
            }}
            onKeyDown={e => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleReasoningFollowup();
              }
            }}
          />
          <div className="agentic-search__followup-toolbar">
            {AGENTIC_SEARCH_ENABLED && AGENTIC_RAPID_SEARCH_ENABLED && (
              <label className={clsx('agentic-search__advanced-option', { 'is-active': !isRapidAgenticSearch })}>
                <span className="agentic-search__brain-icon" aria-hidden="true">&#129504;</span>
                <span>{t('search.agentic.advancedThinking')}</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={!isRapidAgenticSearch}
                  aria-label={t('search.agentic.advancedThinking')}
                  title={t('search.agentic.advancedThinking')}
                  className="agentic-search__toggle"
                  onClick={() => setSearchType(
                    isRapidAgenticSearch ? SEARCH_TYPES.AGENTIC : SEARCH_TYPES.AGENTIC_RAPID
                  )}
                />
              </label>
            )}
            {canSearchDeeper && (
              <div className="agentic-search__deeper-action">
                {showSearchDeeperHint && (
                  <span id="agentic-search-deeper-hint" role="tooltip" className="agentic-search__deeper-hint">
                    {t('search.agentic.searchDeeperHint')}
                  </span>
                )}
                <button
                  type="button"
                  className="agentic-search__deeper-search"
                  aria-describedby={showSearchDeeperHint ? 'agentic-search-deeper-hint' : undefined}
                  title={t('search.agentic.searchDeeper')}
                  onClick={handleDeeperSearch}
                >
                  <span className="agentic-search__brain-icon" aria-hidden="true">&#129504;</span>
                  <span>{t('search.agentic.searchDeeper')}</span>
                </button>
              </div>
            )}
            <button
              type="button"
              className="agentic-search__followup-send"
              aria-label={t('search.agentic.followupButton')}
              title={t('search.agentic.followupButton')}
              disabled={!followupQuery.trim()}
              onClick={handleReasoningFollowup}
            >
              <MsIcon name="arrow_upward" className="text-[18px]!" />
            </button>
          </div>
          <div className="agentic-search__followup-hint">
            {t('search.agentic.followupsRemaining', { count: remaining })}
          </div>
        </div>
      </div>
    );
  };

  const getAgenticSummaryMessage = (searchResult, results, resultQuery, showFallback = false) => {
    if (searchResult?.no_results) {
      return {
        header: t('search.agentic.summaryFallback.title'),
        content: t('search.agentic.summaryFallback.noResults', { query: resultQuery })
      };
    }

    if (searchResult?.summary) {
      return { header: t('search.agentic.summary'), content: searchResult.summary };
    }

    if (!showFallback && (
      wip
      || isShowingRapidAgenticResults
      || reasoningStatus?.state !== 'completed'
    )) {
      return null;
    }

    const relevanceCounts = (Array.isArray(results) ? results : []).reduce((acc, result) => {
      switch (result?.relevance) {
        case 'highly_relevant':
          acc.highlyRelevant += 1;
          break;
        case 'relevant':
          acc.relevant += 1;
          break;
        case 'can_be_relevant':
          acc.possible += 1;
          break;
        default:
          break;
      }

      return acc;
    }, { highlyRelevant: 0, relevant: 0, possible: 0 });

    const findings = [
      relevanceCounts.highlyRelevant > 0
        ? t('search.agentic.summaryFallback.highlyRelevant', { count: relevanceCounts.highlyRelevant })
        : null,
      relevanceCounts.relevant > 0
        ? t('search.agentic.summaryFallback.relevant', { count: relevanceCounts.relevant })
        : null,
      relevanceCounts.possible > 0
        ? t('search.agentic.summaryFallback.possible', { count: relevanceCounts.possible })
        : null
    ].filter(Boolean);

    if (findings.length === 0) {
      return null;
    }

    if (relevanceCounts.highlyRelevant === 0 && relevanceCounts.relevant === 0 && relevanceCounts.possible > 0) {
      return {
        header: t('search.agentic.summaryFallback.title'),
        content: t('search.agentic.summaryFallback.messagePossibleOnly', {
          count: relevanceCounts.possible,
          improveSearch: t('search.agentic.followupTitle')
        })
      };
    }

    let findingsText = findings[0];
    if (findings.length === 2) {
      findingsText = `${findings[0]} ${t('search.agentic.summaryFallback.and')} ${findings[1]}`;
    } else if (findings.length === 3) {
      findingsText = `${findings[0]}, ${findings[1]}, ${t('search.agentic.summaryFallback.and')} ${findings[2]}`;
    }

    return {
      header: t('search.agentic.summaryFallback.title'),
      content: t('search.agentic.summaryFallback.message', {
        findingsText,
        improveSearch: t('search.agentic.followupTitle')
      })
    };
  };

  const renderAgenticResults = query => {
    const showRapidResultsBanner = isShowingRapidAgenticResults && wip && reasoningStatus?.state !== 'completed';
    const isFollowupStatus = reasoningRequestKind === 'followup';
    const isRunningFollowup = isFollowupStatus && wip && !!reasoningResult;
    const showRapidFollowupResults = isRunningFollowup && isShowingRapidAgenticResults;
    const currentSearch = reasoningResult || {
      query: reasoningStatus?.query || query,
      results: currentAgenticResults
    };
    const rapidFollowupSearch = {
      display_query: reasoningStatus?.query,
      results: rapidAgenticResults
    };

    const renderAgenticTurn = (searchResult, results, isCurrent = false, turnKey = 'current', clickSource = 'final') => {
      const resultQuery = searchResult?.display_query || searchResult?.query || query;
      // Rapid previews come from /status, before the session result exists.
      // A rapid preview has no answer yet, so no followups_used.
      const isPreview    = clickSource === 'rapid_preview';
      const clickContext = {
        sessionId    : isPreview ? reasoningStatus?.session_id : searchResult?.session_id,
        followupsUsed: isPreview ? undefined : searchResult?.followups_used || 0,
        source       : clickSource
      };
      const shouldHideAgenticResults = !!searchResult?.no_results;
      const summaryMessage = getAgenticSummaryMessage(searchResult, results, resultQuery, !isCurrent);
      const isCompletedTurn = !isCurrent || reasoningStatus?.state === 'completed';

      return (
        <section
          ref={isCurrent ? currentTurnRef : null}
          className="agentic-search__turn"
          key={`${searchResult?.session_id || resultQuery}_${turnKey}`}
        >
          <h3 className="agentic-search__turn-query">{resultQuery}</h3>
          {summaryMessage && (
            <div className="agentic-search__message is-info">
              <div>
                <div className="agentic-search__message-header">{summaryMessage.header}</div>
                <p className="mt-1">{summaryMessage.content}</p>
              </div>
            </div>
          )}
          {results.length === 0 && isCompletedTurn && !wip && !summaryMessage && (
            <div>{t('search.agentic.no-results', { query: resultQuery })}</div>
          )}
          {!shouldHideAgenticResults && results.length > 0 && (
            <div className="agentic-search__results">{renderAgenticResultsList(results, clickContext)}</div>
          )}
        </section>
      );
    };

    const rapidResultsBanner = showRapidResultsBanner && (
      <div className="mb-2">
        <h4 className="font-lato! flex items-center gap-2 mb-1 text-[15px] font-bold">
          <span>{t('search.agentic.rapidResultsLive.title')}</span>
          <MsIcon name="progress_activity" className="animate-spin text-[#2185d0] text-[16px]!" />
        </h4>
        <div className="text-black/60">
          {t('search.agentic.rapidResultsLive.message')}
        </div>
      </div>
    );

    return renderSearchFrame(
      <>
        {!isFollowupStatus && renderAgenticStatus()}
        <div className="p-[14px] agentic-search__conversation">
          <div className="agentic-search__ai-note">
            <MsIcon name="info" className="agentic-search__ai-note-icon" />
            <span className="agentic-search__ai-note-title">{t('search.agentic.warningTitle')}:</span>
            {' '}
            {t('search.agentic.warning')}
          </div>
          {!showRapidFollowupResults && rapidResultsBanner}
          {previousAgenticSearches.map((search, index) => renderAgenticTurn(search, search?.results || [], false, `previous_${index}`, 'previous'))}
          {renderAgenticTurn(
            currentSearch,
            showRapidFollowupResults ? storedAgenticResults : currentAgenticResults,
            !isRunningFollowup,
            isRunningFollowup ? 'active_previous' : 'current',
            isShowingRapidAgenticResults && !showRapidFollowupResults ? 'rapid_preview' : 'final'
          )}
          {isFollowupStatus && renderAgenticStatus(true)}
          {showRapidFollowupResults && rapidResultsBanner}
          {showRapidFollowupResults && renderAgenticTurn(rapidFollowupSearch, rapidAgenticResults, true, 'rapid_followup', 'rapid_preview')}
          {renderAgenticFollowup()}
        </div>
      </>
    );
  };

  const searchLanguageByIndex = (index, def) => index.split('_')[2] ?? def;

  const renderHit = (hit, rank, searchId, searchLanguage, deb) => {
    const
      {
        _source: { mdb_uid: mdbUid, result_type: resultType },
        _type: type,
        _index: index,
        _explanation: explanation,
        _score: score
      } = hit;
    searchLanguage = searchLanguageByIndex(index, searchLanguage);
    const clickData = { mdbUid, index, type: resultType, rank, searchId, search_language: searchLanguage, deb };

    let result = null;
    if (SEARCH_GRAMMAR_HIT_TYPES.includes(type)) {
      result =
        <SearchResultLandingPage landingPage={hit._source.landing_page} filterValues={hit._source.filter_values} clickData={clickData} />;
    } else if (SEARCH_INTENT_HIT_TYPES.includes(type)) {
      result =
        <SearchResultIntent id={hit._source.mdb_uid} name={hit._source.name} type={hit._type} index={index} clickData={clickData} />;
    } else if (type === 'tweets_many') {
      result = <SearchResultTweets source={hit._source} clickData={clickData} />;
    } else if (type === SEARCH_INTENT_HIT_TYPE_SERIES_BY_TAG || type === SEARCH_INTENT_HIT_TYPE_SERIES_BY_SOURCE) {
      result = <SearchResultSeries id={hit._uid} type={type} mdbUid={hit._source.mdb_uid} clickData={clickData} />;
    } else {
      const cu = cuMap[mdbUid];
      const c = cMap[mdbUid];
      const p = postMap[mdbUid];
      if (cu) {
        result = <SearchResultCU cu={cu} highlight={hit.highlight} clickData={clickData} />;
      } else if (c) {
        result = <SearchResultCollection c={c} highlight={hit.highlight} clickData={clickData} />;
      } else if (p) {
        result = <SearchResultPost id={hit._source.mdb_uid} post={p} highlight={hit.highlight} clickData={clickData} />;
      } else if (resultType === 'sources') {
        result =
          <SearchResultSource id={hit._source.mdb_uid} title={hit._source.title} highlight={hit.highlight} clickData={clickData} />;
      } else {
        logger.error(NAMESPACE, 'Unexpected result type!');
      }
    }

    if (!deb) {
      return result;
    }

    return (
      <>
        <ScoreDebug score={score} explanation={explanation} />
        {result}
      </>
    );
  };

  if (shouldShowAgenticLoginPrompt) {
    return renderSearchFrame(renderAgenticLoginPrompt());
  }

  const wipErr = getWipErr(!isAgenticSearch && (wip || !areSourcesLoaded || !areTagsLoaded), isAgenticSearch ? null : err);
  if (wipErr) {
    return renderSearchFrame(
      <>
        {renderAgenticStatus()}
        {wipErr}
      </>
    );
  }

  if ((isAgenticSearch && query === '') || (!isAgenticSearch && !args)) {
    return renderSearchFrame(<div>{t('search.results.empty-query')}</div>);
  }

  if (isAgenticSearch) {
    if (!reasoningResult && !isShowingRapidAgenticResults && reasoningStatus?.state !== 'failed' && reasoningStatus?.phase !== 'error') {
      return renderSearchFrame(renderAgenticStatus());
    }

    return renderAgenticResults(query);
  }

  const { search_result: results, typo_suggest, language: searchLanguage } = queryResult;

  if (isEmpty(results)) {
    return renderSearchFrame(null);
  }

  const { hits: { total, hits } } = results;
  // Elastic too slow and might fails on more than 1k results.
  const totalForPagination = Math.min(1000, total);

  return renderSearchFrame(
    <SectionFiltersWithMobile
      namespace={SEARCH_NAMESPACE}
      filters={<Filters namespace={SEARCH_NAMESPACE} />}
    >
      {typo_suggest && <DidYouMean typo_suggest={typo_suggest} />}
      {total === 0 && <Trans i18nKey="search.results.no-results">
        Your search for
        <strong style={{ fontStyle: 'italic' }}>{{ query }}</strong>
        found no results.
      </Trans>}
      {total !== 0 && <ResultsPageHeader pageNo={pageNo} total={total} pageSize={pageSize} t={t} />}
      {renderAgenticNudge()}
      <FilterLabels namespace={'search'} />
      {/* Requested by Mizrahi renderTopNote() */}
      {hits.map((h, rank) => renderHit(h, rank, shownSearchId, searchLanguage, deb))}
      <hr className="border-0" />
      {total > 0 && <Pagination
        pageNo={pageNo}
        pageSize={pageSize}
        total={totalForPagination}
        onChange={handlePageChange}
      />}
    </SectionFiltersWithMobile>
  );
};

export default SearchResults;

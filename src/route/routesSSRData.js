import uniq from 'lodash/uniq';
import { NotFoundError } from '../helpers/errors';
import dayjs from '../helpers/dayjs';
import {
  getSummaryLanguages,
  showSummaryTab,
  getFile as summaryGetFile,
} from '../components/Pages/WithPlayer/widgets/UnitMaterials/Summary/helper';
import { getPageFromLocation } from '../components/Pagination/withPagination';
import { tabs as publicationsTabs } from '../components/Sections/Publications/MainPage';

import { transcriptionFileFilter } from '../components/Pages/WithPlayer/widgets/UnitMaterials/Transcription/helper';
import { fetchSocialMedia } from '../components/Sections/Home/Container';
import Api from '../helpers/Api';
import {
  COLLECTION_PROGRAMS_TYPE,
  CT_ARTICLE,
  CT_FRIENDS_GATHERING,
  CT_LECTURE,
  CT_LESSON_PART,
  CT_MEAL,
  CT_RESEARCH_MATERIAL,
  CT_VIRTUAL_LESSON,
  CT_VIRTUAL_LESSONS,
  CT_WOMEN_LESSON,
  DEFAULT_CONTENT_LANGUAGE,
  LANG_ENGLISH,
  LANG_HEBREW,
  LANG_RUSSIAN,
  LANG_SPANISH,
  LANG_UKRAINIAN,
  PAGE_NS_EVENTS,
  PAGE_NS_LESSONS,
  PAGE_NS_PROGRAMS,
  RABASH_PERSON_UID,
  UNIT_PROGRAMS_TYPE,
} from '../helpers/consts';
import { selectSuitableLanguage } from '../helpers/language';
import { getQuery } from '../helpers/url';
import { filtersTransformer } from '../filters';
import { canonicalCollection, isEmpty } from '../helpers/utils';
import { musicApi } from '../redux/api/music';
import { simpleModeApi } from '../redux/api/simpleMode';
import { actions as assetsActions } from '../redux/modules/assets';
import { actions as textPageActions } from '../redux/modules/textPage';
import {
  mdbGetCollectionByIdSelector,
  mdbGetDenormContentUnitSelector,
  mdbGetLastLessonIdSelector,
  settingsGetContentLanguagesSelector,
  assetsGetPersonSelector,
  settingsGetPageSizeSelector,
  settingsGetUILangSelector,
  sourcesGetSourceByIdSelector,
  textPageGetFileSelector,
  filtersGetFiltersSelector,
} from '../redux/selectors';
import MediaHelper from './../helpers/media';
import { actions as filtersActions } from './../redux/modules/filters';
import { actions as listsActions } from './../redux/modules/lists';
import { actions as mdbActions } from './../redux/modules/mdb';
import { actions as prepareActions } from './../redux/modules/preparePage';
import { actions as publicationsActions } from './../redux/modules/publications';
import { selectors as settings } from './../redux/modules/settings';
import { actions as sources } from './../redux/modules/sources';
import { actions as tagsActions } from './../redux/modules/tags';
import * as assetsSagas from './../sagas/assets';
import * as playlistSagas from './../sagas/playlist';
import { actions as playlistActions } from '../redux/modules/playlist';
import * as filtersSagas from './../sagas/filters';
import * as mdbSagas from './../sagas/mdb';
import * as publicationsSagas from './../sagas/publications';
import * as textPageSagas from './../sagas/textPage';
import logger from '../logger/logger.js';
import { homeApi } from '../redux/api/home';
import { searchApi } from '../redux/api/search';
import { availableSearchType, isAgenticSearchType } from '../redux/modules/search';
import { tagsApi } from '../redux/api/tags';
import { topicDashboardArgs, topicFiltersNamespace } from '../components/Sections/Topics/useTopicDashboard';
import { searchArgsFromUrl, SEARCH_NAMESPACE } from '../components/Search/searchArgs';

const NAMESPACE = 'routesSSRData';

export const home = store => {
  const state = store.getState();
  const contentLanguages = settingsGetContentLanguagesSelector(state);

  const uiLanguage = settingsGetUILangSelector(state);
  // The renderer waits for running RTK queries (getRunningQueriesThunk).
  store.dispatch(homeApi.endpoints.home.initiate({ uiLanguage, contentLanguages }));
  store.dispatch(homeApi.endpoints.banners.initiate({ contentLanguages }));
  fetchSocialMedia('blog', (type, id, options) => store.dispatch(publicationsActions.fetchBlogList(type, id, options)), contentLanguages);
  fetchSocialMedia('tweet', (type, id, options) => store.dispatch(publicationsActions.fetchTweets(type, id, options)), contentLanguages);

  return Promise.resolve(null);
};

export const cuPage = async (store, match) => {
  const cuID = match.params.id;
  if (cuID === '%3Canonymous%3E') {
    return Promise.resolve();
  }

  const uiLang = settingsGetUILangSelector(store.getState());
  const contentLanguages = settingsGetContentLanguagesSelector(store.getState());
  await fetchSQData(store, uiLang, contentLanguages);

  await store.sagaMiddleWare.run(mdbSagas.fetchUnit, mdbActions.fetchUnit(cuID)).toPromise();

  const state = store.getState();

  const unit = mdbGetDenormContentUnitSelector(state, cuID);
  if (!cuID || !unit) {
    logger.error(NAMESPACE, `Error, failed fetching unit ${cuID}: ${unit}`);
    return Promise.reject(new NotFoundError(`unit ${cuID}`));
  }

  let activeTab = 'transcription';

  if (showSummaryTab(unit, contentLanguages)) {
    activeTab = 'summary';
  }

  if (match && match.parsedURL && match.parsedURL.searchParams) {
    for (const [key, value] of match.parsedURL.searchParams) {
      if (key === 'activeTab') {
        activeTab = value;
        break;
      }
    }
  }

  // Select transcript file by language.
  let { id } = unit;
  let file = null;

  switch (activeTab) {
    case 'transcription':
      store.dispatch(textPageActions.setFileFilter(transcriptionFileFilter));
      await store.sagaMiddleWare.run(textPageSagas.fetchSubject, textPageActions.fetchSubject(id)).toPromise();
      file = textPageGetFileSelector(store.getState());
      break;
    case 'research':
      id = Object.values(unit.derived_units).find(x => x.content_type === CT_RESEARCH_MATERIAL)?.id;
      await store.sagaMiddleWare.run(textPageSagas.fetchSubject, textPageActions.fetchSubject(id)).toPromise();
      file = textPageGetFileSelector(store.getState());
      break;
    case 'articles':
      id = Object.values(unit.derived_units).find(x => x.content_type === CT_ARTICLE)?.id;
      await store.sagaMiddleWare.run(textPageSagas.fetchSubject, textPageActions.fetchSubject(id)).toPromise();
      file = textPageGetFileSelector(store.getState());
      break;
    case 'summary': {
      const summaryLanguages = getSummaryLanguages(unit);
      const summaryLanguage = selectSuitableLanguage(contentLanguages, summaryLanguages, unit.original_language);
      file = summaryGetFile(unit, summaryLanguage);
      break;
    }

    default:
      logger.warn(NAMESPACE, 'Unsupported active tab', activeTab);
      break;
  }

  if (file && file.id) {
    await store.sagaMiddleWare.run(assetsSagas.doc2Html, assetsActions.doc2html(file.id)).toPromise();
  }

  // TODO: fetches the whole canonical collection into SSR state — for big collections this bloats HTML
  //  (see TODO in sagas/playlist.js build: switch playlist to a windowed backend API).
  const c = canonicalCollection(unit);
  if (c) {
    store.dispatch(mdbActions.fetchCollection(c.id));
  }

  return true;
};

const getExtraFetchParams = (ns, collectionID) => {
  switch (ns) {
    case PAGE_NS_PROGRAMS:
      return { content_type: UNIT_PROGRAMS_TYPE };
    case 'publications-articles':
      return { content_type: [CT_ARTICLE] };
    case 'events-meals':
      return { content_type: [CT_MEAL] };
    case 'events-friends-gatherings':
      return { content_type: [CT_FRIENDS_GATHERING] };
    case 'lessons-virtual':
      return { content_type: [CT_VIRTUAL_LESSON] };
    case 'lessons-lectures':
      return { content_type: [CT_LECTURE] };
    case 'lessons-women':
      return { content_type: [CT_WOMEN_LESSON] };
    case 'lessons-rabash':
      return { content_type: [CT_LESSON_PART], person: RABASH_PERSON_UID };
    default:
      if (collectionID) {
        return { collection: collectionID };
      }
  }

  return {};
};

export const cuListPage =
  (ns, collectionID = 0) =>
    (store, match) => {
    // hydrate filters
      store.dispatch(filtersActions.hydrateFilters(ns));

      // hydrate page
      const page = getPageFromLocation(match.parsedURL);
      store.dispatch(listsActions.setPage(ns, page));

      const pageSize = settingsGetPageSizeSelector(store.getState());

      // extraFetchParams
      const extraFetchParams = getExtraFetchParams(ns, collectionID);

      // dispatch fetchList
      store.dispatch(listsActions.fetchList(ns, page, { ...extraFetchParams, pageSize, withViews: true }));

      return Promise.resolve(null);
    };

export const collectionPage = ns => (store, match) => {
  const cID = match.params.id;
  if (cID) ns = `${ns}_${cID}`;
  return store.sagaMiddleWare.run(mdbSagas.fetchCollection, mdbActions.fetchCollection(cID)).toPromise().then(() => {
    cuListPage(ns, cID)(store, match);
  });
};

export const playlistCollectionPage = (store, match) => {
  const { id: cID, cuId } = match.params;
  return store.sagaMiddleWare.run(mdbSagas.fetchCollection, mdbActions.fetchCollection(cID)).toPromise().then(() => {
    const [c] = mdbGetCollectionByIdSelector(store.getState(), [cID]);
    if (!cuId && !c?.cuIDs) {
      // This can happen when collection is empty (unit is not secure or published).
      console.error(`Failed fetching unit for ${cuId} for ${cID}`);
      return Promise.reject(new NotFoundError(`collection ${cID}`));
    }

    // Build the playlist on the server (it fetches the active unit too): without it the bot gets an
    // empty player page — no unit name/h1, no head (title, description, VideoObject).
    // The client sees the playlist already built for this collection and doesn't rebuild it.
    return store.sagaMiddleWare.run(playlistSagas.build, playlistActions.build(cID, cuId)).toPromise().then(() => null);
  });
};

export const latestLesson = store =>
  store.sagaMiddleWare.run(mdbSagas.fetchLatestLesson).toPromise().then(() => {
    const state = store.getState();
    const cID = mdbGetLastLessonIdSelector(state);
    const [c] = mdbGetCollectionByIdSelector(state, [cID]);
    if (!c?.cuIDs?.length) return null;
    return store.sagaMiddleWare.run(mdbSagas.fetchUnit, mdbActions.fetchUnit(c.cuIDs[0])).toPromise();
  });

export const musicPage = (store, match) => {
  const { uiLanguage = 'en', contentLanguages = ['en'] } = match;

  store.dispatch(musicApi.endpoints.music.initiate({ uiLanguage, contentLanguages }));
  return Promise.resolve(null);
};

export const eventsPage = store => {
  // CollectionList
  store.dispatch(filtersActions.hydrateFilters(PAGE_NS_EVENTS));
  return Promise.resolve(null);
};

export const lessonsPage = (store, match) => {
  store.dispatch(prepareActions.fetchCollections(PAGE_NS_LESSONS, { content_type: [CT_VIRTUAL_LESSONS] }));
  cuListPage(PAGE_NS_LESSONS)(store, match);
};

export const programsPage = (store, match) => {
  store.dispatch(prepareActions.fetchCollections(PAGE_NS_PROGRAMS, { content_type: COLLECTION_PROGRAMS_TYPE }));
  cuListPage(PAGE_NS_PROGRAMS)(store, match);
};

export const aboutPage = (store, match) => {
  const { contentLanguages = ['en'] } = match;
  store.dispatch(assetsActions.fetchAbout({ contentLanguages }));
};

export const simpleMode = (store, match) => {
  const { uiLang = 'en', contentLanguages = ['en'] } = match;

  const query = getQuery(match.parsedURL);
  const date =
    query.date && dayjs(query.date).isValid()
      ? dayjs(query.date, 'YYYY-MM-DD').format('YYYY-MM-DD')
      : dayjs().format('YYYY-MM-DD');

  store.dispatch(simpleModeApi.endpoints.simpleMode.initiate({ date, uiLanguage: uiLang, contentLanguages }));
  return Promise.resolve(null);
};

export const lessonsCollectionPage = (store, match) => {
  const { tab } = match.params;

  if (tab === 'daily' || tab === 'series') {
    return playlistCollectionPage(store, match);
  }

  return collectionPage('lessons-collection')(store, match);
};

// Same args as SearchResults derives from the url, so the client reuses this
// result. Agentic search needs a signed-in user: the client runs it.
export const searchPage = (store, match) => {
  const state    = store.getState();
  const urlQuery = getQuery(match.parsedURL);
  const args     = !isAgenticSearchType(availableSearchType(urlQuery.search_type)) && searchArgsFromUrl(urlQuery, {
    uiLanguage      : settingsGetUILangSelector(state),
    contentLanguages: settingsGetContentLanguagesSelector(state),
    pageSize        : settingsGetPageSizeSelector(state)
  });

  return Promise.all([
    store.sagaMiddleWare.run(filtersSagas.hydrateFilters, filtersActions.hydrateFilters(SEARCH_NAMESPACE)).toPromise(),
    args && store.dispatch(searchApi.endpoints.search.initiate(args))
  ]);
};

function firstLeafId(sourceId, state) {
  const source = sourcesGetSourceByIdSelector(state)(sourceId);
  if (isEmpty(source?.children)) {
    return sourceId;
  }

  return firstLeafId(source.children[0], state);
}

const fetchSQData = async (store, uiLang, contentLanguages) => {
  let sourcesList;
  return await Api.sqdata({
    ui_language: uiLang,
    content_languages: contentLanguages,
  })
    .then(({ data }) => {
      sourcesList = data.sources;
      store.dispatch(sources.receiveSources({ sources: sourcesList, uiLang }));
      store.dispatch(tagsActions.receiveTags(data.tags));
      store.dispatch(publicationsActions.receivePublishers(data.publishers));
      store.dispatch(mdbActions.receivePersons(data.persons));
      store.dispatch(mdbActions.fetchSQDataSuccess());
      return sourcesList;
    })
    .catch(err => store.dispatch(mdbActions.fetchSQDataFailure(err)));
};

export const libraryPage = async (store, match) => {
  const state = store.getState();
  const location = state?.router.location ?? {};
  const query = getQuery(location);
  const uiLang = query.language || settings.getUILang(state.settings);
  const sourceLanguage = query.source_language;
  const contentLanguages = settingsGetContentLanguagesSelector(state);
  await fetchSQData(store, uiLang, contentLanguages);

  logger.log(NAMESPACE, 'serverRender: libraryPage sources was fetched', match.params.id);
  const sourceID = firstLeafId(match.params.id, store.getState());
  logger.log(NAMESPACE, 'serverRender: libraryPage source was found', sourceID);

  await store.sagaMiddleWare.run(textPageSagas.fetchSubject, textPageActions.fetchSubject(sourceID, sourceLanguage))
    .toPromise();
  const file = textPageGetFileSelector(store.getState()) || {};

  if (!file.isPdf) {
    await store.sagaMiddleWare.run(assetsSagas.doc2Html, assetsActions.doc2html(file.id)).toPromise();
  }
};

// Person (CMS) page: the content is the whole page, so it must be in the SSR html.
export const personPage = async (store, match) => {
  const contentLanguages = settingsGetContentLanguagesSelector(store.getState());
  await store.sagaMiddleWare
    .run(assetsSagas.fetchPerson, assetsActions.fetchPerson({ sourceId: match.params.id, contentLanguages }))
    .toPromise();

  const { data, err } = assetsGetPersonSelector(store.getState());
  if (!data && err?.response?.status === 404) {
    return Promise.reject(new NotFoundError(`person ${match.params.id}`));
  }

  return null;
};

const TWEETER_USERTNAMES_BY_LANG = new Map([
  [LANG_HEBREW, 'laitman_co_il'],
  [LANG_UKRAINIAN, 'Michael_Laitman'],
  [LANG_RUSSIAN, 'Michael_Laitman'],
  [LANG_SPANISH, 'laitman_es'],
  [LANG_ENGLISH, 'laitman'],
]);

export const likutPage = async (store, match) => {
  const { id } = match.params;

  const location = store.getState()?.router.location ?? {};
  const query = getQuery(location);
  const sourceLanguage = query.source_language;

  return store.sagaMiddleWare
    .run(textPageSagas.fetchSubject, textPageActions.fetchSubject(id, sourceLanguage))
    .toPromise()
    .then(() => {
      const state = store.getState();
      const file = textPageGetFileSelector(state) || {};
      if (!file.id || file.isPdf) return null;
      return store.sagaMiddleWare.run(assetsSagas.doc2Html, assetsActions.doc2html(file.id)).toPromise();
    });
};

export const tweetsListPage = (store, match) => {
  // hydrate filters
  store.dispatch(filtersActions.hydrateFilters('publications-twitter'));

  // hydrate page
  const page = getPageFromLocation(match.parsedURL);
  store.dispatch(publicationsActions.setPage('publications-twitter', page));

  const state = store.getState();

  const pageSize = settingsGetPageSizeSelector(state);
  const contentLanguages = settingsGetContentLanguagesSelector(state);
  // Array of usernames.
  const username = Array.from(
    new Set(
      contentLanguages.map(
        contentLanguage =>
          TWEETER_USERTNAMES_BY_LANG.get(contentLanguage) || TWEETER_USERTNAMES_BY_LANG.get(DEFAULT_CONTENT_LANGUAGE)
      )
    )
  );
  // dispatch fetchData
  store.dispatch(publicationsActions.fetchTweets('publications-twitter', page, { username, pageSize }));

  return Promise.resolve(null);
};

// Same args as useTopicDashboard builds, so the page reuses this result.
// (The saga got the tag id as its whole payload, so its SSR request had no tag.)
// The filters come from the url, as FiltersHydrator loads them on the client;
// they go to redux too, so the client's first render has the same args.
export const topicsPage = (store, match) => {
  const tag = match.params.id;
  const ns  = topicFiltersNamespace(tag);
  store.dispatch(filtersActions.setHydratedFilterValues(ns, filtersTransformer.fromQueryParams(getQuery(match.parsedURL))));

  const state = store.getState();
  return store.dispatch(tagsApi.endpoints.tagDashboard.initiate(topicDashboardArgs({
    tag,
    pageNo          : getPageFromLocation(match.parsedURL),
    pageSize        : settingsGetPageSizeSelector(state),
    filters         : filtersGetFiltersSelector(state, ns),
    uiLanguage      : settingsGetUILangSelector(state),
    contentLanguages: settingsGetContentLanguagesSelector(state)
  })));
};

const BLOG_BY_LANG = new Map([
  [LANG_HEBREW, 'laitman-co-il'],
  [LANG_UKRAINIAN, 'laitman-ru'],
  [LANG_RUSSIAN, 'laitman-ru'],
  [LANG_SPANISH, 'laitman-es'],
  [LANG_ENGLISH, 'laitman-com'],
]);

export const blogListPage = (store, match) => {
  // hydrate filters
  store.dispatch(filtersActions.hydrateFilters('publications-blog'));

  // hydrate page
  const page = getPageFromLocation(match.parsedURL);
  store.dispatch(publicationsActions.setPage('publications-blog', page));

  const state = store.getState();

  const pageSize = settingsGetPageSizeSelector(state);
  const contentLanguages = settingsGetContentLanguagesSelector(state);
  // Array of blogs.
  const blog = Array.from(
    new Set(
      contentLanguages.map(
        contentLanguage => BLOG_BY_LANG.get(contentLanguage) || BLOG_BY_LANG.get(DEFAULT_CONTENT_LANGUAGE)
      )
    )
  );

  // dispatch fetchData
  store.dispatch(publicationsActions.fetchBlogList('publications-blog', page, { blog, pageSize }));

  return Promise.resolve(null);
};

export const publicationsPage = (store, match) => {
  // hydrate tab
  const tab = match.params.tab || publicationsTabs[0];
  const ns = `publications-${tab}`;

  if (tab !== publicationsTabs[0]) {
    store.dispatch(publicationsActions.setTab(ns));
  }

  switch (tab) {
    case 'articles':
      return cuListPage(ns)(store, match);
    case 'blog':
      return blogListPage(store, match);
    case 'twitter':
      return tweetsListPage(store, match);
    default:
      return Promise.resolve(null);
  }
};

export const articleCUPage = (store, match) => {
  const cuID = match.params.id;
  return store.sagaMiddleWare.run(mdbSagas.fetchUnit, mdbActions.fetchUnit(cuID)).toPromise().then(() => {
    const state = store.getState();

    let language = null;
    const uiLang = settingsGetUILangSelector(state);

    const unit = mdbGetDenormContentUnitSelector(state, cuID);
    if (!unit) {
      return null;
    }

    const textFiles = (unit.files || []).filter(x => MediaHelper.IsText(x) && !MediaHelper.IsHtml(x));
    const languages = uniq(textFiles.map(x => x.language));
    if (languages.length > 0) {
      language = languages.indexOf(uiLang) === -1 ? languages[0] : uiLang;
    }

    const c = canonicalCollection(unit);
    if (c) {
      store.dispatch(mdbActions.fetchCollection(c.id));
    }

    if (!language) return null;

    // ContentHtml reads the file from textPage — select it there and await the html,
    // so the article text is in the SSR markup (SEO, browser reader mode).
    return store.sagaMiddleWare
      .run(textPageSagas.fetchSubject, textPageActions.fetchSubject(cuID, language))
      .toPromise()
      .then(() => {
        const file = textPageGetFileSelector(store.getState()) || {};
        if (!file.id || file.isPdf) return null;
        return store.sagaMiddleWare.run(assetsSagas.doc2Html, assetsActions.doc2html(file.id)).toPromise();
      });
  });
};

export const blogPostPage = (store, match) => {
  const { blog, id } = match.params;
  return store.sagaMiddleWare.run(publicationsSagas.fetchBlogPost, publicationsActions.fetchBlogPost(blog, id)).toPromise();
};

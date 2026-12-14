import { anyUrlQuery, backendApi } from './backendApi';
import { feedUrl } from '../../helpers/urls';
import { AB_RECOMMEND_NEW, AB_RECOMMEND_RANDOM } from '../../helpers/ab-testing';
import {
  CT_LESSONS_SERIES,
  CT_TAG,
  IsCollectionContentType,
  IsUnitContentType,
  UNIT_LESSONS_TYPE
} from '../../helpers/consts';
import { getSourcesCollections } from '../../helpers/utils';
import { actions as mdbActions, selectors as mdbSelectors } from '../modules/mdb';
import { selectors as sourcesSelectors } from '../modules/sources';
import { byIdsUrl, fetchViews, fetchWatchingNow } from './helpers';
import { mdbWriteGuard, STALE_RESPONSE } from './mdbCache';

const WATCHING_NOW_MIN = 50;
const POPULAR_MIN      = 100;

// A round robin of the units matching filters: watching now, random, latest.
const roundRobin = (filters, randomOrder = 3) => ({
  name : 'RoundRobinSuggester',
  specs: [
    {
      name          : 'DataContentUnitsSuggester',
      filters       : [...filters, { filter_selector: 8 /* WatchingNowFilter */ }],
      order_selector: 5  // WatchingNow
    },
    { name: 'DataContentUnitsSuggester', filters, order_selector: randomOrder },
    { name: 'DataContentUnitsSuggester', filters, order_selector: 0 } // Last
  ]
});

const SOURCES     = 3;
const TAGS        = 2;
const COLLECTIONS = 4;

// The suggesters to ask, and the feed name of each answer. Order matters (skip uids).
const recommendPlan = ({ variant, isLesson, sources, sourcesCollections, tags, collections }) => {
  const plan = [];
  if (variant === AB_RECOMMEND_NEW) {
    plan.push(['random-programs', {
      name          : 'DataContentUnitsSuggester',
      filters       : [{ filter_selector: 1, args: ['VIDEO_PROGRAM'] }],
      order_selector: 3
    }]);
    if (isLesson) {
      sources.forEach(source => plan.push([`same-source-${source}`, roundRobin([{ filter_selector: SOURCES, args: [source] }])]));
      // NOTE: Currently it will take one-level-up as "Source Collection" which might not be what we want.
      // Sometimes we want to take several levels up such as with Zohar and more nested sources.
      sourcesCollections.forEach(sc => plan.push([`same-source-collection-${sc.id}`, roundRobin([{ filter_selector: SOURCES, args: sc.children }])]));
    } else {
      // The topic's "random" suggester orders by latest, as it always did.
      tags.forEach(tag => plan.push([`same-topic-${tag}`, roundRobin([{ filter_selector: TAGS, args: [tag] }], 0)]));
      collections.forEach(id => plan.push([`same-collection-${id}`, roundRobin([{ filter_selector: COLLECTIONS, args: [id] }])]));
    }
  } else if (variant === AB_RECOMMEND_RANDOM) {
    plan.push(['random-units', { name: 'DataContentUnitsSuggester', order_selector: 3 }]);
  }

  if (variant !== AB_RECOMMEND_RANDOM) {
    plan.push(['default', { name: 'Default' }]);
  }

  return plan;
};

// Constant recommendations, one before the default feed.
const SERIES_FEED = [
  { content_type: CT_TAG, uid: 'sxxboapw' },            // Faith Above Reason
  { content_type: CT_LESSONS_SERIES, uid: 'dbPOMK0R' }, // Amuna lemala mahadaat 2021
  { content_type: CT_LESSONS_SERIES, uid: 'ReQUUOtN' }  // Ptiha - 2019
];

const missingIds = (items, isType, has) => [...new Set(items.filter(x => x && isType(x.content_type)).map(x => x.uid))].filter(uid => !has(uid));

// The feed's recommend request body.
const recommendRequestData = (
  {
    uid,
    languages,
    skipUids: skip_uids,
    size    : more_items,
    spec,
    specs,
    watchingNowMin: watching_now_min,
    popularMin    : popular_min
  }
) => ({
  more_items,
  'current_feed': [],
  'options'     : {
    'recommend': {
      uid
    },
    languages,
    skip_uids,
    spec,
    specs,
    watching_now_min,
    popular_min
  }
});

export const recommendedApi = backendApi.injectEndpoints({
  endpoints: builder => ({
    /**
     * Recommendations for a unit, by feed name, and the units and collections
     * they point at (into mdb) with their views and watching now counts.
     * Returns { feeds, requestData } (requestData for the analytics event).
     * skip: uids not to recommend (the page's units, units played lately).
     */
    recommended: builder.query({
      queryFn: async (args, api, _extra, baseQuery) => {
        const { id, contentType, tags = [], sources = [], collections = [], size, skip = [], variant, uiLanguage, contentLanguages } = args;
        const guard = mdbWriteGuard(api, contentLanguages);
        if (guard.stale()) {
          return STALE_RESPONSE;
        }

        const getPathById        = sourcesSelectors.getPathByID(api.getState().sources);
        const sourcesCollections = getSourcesCollections(sources, getPathById);
        const plan               = recommendPlan({
          variant, isLesson: UNIT_LESSONS_TYPE.includes(contentType), sources, sourcesCollections, tags, collections
        });

        const requestData = recommendRequestData({
          uid           : id,
          languages     : contentLanguages,
          skipUids      : skip,
          size,
          specs         : plan.map(([, spec]) => spec),
          watchingNowMin: WATCHING_NOW_MIN,
          popularMin    : POPULAR_MIN
        });
        const res = await anyUrlQuery({ url: feedUrl('recommend'), method: 'POST', body: requestData }, api, {});
        if (res.error) {
          return res;
        }

        const answers = Array.isArray(res.data?.feeds) ? [...res.data.feeds] : [];
        if (variant === AB_RECOMMEND_NEW) {
          answers.splice(answers.length - 1, 0, SERIES_FEED);
        }

        const names = plan.map(([name]) => name);
        if (variant === AB_RECOMMEND_NEW) {
          names.splice(names.length - 1, 0, 'series');
        }

        if (answers.length !== names.length) {
          return { error: { status: 'CUSTOM_ERROR', error: `Expected recommended feeds size to be ${names.length}` } };
        }

        const items     = answers.flat().filter(Boolean);
        const state     = api.getState();
        const unitIDs   = missingIds(items, IsUnitContentType, uid => !!mdbSelectors.getUnitById(state.mdb, uid));
        const collIDs   = missingIds(items, IsCollectionContentType, uid => !!mdbSelectors.getCollectionById(state.mdb, uid));
        const langs     = { uiLanguage, contentLanguages };
        const countUids = [...new Set(items.map(x => x.uid))];

        const [units, colls] = await Promise.all([
          unitIDs.length ? baseQuery(byIdsUrl('content_units', unitIDs, langs)) : null,
          collIDs.length ? baseQuery(byIdsUrl('collections', collIDs, langs)) : null,
          fetchViews(countUids, api),
          variant === AB_RECOMMEND_NEW || variant === AB_RECOMMEND_RANDOM ? fetchWatchingNow(countUids, api) : null
        ]);

        const failed = [units, colls].find(r => r?.error);
        if (failed) {
          return failed;
        }

        if (guard.stale()) {
          return STALE_RESPONSE;
        }

        units && api.dispatch(mdbActions.receiveContentUnits(units.data.content_units));
        colls && api.dispatch(mdbActions.receiveCollections(colls.data.collections));

        return { data: { feeds: Object.fromEntries(names.map((name, i) => [name, answers[i]])), requestData } };
      }
    })
  })
});

export const { useRecommendedQuery } = recommendedApi;

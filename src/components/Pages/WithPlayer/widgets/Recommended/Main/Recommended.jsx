import PropTypes from 'prop-types';
import { useContext, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSelector, useStore } from 'react-redux';
import { skipToken } from '@reduxjs/toolkit/query';

import { AB_RECOMMEND_EXPERIMENT, AB_RECOMMEND_NEW, AB_RECOMMEND_RANDOM } from '../../../../../../helpers/ab-testing';
import { AbTestingContext } from '../../../../../../helpers/app-contexts';
import {
  CT_DAILY_LESSON,
  CT_SPECIAL_LESSON,
  SEARCH_GRAMMAR_LANDING_PAGES_SECTIONS_TEXT,
  SGLP_LESSON_SERIES,
  SGLP_PRORGRAMS
} from '../../../../../../helpers/consts';
import { canonicalLink, landingPageSectionLink } from '../../../../../../helpers/links';
import { getSourcesCollections, isEmpty } from '../../../../../../helpers/utils';
import { selectors as recommendedSelectors } from '../../../../../../redux/modules/recommended';
import { useRecommendedQuery } from '../../../../../../redux/api/recommended';
import { toWipErr } from '../../../../../../redux/api/errors';
import {
  mdbGetDenormContentUnitSelector,
  settingsGetContentLanguagesSelector,
  settingsGetUILangSelector,
  sourcesGetPathByIDSelector,
  sourcesGetSourceByIdSelector,
  tagsGetTagByIdSelector
} from '../../../../../../redux/selectors';
import Link from '../../../../../Language/MultiLanguageLink';
import * as shapes from '../../../../../shapes';
import { getWipErr } from '../../../../../shared/WipErr/WipErr';
import DisplayRecommended from './DisplayRecommended';
import useRecommendedUnits from './UseRecommendedUnits';

// Number of items to try to recommend.
const N = 12;

const sameTopic            = tag => `same-topic-${tag}`;
const sameSource           = source => `same-source-${source}`;
const sameSourceCollection = source => `same-source-collection-${source}`;
const sameCollection       = collection => `same-collection-${collection}`;
const DEFAULT              = 'default';
const SERIES               = 'series';
const RANDOM_PROGRAMS      = 'random-programs';
const RANDOM_UNITS         = 'random-units';

const makeLandingPageLink = (t, landingPage) => (
  <Link key={landingPage} to={landingPageSectionLink(landingPage, [])}>
    {t(SEARCH_GRAMMAR_LANDING_PAGES_SECTIONS_TEXT[landingPage])}
  </Link>
);

const makeSourceLink = (source, getSourceById) => {
  const { id, name } = getSourceById(source);
  if (!name) {
    return '';
  }

  return <Link key={id} to={`/sources/${id}`}>{name}</Link>;
};

const makeTagLink = (tag, getTagById) => {
  const tagInfo = getTagById(tag);
  if (!tagInfo?.label) {
    return '';
  }

  const { id, label } = tagInfo;
  return <Link key={id} to={`/topics/${id}`}>{label}</Link>;
};

const makeCollectionLink = (collection, t) => {
  let display;
  switch (collection.content_type) {
    case CT_DAILY_LESSON:
    case CT_SPECIAL_LESSON: {
      const ctLabel = t(`constants.content-types.${CT_DAILY_LESSON}`);
      const fd      = t('values.date', { date: collection.film_date });
      display       = `${ctLabel} ${fd}`;
      break;
    }

    default:
      display = collection.name;
      break;
  }

  return <Link key={collection.id} to={canonicalLink(collection)}>{display}</Link>;
};

const Recommended = ({ filterOutUnits = [], displayTitle = true, cuId }) => {
  const { t } = useTranslation();
  const abTesting                                         = useContext(AbTestingContext);
  const [unitId, setUnitId]                               = useState(null);
  const [unitTags, setUnitTags]                           = useState([]);
  const [unitSources, setUnitSources]                     = useState([]);
  const [unitSourceCollections, setUnitSourceCollections] = useState([]);
  const [unitCollections, setUnitCollections]             = useState([]);

  const activeVariant = (abTesting && abTesting.getVariant(AB_RECOMMEND_EXPERIMENT)) || '';

  const unit             = useSelector(state => mdbGetDenormContentUnitSelector(state, cuId));
  const uiLanguage       = useSelector(settingsGetUILangSelector);
  const contentLanguages = useSelector(settingsGetContentLanguagesSelector);
  const getTagById       = useSelector(tagsGetTagByIdSelector);
  const getSourceById    = useSelector(sourcesGetSourceByIdSelector);
  const getPathById      = useSelector(sourcesGetPathByIDSelector);

  useEffect(() => {
    if (unit?.id && unit.id !== unitId) {
      setUnitId(unit.id);
      setUnitTags(unit.tags || []);
      setUnitSources(unit.sources || []);
      setUnitCollections(Object.values(unit.collections) || []);
      setUnitSourceCollections(getSourcesCollections(unit.sources || [], getPathById));
    }
  }, [unit, unitId, getPathById]);

  // One request per unit (and variant, languages): what is played meanwhile
  // goes to the skip list of the next unit's request, as with the saga.
  // A fetch each time, as the saga did: recommendations vary, and each one
  // is an analytics event.
  const store = useStore();
  const args  = useMemo(() => {
    if (!unit?.id) {
      return skipToken;
    }

    const skip = [...recommendedSelectors.getSkipUids(store.getState().recommended)];
    filterOutUnits.forEach(({ id }) => skip.includes(id) || skip.push(id));
    return {
      id         : unit.id,
      contentType: unit.content_type,
      tags       : unit.tags || [],
      sources    : unit.sources || [],
      collections: Object.values(unit.collections || {}).map(c => c.id),
      size       : N,
      skip,
      variant    : activeVariant,
      uiLanguage,
      contentLanguages
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unit?.id, activeVariant, uiLanguage, contentLanguages]);
  const { data, isFetching, error } = useRecommendedQuery(args, { refetchOnMountOrArgChange: true });
  const feeds                       = data?.feeds;

  const recommendedUnitsTypes = [];
  if (activeVariant === AB_RECOMMEND_NEW) {
    recommendedUnitsTypes.push(RANDOM_PROGRAMS);
    unitTags.forEach(tag => recommendedUnitsTypes.push(sameTopic(tag)));
    unitSources.forEach(source => recommendedUnitsTypes.push(sameSource(source)));
    unitSourceCollections.forEach(source => recommendedUnitsTypes.push(sameSourceCollection(source.id)));
    unitCollections.forEach(collection => recommendedUnitsTypes.push(sameCollection(collection.id)));
    recommendedUnitsTypes.push(SERIES);
  } else if (activeVariant === AB_RECOMMEND_RANDOM) {
    recommendedUnitsTypes.push(RANDOM_UNITS);
  }

  if (activeVariant !== AB_RECOMMEND_RANDOM) {
    recommendedUnitsTypes.push(DEFAULT);
  }

  const recommendedUnits = useRecommendedUnits(feeds, recommendedUnitsTypes);

  const recommendedProps = [];
  if (activeVariant === AB_RECOMMEND_NEW) {
    if (!isEmpty(recommendedUnits[SERIES])) {
      recommendedProps.push({
        key: SERIES,
        recommendedUnits: recommendedUnits[SERIES],
        title: <span>{makeLandingPageLink(t, SGLP_LESSON_SERIES)}</span>,
        feedName: SERIES,
        showLabels: false
      });
    }

    unitCollections.forEach(collection => {
      const key = sameCollection(collection.id);
      if (!isEmpty(recommendedUnits[key])) {
        recommendedProps.push({
          key,
          recommendedUnits: recommendedUnits[key],
          title: <span>{t(`materials.recommended.same-collection`)} {makeCollectionLink(collection, t)}</span>,
          feedName: key,
          viewLimit: 3,
          showLabels: true
        });
      }
    });

    unitTags.forEach(tag => {
      const key = sameTopic(tag);
      if (!isEmpty(recommendedUnits[key])) {
        recommendedProps.push({
          key,
          recommendedUnits: recommendedUnits[key],
          title: <span>{t('materials.recommended.same-topic')}: {makeTagLink(tag, getTagById)}</span>,
          feedName: key,
          viewLimit: 3,
          showLabels: false
        });
      }

    });
    unitSources.forEach(source => {
      const key = sameSource(source);
      if (!isEmpty(recommendedUnits[key])) {
        recommendedProps.push({
          key,
          recommendedUnits: recommendedUnits[key],
          title: <span>{t('materials.recommended.same-source')}: {makeSourceLink(source, getSourceById)}</span>,
          feedName: key,
          viewLimit: 3,
          showLabels: false
        });
      }
    });

    unitSourceCollections.forEach(source => {
      const key = sameSourceCollection(source.id);
      if (!isEmpty(recommendedUnits[key])) {
        recommendedProps.push({
          key,
          recommendedUnits: recommendedUnits[key],
          title: <span>{t('materials.recommended.same-source')}: {makeSourceLink(source.id, getSourceById)}</span>,
          feedName: key,
          viewLimit: 3,
          showLabels: false
        });
      }
    });

    if (!isEmpty(recommendedUnits[RANDOM_PROGRAMS])) {
      recommendedProps.push({
        key: RANDOM_PROGRAMS,
        recommendedUnits: recommendedUnits[RANDOM_PROGRAMS],
        title: <span>{makeLandingPageLink(t, SGLP_PRORGRAMS)}</span>,
        feedName: RANDOM_PROGRAMS,
        viewLimit: 3,
        showLabels: false
      });
    }
  } else if (activeVariant === AB_RECOMMEND_RANDOM) {
    if (!isEmpty(recommendedUnits[RANDOM_UNITS])) {
      recommendedProps.push({
        key: RANDOM_UNITS,
        recommendedUnits: recommendedUnits[RANDOM_UNITS],
        title: t(`materials.recommended.${DEFAULT}`),
        feedName: RANDOM_UNITS,
        viewLimit: 3,
        showLabels: false
      });
    }
  }

  if (activeVariant !== AB_RECOMMEND_RANDOM && !isEmpty(recommendedUnits[DEFAULT])) {
    recommendedProps.push({
      key: DEFAULT,
      recommendedUnits: recommendedUnits[DEFAULT],
      title: t(`materials.recommended.${DEFAULT}`),
      feedName: DEFAULT,
      viewLimit: activeVariant === AB_RECOMMEND_NEW ? 4 : 0,
      showLabels: false
    });
  }

  const wipErr = getWipErr(isFetching, toWipErr(error));
  if (wipErr) {
    return wipErr;
  }

  if (!isEmpty(recommendedProps)) {
    return (
      <>
        {recommendedProps.map(p => <DisplayRecommended {...p} feedItems={feeds?.[p.feedName]} unit={unit} t={t} displayTitle={displayTitle} key={p.feedName} />)}
      </>
    );
  }

  return null;
};

Recommended.propTypes = {
  filterOutUnits: PropTypes.arrayOf(shapes.EventItem),
  displayTitle: PropTypes.bool
};

export default Recommended;

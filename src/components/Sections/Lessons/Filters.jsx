import { useEffect, useState, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { FN_SOURCES_MULTI, FN_TOPICS_MULTI } from '../../../helpers/consts';
import logger from '../../../logger/logger.js';

import { actions } from '../../../redux/modules/filtersAside';
import FiltersHydrator from '../../FiltersAside/FiltersHydrator';
import FiltersAsideTitle from '../../FiltersAside/FiltersAsideTitle';
import DateFilter from '../../FiltersAside/DateFilter';
import Language from '../../FiltersAside/LanguageFilter/Language';
import MediaTypeFilter from '../../FiltersAside/MediaTypeFilter/MediaType';
import OriginalLanguageFilter from '../../FiltersAside/OriginalLanguageFilter/OriginalLanguage';
import PersonFilter from '../../FiltersAside/PersonFilter/Person';
import TagSourceFilter from '../../FiltersAside/TopicsFilter/TagSourceFilter';
import ContentTypeFilter from './Filters/ContentTypeFilter';
import {
  filtersAsideGetIsReadySelector,
  filtersGetNotEmptyFiltersSelector,
  filtersAsideGetWipErrSelector
} from '../../../redux/selectors';

const NAMESPACE = 'LessonsFilters';

const Filters = ({ namespace, baseParams }) => {
  const [isHydrated, setIsHydrated] = useState(false);
  const isReady          = useSelector(state => filtersAsideGetIsReadySelector(state, namespace));
  const { wip, err }     = useSelector(state => filtersAsideGetWipErrSelector(state, namespace));
  const selected         = useSelector(state => filtersGetNotEmptyFiltersSelector(state, namespace));
  const prevSelRef       = useRef(-1);

  const dispatch = useDispatch();

  useEffect(() => {
    logger.log(NAMESPACE, 'fetch stats hydrated', isReady, wip, err, !isReady && !wip && !err ? 'FETCHING' : '');
    if (!isReady && !wip && !err) {
      dispatch(actions.fetchStats(namespace, {
        ...baseParams,
        with_persons           : true,
        with_media             : true,
        with_original_languages: true,
        with_day_part          : true
      }, { isPrepare: true, countC: true }));
    }
  }, [isReady, baseParams, wip, err, namespace, dispatch]);

  const selLen = selected.reduce((acc, x) => acc + x.values.length, 0);
  useEffect(() => {
    if (isHydrated && isReady && prevSelRef.current !== selLen) {
      dispatch(actions.fetchStats(namespace, {
        ...baseParams,
        with_persons           : true,
        with_media             : true,
        with_original_languages: true,
        with_day_part          : true
      }, {
        isPrepare: false,
        countC   : true
      }));
      prevSelRef.current = selLen;
    }
  }, [isHydrated, isReady, selLen, baseParams, namespace, dispatch]);

  const handleOnHydrated = () => setIsHydrated(true);

  return (
    <>
      <FiltersHydrator namespace={namespace} onHydrated={handleOnHydrated}/>
      <FiltersAsideTitle/>
      <ContentTypeFilter namespace={namespace}/>
      <PersonFilter namespace={namespace}/>
      <TagSourceFilter namespace={namespace} filterName={FN_SOURCES_MULTI}/>
      <TagSourceFilter namespace={namespace} filterName={FN_TOPICS_MULTI}/>
      <Language namespace={namespace}/>
      <OriginalLanguageFilter namespace={namespace}/>
      <DateFilter namespace={namespace}/>
      <MediaTypeFilter namespace={namespace}/>
    </>
  );
};

export default Filters;

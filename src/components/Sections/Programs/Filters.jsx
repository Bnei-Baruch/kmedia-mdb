import isEqual from 'lodash/isEqual';
import { useEffect, useState, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';

import { FN_SOURCES_MULTI, FN_TOPICS_MULTI } from '../../../helpers/consts';
import { actions } from '../../../redux/modules/filtersAside';
import FiltersHydrator from '../../FiltersAside/FiltersHydrator';
import FiltersAsideTitle from '../../FiltersAside/FiltersAsideTitle';
import DateFilter from '../../FiltersAside/DateFilter';
import Language from '../../FiltersAside/LanguageFilter/Language';
import MediaTypeFilter from '../../FiltersAside/MediaTypeFilter/MediaType';
import OriginalLanguageFilter from '../../FiltersAside/OriginalLanguageFilter/OriginalLanguage';
import TagSourceFilter from '../../FiltersAside/TopicsFilter/TagSourceFilter';
import ContentTypesFilter from './ContentTypesFilter';
import {
  filtersAsideGetIsReadySelector,
  filtersGetNotEmptyFiltersSelector
} from '../../../redux/selectors';

const Filters = ({ namespace, baseParams }) => {
  const [isHydrated, setIsHydrated] = useState(false);

  const isReady          = useSelector(state => filtersAsideGetIsReadySelector(state, namespace));
  const selected         = useSelector(state => filtersGetNotEmptyFiltersSelector(state, namespace), isEqual);
  const prevSelRef       = useRef(-1);

  const dispatch = useDispatch();

  useEffect(() => {
    if (!isReady) {
      dispatch(actions.fetchStats(namespace, {
        ...baseParams,
        with_media             : true,
        with_original_languages: true
      }, { isPrepare: true }));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, isReady, baseParams]);

  const selLen = selected.reduce((acc, x) => acc + x.values.length, 0);
  useEffect(() => {
    if (isHydrated && isReady && prevSelRef.current !== selLen) {
      dispatch(actions.fetchStats(namespace, {
        ...baseParams,
        with_media             : true,
        with_original_languages: true
      }, { isPrepare: false }));
      prevSelRef.current = selLen;
    }
  }, [dispatch, isHydrated, isReady, namespace, baseParams, selLen]);

  const handleOnHydrated = () => setIsHydrated(true);

  return (
    <>
      <FiltersHydrator namespace={namespace} onHydrated={handleOnHydrated}/>
      <FiltersAsideTitle/>
      <ContentTypesFilter namespace={namespace}/>
      <TagSourceFilter namespace={namespace} filterName={FN_TOPICS_MULTI}/>
      <TagSourceFilter namespace={namespace} filterName={FN_SOURCES_MULTI}/>
      <Language namespace={namespace}/>
      <OriginalLanguageFilter namespace={namespace}/>
      <DateFilter namespace={namespace}/>
      <MediaTypeFilter namespace={namespace}/>
    </>
  );
};

export default Filters;

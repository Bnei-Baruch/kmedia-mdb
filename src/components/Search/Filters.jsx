import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDispatch } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';

import { getQuery, stringify } from '../../helpers/url';
import { actions } from '../../redux/modules/filtersAside';
import { filterParamsFromUrl } from './searchArgs';
import { FN_SORT_BY_FILTER, FN_TOPICS_MULTI, FN_SOURCES_MULTI } from '../../helpers/consts';

import FiltersHydrator from '../FiltersAside/FiltersHydrator';
import FiltersAsideTitle from '../FiltersAside/FiltersAsideTitle';
import FilterHeader from '../FiltersAside/FilterHeader';
import Language from '../FiltersAside/LanguageFilter/Language';
import DateFilter from '../FiltersAside/DateFilter';
import TagSourceFilter from '../FiltersAside/TopicsFilter/TagSourceFilter';
import ContentType from '../FiltersAside/ContentTypeFilter/ContentType';
import PersonFilter from '../FiltersAside/PersonFilter/Person';
import OriginalLanguageFilter from '../FiltersAside/OriginalLanguageFilter/OriginalLanguage';

const SORTS = ['relevance', 'newertoolder', 'oldertonewer'];

// Sort lives in the url (sort_by); the results page searches from the url.
const SortBy = ({ t }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const urlQuery = getQuery(location);
  const sortBy   = urlQuery.sort_by || 'relevance';

  const onSortByChange = (e, data) => {
    navigate({ search: stringify({ ...urlQuery, sort_by: data.value }) }, { replace: true });
  };

  const renderSortBy = () => (
    <div className="filter-popup__wrapper mt-[14px]">
      {SORTS.map(sort => (
        <li key={sort} className="list-none">
          <div>
            <label className="flex items-center gap-[9px] cursor-pointer min-h-5 leading-[17px]">
              <input
                type="checkbox"
                checked={sortBy === sort}
                onChange={() => onSortByChange(null, { value: sort })}
              />
              {t(`search.sorts.${sort}`)}
            </label>
          </div>
        </li>
      ))}
    </div>
  );

  return (
    <FilterHeader
      filterName={FN_SORT_BY_FILTER}
      children={renderSortBy()}
    />
  );
};

const Filters = ({ namespace }) => {
  const [isHydrated, setIsHydrated] = useState(false);

  const { t } = useTranslation();

  const dispatch     = useDispatch();
  const urlQuery     = getQuery(useLocation());
  const query        = urlQuery.q || '';
  const filterParams = filterParamsFromUrl(urlQuery);

  // Stats for the url's query and filters, as the hits. Not the filters in
  // redux: SearchResults syncs those from the url in its own effect, which
  // runs after this one. The saga takes the latest request, so a change while
  // loading, or after a failure, still refetches.
  useEffect(() => {
    if (isHydrated) {
      dispatch(actions.fetchElasticStats(namespace, query, filterParams));
    }
  }, [dispatch, isHydrated, namespace, query, filterParams]);

  const handleOnHydrated = () => setIsHydrated(true);

  return (
    <>
      <FiltersHydrator namespace={namespace} onHydrated={handleOnHydrated}/>
      <FiltersAsideTitle/>
      <ContentType namespace={namespace}/>
      <PersonFilter namespace={namespace}/>
      <TagSourceFilter namespace={namespace} filterName={FN_SOURCES_MULTI}/>
      <TagSourceFilter namespace={namespace} filterName={FN_TOPICS_MULTI}/>
      <Language namespace={namespace}/>
      <OriginalLanguageFilter namespace={namespace}/>
      <DateFilter namespace={namespace}/>
      <SortBy t={t}/>
    </>
  );
};

export default Filters;

import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import { Checkbox, Container, Header, List, Segment } from 'semantic-ui-react';

import { actions } from '../../redux/modules/filtersAside';
import { getQuery, stringify } from '../../helpers/url';
import { FN_SORT_BY_FILTER, FN_TOPICS_MULTI, FN_SOURCES_MULTI } from '../../helpers/consts';

import FiltersHydrator from '../Filters/FiltersHydrator';
import FilterHeader from '../FiltersAside/FilterHeader';
import Language from '../FiltersAside/LanguageFilter/Language';
import DateFilter from '../FiltersAside/DateFilter';
import TagSourceFilter from '../FiltersAside/TopicsFilter/TagSourceFilter';
import ContentType from '../FiltersAside/ContentTypeFilter/ContentType';
import PersonFilter from '../FiltersAside/PersonFilter/Person';
import OriginalLanguageFilter from '../FiltersAside/OriginalLanguageFilter/OriginalLanguage';
import { filtersAsideGetWipErrSelector } from '../../redux/selectors';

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
    <Segment.Group className="filter-popup__wrapper">
      {SORTS.map(sort => (
        <List.Item key={sort}>
          <List.Content>
            <Checkbox
              label={t(`search.sorts.${sort}`)}
              checked={sortBy === sort}
              value={sort}
              onChange={onSortByChange}
            />
          </List.Content>
        </List.Item>
      ))}
    </Segment.Group>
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

  const { t }        = useTranslation();
  const { wip, err } = useSelector(state => filtersAsideGetWipErrSelector(state, namespace));

  const dispatch = useDispatch();
  const query    = getQuery(useLocation()).q || '';

  useEffect(() => {
    if (isHydrated && !wip && !err) {
      dispatch(actions.fetchElasticStats(namespace, query));
    }
  }, [dispatch, isHydrated, query]);

  const handleOnHydrated = () => setIsHydrated(true);

  return (
    <Container className="padded">
      <FiltersHydrator namespace={namespace} onHydrated={handleOnHydrated}/>
      <Header as="h3" content={t('filters.aside-filter.filters-title')}/>
      <ContentType namespace={namespace}/>
      <PersonFilter namespace={namespace}/>
      <TagSourceFilter namespace={namespace} filterName={FN_SOURCES_MULTI}/>
      <TagSourceFilter namespace={namespace} filterName={FN_TOPICS_MULTI}/>
      <Language namespace={namespace}/>
      <OriginalLanguageFilter namespace={namespace}/>
      <DateFilter namespace={namespace}/>
      <SortBy namespace={namespace} t={t}/>
    </Container>
  );
};

export default Filters;

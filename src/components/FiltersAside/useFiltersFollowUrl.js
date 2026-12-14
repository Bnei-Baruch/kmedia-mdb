import { useEffect } from 'react';
import { useDispatch, useStore } from 'react-redux';
import { useLocation } from 'react-router-dom';
import isEqual from 'lodash/isEqual';

import { getQuery } from '../../helpers/url';
import { filtersTransformer } from '../../filters';
import { actions as filtersActions, selectors as filtersSelectors } from '../../redux/modules/filters';

/**
 * For pages whose list follows the filters in the url. The filters UI
 * (labels, the next filter click) reads the filters in redux. Filters hydrate
 * from the url when they mount, which a cached result (e.g. Back) or a menu
 * link that clears the query doesn't cause: bring redux to the url whenever
 * they differ.
 */
export const useFiltersFollowUrl = namespace => {
  const location = useLocation();
  const dispatch = useDispatch();
  const store    = useStore();

  useEffect(() => {
    const fromUrl   = filtersTransformer.fromQueryParams(getQuery(location));
    const inRedux   = filtersSelectors.getNotEmptyFilters(store.getState().filters, namespace);
    const fromRedux = filtersTransformer.fromQueryParams(filtersTransformer.toQueryParams(inRedux));
    if (!isEqual(fromUrl, fromRedux)) {
      dispatch(filtersActions.setHydratedFilterValues(namespace, fromUrl));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.search, namespace]);
};

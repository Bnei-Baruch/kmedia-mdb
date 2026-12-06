import { useCallback, useEffect } from 'react';
import { useStore } from 'react-redux';
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom';

import { getQuery, updateQuery } from '../../helpers/url';
import { apiParamsFromQuery } from '../../filters';
import { usePrevious } from '../../helpers/utils';
import { getPageFromLocation } from './withPagination';

/**
 * The page of a list that follows the url. setPage replaces the url's page
 * and keeps the rest of the query.
 * A filter change pushes its query (the filters saga's push(), which runs on
 * a microtask) just before it resets the page. So setPage runs on a later
 * microtask, and reads the router's location then, not this render's.
 *
 * A filter the user changes (a push that changes the url's filters) goes
 * back to page 1. Back and forward keep the page of their url.
 */
export const usePageInUrl = () => {
  const location       = useLocation();
  const navigationType = useNavigationType();
  const pageNo         = getPageFromLocation(location);
  const navigate       = useNavigate();
  const store          = useStore();

  const setPage = useCallback(page => queueMicrotask(() => {
    updateQuery(navigate, store.getState().router.location, query => {
      const rest = { ...query };
      delete rest.page;
      return page > 1 ? { ...rest, page } : rest;
    });
  }), [navigate, store]);

  const filtersKey     = JSON.stringify(apiParamsFromQuery(getQuery(location)));
  const prevFiltersKey = usePrevious(filtersKey);
  useEffect(() => {
    if (prevFiltersKey !== undefined && prevFiltersKey !== filtersKey && navigationType === 'PUSH' && pageNo !== 1) {
      setPage(1);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtersKey]);

  return [pageNo, setPage];
};

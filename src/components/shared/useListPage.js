import { useEffect, useMemo, useRef } from 'react';
import { useSelector } from 'react-redux';
import { useLocation } from 'react-router-dom';
import { skipToken } from '@reduxjs/toolkit/query';

import { getQuery } from '../../helpers/url';
import { filtersFromQuery } from '../../filters';
import { usePageInUrl } from '../Pagination/usePageInUrl';
import { useFiltersFollowUrl } from '../FiltersAside/useFiltersFollowUrl';
import { useRefetchIfMdbWiped } from '../../redux/api/mdbCache';
import {
  settingsGetContentLanguagesSelector,
  settingsGetPageSizeSelector,
  settingsGetUILangSelector
} from '../../redux/selectors';

/**
 * A list page whose page and filters are in the url (the filters listener
 * keeps the filters there). buildArgs({ filters, pageNo, pageSize, uiLanguage,
 * contentLanguages }) makes the query's args, as the page's SSR loader does.
 *
 * A filter the user changes (a PUSH of new filters) goes back to page 1,
 * without first asking for the old page with the new filters. Back (POP)
 * keeps the page it goes back to.
 *
 * Returns the query result, pageNo and setPage (pushes, as pagination did).
 */
export const useListPage = (namespace, useListQuery, buildArgs, deps = []) => {
  const location         = useLocation();
  const action           = useSelector(state => state.router.action);
  const pageSize         = useSelector(settingsGetPageSizeSelector);
  const uiLanguage       = useSelector(settingsGetUILangSelector);
  const contentLanguages = useSelector(settingsGetContentLanguagesSelector);
  const [pageNo, setPage] = usePageInUrl();
  useFiltersFollowUrl(namespace);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const filters    = useMemo(() => filtersFromQuery(getQuery(location)), [location.search]);
  const filtersKey = JSON.stringify(filters);

  const lastFilters = useRef(filtersKey);
  const resetting   = useRef(false);
  if (lastFilters.current !== filtersKey) {
    resetting.current   = action !== 'POP' && pageNo !== 1;
    lastFilters.current = filtersKey;
  }

  if (pageNo === 1) {
    resetting.current = false;
  }

  useEffect(() => {
    if (resetting.current) {
      setPage(1);
    }
  }, [filtersKey, setPage]);

  const args = useMemo(
    () => buildArgs({ filters, pageNo, pageSize, uiLanguage, contentLanguages }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filtersKey, pageNo, pageSize, uiLanguage, contentLanguages, ...deps]
  );

  const result = useListQuery(resetting.current ? skipToken : args);
  useRefetchIfMdbWiped(result);

  const pushPage = useMemo(() => page => setPage(page, { push: true }), [setPage]);
  return { ...result, pageNo, pageSize, setPage: pushPage };
};

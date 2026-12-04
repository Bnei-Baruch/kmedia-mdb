import { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { useLocation, useParams } from 'react-router-dom';
import isEqual from 'lodash/isEqual';

import { filtersTransformer } from '../../../filters';
import { getPageFromLocation } from '../../Pagination/withPagination';
import { useTagDashboardQuery } from '../../../redux/api/tags';
import { useRefetchIfMdbWiped } from '../../../redux/api/mdbCache';
import {
  filtersGetFiltersSelector,
  settingsGetContentLanguagesSelector,
  settingsGetPageSizeSelector,
  settingsGetUILangSelector
} from '../../../redux/selectors';

export const EMPTY_DASHBOARD = { items: [], mediaTotal: 0, textTotal: 0 };

export const topicFiltersNamespace = id => `topics_${id}`;

/**
 * tagsApi.tagDashboard args. The SSR loader and the page both build them
 * here, so the page reuses the server's result.
 */
export const topicDashboardArgs = ({ tag, pageNo, pageSize, filters = [], uiLanguage, contentLanguages }) => ({
  tag,
  pageNo      : pageNo > 1 ? pageNo : 1,
  pageSize,
  filterParams: filtersTransformer.toApiParams(filters),
  uiLanguage,
  contentLanguages
});

/** The current topic's dashboard; TopicPage, VideoList and TextList share one request. */
export const useTopicDashboard = () => {
  const { id }   = useParams();
  const location = useLocation();

  const uiLanguage       = useSelector(settingsGetUILangSelector);
  const contentLanguages = useSelector(settingsGetContentLanguagesSelector);
  const pageSize         = useSelector(settingsGetPageSizeSelector);
  const filters          = useSelector(state => filtersGetFiltersSelector(state, topicFiltersNamespace(id)), isEqual);
  const pageNo           = getPageFromLocation(location);

  const args = useMemo(
    () => topicDashboardArgs({ tag: id, pageNo, pageSize, filters, uiLanguage, contentLanguages }),
    [id, pageNo, pageSize, filters, uiLanguage, contentLanguages]
  );

  const result = useTagDashboardQuery(args);
  useRefetchIfMdbWiped(result);
  return { ...result, dashboard: result.data || EMPTY_DASHBOARD };
};

import React from 'react';
import { withTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';

import HierarchicalFilter from './HierarchicalFilter';
import { getTree } from '../../../helpers/topicTree';
import { tagsGetRootsSelector, tagsGetTagByIdSelector } from '../../../redux/selectors';

const TagsFilter = props => {
  const roots      = useSelector(tagsGetRootsSelector);
  const getTagById = useSelector(tagsGetTagByIdSelector);

  // No per-tag counts: nothing has fetched stats for these namespaces since
  // the filters moved to FiltersAside. Use useUnitsStatsQuery to bring them back.
  const cuStats = null;

  const { t } = props;

  const tree = getTree(roots, getTagById, cuStats, t);

  return <HierarchicalFilter name="topics-filter" tree={tree} {...props} />;
};

export default withTranslation()(TagsFilter);

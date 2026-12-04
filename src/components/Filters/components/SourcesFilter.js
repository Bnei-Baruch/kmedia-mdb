import React, { useMemo } from 'react';
import PropTypes from 'prop-types';
import { withTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';

import HierarchicalFilter from './HierarchicalFilter';
import { sourcesGetRootsSelector, sourcesGetSourceByIdSelector } from '../../../redux/selectors';

const getTree = (roots, getSourceById, cuStats, t) => {
  const root = {
    value   : 'root',
    text    : t('filters.sources-filter.all'),
    children: roots ? roots.map(x => buildNode(x, getSourceById, cuStats)) : null
  };

  return [root];
};

const buildNode = (id, getSourceById, cuStats) => {
  const { name, children } = getSourceById(id);
  return {
    value   : id,
    text    : name,
    count   : cuStats ? cuStats[id] : null,
    children: children ? children.map(x => buildNode(x, getSourceById, cuStats)) : null
  };
};

const SourcesFilter = props => {
  const { t } = props;
  // No per-source counts: nothing has fetched stats for these namespaces since
  // the filters moved to FiltersAside. Use useUnitsStatsQuery to bring them back.
  const cuStats = null;

  const roots         = useSelector(sourcesGetRootsSelector);
  const getSourceById = useSelector(sourcesGetSourceByIdSelector);

  const tree = useMemo(() => getTree(roots, getSourceById, cuStats, t), [roots, getSourceById, cuStats, t]);
  return <HierarchicalFilter name="sources-filter" tree={tree} {...props} />;
};

SourcesFilter.propTypes = {
  t: PropTypes.func.isRequired
};

export default withTranslation()(SourcesFilter);

import { useMemo } from 'react';
import { shallowEqual, useSelector } from 'react-redux';

import { unitListArgs, useUnitListQuery } from '../../../redux/api/lists';
import { toWipErr } from '../../../redux/api/errors';
import { useListPage } from '../../shared/useListPage';
import { mdbGetDenormContentUnitSelector } from '../../../redux/selectors';

const NONE = [];

// The SSR loader (cuListPage) builds the same args.
export const unitListPageArgs = params => rest => unitListArgs({ params, withViews: true, ...rest });

/** A page of units by params (a collection, a content type) and the url's page and filters. */
export const useUnitList = (namespace, params) => {
  const paramsKey = JSON.stringify(params);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const buildArgs = useMemo(() => unitListPageArgs(params), [paramsKey]);
  const { data, isFetching, error, pageNo, pageSize, setPage } = useListPage(namespace, useUnitListQuery, buildArgs, [buildArgs]);

  const ids   = data?.ids || NONE;
  const items = useSelector(state => ids.map(id => mdbGetDenormContentUnitSelector(state, id)), shallowEqual);

  return { items, total: data?.total || 0, wip: isFetching, err: toWipErr(error), pageNo, pageSize, setPage };
};

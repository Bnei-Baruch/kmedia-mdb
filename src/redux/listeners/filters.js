import { isAnyOf } from '@reduxjs/toolkit';

import { getQuery, toSearch } from '../../helpers/url';
import { filtersTransformer } from '../../filters';
import { actions as filtersActions } from '../modules/filters';
import { filtersGetFiltersSelector } from '../selectors';

const valueChanged = isAnyOf(
  filtersActions.setFilterValue,
  filtersActions.setFilterValueMulti,
  filtersActions.resetFilter,
  filtersActions.resetNamespace
);

/**
 * Filter values live in the url too, so a page with filters can be linked to.
 * A changed value pushes the namespace's filters into the query (names and
 * values transformed by each filter). hydrateFilters reads them back: it sets
 * the namespace's values from the query and marks it hydrated.
 */
export const startFiltersListeners = startListening => {
  startListening({
    matcher: valueChanged,
    effect : ({ payload: { namespace } }, { getState, extra: { history } }) => {
      const filters = filtersGetFiltersSelector(getState(), namespace);
      const query   = { ...getQuery(history.location), ...filtersTransformer.toQueryParams(filters) };

      history.push({ search: toSearch(query) });
    }
  });

  startListening({
    actionCreator: filtersActions.hydrateFilters,
    effect       : ({ payload: { namespace } }, { dispatch, extra: { history } }) => {
      const filters = filtersTransformer.fromQueryParams(getQuery(history.location));
      dispatch(filtersActions.setHydratedFilterValues(namespace, filters));
    }
  });
};

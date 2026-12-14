import { isAnyOf } from '@reduxjs/toolkit';
import { push } from '@lagunovsky/redux-react-router';

import { getQuery, stringify } from '../../helpers/url';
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
    effect : ({ payload: { namespace } }, { dispatch, getState }) => {
      const state   = getState();
      const filters = filtersGetFiltersSelector(state, namespace);
      const query   = { ...getQuery(state.router.location), ...filtersTransformer.toQueryParams(filters) };

      dispatch(push({ search: stringify(query) }));
    }
  });

  startListening({
    actionCreator: filtersActions.hydrateFilters,
    effect       : ({ payload: { namespace } }, { dispatch, getState }) => {
      const filters = filtersTransformer.fromQueryParams(getQuery(getState().router.location));
      dispatch(filtersActions.setHydratedFilterValues(namespace, filters));
    }
  });
};

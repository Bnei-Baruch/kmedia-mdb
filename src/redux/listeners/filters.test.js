import { waitFor } from '@testing-library/react';
import { createMemoryHistory, createPath } from 'history';

import { createStore } from '../createStore';
import { actions as filtersActions } from '../modules/filters';
import { filtersGetFiltersSelector, filtersGetIsHydratedSelector } from '../selectors';
import { FN_PERSON } from '../../helpers/consts';

describe('filters listeners', () => {
  // The router changes history in a microtask after push.
  it('a changed filter value goes into the query, other params stay', async () => {
    const history = createMemoryHistory({ initialEntries: ['/en/search?q=light'] });
    const store   = createStore(undefined, history);

    store.dispatch(filtersActions.setFilterValueMulti('search', FN_PERSON, ['abc', 'def']));
    await waitFor(() => expect(createPath(history.location)).toBe('/en/search?q=light&person=abc&person=def'));

    store.dispatch(filtersActions.resetFilter('search', FN_PERSON));
    await waitFor(() => expect(createPath(history.location)).toBe('/en/search?q=light'));
  });

  it('hydrateFilters reads the namespace values from the query', () => {
    const history = createMemoryHistory({ initialEntries: ['/en/search?person=abc&unknown=1'] });
    const store   = createStore(undefined, history);

    store.dispatch(filtersActions.hydrateFilters('search'));

    const state = store.getState();
    expect(filtersGetIsHydratedSelector(state, 'search')).toBe(true);
    expect(filtersGetFiltersSelector(state, 'search')).toEqual([{ name: FN_PERSON, values: ['abc'] }]);
  });
});

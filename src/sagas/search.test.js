import { waitFor } from '@testing-library/react';
import { createMemoryHistory } from 'history';

import { createStore } from '../redux/createStore';
import { actions as searchActions, selectors as searchSelectors } from '../redux/modules/search';
import { selectors as lessons } from '../redux/modules/lessons';
import { mockServer } from '../testing/server';
import * as fx from '../testing/fixtures';

const searchResponse = {
  search_result: {
    hits: { total: 1, hits: [{ _index: 'prod_results_en', _type: 'result', _source: { mdb_uid: 'u1', result_type: 'units' } }] }
  }
};

describe('search saga', () => {
  let server;
  afterEach(() => server.close());

  // The only app caller of allSeries. SSR collects running queries before
  // the saga starts allSeries, so only the saga waiting (putResolve) keeps
  // the render until the series arrive: they must be there when the results are.
  it('has the lesson series when the results land', async () => {
    server = mockServer([
      [/api\.test\/search\?/, searchResponse],
      [/content_units\?/, { content_units: [fx.unit('u1')], total: 1 }],
      [/LESSONS_SERIES/, { collections: [fx.collection('ser1', { content_type: 'LESSONS_SERIES' })], total: 1 }],
      [/feed\.test\/views/, { views: [1] }]
    ]);
    const store = createStore(undefined, createMemoryHistory({ initialEntries: ['/en/search?q=love'] }));

    let atResults;
    const unsubscribe = store.subscribe(() => {
      const state = store.getState();
      if (atResults === undefined && searchSelectors.getQueryResult(state.search)?.search_result) {
        atResults = { seriesIDs: lessons.getSeriesIDs(state.lessons), unit: state.mdb.cuById.u1 };
      }
    });

    store.dispatch(searchActions.updateQuery({ query: 'love', autocomplete: false }));
    store.dispatch(searchActions.search('love'));

    await waitFor(() => expect(atResults).toBeDefined());
    unsubscribe();
    expect(atResults.seriesIDs).toEqual(['ser1']);
    expect(atResults.unit).toBeDefined();
    expect(lessons.getErrors(store.getState().lessons).series).toBeNull();
  });
});

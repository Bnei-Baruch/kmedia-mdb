import { waitFor } from '@testing-library/react';
import { createMemoryHistory } from 'history';

import createStore from '../redux/createStore';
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

  // The only app caller of allSeries: it waits for the query (put.resolve).
  it('loads the lesson series along with the hits', async () => {
    server = mockServer([
      [/api\.test\/search\?/, searchResponse],
      [/content_units\?/, { content_units: [fx.unit('u1')], total: 1 }],
      [/LESSONS_SERIES/, { collections: [fx.collection('ser1', { content_type: 'LESSONS_SERIES' })], total: 1 }],
      [/feed\.test\/views/, { views: [1] }]
    ]);
    const store = createStore(undefined, createMemoryHistory({ initialEntries: ['/en/search?q=love'] }));

    store.dispatch(searchActions.updateQuery({ query: 'love', autocomplete: false }));
    store.dispatch(searchActions.search('love'));

    await waitFor(() => expect(searchSelectors.getQueryResult(store.getState().search)).toBeTruthy());
    const state = store.getState();
    expect(lessons.getSeriesIDs(state.lessons)).toEqual(['ser1']);
    expect(lessons.getErrors(state.lessons).series).toBeNull();
    expect(state.mdb.cuById.u1).toBeDefined();
  });
});

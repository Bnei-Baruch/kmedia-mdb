import { createMemoryHistory } from 'history';

import { createStore } from '../redux/createStore';
import { actions as listsActions } from '../redux/modules/lists';
import { mockServer } from '../testing/server';
import * as fx from '../testing/fixtures';

// The server renders once the sagas end (stopSagas → rootSagaPromise), so a
// saga must wait for the view counts it loads, or they come after the render.
describe('saga view counts on the server', () => {
  let server;
  afterEach(() => server.close());

  it('are in the store when the sagas end', async () => {
    server = mockServer([
      [/content_units\?/, { content_units: [fx.unit('u1'), fx.unit('u2')], total: 2 }],
      [/feed\.test\/views/, { views: [11, 22] }]
    ]);
    const store = createStore(undefined, createMemoryHistory());

    store.dispatch(listsActions.fetchList('lessons', 1, { withViews: true, pageSize: 10 }));
    store.stopSagas();
    await store.rootSagaPromise;

    expect(store.getState().recommended.views).toEqual({ u1: 11, u2: 22 });
  });
});

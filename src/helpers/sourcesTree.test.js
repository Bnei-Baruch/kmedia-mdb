import { configureStore } from '@reduxjs/toolkit';

import { receiveSourcesTree } from './sourcesTree';
import sources, { groupRabash } from '../redux/modules/sources';
import { mockServer } from '../testing/server';
import { createStore } from '../redux/createStore';
import { createMemoryHistory } from 'history';

const tree = { byId: { bs: { id: 'bs', name: 'Baal HaSulam', children: [] } }, roots: ['bs'], uiLang: 'en' };

describe('receiveSourcesTree', () => {
  let server;
  afterEach(() => server?.close());

  it('puts the file’s tree in the store as it is', async () => {
    const store = configureStore({ reducer: { sources } });
    await receiveSourcesTree(store.dispatch, Promise.resolve(tree));
    expect(store.getState().sources).toEqual({ ...tree, loaded: true });
  });

  it('asks the backend when the file failed', async () => {
    const leaf  = (id, parent_id) => ({ id, parent_id, name: id, children: [] });
    const rb    = { id: 'rb', name: 'Rabash', children: [
      { id: 'rQ6sIUZK', parent_id: 'rb', children: groupRabash.slice(0, 20).map(id => leaf(id, 'rQ6sIUZK')) },
      { id: 'b8SHlrfH', parent_id: 'rb', children: groupRabash.slice(20).map(id => leaf(id, 'b8SHlrfH')) }
    ] };
    server      = mockServer([[/sqdata\?/, { sources: [rb], tags: [], publishers: [], persons: [] }]]);
    const store = createStore({}, createMemoryHistory());

    await receiveSourcesTree(store.dispatch, Promise.resolve(null));

    expect(server.calls.some(u => /sqdata\?/.test(u))).toBe(true);
    expect(store.getState().sources.roots).toEqual(['rb']);
  });

  it('does nothing on a page without server data', async () => {
    const store = configureStore({ reducer: { sources } });
    await receiveSourcesTree(store.dispatch, undefined);
    expect(store.getState().sources.loaded).toBe(false);
  });
});

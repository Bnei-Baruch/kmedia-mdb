import { changeContentLanguages } from './contentLanguages';
import { simpleModeApi } from './simpleMode';
import { makeStore, respond } from './testing/store';
import { actions as mdbActions } from '../modules/mdb';
import { actions as settings } from '../modules/settings';

// The real fetch, put back after each test.
const originalFetch = global.fetch;

describe('changeContentLanguages', () => {
  afterEach(() => {
    global.fetch = originalFetch;
  });

  const storeWith = contentLanguages => {
    const store = makeStore();
    store.dispatch(settings.setContentLanguages({ contentLanguages }));
    store.dispatch(mdbActions.receiveCollections([{ id: 'c1', name: 'kept' }]));
    return store;
  };

  it('does nothing for the list it already has', () => {
    const store = storeWith(['en', 'he']);
    const mdb   = store.getState().mdb;

    store.dispatch(changeContentLanguages(['en', 'he']));

    expect(store.getState().mdb).toBe(mdb);
  });

  // Order matters: it is the order the content is preferred in.
  it('sets a reordered list and empties mdb', () => {
    const store = storeWith(['en', 'he']);

    store.dispatch(changeContentLanguages(['he', 'en']));

    expect(store.getState().settings.contentLanguages).toEqual(['he', 'en']);
    expect(store.getState().mdb.cById.c1).toBeUndefined();
  });

  it('refetches the simple mode and music queries', async () => {
    global.fetch = vi.fn(() => respond(200, { lessons: [], others: [] }));
    const store  = storeWith(['en']);
    const sub    = store.dispatch(simpleModeApi.endpoints.simpleMode.initiate({ date: '2026-12-01', uiLanguage: 'en', contentLanguages: ['en'] }));
    await sub;

    store.dispatch(changeContentLanguages(['he']));
    await new Promise(r => setTimeout(r, 0));

    expect(global.fetch).toHaveBeenCalledTimes(2);
    sub.unsubscribe();
  });
});

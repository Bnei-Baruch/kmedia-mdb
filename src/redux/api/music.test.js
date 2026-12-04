import { waitFor } from '@testing-library/react';

import { backendApi } from './backendApi';
import { musicApi, wholeMusic } from './music';
import { makeStore, respond } from './testing/store';

// The real fetch, put back after each test.
const originalFetch = global.fetch;

describe('musicApi', () => {
  let consoleError;
  beforeEach(() => {
    consoleError = jest.spyOn(console, 'error');
  });

  afterEach(() => {
    global.fetch = originalFetch;
    consoleError.mockRestore();
  });

  it('puts the songs in mdb', async () => {
    global.fetch = jest.fn(() => respond(200, { collections: [{ id: 'song1' }], total: 1 }));
    const store  = makeStore();

    const result = await store.dispatch(musicApi.endpoints.music.initiate({ uiLanguage: 'en', contentLanguages: ['en'] }));

    expect(result.data.collections).toHaveLength(1);
    // mdb used to read payload.music, which the endpoint never returns.
    expect(store.getState().mdb.cById.song1).toBeDefined();
  });

  // HandleLanguages invalidates this tag when the UI or content languages change.
  it('refetches when its tag is invalidated', async () => {
    global.fetch = jest.fn(() => respond(200, { collections: [] }));
    const store  = makeStore();

    const sub = store.dispatch(musicApi.endpoints.music.initiate({ uiLanguage: 'en', contentLanguages: ['en'] }));
    await sub;
    store.dispatch(backendApi.util.invalidateTags([wholeMusic]));

    await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(2));
    sub.unsubscribe();
    expect(consoleError).not.toHaveBeenCalled();
  });
});

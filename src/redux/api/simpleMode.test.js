import { waitFor } from '@testing-library/react';

import { backendApi } from './backendApi';
import { simpleModeApi, wholeSimpleMode } from './simpleMode';
import { makeStore, respond } from './testing/store';

// The real fetch, put back after each test.
const originalFetch = global.fetch;

describe('simpleModeApi', () => {
  let consoleError;
  beforeEach(() => {
    consoleError = jest.spyOn(console, 'error');
  });

  afterEach(() => {
    global.fetch = originalFetch;
    consoleError.mockRestore();
  });

  // Was `provideTags` (typo), so invalidating the tag on a language change
  // (HandleLanguages) did not refetch simple mode.
  it('refetches when its tag is invalidated', async () => {
    global.fetch = jest.fn(() => respond(200, { lessons: [], others: [] }));
    const store  = makeStore();

    const sub = store.dispatch(simpleModeApi.endpoints.simpleMode.initiate({
      date            : '2026-01-01',
      uiLanguage      : 'en',
      contentLanguages: ['en']
    }));
    await sub;
    expect(global.fetch).toHaveBeenCalledTimes(1);

    store.dispatch(backendApi.util.invalidateTags([wholeSimpleMode]));
    await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(2));
    sub.unsubscribe();
    // RTK warns when a tag type is not registered on the api.
    expect(consoleError).not.toHaveBeenCalled();
  });
});

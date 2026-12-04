import React from 'react';
import { Provider } from 'react-redux';
import { render, screen, waitFor } from '@testing-library/react';

import LatestLessonBanner from './LatestLessonBanner';
import { homeApi } from '../../../redux/api/home';
import { fetchedUrl, makeStore, respond } from '../../../redux/api/testing/store';
import { settingsGetContentLanguagesSelector } from '../../../redux/selectors';

// The real fetch, put back after each test.
const originalFetch = global.fetch;

jest.mock('./Promoted', () => ({ banner }) => <div data-testid="banner">{banner.id}</div>);

const renderBanner = store => render(<Provider store={store}><LatestLessonBanner/></Provider>);

describe('LatestLessonBanner', () => {
  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('fetches banners for the content languages and shows the first', async () => {
    global.fetch = jest.fn(() => respond(200, [{ id: 'b1' }, { id: 'b2' }]));

    renderBanner(makeStore());

    expect((await screen.findByTestId('banner')).textContent).toBe('b1');
    expect(fetchedUrl(global.fetch)).toContain('banners-list?content_languages=');
  });

  it('renders nothing when the CMS fails', async () => {
    global.fetch = jest.fn(() => respond(500, {}));

    const store         = makeStore();
    const { container } = renderBanner(store);

    const args = { contentLanguages: settingsGetContentLanguagesSelector(store.getState()) };
    await waitFor(() => expect(homeApi.endpoints.banners.select(args)(store.getState()).isError).toBe(true));
    expect(container.innerHTML).toBe('');
  });
});

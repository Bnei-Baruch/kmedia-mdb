import React from 'react';
import { act, screen, waitFor } from '@testing-library/react';

import HomePage from '../components/Sections/Home/Container';
import { actions as settings } from '../redux/modules/settings';
import { mockServer } from '../testing/server';
import { renderPage } from '../testing/renderPage';
import * as fx from '../testing/fixtures';

const routes = () => [
  [/api\.test\/home\?/, fx.homeResponse()],
  [/api\.test\/posts\?/, fx.blogPosts()],
  [/api\.test\/tweets\?/, fx.tweets()],
  [/cms\.test\/banners-list/, fx.banners()]
];

const callsTo = (server, re) => server.calls.filter(u => re.test(u));

describe('Home page', () => {
  let server;
  afterEach(() => server.close());

  it('shows the latest updates, CMS banner, blog and tweets', async () => {
    server = mockServer(routes());
    renderPage(<HomePage/>);

    expect(await screen.findByText('Latest collection title')).toBeTruthy();
    expect(await screen.findByText('Banner header')).toBeTruthy();
    expect(await screen.findByText('A blog post title')).toBeTruthy();
    expect(screen.getByText('@laitman')).toBeTruthy();

    expect(server.unmatched).toEqual([]);
    expect(callsTo(server, /\/home\?/)).toEqual(['http://api.test/home?ui_language=en&content_languages=en']);
    expect(callsTo(server, /banners-list/)).toEqual(['http://cms.test/banners-list?content_languages=en']);
  });

  it('puts the latest lesson and units in mdb for the rest of the app', async () => {
    server = mockServer(routes());
    const { store } = renderPage(<HomePage/>);

    await screen.findByText('Latest collection title');
    const { mdb } = store.getState();
    expect(mdb.cById.lesson1.name).toBe('Morning lesson');
    expect(mdb.cuById.u1.name).toBe('Latest unit title');
  });

  it('refetches for new content languages', async () => {
    server = mockServer(routes());
    const { store } = renderPage(<HomePage/>);
    await screen.findByText('Latest collection title');

    act(() => {
      store.dispatch(settings.setContentLanguages({ contentLanguages: ['he', 'en'] }));
    });

    await waitFor(() => expect(callsTo(server, /\/home\?/)).toContain('http://api.test/home?ui_language=en&content_languages=he&content_languages=en'));
    await waitFor(() => expect(callsTo(server, /banners-list/)).toContain('http://cms.test/banners-list?content_languages=he&content_languages=en'));
  });

  it('renders nothing when the home API fails (current behavior)', async () => {
    server = mockServer([[/\/home\?/, { status: 500, body: {} }], ...routes()]);
    const { container, store } = renderPage(<HomePage/>);

    await waitFor(() => expect(store.getState().backendApi.queries).not.toEqual({}));
    await waitFor(() => expect(Object.values(store.getState().backendApi.queries).some(q => q.status === 'rejected')).toBe(true));
    expect(container.textContent).toBe('');
  });
});

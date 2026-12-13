import React from 'react';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';

import HomePage from '../components/Sections/Home/Container';
import { changeContentLanguages } from '../redux/api/contentLanguages';
import { actions as settings } from '../redux/modules/settings';
import { mockServer, reply } from '../testing/server';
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
      store.dispatch(changeContentLanguages(['he', 'en']));
    });

    await waitFor(() => expect(callsTo(server, /\/home\?/)).toContain('http://api.test/home?ui_language=en&content_languages=he&content_languages=en'));
    await waitFor(() => expect(callsTo(server, /banners-list/)).toContain('http://cms.test/banners-list?content_languages=he&content_languages=en'));
    await screen.findByText('Latest collection title');
    await new Promise(r => setTimeout(r, 50));
    expect(callsTo(server, /\/home\?/)).toHaveLength(2);
  });

  // Show all content: the query args are all languages before and after.
  it('refetches when content languages change under "Show all content"', async () => {
    server = mockServer(routes());
    const { store } = renderPage(<HomePage/>);
    act(() => {
      store.dispatch(settings.setShowAllContent(true));
    });
    await screen.findByText('Latest collection title');
    const homeCalls = callsTo(server, /\/home\?/).length;

    act(() => {
      store.dispatch(changeContentLanguages(['he', 'en']));
    });

    await waitFor(() => expect(callsTo(server, /\/home\?/).length).toBe(homeCalls + 1));
    expect(await screen.findByText('Latest collection title')).toBeTruthy();
    expect(store.getState().mdb.cById.lesson1).toBeDefined();
  });

  // The old home slice skipped all four requests for 10 minutes after a fetch.
  it('coming back within 10 minutes shows the page at once, with no requests', async () => {
    server = mockServer(routes());
    const Away = () => {
      const [home, setHome] = React.useState(true);
      return (
        <>
          <button onClick={() => setHome(h => !h)}>toggle</button>
          {home && <HomePage/>}
        </>
      );
    };
    renderPage(<Away/>);
    await screen.findByText('A blog post title');
    const before = server.calls.length;

    vi.useFakeTimers();
    try {
      fireEvent.click(screen.getByText('toggle'));
      act(() => {
        vi.advanceTimersByTime(60 * 1000);
      });
      fireEvent.click(screen.getByText('toggle'));
    } finally {
      vi.useRealTimers();
    }

    expect(screen.getByText('Latest collection title')).toBeTruthy();
    await new Promise(r => setTimeout(r, 0));
    expect(server.calls.slice(before)).toEqual([]);
  });

  it('renders nothing when the home API fails (current behavior)', async () => {
    server = mockServer([[/\/home\?/, reply(500, {})], ...routes()]);
    const { container, store } = renderPage(<HomePage/>);

    await waitFor(() => expect(store.getState().backendApi.queries).not.toEqual({}));
    await waitFor(() => expect(Object.values(store.getState().backendApi.queries).some(q => q.status === 'rejected')).toBe(true));
    expect(container.textContent).toBe('');
  });
});

import { act, screen, waitFor } from '@testing-library/react';
import { createMemoryHistory } from 'history';

import AboutPage from '../components/Sections/About/AboutPage';
import { aboutPage } from '../route/routesSSRData';
import { createStore } from '../redux/createStore';
import { actions as settingsActions } from '../redux/modules/settings';
import { mockServer } from '../testing/server';
import { renderPage } from '../testing/renderPage';

const aboutCalls = server => server.calls.filter(u => u.includes('cms.test/about?'));

// Answers after a few ms: a page that asks again in a loop then shows as a call count, instead of
// starving the test's timers until the worker runs out of memory.
const slow = answer => () => new Promise((resolve, reject) => setTimeout(
  () => (answer instanceof Error ? reject(answer) : resolve(answer)), 5
));
const down = () => new TypeError('network');

const ssrState = async path => {
  const store = createStore(undefined, createMemoryHistory({ initialEntries: [path] }));
  store.dispatch(settingsActions.setContentLanguages({ contentLanguages: ['he'] }));
  await aboutPage(store, { params: {} });
  return JSON.parse(JSON.stringify(store.getState()));
};

describe('About page', () => {
  let server;
  afterEach(() => server.close());

  // It asked again on every visit: the languages it compared with were undefined on the first render.
  it('uses the server\'s text, and asks again only when the content languages change', async () => {
    server = mockServer([
      [/cms\.test\/about\?content_languages=he&/, slow({ content: '<p>About in Hebrew</p>' })],
      [/cms\.test\/about\?/, slow({ content: '<p>About in Russian</p>' })]
    ]);
    const preloadedState = await ssrState('/he/about');
    expect(aboutCalls(server)).toHaveLength(1);

    const { store } = renderPage(<AboutPage/>, { path: '/he/about', preloadedState });

    expect(screen.getByText('About in Hebrew')).toBeTruthy();
    await new Promise(r => setTimeout(r, 50));
    expect(aboutCalls(server)).toHaveLength(1);

    act(() => {
      store.dispatch(settingsActions.setContentLanguages({ contentLanguages: ['ru'] }));
    });

    expect(await screen.findByText('About in Russian')).toBeTruthy();
    await new Promise(r => setTimeout(r, 100));
    expect(aboutCalls(server)).toHaveLength(2);
  });

  // The failure keeps the languages it was asked for, so the page does not ask again in a loop.
  it('a failure after a language change is asked once', async () => {
    server = mockServer([
      [/cms\.test\/about\?content_languages=he&/, slow({ content: '<p>About in Hebrew</p>' })],
      [/cms\.test\/about\?/, slow(down())]
    ]);
    const preloadedState = await ssrState('/he/about');
    const { store }      = renderPage(<AboutPage/>, { path: '/he/about', preloadedState });

    act(() => {
      store.dispatch(settingsActions.setContentLanguages({ contentLanguages: ['ru'] }));
    });
    await new Promise(r => setTimeout(r, 100));

    expect(aboutCalls(server)).toHaveLength(2);
    expect(store.getState().assets.about).toMatchObject({ wip: false, languages: ['ru'] });
    expect(store.getState().assets.about.err).toBeTruthy();
  });

  it('a first visit in the browser asks once', async () => {
    server = mockServer([[/cms\.test\/about\?/, slow({ content: '<p>About</p>' })]]);

    renderPage(<AboutPage/>, { path: '/en/about' });

    expect(await screen.findByText('About')).toBeTruthy();
    await new Promise(r => setTimeout(r, 100));
    expect(aboutCalls(server)).toHaveLength(1);
  });

  // The answer for the old languages comes after the change: it is dropped, the new one shows.
  it('a language change while asking shows the new languages\' text', async () => {
    server = mockServer([
      [/cms\.test\/about\?content_languages=he&/, () => new Promise(r => setTimeout(() => r({ content: '<p>About in Hebrew</p>' }), 60))],
      [/cms\.test\/about\?/, slow({ content: '<p>About in Russian</p>' })]
    ]);
    const hebrew = createStore(undefined, createMemoryHistory());
    hebrew.dispatch(settingsActions.setContentLanguages({ contentLanguages: ['he'] }));
    const { store } = renderPage(<AboutPage/>, { path: '/he/about', preloadedState: JSON.parse(JSON.stringify(hebrew.getState())) });
    await waitFor(() => expect(aboutCalls(server)).toHaveLength(1));

    act(() => {
      store.dispatch(settingsActions.setContentLanguages({ contentLanguages: ['ru'] }));
    });

    expect(await screen.findByText('About in Russian')).toBeTruthy();
    await new Promise(r => setTimeout(r, 150));
    expect(screen.queryByText('About in Hebrew')).toBeNull();
    expect(aboutCalls(server)).toHaveLength(2);
  });

  // The server render's request failed: the page has an error, no text, and its languages.
  it('a failed server render is not asked again by the page', async () => {
    server = mockServer([[/cms\.test\/about\?/, slow(down())]]);
    const preloadedState = await ssrState('/he/about');
    expect(preloadedState.assets.about).toMatchObject({ data: null, languages: ['he'] });
    expect(preloadedState.assets.about.err).toBeTruthy();

    renderPage(<AboutPage/>, { path: '/he/about', preloadedState });
    await new Promise(r => setTimeout(r, 100));

    expect(aboutCalls(server)).toHaveLength(1);
  });
});

import { act } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { Provider } from 'react-redux';
import { HelmetProvider } from 'react-helmet-async';
import { createMemoryHistory } from 'history';
import { unstable_HistoryRouter as HistoryRouter } from 'react-router-dom';
import { vi } from 'vitest';

import { createStore } from '../redux/createStore';
import { simpleModeApi } from '../redux/api/simpleMode';
import { simpleMode } from '../route/routesSSRData';
import { ClientChroniclesContext, DeviceInfoContext } from '../helpers/app-contexts';
import SimpleModeContainer from '../components/Sections/SimpleMode/Container';
import { mockServer, reply } from '../testing/server';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const deviceInfo = { isMobileDevice: false, deviceInfo: { device: {}, os: {}, browser: {} }, browserName: 'Chrome' };

const page = (store, history, isMobile = false) => (
  <Provider store={store}>
    <HelmetProvider>
      <DeviceInfoContext.Provider value={{ ...deviceInfo, isMobile }}>
        <HistoryRouter history={history}>
          <ClientChroniclesContext.Provider value={null}><SimpleModeContainer/></ClientChroniclesContext.Provider>
        </HistoryRouter>
      </DeviceInfoContext.Provider>
    </HelmetProvider>
  </Provider>
);

const dayAsked = url => url.match(/start_date=([\d-]+)/)?.[1];

// The server renders at serverNow; the reader's browser hydrates at readerNow.
const serverThenBrowser = async ({ serverNow, readerNow, path = '/en/simple-mode', isMobile = false }) => {
  vi.setSystemTime(new Date(serverNow));
  const serverHistory = createMemoryHistory({ initialEntries: [path] });
  const serverStore   = createStore(undefined, serverHistory);
  await simpleMode(serverStore, { uiLang: 'en', contentLanguages: ['en'], parsedURL: new URL(`http://x${path}`) });
  await Promise.all(serverStore.dispatch(simpleModeApi.util.getRunningQueriesThunk()));
  const container     = document.createElement('div');
  container.innerHTML = renderToString(page(serverStore, serverHistory, isMobile));
  document.body.appendChild(container);
  const serverHTML = container.innerHTML;

  vi.setSystemTime(new Date(readerNow));
  const history = createMemoryHistory({ initialEntries: [path] });
  const store   = createStore(JSON.parse(JSON.stringify(serverStore.getState())), history);
  const onRecoverableError = vi.fn();
  const consoleError       = vi.spyOn(console, 'error').mockImplementation(() => {});
  let root;
  await act(async () => {
    root = hydrateRoot(container, page(store, history, isMobile), { onRecoverableError });
  });
  await act(async () => new Promise(r => setTimeout(r, 20)));

  return { container, root, serverHTML, onRecoverableError, consoleError };
};

describe('simple mode: the server\'s day and the reader\'s day', () => {
  let server, hydrated;
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    server = mockServer([[/simple\?/, url => ({ lessons: [], others: [], day: dayAsked(url) })]]);
  });
  afterEach(async () => {
    await act(async () => hydrated.root.unmount());
    hydrated.container.remove();
    server.close();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('after midnight for the reader, before it for the server: hydrates, then shows and asks for the reader\'s day', async () => {
    hydrated = await serverThenBrowser({ serverNow: '2026-12-19T23:30:00', readerNow: '2026-12-20T00:30:00' });

    expect(hydrated.serverHTML).toContain('Dec 19, 2026');
    expect(hydrated.onRecoverableError).not.toHaveBeenCalled();
    expect(hydrated.consoleError.mock.calls.map(c => String(c[0]).slice(0, 80))).toEqual([]);
    expect(hydrated.container.textContent).toContain('Dec 20, 2026');
    expect(server.calls.map(dayAsked)).toContain('2026-12-20');
  });

  // The phone's date field was filled from a value read once, when the server process started.
  it('on a phone too: the date field shows the rendered day, then the reader\'s', async () => {
    hydrated = await serverThenBrowser({ serverNow: '2026-12-19T23:30:00', readerNow: '2026-12-20T00:30:00', isMobile: true });

    expect(hydrated.serverHTML).toContain('value="12/19/2026"');
    expect(hydrated.onRecoverableError).not.toHaveBeenCalled();
    expect(hydrated.consoleError).not.toHaveBeenCalled();
    expect(hydrated.container.querySelector('input[type="text"]').value).toBe('12/20/2026');
    expect(hydrated.container.querySelector('input[type="date"]').max).toBe('2026-12-20');
  });

  // (The same day asked again in the browser is the refetch #1257 removes.)
  it('the same day for both: no other day asked, "next" stays disabled', async () => {
    hydrated = await serverThenBrowser({ serverNow: '2026-12-20T10:00:00', readerNow: '2026-12-20T10:00:05' });

    expect(hydrated.onRecoverableError).not.toHaveBeenCalled();
    expect(new Set(server.calls.map(dayAsked))).toEqual(new Set(['2026-12-20']));
    expect(hydrated.container.querySelector('button.disabled')?.textContent).toBe('simple-mode.next');
  });

  // A reload after "prev"/"next" near midnight: the URL has the server's today, which is the reader's yesterday.
  it('a URL date that is today for the server, yesterday for the reader: "next" works after hydration', async () => {
    hydrated = await serverThenBrowser({ serverNow: '2026-12-19T23:30:00', readerNow: '2026-12-20T00:30:00', path: '/en/simple-mode?date=2026-12-19' });

    const next = () => [...hydrated.container.querySelectorAll('button')].find(b => b.textContent === 'simple-mode.next');
    expect(hydrated.serverHTML).toMatch(/<button type="button" disabled="" class="disabled">simple-mode.next/);
    expect(hydrated.consoleError).not.toHaveBeenCalled();
    expect(next().disabled).toBe(false);
    expect(next().className).toBe('');
  });

  // The server's request failed: the hydrating render must not fall back to the reader's clock.
  it.each([
    ['no URL date', '/en/simple-mode', true],
    ['a URL date that is the server\'s today', '/en/simple-mode?date=2026-12-19', false]
  ])('the server\'s request failed, %s: no attribute mismatch', async (_, path, nextDisabledAfter) => {
    server.close();
    server = mockServer([[/simple\?/, () => reply(500, {})]]);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    hydrated = await serverThenBrowser({ serverNow: '2026-12-19T23:30:00', readerNow: '2026-12-20T00:30:00', path });

    const next = [...hydrated.container.querySelectorAll('button')].find(b => b.textContent === 'simple-mode.next');
    expect(hydrated.consoleError.mock.calls.map(c => String(c[0])).filter(m => /hydrat/i.test(m))).toEqual([]);
    expect(hydrated.onRecoverableError).not.toHaveBeenCalled();
    expect(next.disabled).toBe(nextDisabledAfter);
  });

  it('a date in the URL stays, whatever the clocks say', async () => {
    hydrated = await serverThenBrowser({ serverNow: '2026-12-19T23:30:00', readerNow: '2026-12-20T00:30:00', path: '/en/simple-mode?date=2026-12-01' });

    expect(hydrated.onRecoverableError).not.toHaveBeenCalled();
    expect(hydrated.container.textContent).toContain('Dec 01, 2026');
    expect(new Set(server.calls.map(dayAsked))).toEqual(new Set(['2026-12-01']));
  });
});

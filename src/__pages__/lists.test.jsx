import React from 'react';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { createMemoryHistory, createPath } from 'history';

import LessonsPage from '../components/Sections/Lessons/MainPage';
import SketchesPage from '../components/Sections/Sketches/MainPage';
import LikutimPage from '../components/Sections/Likutim/MainPage';
import SimpleModeList from '../components/Sections/SimpleMode/SimpleModeList';
import ArticlesList from '../components/Sections/Publications/tabs/Articles/MainPage';
import { PAGE_NS_LESSONS } from '../helpers/consts';
import { selectors as filters } from '../redux/modules/filters';
import { actions as authActions } from '../redux/modules/auth';
import { lessonsPage, publicationsPage, simpleMode } from '../route/routesSSRData';
import appRoutes from '../route/routes';
import { createStore } from '../redux/createStore';
import { mockServer } from '../testing/server';
import { renderPage } from '../testing/renderPage';
import * as fx from '../testing/fixtures';
import { actions as sourcesActions } from '../redux/modules/sources';
import { actions as settingsActions } from '../redux/modules/settings';

// The filters asides need the whole taxonomy; these tests are about the lists.
vi.mock('../components/Sections/Lessons/Filters', () => ({ default: () => null }));
vi.mock('../components/Sections/Sketches/Filters', () => ({ default: () => null }));
vi.mock('../components/Sections/Likutim/Filters', () => ({ default: () => null }));
vi.mock('../components/FiltersAside/FilterLabels', () => ({ default: () => null }));

const routes = () => [
  [/api\.test\/lessons\?/, { items: [{ id: 'c1', content_type: 'DAILY_LESSON' }], total: 45 }],
  [/api\.test\/collections\?.*id=c1/, { collections: [fx.collection('c1', { content_units: [fx.unit('u1', { name: 'Lesson part A' })] })], total: 1 }],
  [/api\.test\/collections\?/, { collections: [], total: 0 }],
  [/api\.test\/content_units\?.*media_type=image/, { content_units: [fx.unit('s1', { name: 'A sketch', files: [] })], total: 1 }],
  [/api\.test\/content_units\?.*content_type=LIKUTIM/, { content_units: [fx.unit('l1', { name: 'A likut', content_type: 'LIKUTIM' })], total: 1 }],
  [/api\.test\/simple\?/, { lessons: [], others: [] }],
  [/api\.test\/content_units\?.*content_type=ARTICLE/, { content_units: [fx.unit('a1', { name: 'An article', content_type: 'ARTICLE' })], total: 1 }],
  [/feed\.test\/views/, { views: [] }],
  [/personal\.test\/rest\/history/, { items: [] }],
  [/stats|tags|sources/, {}]
];

const callsTo = (server, path) => server.calls.filter(u => u.includes(`api.test/${path}?`));

const DATES_A = 'dates=2026-01-01_2026-01-31';
const DATES_B = 'dates=2026-02-01_2026-02-28';

const lessons = (path, options) => renderPage(
  <Routes><Route path="/:lang/lessons" element={<LessonsPage/>}/></Routes>,
  { path, ...options }
);

const ssrState = store => {
  const state = JSON.parse(JSON.stringify(store.getState()));
  return state;
};

const ssrRun = async (loader, path, params = {}) => {
  const store = createStore(undefined, createMemoryHistory({ initialEntries: [path] }));
  await loader(store, { params, parsedURL: new URL(`http://kmedia.test${path}`) });
  return store;
};

describe('Lessons page', () => {
  let server;
  afterEach(() => server.close());

  it('asks for the url page and filters', async () => {
    server = mockServer(routes());
    lessons(`/en/lessons?page=2&${DATES_A}`);

    expect(await screen.findByText('Lesson part A')).toBeTruthy();
    expect(callsTo(server, 'lessons')).toHaveLength(1);
    expect(callsTo(server, 'lessons')[0]).toContain('page_no=2&');
    expect(callsTo(server, 'lessons')[0]).toContain('start_date=2026-01-01&end_date=2026-01-31');
    // The collections the filters list.
    expect(callsTo(server, 'collections').filter(u => u.includes('content_type=VIRTUAL_LESSONS&with_units=false'))).toHaveLength(1);
  });

  // The filters listener pushes the new filters with the old page; the page goes
  // back to 1, and the old page is never asked with the new filters.
  it('a filter change goes back to page 1', async () => {
    server = mockServer(routes());
    const { history } = lessons('/en/lessons?page=3');
    await screen.findByText('Lesson part A');

    await act(async () => {
      history.push({ search: `?page=3&${DATES_A}` });
    });

    await waitFor(() => expect(createPath(history.location)).toBe(`/en/lessons?${DATES_A}`));
    await waitFor(() => expect(callsTo(server, 'lessons')).toHaveLength(2));
    expect(callsTo(server, 'lessons')[1]).toContain('page_no=1&');
    expect(callsTo(server, 'lessons')[1]).toContain('start_date=2026-01-01');
  });

  // Back keeps the page it goes back to, and the filters UI follows the url.
  it('Back keeps its page and brings back its filters', async () => {
    server = mockServer(routes());
    const { store, history } = lessons(`/en/lessons?page=2&${DATES_A}`);
    await screen.findByText('Lesson part A');

    await act(async () => {
      history.push({ search: `?${DATES_B}` });
    });
    await waitFor(() => expect(callsTo(server, 'lessons')).toHaveLength(2));

    await act(async () => {
      history.back();
    });

    expect(createPath(history.location)).toBe(`/en/lessons?page=2&${DATES_A}`);
    await waitFor(() => {
      const [dateFilter] = filters.getNotEmptyFilters(store.getState().filters, PAGE_NS_LESSONS);
      expect(dateFilter.values[0].from.getMonth()).toBe(0);
    });
    await new Promise(r => setTimeout(r, 50));
    expect(createPath(history.location)).toBe(`/en/lessons?page=2&${DATES_A}`);
  });

  it('a pagination click pushes the page', async () => {
    server = mockServer(routes());
    const { history } = lessons(`/en/lessons?${DATES_A}`);
    await screen.findByText('Lesson part A');

    fireEvent.click(screen.getByText('2'));

    await waitFor(() => expect(createPath(history.location)).toBe(`/en/lessons?${DATES_A}&page=2`));
    expect(history.action).toBe('PUSH');
    await waitFor(() => expect(callsTo(server, 'lessons')).toHaveLength(2));
  });

  // Pagination calls onChange for the current page too.
  it('a click on the current page adds no history entry', async () => {
    server = mockServer(routes());
    const { history } = lessons(`/en/lessons?page=2&${DATES_A}`);
    await screen.findByText('Lesson part A');

    fireEvent.click(screen.getByText('2'));
    await new Promise(r => setTimeout(r, 50));

    expect(history.action).toBe('POP');
    expect(history.index).toBe(0);
  });

  // The server has no token; the browser loads the history with its own.
  it('a logged in user gets the watch history of a server rendered page', async () => {
    server         = mockServer(routes());
    const path     = `/en/lessons?${DATES_A}`;
    const ssrStore = await ssrRun(lessonsPage, path);
    const state    = ssrState(ssrStore);
    state.auth     = { ...state.auth, token: 'token' };

    lessons(path, { preloadedState: state });

    await waitFor(() => expect(server.calls.filter(u => u.includes('personal.test/rest/history'))).toHaveLength(1));
    expect(server.calls.find(u => u.includes('personal.test/rest/history'))).toContain('cu_uids=u1');
  });

  // Logging in after the page is up asks for the history again, with the token.
  it('a token that comes later gets the watch history', async () => {
    server          = mockServer(routes());
    const { store } = lessons(`/en/lessons?${DATES_A}`);
    await screen.findByText('Lesson part A');
    await new Promise(r => setTimeout(r, 50));
    const historyCalls = () => server.calls.filter(u => u.includes('personal.test/rest/history'));
    expect(historyCalls()).toHaveLength(0);

    await act(async () => {
      store.dispatch(authActions.updateToken('token'));
    });

    await waitFor(() => expect(historyCalls()).toHaveLength(1));
    expect(historyCalls()[0]).toContain('cu_uids=u1');
  });

  it('the client reuses the server result', async () => {
    server         = mockServer(routes());
    const path     = `/en/lessons?page=2&${DATES_A}`;
    const ssrStore = await ssrRun(lessonsPage, path);
    expect(callsTo(server, 'lessons')).toHaveLength(1);
    const filterCollections = () => callsTo(server, 'collections').filter(u => u.includes('content_type=VIRTUAL_LESSONS'));
    expect(filterCollections()).toHaveLength(1);

    lessons(path, { preloadedState: ssrState(ssrStore) });

    expect(await screen.findByText('Lesson part A')).toBeTruthy();
    await new Promise(r => setTimeout(r, 50));
    expect(callsTo(server, 'lessons')).toHaveLength(1);
    expect(filterCollections()).toHaveLength(1);
  });
});

describe('SSR of other lists', () => {
  let server;
  afterEach(() => server.close());

  // The sketches route used the programs loader: take it from the route table.
  it('sketches: the client reuses the server result', async () => {
    server         = mockServer(routes());
    const path     = '/en/sketches';
    const loader   = appRoutes(null).find(r => r.path === 'sketches').ssrData;
    const ssrStore = await ssrRun(loader, path);
    expect(callsTo(server, 'content_units')).toHaveLength(1);

    renderPage(<Routes><Route path="/:lang/sketches" element={<SketchesPage/>}/></Routes>, { path, preloadedState: ssrState(ssrStore) });

    // (A sketch without images renders nothing.)
    await new Promise(r => setTimeout(r, 50));
    expect(callsTo(server, 'content_units')[0]).toContain('media_type=image');
    expect(callsTo(server, 'content_units')).toHaveLength(1);
  });

  it('likutim: the server renders the list and the client reuses it', async () => {
    server         = mockServer(routes());
    const path     = '/en/likutim';
    const loader   = appRoutes(null).find(r => r.path === 'likutim').ssrData;
    const ssrStore = await ssrRun(loader, path);
    expect(callsTo(server, 'content_units')).toHaveLength(1);

    renderPage(<Routes><Route path="/:lang/likutim" element={<LikutimPage/>}/></Routes>, { path, preloadedState: ssrState(ssrStore) });

    expect(await screen.findByText('A likut')).toBeTruthy();
    await new Promise(r => setTimeout(r, 50));
    expect(callsTo(server, 'content_units')).toHaveLength(1);
  });

  // The server asks for the day as text; the page has a Date.
  it('simple mode: the client reuses the server result', async () => {
    server         = mockServer(routes());
    const ssrStore = await ssrRun(simpleMode, '/en/simple-mode?date=2026-01-05');
    expect(callsTo(server, 'simple')).toHaveLength(1);

    renderPage(<SimpleModeList filesLanguages={['en']} renderUnit={() => null} selectedDate={new Date(2026, 0, 5)}/>, { preloadedState: ssrState(ssrStore) });

    await new Promise(r => setTimeout(r, 50));
    expect(callsTo(server, 'simple')).toHaveLength(1);
  });

  // The loader read the languages from a match field the server never sets, so it always asked in English.
  it('simple mode: the server asks in the page\'s languages', async () => {
    server      = mockServer(routes());
    const path  = '/ru/simple-mode?date=2026-01-05';
    const store = createStore(undefined, createMemoryHistory({ initialEntries: [path] }));
    store.dispatch(settingsActions.setURLLanguage('ru'));
    store.dispatch(settingsActions.setContentLanguages({ contentLanguages: ['ru'] }));

    await simpleMode(store, { params: {}, parsedURL: new URL(`http://kmedia.test${path}`) });

    expect(callsTo(server, 'simple')).toHaveLength(1);
    expect(callsTo(server, 'simple')[0]).toMatch(/ui_language=ru/);
    expect(callsTo(server, 'simple')[0]).toMatch(/content_languages=ru(&|$)/);
  });

  it('simple mode: today\'s list is asked again every minute, another day\'s is not', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      server = mockServer(routes());
      const { unmount } = renderPage(<SimpleModeList filesLanguages={['en']} renderUnit={() => null} selectedDate={new Date()}/>);
      await waitFor(() => expect(callsTo(server, 'simple')).toHaveLength(1));
      await act(async () => vi.advanceTimersByTime(60 * 1000));
      await waitFor(() => expect(callsTo(server, 'simple')).toHaveLength(2));
      unmount();

      renderPage(<SimpleModeList filesLanguages={['en']} renderUnit={() => null} selectedDate={new Date(2026, 0, 5)}/>);
      await waitFor(() => expect(callsTo(server, 'simple')).toHaveLength(3));
      await act(async () => vi.advanceTimersByTime(60 * 1000));
      await new Promise(r => setTimeout(r, 50));
      expect(callsTo(server, 'simple')).toHaveLength(3);
    } finally {
      vi.useRealTimers();
    }
  });

  it('articles: the client reuses the server result', async () => {
    server         = mockServer(routes());
    const path     = '/en/publications/articles';
    const ssrStore = await ssrRun(publicationsPage, path, { tab: 'articles' });
    expect(callsTo(server, 'content_units')).toHaveLength(1);
    // The list shows titles once the sources are in.
    ssrStore.dispatch(sourcesActions.receiveSources({ sources: fx.sources(), uiLang: 'en' }));

    renderPage(<Routes><Route path="/:lang/publications/articles" element={<ArticlesList/>}/></Routes>, { path, preloadedState: ssrState(ssrStore) });

    expect(await screen.findByText('An article')).toBeTruthy();
    await new Promise(r => setTimeout(r, 50));
    expect(callsTo(server, 'content_units')).toHaveLength(1);
  });
});

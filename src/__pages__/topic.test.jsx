import React from 'react';
import { act, screen, waitFor } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { createMemoryHistory } from 'history';

import TopicPage from '../components/Sections/Topics/TopicPage';
import { actions as tags } from '../redux/modules/tags';
import { actions as sources } from '../redux/modules/sources';
import { actions as settings } from '../redux/modules/settings';
import { topicsPage } from '../route/routesSSRData';
import { createStore } from '../redux/createStore';
import { mockServer } from '../testing/server';
import { renderPage } from '../testing/renderPage';
import * as fx from '../testing/fixtures';
import { changeContentLanguages } from '../redux/api/contentLanguages';

// The filters aside needs the whole topics tree; this page test is about the dashboard.
vi.mock('../components/Sections/Topics/Filters', () => ({ default: () => null }));

const tagList = [{ id: 'tag1', label: 'Love', children: [] }];

const routes = () => [
  [/tags\/dashboard\?/, {
    items      : [
      { content_unit_id: 'u1', is_text: false },
      { content_unit_id: 'u2', is_text: true }
    ],
    media_total: 1,
    text_total : 1
  }],
  [/content_units\?/, { content_units: [fx.unit('u1', { name: 'A talk about love' }), fx.unit('u2', { name: 'An article about love', content_type: 'ARTICLE' })], total: 2 }],
  [/feed\.test\/views/, { views: [5] }],
  [/stats|labels/, {}]
];

const dashboardCalls = server => server.calls.filter(u => u.includes('tags/dashboard'));

// The app has tags and sources (sqdata) before any page renders.
const withTaxonomies = (state, path) => {
  const store = createStore(state, createMemoryHistory({ initialEntries: [path] }));
  store.dispatch(tags.receiveTags(tagList));
  store.dispatch(sources.receiveSources({ sources: fx.sources(), uiLang: 'en' }));
  const next = JSON.parse(JSON.stringify(store.getState()));
  delete next.router;
  return next;
};

const page = (path, preloadedState) => renderPage(
  <Routes><Route path="/:lang/topics/:id" element={<TopicPage/>}/></Routes>,
  { path, preloadedState: withTaxonomies(preloadedState, path) }
);

describe('Topic page', () => {
  let server;
  afterEach(() => server.close());

  it('shows media and texts of the topic from one dashboard request', async () => {
    server = mockServer(routes());
    page('/en/topics/tag1?page=2');

    expect(await screen.findByText(/A talk about love/)).toBeTruthy();
    expect(await screen.findByText(/An article about love/)).toBeTruthy();
    expect(dashboardCalls(server)).toHaveLength(1);
    expect(dashboardCalls(server)[0]).toContain('tag=tag1');
    expect(dashboardCalls(server)[0]).toContain('page_no=2');
  });

  // Show all content: the dashboard args are all languages before and after.
  it('refetches when content languages change under "Show all content"', async () => {
    server = mockServer(routes());
    const { store } = page('/en/topics/tag1');
    act(() => {
      store.dispatch(settings.setShowAllContent(true));
    });
    await screen.findByText(/A talk about love/);
    await waitFor(() => expect(store.getState().mdb.cuById.u1).toBeDefined());
    const calls = dashboardCalls(server).length;

    act(() => {
      store.dispatch(changeContentLanguages(['he', 'en']));
    });

    await waitFor(() => expect(dashboardCalls(server).length).toBe(calls + 1));
    await waitFor(() => expect(store.getState().mdb.cuById.u1).toBeDefined());
    expect(screen.getByText(/A talk about love/)).toBeTruthy();
  });

  it('the client reuses the server result', async () => {
    server         = mockServer(routes());
    const path     = '/en/topics/tag1';
    const ssrStore = createStore(undefined, createMemoryHistory({ initialEntries: [path] }));
    await topicsPage(ssrStore, { params: { id: 'tag1' }, parsedURL: new URL(`http://kmedia.test${path}`) });
    expect(dashboardCalls(server)).toHaveLength(1);
    expect(dashboardCalls(server)[0]).toContain('tag=tag1');

    const state = JSON.parse(JSON.stringify(ssrStore.getState()));
    delete state.router;
    page(path, state);

    expect(await screen.findByText(/A talk about love/)).toBeTruthy();
    await waitFor(() => expect(dashboardCalls(server)).toHaveLength(1));
  });

  it('the server applies the url filters, and the client reuses that result', async () => {
    server         = mockServer(routes());
    const path     = '/en/topics/tag1?content_type=LESSON_PART';
    const ssrStore = createStore(undefined, createMemoryHistory({ initialEntries: [path] }));
    await topicsPage(ssrStore, { params: { id: 'tag1' }, parsedURL: new URL(`http://kmedia.test${path}`) });
    expect(dashboardCalls(server)).toHaveLength(1);
    expect(dashboardCalls(server)[0]).toContain('content_type=LESSON_PART');

    const state = JSON.parse(JSON.stringify(ssrStore.getState()));
    delete state.router;
    page(path, state);

    expect(await screen.findByText(/A talk about love/)).toBeTruthy();
    await new Promise(r => setTimeout(r, 50));
    expect(dashboardCalls(server)).toHaveLength(1);
  });
});

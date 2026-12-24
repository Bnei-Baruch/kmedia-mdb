import { vi } from 'vitest';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { useLocation } from 'react-router-dom';

import SearchResults from '../components/Search/SearchResults';
import OmniBox from '../components/Search/OmniBox';
import { timing } from '../redux/api/agenticSearch';
import { getQuery } from '../helpers/url';
import { ClientChroniclesContext } from '../helpers/app-contexts';
import { actions as searchActions } from '../redux/modules/search';
import { actions as sources } from '../redux/modules/sources';
import { actions as tags } from '../redux/modules/tags';
import { mockServer } from '../testing/server';
import * as fx from '../testing/fixtures';
import { renderPage } from '../testing/renderPage';

const Location = () => {
  const { pathname, search } = useLocation();
  return <div data-testid="location">{pathname + search}</div>;
};

const urlQuery = () => getQuery({ search: screen.getByTestId('location').textContent.replace(/^[^?]*/, '') });

const signedIn = { auth: { user: { id: 'user1' }, token: null } };

const completed = sessionId => ({ session_id: sessionId, state: 'completed', phase: 'done', done: true });

const answer = (sessionId, query, extra = {}) => ({
  session_id         : sessionId,
  query,
  followups_remaining: 2,
  results            : [],
  no_results         : true,
  ...extra
});

const searchResponse = {
  language     : 'en',
  search_result: { hits: { total: 0, max_score: 0, hits: [] }, took: 1, timed_out: false }
};

const commonRoutes = [
  [/api\.test\/search\?/, searchResponse],
  [/api\.test\/autocomplete\?/, { suggest: {} }],
  [/stats/, {}]
];

const chronicles = { autocompleteSelected: vi.fn(), searchSelected: vi.fn(), reasoningSearchSelected: vi.fn() };

const renderSearch = (path, preloadedState = signedIn) => {
  const page = renderPage(
    <ClientChroniclesContext.Provider value={chronicles}><OmniBox/><SearchResults/><Location/></ClientChroniclesContext.Provider>,
    { path, preloadedState }
  );
  // Regular results wait for the sources and tags.
  act(() => {
    page.store.dispatch(sources.receiveSources({ sources: fx.sources(), uiLang: 'en' }));
    page.store.dispatch(tags.receiveTags([{ id: 'tag1', label: 'Love', children: [] }]));
  });
  return page;
};

const turnQueries = () => [...document.querySelectorAll('.agentic-search__turn-query')].map(h => h.textContent);

describe('Agentic search page', () => {
  let server;
  const pollInterval = timing.statusPollIntervalMs;

  const { scrollIntoView } = HTMLElement.prototype;

  beforeEach(() => {
    timing.statusPollIntervalMs = 0;
    // jsdom has no scrolling.
    HTMLElement.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => {
    timing.statusPollIntervalMs = pollInterval;
    HTMLElement.prototype.scrollIntoView = scrollIntoView;
    server.close();
  });

  const reasoningCalls = path => server.requests.filter(r => r.url.includes(`/search/reasoning/${path}`));

  it('searches for the url\'s query and shows the answer', async () => {
    server = mockServer([
      [/reasoning\/cache/, { cache_hit: false }],
      [/reasoning\/start/, { session_id: 's1' }],
      [/reasoning\/status/, completed('s1')],
      [/reasoning\/result/, answer('s1', 'love')],
      ...commonRoutes
    ]);
    renderSearch('/en/search?q=love&search_type=agentic_rapid');

    await waitFor(() => expect(turnQueries()).toEqual(['love']));
    // The router renders a url change in a transition.
    await waitFor(() => expect(urlQuery().session_id).toBe('s1'));
    expect(reasoningCalls('start')).toHaveLength(1);
    expect(reasoningCalls('start')[0].body).toMatchObject({ q: 'love', is_rapid: true });
    // Regular search is not run for an agentic url.
    expect(server.calls.filter(u => /api\.test\/search\?/.test(u))).toHaveLength(0);
  });

  it('asks a signed-out user to sign in, and searches nothing', async () => {
    server = mockServer(commonRoutes);
    renderSearch('/en/search?q=love&search_type=agentic', {});

    expect(await screen.findByText('search.agentic.loginRequired.title')).toBeTruthy();
    expect(reasoningCalls('')).toHaveLength(0);
  });

  it('a url session is restored, not searched again', async () => {
    server = mockServer([
      [/reasoning\/status/, completed('shared')],
      [/reasoning\/result/, answer('shared', 'love')],
      ...commonRoutes
    ]);
    renderSearch('/en/search?q=love&search_type=agentic_rapid&session_id=shared');

    await waitFor(() => expect(turnQueries()).toEqual(['love']));
    expect(reasoningCalls('start')).toHaveLength(0);
    expect(reasoningCalls('cache')).toHaveLength(0);
  });

  describe('follow-ups', () => {
    const askFollowup = text => {
      const input = screen.getByPlaceholderText('search.agentic.followupPlaceholder');
      fireEvent.change(input, { target: { value: text } });
      fireEvent.keyDown(input, { key: 'Enter' });
    };

    const routes = () => {
      let results = 0;
      return [
        [/reasoning\/start/, { session_id: 's1' }],
        [/reasoning\/status/, completed('s1')],
        [/reasoning\/result/, () => (++results === 1 ? answer('s1', 'love') : answer('s1', 'and peace?'))],
        ...commonRoutes
      ];
    };

    it('asks on the same session and shows both turns', async () => {
      server = mockServer(routes());
      renderSearch('/en/search?q=love&search_type=agentic');
      await waitFor(() => expect(turnQueries()).toEqual(['love']));

      askFollowup('and peace?');

      await waitFor(() => expect(turnQueries()).toEqual(['love', 'and peace?']));
      expect(reasoningCalls('start')[1].body).toMatchObject({ q: 'and peace?', session_id: 's1', is_rapid: false });
      // To the follow-up's answer.
      expect(HTMLElement.prototype.scrollIntoView).toHaveBeenLastCalledWith({ behavior: 'smooth', block: 'start' });
      expect(urlQuery()).toMatchObject({ q: 'love', session_id: 's1' });
    });

    // The conversation is about the url's query, though the latest turn isn't.
    it('switching the mode after a follow-up keeps the conversation', async () => {
      server = mockServer(routes());
      renderSearch('/en/search?q=love&search_type=agentic');
      await waitFor(() => expect(turnQueries()).toEqual(['love']));
      askFollowup('and peace?');
      await waitFor(() => expect(turnQueries()).toEqual(['love', 'and peace?']));
      const requests = server.requests.length;

      fireEvent.click(screen.getByRole('switch', { name: 'search.agentic.advancedThinking' }));

      await waitFor(() => expect(urlQuery().search_type).toBe('agentic_rapid'));
      await new Promise(r => setTimeout(r, 20));
      expect(urlQuery().session_id).toBe('s1');
      expect(server.requests.length).toBe(requests);
      expect(turnQueries()).toEqual(['love', 'and peace?']);
    });
  });

  it('cancel stops the running search', async () => {
    timing.statusPollIntervalMs = 10;
    server = mockServer([
      [/reasoning\/start/, { session_id: 's1' }],
      [/reasoning\/status/, { session_id: 's1', state: 'running', phase: 'thinking', done: false }],
      [/reasoning\/cancel/, { canceled: true }],
      ...commonRoutes
    ]);
    renderSearch('/en/search?q=love&search_type=agentic');
    await waitFor(() => expect(urlQuery().session_id).toBe('s1'));

    fireEvent.click(await screen.findByRole('button', { name: 'buttons.cancel' }));

    await waitFor(() => expect(reasoningCalls('cancel')).toHaveLength(1));
    expect(reasoningCalls('cancel')[0].body).toEqual({ session_id: 's1' });
    await waitFor(() => expect(urlQuery().session_id).toBeUndefined());
    // The polling stopped with it.
    const polls = reasoningCalls('status').length;
    await new Promise(r => setTimeout(r, 50));
    expect(reasoningCalls('status').length).toBe(polls);
  });

  it('the omnibox "Ask" suggestion runs an agentic search for the typed query', async () => {
    server = mockServer([
      [/reasoning\/cache/, { cache_hit: true, session_id: 'cached' }],
      [/reasoning\/result/, answer('cached', 'peace')],
      ...commonRoutes
    ]);
    renderSearch('/en/search?q=love');
    const input = screen.getByRole('combobox');
    input.focus();

    fireEvent.change(input, { target: { value: 'peace' } });
    await screen.findByText('search.agentic.autocompleteAsk {"query":"peace"}');
    // The first option, picked with the keyboard.
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter', keyCode: 13 });

    await waitFor(() => expect(turnQueries()).toEqual(['peace']));
    await waitFor(() => expect(urlQuery()).toMatchObject({ q: 'peace', search_type: 'agentic_rapid', session_id: 'cached' }));
  });

  it('the nudge on regular results starts an agentic search for the same query', async () => {
    server = mockServer([
      [/reasoning\/cache/, { cache_hit: false }],
      [/reasoning\/start/, { session_id: 's1' }],
      [/reasoning\/status/, completed('s1')],
      [/reasoning\/result/, answer('s1', 'love')],
      ...commonRoutes
    ]);
    renderSearch('/en/search?q=love');

    await act(async () => {
      fireEvent.click(await screen.findByText('search.agentic.nudge.button'));
    });

    await waitFor(() => expect(turnQueries()).toEqual(['love']));
    expect(reasoningCalls('start')).toHaveLength(1);
    expect(reasoningCalls('cache')).toHaveLength(1);
    await waitFor(() => expect(urlQuery()).toMatchObject({ q: 'love', search_type: 'agentic_rapid', session_id: 's1' }));
  });

  it('the same query again after cancel starts a new session', async () => {
    timing.statusPollIntervalMs = 10;
    let started = 0;
    server = mockServer([
      [/reasoning\/start/, () => ({ session_id: `s${++started}` })],
      [/reasoning\/status/, url => (url.includes('s2') ? completed('s2') : { session_id: 's1', state: 'running', phase: 'thinking', done: false })],
      [/reasoning\/result/, answer('s2', 'love')],
      [/reasoning\/cancel/, { canceled: true }],
      ...commonRoutes
    ]);
    renderSearch('/en/search?q=love&search_type=agentic');
    await waitFor(() => expect(urlQuery().session_id).toBe('s1'));
    fireEvent.click(await screen.findByRole('button', { name: 'buttons.cancel' }));
    await waitFor(() => expect(urlQuery().session_id).toBeUndefined());

    fireEvent.click(document.querySelector('.omnibox-inline-search'));

    await waitFor(() => expect(reasoningCalls('start')).toHaveLength(2));
    await waitFor(() => expect(urlQuery().session_id).toBe('s2'));
    await waitFor(() => expect(turnQueries()).toEqual(['love']));
  });
  describe('Chronicles', () => {
    const source = (id, title) => ({
      mdb_uid: id, result_type: 'sources', content_type: 'SOURCE', relevance: 'high', title, reason: 'r', highlights: []
    });
    const withResults = (sessionId, query) => answer(sessionId, query, {
      no_results: false,
      results   : [source('src00001', 'First'), source('src00002', 'Second')]
    });
    // clientChronicles reads the chronicles slice's last action.
    const lastAction = store => store.getState().chronicles.lastAction;

    beforeEach(() => chronicles.reasoningSearchSelected.mockClear());

    it('logs the delivered run and a click on its result', async () => {
      server = mockServer([
        [/reasoning\/start/, { session_id: 's1' }],
        [/reasoning\/status/, completed('s1')],
        [/reasoning\/result/, withResults('s1', 'love')],
        ...commonRoutes
      ]);
      const { store } = renderSearch('/en/search?q=love&search_type=agentic');

      fireEvent.click(await screen.findByText('Second'));

      expect(lastAction(store)).toMatchObject({
        type   : searchActions.reasoningSearchSuccess.type,
        payload: { requestKind: 'initial', restored: false, searchResults: { session_id: 's1' } }
      });
      expect(chronicles.reasoningSearchSelected).toHaveBeenLastCalledWith(expect.objectContaining({
        session_id: 's1', mdb_uid: 'src00002', rank: 1, source: 'final', link: { pathname: '/sources/src00002', search: '' }
      }));
    });

    it('logs a click on a tweet answer', async () => {
      server = mockServer([
        [/reasoning\/start/, { session_id: 's1' }],
        [/reasoning\/status/, completed('s1')],
        [/reasoning\/result/, answer('s1', 'love', {
          no_results: false,
          results   : [{ mdb_uid: 't1', result_type: 'tweets', relevance: 'high', title: 'A tweet', reason: 'r', highlights: [] }]
        })],
        [/api\.test\/tweets\?/, fx.tweets()],
        ...commonRoutes
      ]);
      renderSearch('/en/search?q=love&search_type=agentic');

      const link = await waitFor(() => {
        const a = document.querySelector('.home-twitter a[href]');
        expect(a).toBeTruthy();
        return a;
      });
      fireEvent.click(link);

      expect(chronicles.reasoningSearchSelected).toHaveBeenLastCalledWith(expect.objectContaining({
        session_id: 's1', followups_used: 0, mdb_uid: 't1', rank: 0, source: 'final', link: link.getAttribute('href')
      }));
    });

    it('a click tells which answer of the session it came from', async () => {
      let results = 0;
      server = mockServer([
        [/reasoning\/start/, { session_id: 's1' }],
        [/reasoning\/status/, completed('s1')],
        [/reasoning\/result/, () => (++results === 1
          ? answer('s1', 'love', { no_results: false, followups_used: 0, results: [source('src00001', 'First')] })
          : answer('s1', 'and peace?', { no_results: false, followups_used: 1, results: [source('src00002', 'Second')] }))],
        ...commonRoutes
      ]);
      renderSearch('/en/search?q=love&search_type=agentic');
      await screen.findByText('First');

      const input = screen.getByPlaceholderText('search.agentic.followupPlaceholder');
      fireEvent.change(input, { target: { value: 'and peace?' } });
      fireEvent.keyDown(input, { key: 'Enter' });

      // ctrl: a new tab, the router stays on the search.
      fireEvent.click(await screen.findByText('Second'), { ctrlKey: true });
      expect(chronicles.reasoningSearchSelected).toHaveBeenLastCalledWith(expect.objectContaining({
        session_id: 's1', followups_used: 1, mdb_uid: 'src00002', source: 'final'
      }));

      fireEvent.click(screen.getByText('First'));
      expect(chronicles.reasoningSearchSelected).toHaveBeenLastCalledWith(expect.objectContaining({
        session_id: 's1', followups_used: 0, mdb_uid: 'src00001', source: 'previous'
      }));
    });

    it('logs a session restored from the url as restored', async () => {
      server = mockServer([
        [/reasoning\/status/, completed('shared')],
        [/reasoning\/result/, withResults('shared', 'love')],
        ...commonRoutes
      ]);
      const { store } = renderSearch('/en/search?q=love&search_type=agentic&session_id=shared');

      await screen.findByText('First');
      expect(lastAction(store)).toMatchObject({ type: searchActions.reasoningSearchSuccess.type, payload: { restored: true } });
    });

    it('logs a cancel with its session', async () => {
      timing.statusPollIntervalMs = 10;
      server = mockServer([
        [/reasoning\/start/, { session_id: 's1' }],
        [/reasoning\/status/, { session_id: 's1', state: 'running', phase: 'thinking', done: false }],
        [/reasoning\/cancel/, { canceled: true }],
        ...commonRoutes
      ]);
      const { store } = renderSearch('/en/search?q=love&search_type=agentic');

      fireEvent.click(await screen.findByRole('button', { name: 'buttons.cancel' }));

      await waitFor(() => expect(lastAction(store)).toMatchObject({
        type: searchActions.reasoningCanceled.type, payload: { sessionId: 's1' }
      }));
    });
  });
});

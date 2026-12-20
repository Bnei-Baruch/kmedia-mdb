import { vi } from 'vitest';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { useLocation } from 'react-router-dom';
import { createMemoryHistory, createPath } from 'history';

import SearchResults from '../components/Search/SearchResults';
import OmniBox from '../components/Search/OmniBox';
import { searchApi } from '../redux/api/search';
import { searchArgsFromUrl } from '../components/Search/searchArgs';
import { CHRONICLES_SEARCH } from '../redux/modules/chronicles';
import { searchPage } from '../route/routesSSRData';
import { createStore } from '../redux/createStore';
import { actions as sources } from '../redux/modules/sources';
import { actions as tags } from '../redux/modules/tags';
import { actions as settings } from '../redux/modules/settings';
import { actions as filters, selectors as filterSelectors } from '../redux/modules/filters';
import { FN_CONTENT_TYPE } from '../helpers/consts';
import { SEARCH_INTENT_HIT_TYPE_SERIES_BY_TAG } from '../helpers/consts';
import { mockServer, reply } from '../testing/server';
import { renderPage } from '../testing/renderPage';
import { ClientChroniclesContext } from '../helpers/app-contexts';
import * as fx from '../testing/fixtures';
import { changeContentLanguages } from '../redux/api/contentLanguages';

const hit = (uid, resultType, extra = {}) => ({
  _index : 'prod_results_en',
  _type  : 'result',
  _score : 1,
  _source: { mdb_uid: uid, result_type: resultType },
  ...extra
});

const searchResponse = hits => ({
  language     : 'en',
  search_result: { hits: { total: hits.length, max_score: 1, hits }, took: 3, timed_out: false }
});

const routes = hits => [
  [/api\.test\/search\?/, searchResponse(hits)],
  [/api\.test\/content_units\?/, { content_units: [fx.unit('u1', { name: 'A unit about love' })], total: 1 }],
  [/api\.test\/collections\?.*LESSONS_SERIES/, fx.seriesResponse()],
  [/api\.test\/collections\?/, { collections: [], total: 0 }],
  [/feed\.test\/views/, { views: [7] }],
  [/api\.test\/autocomplete\?/, autocompleteResponse('love', ['love and unity'])],
  [/api\.test\/elastic_stats|api\.test\/search_stats|stats/, {}]
];

function autocompleteResponse(text, titles) {
  return {
    suggest: {
      title_suggest: [{
        text,
        options: titles.map(t => ({ text: t, _source: { title: t, result_type: 'units' } }))
      }]
    }
  };
}

const Location = () => <div data-testid="location">{useLocation().pathname + useLocation().search}</div>;
const location = () => screen.getByTestId('location').textContent;
// The chronicles search events, in order: [{ pageNo, searchId }].
const recordSearchEvents = store => {
  const events = [];
  let last     = store.getState().chronicles.lastAction;
  store.subscribe(() => {
    const action = store.getState().chronicles.lastAction;
    if (action !== last && action?.type === CHRONICLES_SEARCH) {
      const { pageNo, searchId } = action.payload.searchRequest;
      events.push({ pageNo, searchId });
    }

    last = action;
  });
  return events;
};

const statsCalls = server => server.calls.filter(u => u.includes('stats/search_class'));

const searchCalls = server => server.calls.filter(u => /api\.test\/search\?/.test(u));


const loadTaxonomies = store => act(() => {
  store.dispatch(sources.receiveSources({ sources: fx.sources(), uiLang: 'en' }));
  store.dispatch(tags.receiveTags([{ id: 'tag1', label: 'Love', children: [] }]));
});

const chronicles = { autocompleteSelected: vi.fn(), searchSelected: vi.fn() };

const renderSearch = (path = '/en/search?q=love', ui = <SearchResults/>) => {
  const page = renderPage(<ClientChroniclesContext.Provider value={chronicles}>{ui}<Location/></ClientChroniclesContext.Provider>, { path });
  loadTaxonomies(page.store);
  return page;
};

const resultOf = (store, path) => {
  const state = store.getState();
  const args  = searchArgsFromUrl(Object.fromEntries(new URLSearchParams(path.split('?')[1])), {
    uiLanguage      : state.settings.uiLang,
    contentLanguages: state.settings.contentLanguages,
    pageSize        : state.settings.pageSize
  });
  return searchApi.endpoints.search.select(args)(state);
};

describe('Search page', () => {
  let server;
  afterEach(() => server.close());

  it('shows unit hits and loads what they need', async () => {
    server = mockServer(routes([hit('u1', 'units')]));
    const { store } = renderSearch();

    expect(await screen.findByText(/A unit about love/)).toBeTruthy();
    expect(store.getState().recommended.views.u1).toBe(7);
    expect(server.calls.find(u => u.includes('/search?'))).toContain('q=love');
  });

  // Show all content: the search args are all languages before and after.
  it('searches again when content languages change under "Show all content"', async () => {
    server = mockServer(routes([hit('u1', 'units')]));
    const { store } = renderSearch();
    const events    = recordSearchEvents(store);
    act(() => {
      store.dispatch(settings.setShowAllContent(true));
    });
    await screen.findByText(/A unit about love/);
    await waitFor(() => expect(store.getState().mdb.cuById.u1).toBeDefined());
    const calls = searchCalls(server).length;
    await waitFor(() => expect(events).toHaveLength(1));

    act(() => {
      store.dispatch(changeContentLanguages(['he', 'en']));
    });

    await waitFor(() => expect(searchCalls(server).length).toBe(calls + 1));
    await waitFor(() => expect(store.getState().mdb.cuById.u1).toBeDefined());
    expect(screen.getByText(/A unit about love/)).toBeTruthy();
    // The same search refetched for the same location: not a new search event.
    await new Promise(r => setTimeout(r, 50));
    expect(events).toHaveLength(1);
  });

  it('shows lesson series hits by tag (empty before the lessons fix)', async () => {
    server = mockServer(routes([hit('ser1', 'collections', { _type: SEARCH_INTENT_HIT_TYPE_SERIES_BY_TAG, _uid: 'tag1' })]));
    const { store } = renderSearch();

    expect(await screen.findByText(/A lesson series/)).toBeTruthy();
    expect(store.getState().lessons.seriesIDs).toEqual(['ser1']);
  });

  it('a unit-less copy of the series landing last keeps its units', async () => {
    const later = new Promise(r => setTimeout(() => r({
      total      : 1,
      collections: [fx.collection('ser1', { content_type: 'LESSONS_SERIES', name: 'A lesson series' })]
    }), 30));
    server      = mockServer([
      [/collections\?page_size=1&id=ser1/, () => later],
      ...routes([hit('ser1', 'collections', { _type: SEARCH_INTENT_HIT_TYPE_SERIES_BY_TAG, _uid: 'tag1' })])
    ]);
    const { store } = renderSearch();

    expect(await screen.findByText(/A lesson series/)).toBeTruthy();
    expect(store.getState().mdb.cById.ser1.cuIDs).toEqual(['sp1', 'sp2']);
  });

  it('shows several series of a tag as links', async () => {
    const series = { total: 2, collections: [
      fx.collection('ser1', { content_type: 'LESSONS_SERIES', name: 'A lesson series', tag_id: ['tag1'], content_units: [fx.unit('sp1')] }),
      fx.collection('ser2', { content_type: 'LESSONS_SERIES', name: 'Another series', tag_id: ['tag1'], content_units: [fx.unit('sp2')] })
    ] };
    server = mockServer([[/LESSONS_SERIES/, series], ...routes([hit('ser1', 'collections', { _type: SEARCH_INTENT_HIT_TYPE_SERIES_BY_TAG, _uid: 'tag1' })])]);
    renderSearch();

    expect(await screen.findByText(/Another series/)).toBeTruthy();
    expect(screen.getByText(/A lesson series/)).toBeTruthy();
  });

  it('shows the server error (searchFailure used to drop it)', async () => {
    server = mockServer([[/\/search\?/, reply(500, { error: 'elastic down' })], ...routes([])]);
    const { store, container } = renderSearch();

    await waitFor(() => expect(resultOf(store, '/en/search?q=love').isError).toBe(true));
    expect(resultOf(store, '/en/search?q=love').error.status).toBe(500);
    await waitFor(() => expect(container.textContent).toContain('messages.server-error'));
  });

  it('searches from the url: query, page, sort and filters', async () => {
    server = mockServer(routes([hit('u1', 'units')]));
    renderSearch('/en/search?q=love&page=3&sort_by=newertoolder&content_type=LESSON_PART');

    await screen.findByText(/A unit about love/);
    const url = searchCalls(server)[0];
    expect(url).toContain('page_no=3');
    expect(url).toContain('sort_by=newertoolder');
    expect(decodeURIComponent(url)).toMatch(/q=love[ +]content_type:LESSON_PART/);
  });

  it('a page of results is its own history entry: Back goes to the page before', async () => {
    const many = { ...searchResponse([hit('u1', 'units')]) };
    many.search_result.hits.total = 100;
    server = mockServer([[/api\.test\/search\?/, many], ...routes([hit('u1', 'units')])]);
    const { history } = renderSearch('/en/search?q=love');
    await screen.findByText('A unit about love');

    fireEvent.click(document.querySelector('.pagination-menu-item.active'));
    expect(history.index).toBe(0);

    fireEvent.click(screen.getByText('2', { selector: '.pagination-menu-item' }));
    expect(location()).toBe('/en/search?q=love&page=2');
    expect(history.index).toBe(1);

    await act(async () => history.back());
    expect(location()).toBe('/en/search?q=love');
  });

  it('nothing to search for: no request', async () => {
    server = mockServer(routes([]));
    const { container } = renderSearch('/en/search');

    expect(container.textContent).toContain('search.results.empty-query');
    expect(searchCalls(server)).toHaveLength(0);
  });

  it('logs the search to chronicles and result clicks report its searchId', async () => {
    server = mockServer(routes([hit('u1', 'units')]));
    const chronicles = { searchSelected: vi.fn() };
    const { store }  = renderSearch('/en/search?q=love', (
      <ClientChroniclesContext.Provider value={chronicles}><SearchResults/></ClientChroniclesContext.Provider>
    ));

    await screen.findByText(/A unit about love/);
    await waitFor(() => expect(store.getState().chronicles.lastAction?.type).toBe(CHRONICLES_SEARCH));
    const last         = store.getState().chronicles.lastAction;
    const { searchId } = last.payload.searchRequest;
    expect(searchId).toBeTruthy();
    expect(last.payload.searchRequest).toMatchObject({ q: 'love', pageNo: 1 });
    expect(last.payload.searchResults.search_result.searchId).toBe(searchId);

    fireEvent.click(screen.getByText(/A unit about love/));
    expect(chronicles.searchSelected).toHaveBeenCalledWith(expect.objectContaining({ mdbUid: 'u1', searchId }));
  });
});

describe('Search chronicles events', () => {
  let server;
  afterEach(() => server.close());

  // SearchResults has filter inputs too: the OmniBox one is the combobox.
  const enter = () => fireEvent.keyDown(screen.getByRole('combobox'), { keyCode: 13 });

  // The saga logged every search it ran; cached results are searches too.
  it('logs each search the user runs, cached or not', async () => {
    server = mockServer(routes([hit('u1', 'units')]));
    const { store, history } = renderSearch('/en/search?q=love', <><OmniBox/><SearchResults/></>);
    const events = recordSearchEvents(store);
    const shown = async n => waitFor(() => expect(events).toHaveLength(n));

    await shown(1);
    await act(async () => history.replace('/en/search?q=love&page=2'));
    await shown(2);
    await act(async () => history.replace('/en/search?q=love'));
    await shown(3);
    enter();
    await shown(4);

    await new Promise(r => setTimeout(r, 50));
    expect(events.map(e => e.pageNo)).toEqual([1, 2, 1, 1]);
    // Each search has its own id, as each saga run did; clicks report it.
    expect(new Set(events.map(e => e.searchId)).size).toBe(4);
    expect(searchCalls(server)).toHaveLength(2);
  });

  it('a content language change is a new search with a new id', async () => {
    server = mockServer(routes([hit('u1', 'units')]));
    const { store } = renderSearch();
    const events    = recordSearchEvents(store);
    await waitFor(() => expect(events).toHaveLength(1));

    act(() => {
      store.dispatch(settings.setContentLanguages({ contentLanguages: ['he'] }));
    });

    await waitFor(() => expect(events).toHaveLength(2));
    expect(searchCalls(server)[1]).toContain('content_languages=he');
    expect(events[1].searchId).not.toBe(events[0].searchId);
  });

  // Stats come from loadElasticStats (latest wins) for the url's query. A
  // fetched result remounts the filters (the page shows its loader); a cached
  // one does not, so the stats must follow the query by themselves.
  // Requests.get turns HTTP errors into responses: only a network failure
  // is a stats error.
  it('filter stats follow the query to a cached result, also after a failure', async () => {
    let statsDown = true;
    server        = mockServer([
      [/stats\/search_class/, () => (statsDown ? Promise.reject(new Error('network')) : {})],
      ...routes([hit('u1', 'units')])
    ]);
    const { store, history } = renderSearch('/en/search?q=love');
    await waitFor(() => expect(store.getState().filtersAside.search?.err).toBeTruthy());
    await screen.findByText(/A unit about love/);
    statsDown = false;

    await act(async () => history.push('/en/search?q=peace'));
    await waitFor(() => expect(statsCalls(server)).toHaveLength(2));
    await screen.findByText(/A unit about love/);

    await act(async () => history.push('/en/search?q=love'));
    await waitFor(() => expect(statsCalls(server)).toHaveLength(3));
    expect(statsCalls(server)[2]).toContain('q=love');
    expect(searchCalls(server)).toHaveLength(2);
  });
});

describe('Search filters and the url', () => {
  let server;
  afterEach(() => server.close());

  const contentTypes = store => filterSelectors.getFilterByName(store.getState().filters, 'search', FN_CONTENT_TYPE)?.values || [];

  // Back to a cached result neither fetches nor remounts the filters.
  it('Back to a cached search brings the filters back to the url', async () => {
    server = mockServer(routes([hit('u1', 'units')]));
    const { store, history } = renderSearch('/en/search?q=love');
    await screen.findByText(/A unit about love/);

    act(() => {
      store.dispatch(filters.setFilterValueMulti('search', FN_CONTENT_TYPE, ['LESSON_PART']));
    });
    await waitFor(() => expect(createPath(history.location)).toBe('/en/search?q=love&content_type=LESSON_PART'));
    await waitFor(() => expect(searchCalls(server)).toHaveLength(2));
    await screen.findByText(/A unit about love/);

    await act(async () => history.back());
    await waitFor(() => expect(createPath(history.location)).toBe('/en/search?q=love'));
    expect(searchCalls(server)).toHaveLength(2);
    await waitFor(() => expect(contentTypes(store)).toEqual([]));

    act(() => {
      store.dispatch(filters.setFilterValueMulti('search', FN_CONTENT_TYPE, ['CLIP']));
    });
    await waitFor(() => expect(createPath(history.location)).toBe('/en/search?q=love&content_type=CLIP'));
  });

  // Filters (a child) fetch stats before SearchResults syncs redux from the
  // url: the stats must take their filters from the url.
  it('Back to a cached filtered search fetches the stats with its filters', async () => {
    server = mockServer(routes([hit('u1', 'units')]));
    const { history } = renderSearch('/en/search?q=love&content_type=LESSON_PART');
    await screen.findByText(/A unit about love/);

    await act(async () => history.push('/en/search?q=peace'));
    await waitFor(() => expect(searchCalls(server)).toHaveLength(2));
    await screen.findByText(/A unit about love/);
    await act(async () => history.back());
    await waitFor(() => expect(decodeURIComponent(statsCalls(server).at(-1))).toMatch(/q=love[ +]content_type:LESSON_PART&/));
    expect(searchCalls(server)).toHaveLength(2);
  });
});

describe('OmniBox', () => {
  let server;
  afterEach(() => server.close());

  const type = text => fireEvent.change(screen.getByRole('combobox'), { target: { value: text } });
  // The search button: Enter after typing picks the first suggestion, "Ask" (agentic search).
  const enter = () => fireEvent.click(document.querySelector('.omnibox-inline-search'));

  // A modal suggestions list made the rest of the page inert: the first click on the button only closed the list.
  it.each([false, true])('the search button works while suggestions show (home page: %s)', async isHomePage => {
    server = mockServer(routes([]));
    renderSearch('/en/', <OmniBox isHomePage={isHomePage}/>);

    type('love');
    expect(await screen.findByText('love and unity')).toBeTruthy();
    const button = document.querySelector(isHomePage ? '.search-omnibox.homepage button' : '.omnibox-inline-search');
    // Headless UI sets inert as a property (jsdom has no attribute for it) and aria-hidden.
    expect(button.closest('[inert], [aria-hidden="true"]')).toBeNull();
    expect(button.inert).toBeFalsy();
    fireEvent.click(button);

    expect(location()).toBe('/en/search?q=love');
  });

  it('suggests after a pause, not on every key', async () => {
    server = mockServer(routes([]));
    renderSearch('/en/', <OmniBox/>);

    type('l');
    type('lo');
    type('love');
    expect(await screen.findByText('love and unity')).toBeTruthy();
    const calls = server.calls.filter(u => u.includes('/autocomplete?'));
    expect(calls).toHaveLength(1);
    expect(calls[0]).toContain('q=love');
  });

  it('submitting goes to the search page and searches', async () => {
    server = mockServer(routes([hit('u1', 'units')]));
    renderSearch('/en/', <><OmniBox/><SearchResults/></>);

    type('love');
    enter();

    expect(location()).toBe('/en/search?q=love');
    expect(await screen.findByText(/A unit about love/)).toBeTruthy();
    expect(searchCalls(server)).toHaveLength(1);
  });

  it('a new query drops page and filters, keeps sort', async () => {
    server = mockServer(routes([hit('u1', 'units')]));
    renderSearch('/en/search?q=old&page=4&sort_by=newertoolder&content_type=LESSON_PART', <OmniBox/>);

    expect(screen.getByRole('combobox').value).toBe('old');
    type('love');
    enter();

    expect(location()).toBe('/en/search?q=love&sort_by=newertoolder');
  });

  it('a new query clears the filters in redux too', async () => {
    server = mockServer(routes([hit('u1', 'units')]));
    const { store } = renderSearch('/en/search?q=old&content_type=LESSON_PART', <OmniBox/>);
    act(() => {
      store.dispatch(filters.setHydratedFilterValues('search', { [FN_CONTENT_TYPE]: ['LESSON_PART'] }));
    });

    type('love');
    enter();

    expect(location()).toBe('/en/search?q=love');
    expect(filterSelectors.getFilterByName(store.getState().filters, 'search', FN_CONTENT_TYPE)?.values || []).toEqual([]);
  });

  it('the same query keeps the page', async () => {
    server = mockServer(routes([]));
    renderSearch('/en/search?q=love&page=4', <OmniBox/>);

    enter();

    expect(location()).toBe('/en/search?q=love&page=4');
  });
  it('the same query again retries a failed search', async () => {
    let fail = true;
    server = mockServer([[/api\.test\/search\?/, () => (fail ? reply(500, { error: 'elastic down' }) : searchResponse([hit('u1', 'units')]))], ...routes([hit('u1', 'units')])]);
    const { container } = renderSearch('/en/search?q=love', <><OmniBox/><SearchResults/></>);
    await waitFor(() => expect(container.textContent).toContain('messages.server-error'));

    fail = false;
    enter();

    expect(await screen.findByText(/A unit about love/)).toBeTruthy();
    expect(searchCalls(server)).toHaveLength(2);
  });

  it('retyping a query asks for its suggestions again (a new id and chronicles event each time)', async () => {
    server = mockServer(routes([]));
    renderSearch('/en/', <OmniBox/>);

    type('love');
    expect(await screen.findByText('love and unity')).toBeTruthy();
    type('lov');
    await waitFor(() => expect(server.calls.filter(u => u.includes('/autocomplete?'))).toHaveLength(2));
    type('love');

    await waitFor(() => expect(server.calls.filter(u => u.includes('/autocomplete?q=love&'))).toHaveLength(2));
  });
});

describe('Search SSR', () => {
  let server;
  afterEach(() => server.close());

  it('the client reuses the server result', async () => {
    server = mockServer(routes([hit('u1', 'units')]));
    const path      = '/en/search?q=love';
    const ssrStore  = createStore(undefined, createMemoryHistory({ initialEntries: [path] }));
    loadTaxonomies(ssrStore);
    await searchPage(ssrStore, { parsedURL: new URL(`http://kmedia.test${path}`) });
    expect(searchCalls(server)).toHaveLength(1);

    const state = JSON.parse(JSON.stringify(ssrStore.getState()));
    renderPage(<SearchResults/>, { path, preloadedState: state });

    expect(await screen.findByText(/A unit about love/)).toBeTruthy();
    expect(searchCalls(server)).toHaveLength(1);
  });
});

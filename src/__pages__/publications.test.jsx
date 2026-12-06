import React from 'react';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { createMemoryHistory, createPath } from 'history';
import { push } from '@lagunovsky/redux-react-router';

import TwitterContainer from '../components/Sections/Publications/tabs/Twitter/Container';
import BlogContainer from '../components/Sections/Publications/tabs/Blog/Container';
import BlogPostContainer from '../components/Sections/Publications/tabs/Blog/Post/Container';
import { SearchResultTweets } from '../components/Search/SearchResultHooks';
import { usePageInUrl } from '../components/Pagination/usePageInUrl';
import { BLOG_NAMESPACE, TWITTER_NAMESPACE } from '../components/Sections/Publications/publicationsArgs';
import { actions as settings } from '../redux/modules/settings';
import { selectors as filters } from '../redux/modules/filters';
import { blogPostPage, tweetsListPage } from '../route/routesSSRData';
import { createStore } from '../redux/createStore';
import { mockServer } from '../testing/server';
import { renderPage } from '../testing/renderPage';
import * as fx from '../testing/fixtures';

const tweet = (id, text) => ({
  twitter_id: id,
  username  : 'laitman',
  created_at: '2026-03-01T00:00:00Z',
  raw       : { full_text: text, entities: {}, extended_entities: {} }
});

const tweetsRoute = [/api\.test\/tweets\?/, url => {
  const ids = [...new URL(url).searchParams.getAll('id')];
  return ids.length
    ? { tweets: ids.map(id => tweet(id, `Tweet ${id}`)), total: ids.length }
    : { tweets: [tweet('t1', 'A tweet text')], total: 45 };
}];

const routes = () => [
  tweetsRoute,
  [/api\.test\/posts\/laitman-com\/7/, fx.blogPosts().posts[0]],
  [/api\.test\/posts\?/, fx.blogPosts()]
];

const callsTo = (server, path) => server.calls.filter(u => u.includes(`api.test/${path}`));

const DATES = 'dates=2026-01-01_2026-02-01';

const twitterTab = (path, options) => renderPage(
  <Routes><Route path="/:lang/publications/twitter" element={<TwitterContainer namespace={TWITTER_NAMESPACE}/>}/></Routes>,
  { path, ...options }
);

const blogTab = (path, options) => renderPage(
  <Routes><Route path="/:lang/publications/blog" element={<BlogContainer namespace={BLOG_NAMESPACE}/>}/></Routes>,
  { path, ...options }
);

const ssrState = store => {
  const state = JSON.parse(JSON.stringify(store.getState()));
  delete state.router;
  return state;
};

describe('Publications', () => {
  let server;
  afterEach(() => server.close());

  describe('twitter tab', () => {
    it('requests the url page and filters, for the content languages accounts', async () => {
      server = mockServer(routes());
      twitterTab(`/en/publications/twitter?page=2&${DATES}`);

      expect(await screen.findByText('A tweet text')).toBeTruthy();
      expect(callsTo(server, 'tweets')).toEqual([
        'http://api.test/tweets?page_no=2&page_size=20&username=laitman&start_date=2026-01-01&end_date=2026-02-01&ui_language=en&content_languages=en'
      ]);
    });

    it('a pagination click puts the page in the url and requests it', async () => {
      server = mockServer(routes());
      const { history } = twitterTab(`/en/publications/twitter?${DATES}`);
      await screen.findByText('A tweet text');

      fireEvent.click(screen.getByText('2'));

      await waitFor(() => expect(callsTo(server, 'tweets')).toHaveLength(2));
      expect(callsTo(server, 'tweets')[1]).toContain('page_no=2&');
      expect(callsTo(server, 'tweets')[1]).toContain('start_date=2026-01-01');
      expect(createPath(history.location)).toBe(`/en/publications/twitter?${DATES}&page=2`);
    });

    // A menu link to the tab drops the query: the list and the filters UI
    // both go back to no filters.
    it('follows the url when its filters go away', async () => {
      server = mockServer(routes());
      const { store, history } = twitterTab(`/en/publications/twitter?${DATES}`);
      await screen.findByText('A tweet text');
      await waitFor(() => expect(filters.getNotEmptyFilters(store.getState().filters, TWITTER_NAMESPACE)).toHaveLength(1));

      act(() => history.push('/en/publications/twitter'));

      await waitFor(() => expect(callsTo(server, 'tweets')).toHaveLength(2));
      expect(callsTo(server, 'tweets')[1]).not.toContain('start_date');
      expect(filters.getNotEmptyFilters(store.getState().filters, TWITTER_NAMESPACE)).toEqual([]);
    });

    it('the client reuses the server result, filters included', async () => {
      server         = mockServer(routes());
      const path     = `/en/publications/twitter?${DATES}`;
      const ssrStore = createStore(undefined, createMemoryHistory({ initialEntries: [path] }));
      await tweetsListPage(ssrStore, { params: { tab: 'twitter' }, parsedURL: new URL(`http://kmedia.test${path}`) });
      expect(callsTo(server, 'tweets')).toHaveLength(1);
      expect(callsTo(server, 'tweets')[0]).toContain('start_date=2026-01-01');

      twitterTab(path, { preloadedState: ssrState(ssrStore) });

      expect(await screen.findByText('A tweet text')).toBeTruthy();
      await new Promise(r => setTimeout(r, 50));
      expect(callsTo(server, 'tweets')).toHaveLength(1);
    });
  });

  describe('blog tab', () => {
    it('asks each content language blog once', async () => {
      server = mockServer(routes());
      const store = createStore(undefined, createMemoryHistory());
      store.dispatch(settings.setContentLanguages({ contentLanguages: ['ru', 'uk', 'en'] }));
      blogTab('/en/publications/blog', { preloadedState: ssrState(store) });

      expect(await screen.findByText('A blog post title')).toBeTruthy();
      expect(callsTo(server, 'posts')).toHaveLength(1);
      expect(callsTo(server, 'posts')[0]).toContain('blog=laitman-ru&blog=laitman-com&');
    });
  });

  describe('blog post', () => {
    const postPage = (path, options) => renderPage(
      <Routes><Route path="/:lang/publications/blog/:blog/:id" element={<BlogPostContainer/>}/></Routes>,
      { path, ...options }
    );

    it('shows the post', async () => {
      server = mockServer(routes());
      postPage('/en/publications/blog/laitman-com/7');

      expect(await screen.findByText('A blog post title')).toBeTruthy();
      expect(callsTo(server, 'posts/laitman-com/7')).toHaveLength(1);
    });

    it('the client reuses the server result', async () => {
      server         = mockServer(routes());
      const path     = '/en/publications/blog/laitman-com/7';
      const ssrStore = createStore(undefined, createMemoryHistory({ initialEntries: [path] }));
      await blogPostPage(ssrStore, { params: { blog: 'laitman-com', id: '7' } });

      postPage(path, { preloadedState: ssrState(ssrStore) });

      expect(await screen.findByText('A blog post title')).toBeTruthy();
      await new Promise(r => setTimeout(r, 50));
      expect(callsTo(server, 'posts/laitman-com/7')).toHaveLength(1);
    });
  });

  describe('search tweets', () => {
    const hits = ['t1', 't2', 't3', 't4', 't5', 't6'].map(id => ({ _source: { mdb_uid: id }, highlight: {} }));

    it('loads the shown page of hits by id', async () => {
      server = mockServer(routes());
      const { container } = renderPage(<SearchResultTweets source={hits}/>);

      expect(await screen.findByText('Tweet t3')).toBeTruthy();
      expect(callsTo(server, 'tweets')).toEqual([
        'http://api.test/tweets?page_no=1&id=t1&id=t2&id=t3&ui_language=en&content_languages=en'
      ]);

      fireEvent.click(container.querySelector('.scroll_tweets'));

      expect(await screen.findByText('Tweet t4')).toBeTruthy();
      expect(screen.queryByText('Tweet t1')).toBeNull();
      expect(callsTo(server, 'tweets')[1]).toContain('page_no=1&id=t4&id=t5&id=t6&');
    });
  });
});

describe('usePageInUrl', () => {
  // A filter change pushes its query, then resets the page in the same tick:
  // the reset must keep the new filters.
  it('setPage keeps a query pushed in the same tick', async () => {
    let setPage;
    const Probe = () => {
      [, setPage] = usePageInUrl();

      return null;
    };

    const { store, history } = renderPage(<Probe/>, { path: '/en/publications/twitter?page=3' });

    await act(async () => {
      store.dispatch(push({ search: `?${DATES}&page=3` }));
      setPage(1);
    });

    expect(createPath(history.location)).toBe(`/en/publications/twitter?${DATES}`);
  });
});

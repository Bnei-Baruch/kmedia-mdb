import { act, screen, waitFor } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';

import PlaylistMy from '../components/Pages/WithPlayer/PlaylistMy/Container';
import PlaylistPage from '../components/Sections/Personal/Playlist/Page';
import ReactionsPage from '../components/Sections/Personal/Reaction/Page';
import { mockServer, reply } from '../testing/server';
import { renderPage } from '../testing/renderPage';

const preloadedState = { auth: { user: { name: 'u' }, token: 'tkn' } };

const playlist = () => renderPage(
  <Routes><Route path="/:lang/personal/playlists/:id" element={<PlaylistPage/>}/></Routes>,
  { path: '/en/personal/playlists/1', preloadedState }
);

describe('Personal pages', () => {
  let server;
  // Failed requests are logged.
  beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => {}));
  afterEach(() => server.close());

  it('a playlist that does not exist shows "not found", not a server error', async () => {
    server = mockServer([[/rest\/playlists\/1\?/, () => reply(404, {})]]);
    playlist();

    expect(await screen.findByText('messages.not-found')).toBeTruthy();
    expect(screen.getByText('messages.not-found-subtext')).toBeTruthy();
    expect(screen.queryByText('messages.server-error')).toBeNull();
  });

  // A new playlist is empty: it exists, so it is not "not found".
  it('an empty playlist shows its header and says there is nothing in it', async () => {
    server = mockServer([[/rest\/playlists\/1\?/, { id: 1, name: 'Mine', items: [] }]]);
    playlist();

    expect(await screen.findByText('personal.playlistNoResult')).toBeTruthy();
    expect(screen.getAllByText('Mine').length).toBeGreaterThan(0);
    expect(screen.queryByText('messages.not-found')).toBeNull();
  });

  it('a failing server says so, with the status', async () => {
    server = mockServer([[/rest\/playlists\/1\?/, () => reply(500, {})]]);
    playlist();

    expect(await screen.findByText('messages.server-error')).toBeTruthy();
    expect(screen.getByText(/500/)).toBeTruthy();
    expect(screen.queryByText('true')).toBeNull();
  });

  it('playing a playlist that does not exist shows "not found", asks once, and tries again on return', async () => {
    server     = mockServer([[/rest\/playlists\/1\?/, () => reply(404, {})]]);
    const asks = () => server.calls.filter(u => u.includes('rest/playlists/1?')).length;
    const { history } = renderPage(
      <Routes>
        <Route path="/:lang/playlists/:id" element={<PlaylistMy/>}/>
        <Route path="*" element={<div>elsewhere</div>}/>
      </Routes>,
      { path: '/en/playlists/1', preloadedState }
    );

    expect(await screen.findByText('messages.not-found')).toBeTruthy();
    expect(asks()).toBe(1);

    act(() => history.push('/en/other'));
    expect(screen.getByText('elsewhere')).toBeTruthy();
    act(() => history.push('/en/playlists/1'));
    await waitFor(() => expect(asks()).toBe(2));
    expect(await screen.findByText('messages.not-found')).toBeTruthy();
  });

  it('playing an empty playlist says there is nothing in it', async () => {
    server = mockServer([[/rest\/playlists\/1\?/, { id: 1, name: 'Mine', items: [] }]]);
    const { store } = renderPage(
      <Routes><Route path="/:lang/playlists/:id" element={<PlaylistMy/>}/></Routes>,
      { path: '/en/playlists/1', preloadedState }
    );

    await waitFor(() => expect(store.getState().playlist.info).toMatchObject({ pId: '1', wip: false }));
    expect(screen.getByText('personal.playlistNoResult')).toBeTruthy();
  });

  it('no liked videos: zero, not "undefined"', async () => {
    server = mockServer([[/rest\/reactions\?/, {}]]);
    renderPage(<ReactionsPage/>, { path: '/en/personal/reactions', preloadedState });

    expect(await screen.findByText('0 personal.videosOnList')).toBeTruthy();
  });
});

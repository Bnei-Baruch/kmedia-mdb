import { screen } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';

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

  it('a failing server says so, with the status', async () => {
    server = mockServer([[/rest\/playlists\/1\?/, () => reply(500, {})]]);
    playlist();

    expect(await screen.findByText('messages.server-error')).toBeTruthy();
    expect(screen.getByText(/500/)).toBeTruthy();
    expect(screen.queryByText('true')).toBeNull();
  });

  it('no liked videos: zero, not "undefined"', async () => {
    server = mockServer([[/rest\/reactions\?/, {}]]);
    renderPage(<ReactionsPage/>, { path: '/en/personal/reactions', preloadedState });

    expect(await screen.findByText('0 personal.videosOnList')).toBeTruthy();
  });
});

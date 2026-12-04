import React from 'react';
import { screen, waitFor } from '@testing-library/react';

import Music from '../components/Sections/Music/Music';
import { mockServer } from '../testing/server';
import { renderPage } from '../testing/renderPage';
import * as fx from '../testing/fixtures';

describe('Music page', () => {
  let server;
  afterEach(() => server.close());

  it('lists the song collections and stores them in mdb', async () => {
    server = mockServer([[/api\.test\/collections\?/, fx.musicResponse()]]);
    const { store } = renderPage(<Music/>, { path: '/en/music' });

    expect(await screen.findByText('First song collection')).toBeTruthy();
    expect(screen.getByText('Second song collection')).toBeTruthy();

    // Song collection pages read mdb; this used to stay empty (payload.music).
    expect(store.getState().mdb.cById.song1.name).toBe('First song collection');
    expect(server.unmatched).toEqual([]);
    expect(server.calls[0]).toContain('content_type=SONGS');
  });

  it('shows not-found when the API fails', async () => {
    server = mockServer([[/collections\?/, { status: 500, body: {} }]]);
    const { container } = renderPage(<Music/>, { path: '/en/music' });

    await waitFor(() => expect(container.textContent).toContain('messages.not-found'));
  });
});

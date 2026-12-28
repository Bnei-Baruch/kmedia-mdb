import { createMemoryHistory } from 'history';
import { waitFor } from '@testing-library/react';

import PlayByTextBtn from './PlayByTextBtn';
import { createStore } from '../../../../redux/createStore';
import { renderPage } from '../../../../testing/renderPage';
import { mockServer } from '../../../../testing/server';

// The text page state of a unit, with or without a transcript file.
const stateWith = file => {
  const state    = JSON.parse(JSON.stringify(createStore(undefined, createMemoryHistory()).getState()));
  state.textPage = { ...state.textPage, subject: { ...state.textPage.subject, id: 'u1' }, file };
  return state;
};

describe('PlayByTextBtn', () => {
  let server;
  afterEach(() => server.close());

  it('asks for the times of the transcript\'s language and shows the button when there are some', async () => {
    server = mockServer([[/time_code\?uid=u1&language=he$/, [{ index: 0, timeCode: 1.5 }]]]);

    const { container } = renderPage(<PlayByTextBtn />, { preloadedState: stateWith({ id: 'f1', language: 'he' }) });

    await waitFor(() => expect(container.querySelector('.text_mark_on_select_btn')).not.toBeNull());
    expect(server.calls).toEqual(['http://assets.test/api/time_code?uid=u1&language=he']);
  });

  // A lesson part without a transcript (e.g. the lesson preparation) has no file.
  it('asks nothing for a unit without a transcript', async () => {
    server = mockServer([]);

    const { container } = renderPage(<PlayByTextBtn />, { preloadedState: stateWith(undefined) });
    await new Promise(r => setTimeout(r, 20));

    expect(server.calls).toEqual([]);
    expect(container.innerHTML).toBe('');
  });
});

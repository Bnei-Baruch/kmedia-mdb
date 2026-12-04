import React from 'react';
import { act, fireEvent, screen } from '@testing-library/react';
import { Link, useLocation } from 'react-router-dom';
import { push } from '@lagunovsky/redux-react-router';
import axios from 'axios';

// Deliberately no import of any api/* module first: renderPage has to work in a fresh file.
import { renderPage } from './renderPage';
import { mockServer } from './server';

const Where = () => {
  const { pathname } = useLocation();
  return (
    <>
      <span data-testid="path">{pathname}</span>
      <Link to="/en/lessons">lessons</Link>
    </>
  );
};

describe('renderPage', () => {
  test('UI and store share one history', async () => {
    const { store } = renderPage(<Where />);
    const storePath = () => store.getState().router.location.pathname;

    expect(screen.getByTestId('path')).toHaveTextContent('/en/');
    expect(storePath()).toBe('/en/');

    fireEvent.click(screen.getByText('lessons'));
    expect(screen.getByTestId('path')).toHaveTextContent('/en/lessons');
    expect(storePath()).toBe('/en/lessons');

    // The router middleware calls history in a microtask.
    await act(async () => {
      store.dispatch(push('/en/topics'));
    });
    expect(screen.getByTestId('path')).toHaveTextContent('/en/topics');
    expect(storePath()).toBe('/en/topics');
  });
});

describe('mockServer created in beforeAll', () => {
  const originalFetch = global.fetch;
  let server;

  beforeAll(() => {
    server = mockServer([[/\/home/, { ok: 1 }]]);
  });

  afterAll(() => server.close());

  // CRA runs with resetMocks: a jest.fn fetch would be emptied before this test.
  test('still answers fetch and axios inside a test', async () => {
    const res = await fetch('http://api.test/home');
    expect(res.status).toBe(200);
    expect(JSON.parse(await res.text())).toEqual({ ok: 1 });

    const { data } = await axios.get('http://api.test/home');
    expect(data).toEqual({ ok: 1 });

    await expect(axios.get('http://api.test/nope')).rejects.toMatchObject({ response: { status: 404 } });
    expect(server.calls).toEqual(['http://api.test/home', 'http://api.test/home', 'http://api.test/nope']);
    expect(server.unmatched).toEqual(['http://api.test/nope']);
  });

  test('close() puts the original fetch back', () => {
    const other = mockServer([]);
    expect(global.fetch).not.toBe(originalFetch);
    other.close();
    // The outer server's fetch is back, not undefined.
    expect(typeof global.fetch).toBe('function');
  });
});

test('close() restores the fetch that was there before', () => {
  const before = global.fetch;
  const server = mockServer([]);
  server.close();
  expect(global.fetch).toBe(before);
});

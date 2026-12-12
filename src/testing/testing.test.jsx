import { act, fireEvent, screen } from '@testing-library/react';
import { Link, useLocation } from 'react-router-dom';
import { push } from '@lagunovsky/redux-react-router';
import axios from 'axios';
import { fetchBaseQuery } from '@reduxjs/toolkit/query';

// Deliberately no import of any api/* module first: renderPage has to work in a fresh file.
import { renderPage } from './renderPage';
import { mockServer, reply } from './server';
import { respond } from '../redux/api/testing/store';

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

  // A vi.fn fetch would be emptied before this test if mockReset were on.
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

  test('close() of a nested server puts the outer server back', () => {
    const outerFetch   = global.fetch;
    const outerAdapter = axios.defaults.adapter;
    expect(outerFetch).not.toBe(originalFetch);

    const other = mockServer([]);
    expect(global.fetch).not.toBe(outerFetch);
    expect(axios.defaults.adapter).not.toBe(outerAdapter);

    other.close();
    expect(global.fetch).toBe(outerFetch);
    expect(axios.defaults.adapter).toBe(outerAdapter);
  });
});

test('close() restores the fetch and axios adapter that were there before', () => {
  const beforeFetch   = global.fetch;
  const beforeAdapter = axios.defaults.adapter;

  const server = mockServer([]);
  expect(global.fetch).not.toBe(beforeFetch);
  expect(axios.defaults.adapter).not.toBe(beforeAdapter);

  server.close();
  expect(global.fetch).toBe(beforeFetch);
  expect(axios.defaults.adapter).toBe(beforeAdapter);
});

test('a route that answers undefined is an empty 200 for RTK Query and axios', async () => {
  const server = mockServer([[/\/ping/, () => undefined]]);
  const api    = { signal: new AbortController().signal, dispatch: () => {}, getState: () => ({}) };

  const result = await fetchBaseQuery()('http://api.test/ping', api, {});
  expect(result.error).toBeUndefined();
  expect(result.data).toBeNull();

  const res = await axios.get('http://api.test/ping');
  expect(res.status).toBe(200);
  expect(res.data).toBeUndefined();

  server.close();
});

test('respond() without a body is an empty 200 for RTK Query', async () => {
  const api    = { signal: new AbortController().signal, dispatch: () => {}, getState: () => ({}) };
  const result = await fetchBaseQuery({ fetchFn: () => respond(200) })('http://api.test/x', api, {});
  expect(result.error).toBeUndefined();
  expect(result.data).toBeNull();
});

describe('mockServer answers', () => {
  test('reply() sets the status; any other value is a 200 body, even with status and body fields', async () => {
    const payload = { status: 'published', body: 'text' };
    const server  = mockServer([
      [/\/post/, payload],
      [/\/later/, () => Promise.resolve(payload)],
      [/\/down/, reply(503, { error: 'down' })],
      [/\/gone/, () => reply(410, {})]
    ]);

    const get = async url => {
      const res = await fetch(`http://api.test${url}`);
      return [res.status, JSON.parse(await res.text())];
    };

    expect(await get('/post')).toEqual([200, payload]);
    expect(await get('/later')).toEqual([200, payload]);
    expect(await get('/down')).toEqual([503, { error: 'down' }]);
    expect(await get('/gone')).toEqual([410, {}]);
    server.close();
  });
});

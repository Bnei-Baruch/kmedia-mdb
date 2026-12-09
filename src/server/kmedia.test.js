import { afterEach, describe, expect, it, vi } from 'vitest';

import { kmediaContainer, kmediaSearch } from '../../server/kmedia.js';
import { mockServer } from '../testing/server';

// Old kmedia links redirect to the new pages (server/kmedia.js).
const run = async (handler, req) => {
  const res  = { redirect: vi.fn() };
  const next = vi.fn();
  await handler({ params: {}, query: {}, originalUrl: '', ...req }, res, next);
  return { res, next };
};

let server;
afterEach(() => server?.close());

describe('kmedia redirects', () => {
  vi.spyOn(console, 'log').mockImplementation(() => {});

  it('an unknown kmedia id goes home', async () => {
    server = mockServer([[/content_units\?kmedia_id=123$/, { total: 0, content_units: [] }]]);

    const { res, next } = await run(kmediaContainer, { params: { cnID: '123', lang: 'en' } });

    expect(next).not.toHaveBeenCalled();
    expect(res.redirect).toHaveBeenCalledWith(301, expect.stringMatching(/en\/$/));
  });

  it('a free text search goes to search with the query', async () => {
    const { res } = await run(kmediaSearch, { query: { search: { query_string: 'a b' } } });

    expect(res.redirect).toHaveBeenCalledWith(301, expect.stringMatching(/search\?q=a%20b$/));
  });
});

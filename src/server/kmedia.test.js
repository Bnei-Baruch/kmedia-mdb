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

  it('a unit by its kmedia id goes to the unit page', async () => {
    server = mockServer([[/content_units\?kmedia_id=123$/, { total: 1, content_units: [{ id: 'u1', content_type: 'LESSON_PART' }] }]]);

    const { res, next } = await run(kmediaContainer, { params: { cnID: '123', lang: 'en' } });

    expect(next).not.toHaveBeenCalled();
    expect(res.redirect).toHaveBeenCalledWith(301, expect.stringMatching(/en\/lessons\/cu\/u1$/));
  });

  it('a catalog goes to the collection page', async () => {
    server = mockServer([[/collections\?kmedia_id=7$/, { total: 1, collections: [{ id: 'c1', content_type: 'DAILY_LESSON' }] }]]);

    const { res, next } = await run(kmediaSearch, { params: { lang: 'en' }, query: { search: { catalog_ids: '7' } } });

    expect(next).not.toHaveBeenCalled();
    expect(res.redirect).toHaveBeenCalledWith(301, expect.stringMatching(/en\/lessons\/daily\/c\/c1\?ap=0$/));
  });

  it('without a language the path has no leading slash', async () => {
    server = mockServer([[/content_units\?kmedia_id=123$/, { total: 1, content_units: [{ id: 'u1', content_type: 'LESSON_PART' }] }]]);

    const { res, next } = await run(kmediaContainer, { params: { cnID: '123' } });

    expect(next).not.toHaveBeenCalled();
    // BASE_URL comes from the environment and may end with '/' or be unset: check only that no '//' appears before the path.
    expect(res.redirect).toHaveBeenCalledWith(301, expect.stringMatching(/lessons\/cu\/u1$/));
    expect(res.redirect).not.toHaveBeenCalledWith(301, expect.stringMatching(/\/\/lessons/));
  });
});

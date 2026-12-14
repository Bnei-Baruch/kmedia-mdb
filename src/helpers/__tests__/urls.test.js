import { describe, expect, it } from 'vitest';

import { imaginary, makeParams } from '../urls';

describe('makeParams', () => {
  it('leaves out undefined and null, repeats a key for an array', () => {
    expect(makeParams({ a: 1, b: undefined, c: null, id: ['x', 'y'], q: 'a b' }))
      .toBe('a=1&id=x&id=y&q=a%20b');
  });

  it('leaves out an empty array', () => {
    expect(makeParams({ id: [], page: 2 })).toBe('page=2');
  });

  it('leaves out undefined and null inside an array', () => {
    expect(makeParams({ id: [undefined, 'x', null], page: 1 })).toBe('id=x&page=1');
    expect(makeParams({ id: [undefined] })).toBe('');
  });

  it('keeps false, 0 and empty strings', () => {
    expect(makeParams({ a: false, b: 0, c: '', d: [0, false, ''] })).toBe('a=false&b=0&c=&d=0&d=false&d=');
  });
});

describe('imaginary', () => {
  it('keeps a full url', () => {
    expect(imaginary('thumbnail', { url: 'https://cdn.test/a.jpg', width: 100 }))
      .toBe('http://imaginary.test/thumbnail?url=https%3A%2F%2Fcdn.test%2Fa.jpg&width=100');
  });

  it('reads a path from the internal host, without changing the params given', () => {
    const params = { url: '/a.jpg', width: 100 };
    expect(imaginary('thumbnail', params))
      .toBe('http://imaginary.test/thumbnail?url=http%3A%2F%2Flocalhost%2Fa.jpg&width=100');
    expect(params.url).toBe('/a.jpg');
  });
});

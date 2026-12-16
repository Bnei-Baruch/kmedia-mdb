import { getUILangFromPath, prefixWithLanguage, splitPathByLanguage } from './url';

describe('splitPathByLanguage', () => {
  test.each([
    ['/en', { language: 'en', path: '/' }],
    ['/en/', { language: 'en', path: '/' }],
    ['en/lessons', { language: 'en', path: '/lessons' }],
    ['/en/lessons/cu/u1?ap=1', { language: 'en', path: '/lessons/cu/u1?ap=1' }],
    ['/en?authorised=true', { language: 'en', path: '/?authorised=true' }],
    ['/en#top', { language: 'en', path: '/#top' }],
    ['/ru?next=/he/lessons', { language: 'ru', path: '/?next=/he/lessons' }],
    ['/lessons?lang=/en', { path: '/lessons?lang=/en' }],
    ['/en//lessons', { language: 'en', path: '/lessons' }],
    ['/', { path: '/' }]
  ])('%s', (path, expected) => {
    expect(splitPathByLanguage(path)).toEqual(expected);
  });
});

describe('getUILangFromPath', () => {
  test('back from login to the home page: its language is found, no redirect', () => {
    expect(getUILangFromPath('/en?authorised=true', {}, 'Chrome')).toEqual({ language: 'en', redirect: false });
  });

  test('no language in the path: redirects, by the cookie', () => {
    expect(getUILangFromPath('/?authorised=true', { cookie: 'archive_UIlang=ru' }, 'Chrome'))
      .toEqual({ language: 'ru', redirect: true });
  });
});

test('prefixWithLanguage replaces the language of a home page link with a query', () => {
  expect(prefixWithLanguage('/en?a=b', { pathname: '/en' }, 'he')).toBe('/he/?a=b');
});

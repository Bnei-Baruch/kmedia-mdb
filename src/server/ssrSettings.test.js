import { ssrSettings } from '../../server/ssrSettings';
import { COOKIE_CONTENT_LANGS, COOKIE_LOGGED_IN, COOKIE_SHOW_ALL_CONTENT, COOKIE_UI_LANG } from '../helpers/consts';
import settingsReducer, { actions } from '../redux/modules/settings';
import { settingsGetContentLanguagesSelector, settingsGetUILangSelector } from '../redux/selectors';

// The languages the page's queries use: the server store's settings after the
// renderer's dispatches, read with the selectors the components use.
const effective = (uiLang, cookies) => {
  const { settings, cookieUILang, cookieContentLanguages } = ssrSettings(uiLang, cookies);
  let s = settingsReducer(settings, actions.setUILanguage({ uiLang: cookieUILang }));
  s     = settingsReducer(s, actions.setContentLanguages({ contentLanguages: cookieContentLanguages }));
  const state = { settings: s };
  return { ui: settingsGetUILangSelector(state), content: settingsGetContentLanguagesSelector(state) };
};

describe('ssrSettings', () => {
  // The browser's LanguageRouter clears the URL language when the path matches
  // the UI language; a server that kept it asked for content_languages=en and
  // the browser, right after hydration, for en and he.
  it('uses the cookie content languages when the path language is the cookie UI language', () => {
    const cookies = { [COOKIE_UI_LANG]: 'en', [COOKIE_CONTENT_LANGS]: 'en,he' };
    expect(effective('en', cookies)).toEqual({ ui: 'en', content: ['en', 'he'] });
  });

  it('keeps the path language when it differs from the cookie UI language', () => {
    const cookies = { [COOKIE_UI_LANG]: 'en', [COOKIE_CONTENT_LANGS]: 'en,he' };
    expect(effective('ru', cookies)).toEqual({ ui: 'ru', content: ['ru'] });
  });

  it('without cookies: the path language for both', () => {
    expect(effective('he', {})).toEqual({ ui: 'he', content: ['he'] });
  });

  it('reads "Show all content" from its cookie', () => {
    expect(ssrSettings('en', { [COOKIE_SHOW_ALL_CONTENT]: 'true' }).settings.showAllContent).toBe(true);
  });
});

describe('ssrSettings auth', () => {
  it('guesses logged in from the logged-in cookie; the user stays unknown', () => {
    expect(ssrSettings('en', { [COOKIE_LOGGED_IN]: 'true' }).auth).toEqual({ user: undefined, token: null, likelyLoggedIn: true });
    expect(ssrSettings('en', {}).auth.likelyLoggedIn).toBe(false);
  });
});

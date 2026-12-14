import {
  DEFAULT_CONTENT_LANGUAGE,
  LANG_ENGLISH,
  LANG_HEBREW,
  LANG_RUSSIAN,
  LANG_SPANISH,
  LANG_UKRAINIAN
} from '../../../helpers/consts';
import { getQuery } from '../../../helpers/url';
import { apiParamsFromQuery } from '../../../filters';
import { getPageFromLocation } from '../../Pagination/withPagination';

export const TWITTER_NAMESPACE = 'publications-twitter';
export const BLOG_NAMESPACE    = 'publications-blog';

const TWITTER_BY_LANG = new Map([
  [LANG_HEBREW, 'laitman_co_il'],
  [LANG_UKRAINIAN, 'Michael_Laitman'],
  [LANG_RUSSIAN, 'Michael_Laitman'],
  [LANG_SPANISH, 'laitman_es'],
  [LANG_ENGLISH, 'laitman']
]);

const BLOG_BY_LANG = new Map([
  [LANG_HEBREW, 'laitman-co-il'],
  [LANG_UKRAINIAN, 'laitman-ru'],
  [LANG_RUSSIAN, 'laitman-ru'],
  [LANG_SPANISH, 'laitman-es'],
  [LANG_ENGLISH, 'laitman-com']
]);

// All the content languages' accounts; the default language's when none has one.
const allAccounts = (byLang, contentLanguages) => {
  const accounts = [...new Set(contentLanguages.map(l => byLang.get(l)).filter(Boolean))];
  return accounts.length ? accounts : [byLang.get(DEFAULT_CONTENT_LANGUAGE)];
};

// The first content language with an account (home shows one feed).
const firstAccount = (byLang, contentLanguages) =>
  byLang.get(contentLanguages.find(l => byLang.has(l)) || DEFAULT_CONTENT_LANGUAGE);

/*
 * publicationsApi list args. The twitter and blog tabs take the page and the
 * filters from the url (the filters listener keeps them there), so the SSR loader
 * and the tab build the same args and the tab reuses the server's result.
 */
const tabArgs = location => ({
  pageNo      : getPageFromLocation(location),
  filterParams: apiParamsFromQuery(getQuery(location))
});

export const twitterTabArgs = ({ location, pageSize, uiLanguage, contentLanguages }) => ({
  ...tabArgs(location),
  pageSize,
  username: allAccounts(TWITTER_BY_LANG, contentLanguages),
  uiLanguage,
  contentLanguages
});

export const blogTabArgs = ({ location, pageSize, uiLanguage, contentLanguages }) => ({
  ...tabArgs(location),
  pageSize,
  blog: allAccounts(BLOG_BY_LANG, contentLanguages),
  uiLanguage,
  contentLanguages
});

const HOME_FEED_SIZE = 4;

export const homeTweetsArgs = ({ uiLanguage, contentLanguages }) => ({
  pageSize: HOME_FEED_SIZE,
  username: firstAccount(TWITTER_BY_LANG, contentLanguages),
  uiLanguage,
  contentLanguages
});

export const homeBlogArgs = ({ uiLanguage, contentLanguages }) => ({
  pageSize: HOME_FEED_SIZE,
  blog    : firstAccount(BLOG_BY_LANG, contentLanguages),
  uiLanguage,
  contentLanguages
});

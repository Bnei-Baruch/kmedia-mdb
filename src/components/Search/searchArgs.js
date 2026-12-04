import { filtersTransformer } from '../../filters';

export const SEARCH_NAMESPACE = 'search';

/** The filters part of the search query string, e.g. " content_type:LESSON_PART". */
export const filterParamsFromUrl = urlQuery => {
  const filters  = Object.entries(filtersTransformer.fromQueryParams(urlQuery)).map(([name, values]) => ({ name, values }));
  const keyValue = Object.entries(filtersTransformer.toApiParams(filters)).map(([k, v]) => `${k}:${v}`).join(' ');
  return keyValue ? ` ${keyValue}` : '';
};

/**
 * searchApi.search args from the url (q, page, sort_by, deb and the filters,
 * which the filters saga keeps in the url) and the languages.
 * The SSR loader and the results page both use it, so the page reuses the
 * server's result. null when there is nothing to search for.
 */
export const searchArgsFromUrl = (urlQuery, { uiLanguage, contentLanguages, pageSize = 20 }) => {
  const { q: query = '', page = '1', sort_by: sortBy = 'relevance', deb = false } = urlQuery;

  const text = `${query}`.trim();
  const q    = text ? `${text}${filterParamsFromUrl(urlQuery)}` : filterParamsFromUrl(urlQuery);
  if (!q) {
    return null;
  }

  return {
    q,
    sortBy,
    uiLanguage,
    contentLanguages,
    deb,
    pageNo: parseInt(page, 10) || 1,
    pageSize
  };
};

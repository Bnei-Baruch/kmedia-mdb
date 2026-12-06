import filtersTransformer from './transformer';

export { filtersTransformer };

/** The filters in a url query (the filters listener keeps them there): [{ name, values }]. */
export const filtersFromQuery = urlQuery => Object.entries(filtersTransformer.fromQueryParams(urlQuery))
  .map(([name, values]) => ({ name, values }));

/** Api params of the filters in a url query. */
export const apiParamsFromQuery = urlQuery => filtersTransformer.toApiParams(filtersFromQuery(urlQuery));

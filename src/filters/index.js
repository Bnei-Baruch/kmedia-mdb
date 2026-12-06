import filtersTransformer from './transformer';

export { filtersTransformer };

/** Api params of the filters in a url query (the filters saga keeps them there). */
export const apiParamsFromQuery = urlQuery => filtersTransformer.toApiParams(
  Object.entries(filtersTransformer.fromQueryParams(urlQuery)).map(([name, values]) => ({ name, values }))
);

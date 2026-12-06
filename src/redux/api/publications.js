import { backendApi } from './backendApi';
import { Requests } from '../../helpers/Api';
import { langParams } from './helpers';
import { HOME_REFRESH_MS } from './home';

// Home shows tweets and posts too; kept as long as the home feed, so coming
// back to it within that time needs no request.
const FEED_CACHE_SECONDS = HOME_REFRESH_MS / 1000;

const listParams = ({ pageNo = 1, pageSize, filterParams = {}, uiLanguage, contentLanguages, ...rest }) => Requests.makeParams({
  page_no  : pageNo,
  page_size: pageSize,
  ...rest,
  ...filterParams,
  ...langParams({ uiLanguage, contentLanguages })
});

export const publicationsApi = backendApi.injectEndpoints({
  endpoints: builder => ({
    /**
     * Tweets by username (the twitter tab, home) or by id (search hits).
     * Returns { tweets, total }.
     */
    tweets: builder.query({
      keepUnusedDataFor: FEED_CACHE_SECONDS,
      query            : args => `tweets?${listParams(args)}`,
      transformResponse: ({ tweets, total } = {}) => ({ tweets: tweets || [], total: total || 0 })
    }),

    /** Blog posts of the given blogs. Returns { posts, total }. */
    blogList: builder.query({
      keepUnusedDataFor: FEED_CACHE_SECONDS,
      query            : args => `posts?${listParams(args)}`,
      transformResponse: ({ posts, total } = {}) => ({ posts: posts || [], total: total || 0 })
    }),

    blogPost: builder.query({
      query: ({ blog, id }) => `posts/${blog}/${id}`
    })
  })
});

export const {
  useTweetsQuery,
  useBlogListQuery,
  useBlogPostQuery
} = publicationsApi;

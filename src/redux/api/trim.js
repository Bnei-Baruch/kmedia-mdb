import { backendApi } from './backendApi';
import { FILE_TRIMMER_API, Requests } from '../../helpers/Api';

export const trimApi = backendApi.injectEndpoints({
  endpoints: builder => ({
    // A mutation, though the trimmer takes GET: every click is a new job and
    // must not be cached or deduped. The trim slice keeps the list of results.
    trim: builder.mutation({
      query: params => `${FILE_TRIMMER_API}?${Requests.makeParams(params)}`
    })
  })
});

export const { useTrimMutation } = trimApi;

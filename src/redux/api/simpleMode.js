import { backendApi } from './backendApi';
import dayjs from '../../helpers/dayjs';
import { makeParams } from '../../helpers/urls';

export const wholeSimpleMode = 'SimpleMode';

// tagTypes in injectEndpoints is ignored; register the tag on the api.
export const simpleModeApi = backendApi.enhanceEndpoints({ addTagTypes: [wholeSimpleMode] }).injectEndpoints({
  endpoints: builder => ({
    simpleMode: builder.query({
      providesTags: [wholeSimpleMode],

      // The day it was today where the list was fetched, on the answer and on a failure alike. The
      // server's copy reaches the browser with the page, so the hydrating render can disable "next"
      // exactly as the server did.
      transformResponse     : data => ({ ...data, fetchedOn: dayjs().format('YYYY-MM-DD') }),
      transformErrorResponse: error => ({ ...error, fetchedOn: dayjs().format('YYYY-MM-DD') }),

      query: ({ date, uiLanguage, contentLanguages }) => {
        const formattedDate = dayjs(date).format('YYYY-MM-DD');

        return `simple?${makeParams({
          start_date       : formattedDate,
          end_date         : formattedDate,
          ui_language      : uiLanguage,
          content_languages: contentLanguages
        })}`;
      }
    })
  })
});

export const { useSimpleModeQuery } = simpleModeApi;

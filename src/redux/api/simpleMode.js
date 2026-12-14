import { backendApi } from './backendApi';
import dayjs from '../../helpers/dayjs';
import { makeParams } from '../../helpers/urls';

export const wholeSimpleMode = 'SimpleMode';

// tagTypes in injectEndpoints is ignored; register the tag on the api.
export const simpleModeApi = backendApi.enhanceEndpoints({ addTagTypes: [wholeSimpleMode] }).injectEndpoints({
  endpoints: builder => ({
    simpleMode: builder.query({
      providesTags: [wholeSimpleMode],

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

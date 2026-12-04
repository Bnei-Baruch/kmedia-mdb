import { backendApi } from './backendApi';
import moment from 'moment/moment';
import { Requests } from '../../helpers/Api';

export const wholeSimpleMode = 'SimpleMode';

// tagTypes in injectEndpoints is ignored; register the tag on the api.
export const simpleModeApi = backendApi.enhanceEndpoints({ addTagTypes: [wholeSimpleMode] }).injectEndpoints({
  endpoints: builder => ({
    simpleMode: builder.query({
      providesTags: [wholeSimpleMode],

      query: ({ date, uiLanguage, contentLanguages }) => {
        const formattedDate = moment(date).format('YYYY-MM-DD');

        return `simple?${Requests.makeParams({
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

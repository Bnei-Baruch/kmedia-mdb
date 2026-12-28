import filtersTransformer from './transformer';
import { apiParamsFromQuery, filtersFromQuery } from './index';
import {
  FN_COLLECTION_MULTI, FN_CONTENT_TYPE, FN_DATE_FILTER, FN_FREE_TEXT, FN_LANGUAGES, FN_LOCATIONS, FN_MEDIA_TYPE,
  FN_ORIGINAL_LANGUAGES, FN_PART_OF_DAY, FN_PERSON, FN_PUBLISHER, FN_SOURCES_MULTI, FN_TOPICS_MULTI
} from '../helpers/consts';

const day = s => new Date(`${s}T00:00:00`);

describe('filtersTransformer', () => {
  it('url keys of the filters on the pages', () => {
    const keys = Object.fromEntries([
      FN_COLLECTION_MULTI, FN_CONTENT_TYPE, FN_DATE_FILTER, FN_FREE_TEXT, FN_LANGUAGES, FN_LOCATIONS, FN_MEDIA_TYPE,
      FN_ORIGINAL_LANGUAGES, FN_PART_OF_DAY, FN_PERSON, FN_PUBLISHER, FN_SOURCES_MULTI, FN_TOPICS_MULTI
    ].map(name => [name, filtersTransformer.definitionsByName[name].queryKey]));
    expect(keys).toEqual({
      [FN_COLLECTION_MULTI]  : 'collection',
      [FN_CONTENT_TYPE]      : 'content_type',
      [FN_DATE_FILTER]       : 'dates',
      [FN_FREE_TEXT]         : 'name',
      [FN_LANGUAGES]         : 'media-language',
      [FN_LOCATIONS]         : 'location',
      [FN_MEDIA_TYPE]        : 'media_type',
      [FN_ORIGINAL_LANGUAGES]: 'original-language',
      [FN_PART_OF_DAY]       : 'day_part',
      [FN_PERSON]            : 'person',
      [FN_PUBLISHER]         : 'publisher',
      [FN_SOURCES_MULTI]     : 'sources',
      [FN_TOPICS_MULTI]      : 'topics',
    });
  });

  it('url keys shared by an old and a new filter read as the new one', () => {
    expect(filtersTransformer.queryKeyToName.collection).toBe(FN_COLLECTION_MULTI);
    expect(filtersTransformer.queryKeyToName['media-language']).toBe(FN_LANGUAGES);
  });

  it('filters to url query and back', () => {
    const filters = [
      { name: FN_TOPICS_MULTI, values: ['t1', 't2'] },
      { name: FN_DATE_FILTER, values: [{ from: day('2026-03-01'), to: day('2026-03-10') }] },
      { name: FN_CONTENT_TYPE, values: 'LECTURE' },
    ];
    const query = filtersTransformer.toQueryParams(filters);
    expect(query).toEqual({ topics: ['t1', 't2'], dates: ['2026-03-01_2026-03-10'], content_type: ['LECTURE'] });

    expect(filtersTransformer.fromQueryParams(query)).toEqual({
      [FN_TOPICS_MULTI]: ['t1', 't2'],
      [FN_DATE_FILTER] : [{ from: day('2026-03-01'), to: day('2026-03-10') }],
      [FN_CONTENT_TYPE]: ['LECTURE'],
    });
  });

  it('leaves out empty values, unknown url keys and filters left empty', () => {
    expect(filtersTransformer.toQueryParams([{ name: FN_TOPICS_MULTI, values: ['t1', '', null] }])).toEqual({ topics: ['t1'] });
    expect(filtersTransformer.toQueryParams([{ name: FN_TOPICS_MULTI }])).toEqual({ topics: [] });
    expect(filtersTransformer.fromQueryParams({ page: '2', topics: '', 'media-language': 'he' })).toEqual({ [FN_LANGUAGES]: ['he'] });
    expect(filtersTransformer.fromQueryParams({ dates: 'abc', 'media-language': 'he' })).toEqual({ [FN_LANGUAGES]: ['he'] });
  });

  it('filters to api params: values of one key gathered, empty filters left out', () => {
    expect(filtersTransformer.toApiParams([
      { name: FN_LANGUAGES, values: ['he', 'ru'] },
      { name: FN_TOPICS_MULTI, values: ['t1'] },
      { name: FN_LOCATIONS, values: [] },
      { name: FN_FREE_TEXT, values: 'baal' },
    ])).toEqual({ media_language: [['he'], ['ru']], tag: ['t1'], q: ['baal'] });
  });

  it('tag labels go through the definition; an unknown filter shows the value', () => {
    expect(filtersTransformer.valueToTagLabel(FN_MEDIA_TYPE, 'video')).toBe('video');
    expect(filtersTransformer.valueToTagLabel('no-such-filter', 'x')).toBe('x');
  });

  it('filtersFromQuery and apiParamsFromQuery read a url query', () => {
    const query = { sources: ['s1'], person: 'p1', page: '3' };
    expect(filtersFromQuery(query)).toEqual([{ name: FN_SOURCES_MULTI, values: ['s1'] }, { name: FN_PERSON, values: ['p1'] }]);
    expect(apiParamsFromQuery(query)).toEqual({ author: ['s1'], person: ['p1'] });
  });
});

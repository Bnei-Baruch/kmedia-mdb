// Small, realistic backend payloads for page tests.
import { CT_CONGRESS, CT_DAILY_LESSON, CT_HOLIDAY, CT_LESSON_PART, CT_SONGS, CT_LESSONS_SERIES } from '../helpers/consts';

export const unit = (id, extra = {}) => ({
  id,
  name        : `Unit ${id}`,
  content_type: CT_LESSON_PART,
  film_date   : '2026-03-01',
  duration    : 3600,
  ...extra
});

export const collection = (id, extra = {}) => ({
  id,
  name        : `Collection ${id}`,
  content_type: CT_DAILY_LESSON,
  film_date   : '2026-03-01',
  start_date  : '2026-03-01',
  end_date    : '2026-03-01',
  ...extra
});

export const homeResponse = () => ({
  latest_daily_lesson: collection('lesson1', {
    name         : 'Morning lesson',
    content_units: [unit('lp1', { name: 'Lesson part one' })]
  }),
  latest_units       : [unit('u1', { name: 'Latest unit title' })],
  latest_cos         : [collection('co1', { name: 'Latest collection title', content_type: CT_CONGRESS })],
  promoted           : []
});

export const blogPosts = () => ({
  total: 1,
  posts: [{ blog: 'laitman-com', wp_id: 7, title: 'A blog post title', content: '<p>Post body</p>', url: 'http://blog/7', created_at: '2026-03-01T00:00:00Z' }]
});

export const tweets = () => ({
  total : 1,
  tweets: [{ twitter_id: 't1', username: 'laitman', full_text: 'A tweet text', created_at: '2026-03-01T00:00:00Z', raw: { entities: {}, extended_entities: {}, user: { screen_name: 'laitman' } } }]
});

export const banners = () => ([
  { id: 'b1', meta: { header: 'Banner header', 'sub-header': 'Banner sub', link: 'http://external/link', image: 'banner.jpg' } }
]);

export const eventsResponse = () => ({
  total      : 3,
  collections: [
    collection('cong1', { content_type: CT_CONGRESS, country: 'Israel', city: 'Tel Aviv', name: 'Israel Congress' }),
    collection('cong2', { content_type: CT_CONGRESS, country: 'Spain', city: 'Madrid', name: 'Spain Congress' }),
    collection('hol1', { content_type: CT_HOLIDAY, holiday_id: 'h-pesach', name: 'Pesach' })
  ]
});

export const musicResponse = () => ({
  total      : 2,
  collections: [
    collection('song1', { content_type: CT_SONGS, name: 'First song collection', content_units: [unit('s1u1')] }),
    collection('song2', { content_type: CT_SONGS, name: 'Second song collection', content_units: [unit('s2u1')] })
  ]
});

// Requested with with_units=true, so each series carries its units.
export const seriesResponse = () => ({
  total      : 1,
  collections: [collection('ser1', { content_type: CT_LESSONS_SERIES, name: 'A lesson series', source_id: 'src1', tag_id: ['tag1'], content_units: [unit('sp1'), unit('sp2')] })]
});

// The sources reducer regroups these Rabash articles by id (sources.js groupRabash).
const RABASH_GROUPED = [
  'IHYcOU8k', 'he3tEpLu', 'M53FJnYF', 'jXgT6Pa1', 'gzm3fAe8', 'L1OKGSxg',
  'O9a0iCL0', 'QpKRILZk', 'RVlfRn0W', '9nU3N2k2', 'rlfCtHnc', 'uJ34bVH5',
  'tuNiurqI', 'mVQJIMlj', 'VLuOsaN3', '0G3JOBRv', 'UAiHPiou', 'y5BKi0y2',
  'r0GUBxQQ', 'jmrf8Gud', 'HotkF4i5', 'aeUpX57j', 'oR4gtgR7', 'WhVeEvxC'
];

// The sources reducer expects the Rabash subtree (articles + letters) to exist.
export const sources = () => ([
  {
    id      : 'rb',
    name    : 'Rabash',
    type    : 'COLLECTION',
    children: [
      { id: 'rQ6sIUZK', name: 'Articles', type: 'COLLECTION', children: RABASH_GROUPED.map(id => ({ id, name: `Article ${id}`, type: 'ARTICLE' })) },
      { id: 'b8SHlrfH', name: 'Letters', type: 'COLLECTION', children: [] }
    ]
  }
]);

// sqdata as the backend sends it: the sources reducer needs Rabash's
// articles and letters, where its "group articles" come from.
export const sqdata = (persons = [], groupIds = []) => ({
  sources   : [{
    id      : 'rb',
    name    : 'Rabash',
    children: [
      { id: 'rQ6sIUZK', name: 'Articles', children: groupIds.map(id => ({ id, name: id })) },
      { id: 'b8SHlrfH', name: 'Letters', children: [] }
    ]
  }],
  tags      : [],
  publishers: [],
  persons
});

import { renderPage } from '../../testing/renderPage';
import * as defs from './index';
import { actions as tagsActions } from '../../redux/modules/tags';
import { actions as publicationsActions } from '../../redux/modules/publications';
import { actions as mdbActions } from '../../redux/modules/mdb';

const t   = (key, opts) => opts?.defaultValue ? `${key}|${opts.defaultValue}` : `t:${key}`;
const day = s => new Date(`${s}T00:00:00`);

const storeWith = () => {
  const { store } = renderPage(<div />, {
    preloadedState: {
      sources: { byId: { bs: { id: 'bs', name: 'Baal HaSulam' }, shamati: { id: 'shamati', name: 'Shamati' } }, loaded: true, roots: [], uiLang: 'en' },
    }
  });
  store.dispatch(tagsActions.receiveTags([{ id: 'study', label: 'Study', children: [{ id: 'kab', label: 'Kabbalah', parent_id: 'study' }] }]));
  store.dispatch(publicationsActions.receivePublishers([{ id: 'pub1', name: 'Kabbalah Laaam' }]));
  store.dispatch(mdbActions.receiveCollections([{ id: 'c1', name: 'Arava 2026', content_type: 'CONGRESS' }]));
  return store;
};

describe('filter definitions', () => {
  let store;
  beforeEach(() => {
    store = storeWith();
  });

  it('date: url, api and label', () => {
    const d     = defs.dateFilterDefinition;
    const range = { from: day('2026-03-01'), to: day('2026-03-10') };
    expect(d.valueToQuery(range)).toBe('2026-03-01_2026-03-10');
    expect(d.valueToQuery(null)).toBeNull();
    expect(d.queryToValue('2026-03-01_2026-03-10')).toEqual(range);
    // broken or reversed ranges from a link are left out
    for (const q of ['abc', '2026-03-01', '2026-03-01_', '2026-13-01_2026-03-10', '2026-03-01_2026-02-30', '1.3.2026_10.3.2026', '2026-03-10_2026-03-01']) {
      expect(d.queryToValue(q)).toBeNull();
    }
    expect(d.valueToApiParam(range)).toEqual({ start_date: '2026-03-01', end_date: '2026-03-10' });
    expect(d.valueToTagLabel(range)).toBe('1 Mar 2026 - 10 Mar 2026');
    expect(d.valueToTagLabel({ from: day('2026-03-01'), to: day('2026-03-01') })).toBe('1 Mar 2026');
    expect(d.valueToTagLabel(null)).toBe('');
  });

  it('locations: api and label (city first, translated)', () => {
    const d = defs.locationsFilterDefinition;
    expect(d.valueToApiParam('Madrid')).toEqual({ location: ['Madrid'] });
    expect(d.valueToTagLabel(['Spain', 'Tel Aviv'], {}, store, t)).toBe('locations.tel-aviv|Tel Aviv, locations.spain|Spain');
    expect(d.valueToTagLabel('Spain', {}, store, t)).toBe('');
  });

  it('sources and topics, one value: a path in the url, the last one asked', () => {
    const s = defs.sourcesFilterDefinition;
    expect(s.valueToQuery(['bs', 'shamati'])).toBe('bs_shamati');
    expect(s.queryToValue('bs_shamati')).toEqual(['bs', 'shamati']);
    expect(s.valueToApiParam(['bs'])).toEqual({ author: 'bs' });
    expect(s.valueToApiParam(['bs', 'shamati'])).toEqual({ source: 'shamati' });
    expect(s.valueToTagLabel(['bs', 'shamati'], {}, store)).toBe(
      '<span class="filter__breadcrumb" title="Baal HaSulam">&hellip;</span><span class="filter__separator"> / </span><span class="filter__breadcrumb" title="Shamati">Shamati</span>');
    expect(s.valueToTagLabel(['bs', 'missing'], {}, store)).toBe('');
    expect(s.valueToTagLabel(null, {}, store)).toBe('');

    const tp = defs.topicsFilterDefinition;
    expect(tp.valueToQuery(['study', 'kab'])).toBe('study_kab');
    expect(tp.queryToValue('study_kab')).toEqual(['study', 'kab']);
    expect(tp.valueToApiParam(['study', 'kab'])).toEqual({ tag: 'kab' });
    expect(tp.valueToTagLabel(['study', 'kab'], {}, store)).toMatch(/title="Kabbalah">Kabbalah<\/span>$/);
    expect(tp.valueToTagLabel(['missing'], {}, store)).toBe('');
    expect(tp.valueToTagLabel(null, {}, store)).toBe('');
  });

  it('sources and topics, several values', () => {
    const s = defs.sourcesFilterMultiDefinition;
    expect(s.valueToQuery(['bs'])).toEqual(['bs']);
    expect(s.queryToValue(['bs'])).toEqual(['bs']);
    // author ids are short, source ids are 8 characters
    expect(s.valueToApiParam('bs')).toEqual({ author: 'bs' });
    expect(s.valueToApiParam('shamati1')).toEqual({ source: 'shamati1' });
    expect(s.valueToTagLabel(['bs', 'shamati'], {}, store)).toBe('Baal HaSulam<span class="filter__separator"> , </span>Shamati');
    expect(s.valueToTagLabel(['missing'], {}, store)).toBe('');
    expect(s.valueToTagLabel(null, {}, store)).toBe('');

    const tp = defs.topicsFilterMultiDefinition;
    expect(tp.valueToQuery(['kab'])).toEqual(['kab']);
    expect(tp.queryToValue(['kab'])).toEqual(['kab']);
    expect(tp.valueToApiParam('kab')).toEqual({ tag: 'kab' });
    expect(tp.valueToTagLabel(['study', 'kab'], {}, store)).toBe('Study<span class="filter__separator"> / </span>Kabbalah');
    expect(tp.valueToTagLabel(['missing'], {}, store)).toBe('');
    expect(tp.valueToTagLabel(null, {}, store)).toBe('');
  });

  it('collections: label from the store, or the id', () => {
    for (const d of [defs.collectionsFilterDefinition, defs.collectionsFilterMultiDefinition]) {
      expect(d.valueToTagLabel('c1', {}, store)).toBe('<span class="filter__breadcrumb">Arava 2026</span>');
      expect(d.valueToTagLabel('zz', {}, store)).toBe('zz');
      expect(d.valueToTagLabel(null, {}, store)).toBe('');
    }
    expect(defs.collectionsFilterDefinition.valueToQuery(['c1', 'c2'])).toBe('c1|c2');
    expect(defs.collectionsFilterDefinition.queryToValue('c1|c2')).toEqual(['c1', 'c2']);
    expect(defs.collectionsFilterDefinition.valueToApiParam(['c1', 'c2'])).toEqual({ collection: 'c1' });
    expect(defs.collectionsFilterMultiDefinition.valueToQuery('c1')).toBe('c1');
    expect(defs.collectionsFilterMultiDefinition.queryToValue('c1')).toBe('c1');
    expect(defs.collectionsFilterMultiDefinition.valueToApiParam('c1')).toEqual({ collection: 'c1' });
  });

  it('programs: genre, or genre and program', () => {
    const d = defs.programsFilterDefinition;
    expect(d.valueToQuery(['g', 'c1'])).toBe('g_c1');
    expect(d.queryToValue('g_c1')).toEqual(['g', 'c1']);
    expect(d.valueToApiParam(['g'])).toEqual({ genre: 'g' });
    expect(d.valueToApiParam(['g', 'c1'])).toEqual({ genre: 'g', program: 'c1' });
    expect(d.valueToTagLabel(['g', 'c1'], {}, store, t)).toBe('Arava 2026');
    expect(d.valueToTagLabel(['g', 'zz'], {}, store, t)).toBe('zz');
    expect(d.valueToTagLabel(['g'], {}, store, t)).toBe('t:programs.genres.g');
    expect(d.valueToTagLabel([], {}, store, t)).toBe('');
    expect(d.valueToTagLabel(null, {}, store, t)).toBe('');
  });

  it('holidays: label from the tags, or the id', () => {
    const d = defs.holidaysFilterDefinition;
    expect(d.valueToQuery(['a', 'b'])).toBe('a|b');
    expect(d.queryToValue('a|b')).toEqual(['a', 'b']);
    expect(d.valueToTagLabel(['kab'], {}, store)).toBe('Kabbalah');
    expect(d.valueToTagLabel(['zz'], {}, store)).toBe('zz');
    expect(d.valueToTagLabel(null, {}, store)).toBe('');
  });

  it('publisher: label from the store', () => {
    const d = defs.publishersFilterDefinition;
    expect(d.valueToApiParam('pub1')).toEqual({ publisher: 'pub1' });
    expect(d.valueToTagLabel('pub1', {}, store)).toBe('Kabbalah Laaam');
    expect(d.valueToTagLabel('zz', {}, store)).toBe('');
    expect(d.valueToTagLabel(null, {}, store)).toBe('');
  });

  it('years', () => {
    const d = defs.yearsFilterDefinition;
    expect(d.queryToValue('2020')).toBe(2020);
    expect(d.valueToApiParam(2020)).toEqual({ year: 2020 });
    expect(d.valueToTagLabel(2020)).toBe('2020');
  });

  it('languages: api params and translated labels', () => {
    expect(defs.languageFilterDefinition.valueToApiParam('he')).toEqual({ media_language: ['he'] });
    expect(defs.languageFilterMulti.valueToApiParam('he')).toEqual({ media_language: ['he'] });
    expect(defs.originalLanguageFilter.valueToApiParam('he')).toEqual({ original_language: ['he'] });
    for (const d of [defs.languageFilterDefinition, defs.languageFilterMulti, defs.originalLanguageFilter]) {
      expect(d.valueToTagLabel('he', {}, store, t)).toBe('t:he');
      expect(d.valueToTagLabel('', {}, store, t)).toBe('');
    }
  });

  it('content type, media type, person, name, part of day', () => {
    expect(defs.contentTypeFilter.valueToQuery('LECTURE')).toBe('LECTURE');
    expect(defs.contentTypeFilter.queryToValue('LECTURE')).toBe('LECTURE');
    expect(defs.contentTypeFilter.valueToApiParam('LECTURE')).toEqual({ content_type: 'LECTURE' });
    expect(defs.contentTypeFilter.valueToTagLabel('LECTURE')).toBe('LECTURE');
    expect(defs.contentTypeFilter.valueToTagLabel('')).toBe('');

    expect(defs.mediaTypeFilter.valueToQuery('video')).toBe('video');
    expect(defs.mediaTypeFilter.queryToValue('video')).toBe('video');
    expect(defs.mediaTypeFilter.valueToApiParam('video')).toEqual({ media_type: 'video' });
    expect(defs.mediaTypeFilter.valueToTagLabel('video')).toBe('video');
    expect(defs.mediaTypeFilter.valueToTagLabel('')).toBe('');

    expect(defs.personsFilter.valueToQuery('p1')).toBe('p1');
    expect(defs.personsFilter.queryToValue('p1')).toBe('p1');
    expect(defs.personsFilter.valueToApiParam('p1')).toEqual({ person: 'p1' });
    expect(defs.personsFilter.valueToTagLabel('p1')).toBe('');

    expect(defs.cuNameFilter.valueToApiParam('baal')).toEqual({ q: 'baal' });
    expect(defs.dayPartFilter.valueToApiParam('morning')).toEqual({ day_part: 'morning' });
  });
});

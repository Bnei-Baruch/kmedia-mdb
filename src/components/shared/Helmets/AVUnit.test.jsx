import { waitFor } from '@testing-library/react';

import { renderPage } from '../../../testing/renderPage';
import { AVUnitWithDep, unitTitle } from './AVUnit';

const t = (key, { defaultValue } = {}) => (key === 'constants.content-types.LESSON_PART' ? 'Lesson' : defaultValue ?? key);

const video = { id: 'f1', type: 'video', language: 'he', mimetype: 'video/mp4', duration: 60, name: 'f1.mp4' };
// A raw archive tape: no name in this language, no collection, no translation for its content type.
const tape  = { id: 'v2LX1Ol3', content_type: 'TAPE', film_date: '2026-10-15', original_language: 'he', files: [video] };

const mediaSchema = () => [...document.head.querySelectorAll('script[type="application/ld+json"]')]
  .map(s => JSON.parse(s.textContent)).find(d => /VideoObject|AudioObject/.test(d['@type']));

describe('AVUnit head', () => {
  afterEach(() => { document.head.innerHTML = ''; document.title = ''; });

  it('titles a nameless unit by collection or content type and date', () => {
    expect(unitTitle(tape, t)).toBe('October 15, 2026');
    expect(unitTitle({ ...tape, content_type: 'LESSON_PART' }, t)).toBe('Lesson, October 15, 2026');
    expect(unitTitle({ ...tape, collections: { c1: { name: 'Daily Lesson' } } }, t)).toBe('Daily Lesson, October 15, 2026');
    expect(unitTitle({ ...tape, name: '  ' }, t)).toBe('October 15, 2026');
    expect(unitTitle({ ...tape, name: 'Faith Above Reason' }, t)).toBe('Faith Above Reason');
  });

  // Google: "Videos structured data issues — Missing field "name"" (e.g. /cs/lessons/cu/v2LX1Ol3).
  it('leaves out the VideoObject of a unit without a name, but still titles the page', async () => {
    renderPage(<AVUnitWithDep unit={tape} uiLang="en" contentLanguages={['en']} />);
    // (the test i18n mock prints the missing TAPE translation's key; the app has none, so just the date)
    await waitFor(() => expect(document.title).toMatch(/October 15, 2026$/));
    expect(mediaSchema()).toBeUndefined();
  });

  const robots = () => document.head.querySelector('meta[name="robots"]')?.getAttribute('content');

  it('keeps raw archive tapes out of search results', async () => {
    renderPage(<AVUnitWithDep unit={tape} uiLang="en" contentLanguages={['en']} />);
    await waitFor(() => expect(robots()).toBe('noindex'));
  });

  it('describes a named unit as a VideoObject with its name', async () => {
    renderPage(<AVUnitWithDep unit={{ ...tape, name: 'Faith Above Reason' }} uiLang="en" contentLanguages={['en']} />);
    await waitFor(() => expect(mediaSchema()?.name).toBe('Faith Above Reason'));
    expect(mediaSchema()['@type']).toBe('VideoObject');
    expect(document.title).toBe('Faith Above Reason');
  });

  it('leaves other units indexable', async () => {
    renderPage(<AVUnitWithDep unit={{ ...tape, content_type: 'LESSON_PART', name: 'Faith Above Reason' }} uiLang="en" contentLanguages={['en']} />);
    await waitFor(() => expect(document.title).toBe('Faith Above Reason'));
    expect(robots()).toBeUndefined();
  });
});

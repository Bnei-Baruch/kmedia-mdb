import { act, fireEvent, screen, waitFor } from '@testing-library/react';

import LessonDatePicker from './LessonDatePicker';
import { renderPage } from '../../../../testing/renderPage';
import { mockServer } from '../../../../testing/server';
import * as fx from '../../../../testing/fixtures';
import { actions as mdbActions } from '../../../../redux/modules/mdb';
import { actions as playlistActions } from '../../../../redux/modules/playlist';

const lesson = fx.collection('shown', { film_date: '2023-01-03', content_units: [fx.unit('shown-part')] });
// number: the store opens the lowest numbered lesson of the day, and skips ones without it
const picked = fx.collection('picked', { film_date: '2023-01-05', number: 1, content_units: [fx.unit('picked-part')] });

// The player page of the Jan 3, 2023 lesson.
const show = async device => {
  const utils = renderPage(<LessonDatePicker />, { path: '/en/lessons/cu/shown-part', device });
  await act(async () => {
    utils.store.dispatch(mdbActions.receiveCollections([lesson]));
    utils.store.dispatch(playlistActions.buildSuccess({ id: 'shown-part', cuId: 'shown-part', cId: 'shown', items: [{ id: 'shown-part' }] }));
  });
  return utils;
};

const asked = url => [url.match(/start_date=([\d-]+)/)?.[1], url.match(/end_date=([\d-]+)/)?.[1]];

// The pickers give Date objects, so the day depends on the reader's time zone.
describe.each([
  'Pacific/Auckland', 'Asia/Jerusalem', 'UTC', 'America/New_York', 'America/Los_Angeles'
])('LessonDatePicker in %s', timeZone => {
  const originalTZ = process.env.TZ;
  let server;

  beforeEach(() => {
    process.env.TZ = timeZone;
    server         = mockServer([[/collections\?/, { collections: [picked] }]]);
  });
  afterEach(() => {
    server.close();
    if (originalTZ === undefined) delete process.env.TZ;
    else process.env.TZ = originalTZ;
  });

  it('runs in that time zone', () => {
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(timeZone);
  });

  it('desktop: marks the lesson’s day and opens the lesson of the picked day', async () => {
    const { store } = await show({ isMobile: false });

    fireEvent.click(screen.getByRole('button'));
    expect(await screen.findByRole('button', { name: /January 3rd, 2023, selected/ })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /January 5th, 2023/ }));
    await waitFor(() => expect(store.history.location.pathname).toContain('picked'));
    expect(server.calls.map(asked)).toEqual([['2023-01-05', '2023-01-05']]);
  });

  it('mobile: shows the lesson’s day and opens the lesson of the picked day', async () => {
    const { store, container } = await show({ isMobile: true });

    const input = container.querySelector('input[type=date]');
    expect(input).toHaveValue('2023-01-03');

    fireEvent.change(input, { target: { value: '2023-01-05' } });
    await waitFor(() => expect(store.history.location.pathname).toContain('picked'));
    expect(server.calls.map(asked)).toEqual([['2023-01-05', '2023-01-05']]);
  });
});

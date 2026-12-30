import { useEffect, useState } from 'react';
import { act, waitFor } from '@testing-library/react';

import useFilterStats, { selectionSignature } from './useFilterStats';
import { renderPage } from '../../testing/renderPage';
import { mockServer } from '../../testing/server';
import { actions } from '../../redux/modules/filters';
import { FN_DATE_FILTER, FN_LANGUAGES } from '../../helpers/consts';

const NS = 'programs';

// A panel as the pages have it: new params on every render, hydrated once mounted.
const Panel = ({ onRender }) => {
  const [, setTick]  = useState(0);
  const onHydrated   = useFilterStats(NS, { content_type: ['VIDEO_PROGRAM_CHAPTER'], with_media: true });
  useEffect(() => onHydrated(), [onHydrated]);
  onRender?.(() => setTick(x => x + 1));
  return null;
};

const range = (from, to) => ({ from: new Date(from), to: new Date(to) });
const unitStats = calls => calls.filter(u => /stats\/cu_class\?.*with_languages=false/.test(u));

describe('useFilterStats', () => {
  let server;
  beforeEach(() => {
    server = mockServer([[/stats\//, { tags: {}, languages: {} }]]);
  });
  afterEach(() => server.close());

  const setDates = (store, value) => act(() => store.dispatch(actions.setFilterValue(NS, FN_DATE_FILTER, value)));

  it('counts all values once, even when the page renders again', async () => {
    let rerender;
    renderPage(<Panel onRender={r => (rerender = r)} />, { path: '/en/programs' });
    await waitFor(() => expect(unitStats(server.calls)).toHaveLength(1));

    act(() => rerender());
    act(() => rerender());
    await new Promise(r => setTimeout(r, 0));
    expect(unitStats(server.calls)).toHaveLength(1);
    expect(server.calls[0]).toContain('with_media=true');
  });

  it('counts again when a date range is swapped for another', async () => {
    const { store } = renderPage(<Panel />, { path: '/en/programs' });
    await waitFor(() => expect(unitStats(server.calls)).toHaveLength(1));

    setDates(store, range('2026-12-24', '2026-12-30'));
    await waitFor(() => expect(unitStats(server.calls)).toHaveLength(2));
    expect(unitStats(server.calls)[1]).toContain('start_date=2026-12-24');

    // Same number of selected values: the counts were left as they were
    setDates(store, range('2026-12-01', '2026-12-30'));
    await waitFor(() => expect(unitStats(server.calls)).toHaveLength(3));
    expect(unitStats(server.calls)[2]).toContain('start_date=2026-12-01');
  });

  it('counts again when one language is swapped for another', async () => {
    const { store } = renderPage(<Panel />, { path: '/en/programs' });
    await waitFor(() => expect(unitStats(server.calls)).toHaveLength(1));

    act(() => store.dispatch(actions.setFilterValue(NS, FN_LANGUAGES, ['en'])));
    await waitFor(() => expect(unitStats(server.calls)).toHaveLength(2));

    act(() => store.dispatch(actions.setFilterValue(NS, FN_LANGUAGES, ['ru'])));
    await waitFor(() => expect(unitStats(server.calls)).toHaveLength(3));
    expect(unitStats(server.calls)[2]).toContain('language=ru');
  });
});

describe('selectionSignature', () => {
  it('does not depend on the order of the filters', () => {
    const a = { name: 'a', values: ['1'] };
    const b = { name: 'b', values: [{ from: 1 }] };
    expect(selectionSignature([a, b])).toBe(selectionSignature([b, a]));
  });

  it('differs when a value differs', () => {
    expect(selectionSignature([{ name: 'd', values: [{ from: 1 }] }]))
      .not.toBe(selectionSignature([{ name: 'd', values: [{ from: 2 }] }]));
  });
});

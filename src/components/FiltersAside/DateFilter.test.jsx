import { act, fireEvent, screen } from '@testing-library/react';

import DateFilter from './DateFilter';
import { renderPage } from '../../testing/renderPage';
import { FN_DATE_FILTER } from '../../helpers/consts';
import { actions } from '../../redux/modules/filters';

const day = s => new Date(`${s}T12:00:00`);
const ymd = d => d && `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const selected = store => {
  const v = store.getState().filters.lessons?.[FN_DATE_FILTER]?.values?.[0];
  return v ? [ymd(v.from), ymd(v.to)] : v;
};

const box = name => screen.getByRole('checkbox', { name: `filters.date-filter.presets.${name}` });

describe('DateFilter', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(day('2026-03-15'));
  });
  afterEach(() => vi.useRealTimers());

  it('a preset sets its range; unchecking it clears the filter', () => {
    const { store } = renderPage(<DateFilter namespace="lessons" />);

    fireEvent.click(box('LAST_7_DAYS'));
    expect(selected(store)).toEqual(['2026-03-09', '2026-03-15']);
    expect(box('LAST_7_DAYS')).toBeChecked();
    expect(box('TODAY')).not.toBeChecked();

    fireEvent.click(box('LAST_7_DAYS'));
    expect(store.getState().filters.lessons[FN_DATE_FILTER].values).toEqual([]);
    expect(box('LAST_7_DAYS')).not.toBeChecked();
  });

  it('checks the preset of a range set elsewhere (the url, Back)', () => {
    const { store } = renderPage(<DateFilter namespace="lessons" />);
    fireEvent.click(box('TODAY'));
    expect(box('TODAY')).toBeChecked();

    act(() => store.dispatch(actions.setFilterValue('lessons', FN_DATE_FILTER, { from: day('2026-02-14'), to: day('2026-03-15') })));
    expect(box('LAST_30_DAYS')).toBeChecked();
    expect(box('TODAY')).not.toBeChecked();
  });

  it('opens the day and range pickers for a custom range from the url', () => {
    const { store } = renderPage(<DateFilter namespace="lessons" />);
    act(() => store.dispatch(actions.setFilterValue('lessons', FN_DATE_FILTER, { from: day('2026-03-01'), to: day('2026-03-04') })));

    expect(screen.getByText('filters.date-filter.start')).toBeInTheDocument();
    expect(screen.getByText('filters.date-filter.end')).toBeInTheDocument();
    datePresetsUnchecked();

    // the day picker and the range pickers take turns
    fireEvent.click(screen.getByText('filters.date-filter.presets.CUSTOM_DAY'));
    expect(screen.queryByText('filters.date-filter.start')).not.toBeInTheDocument();
  });

  it('a 7-day range that ends before today is a custom range, not “last 7 days”', () => {
    const { store } = renderPage(<DateFilter namespace="lessons" />);
    act(() => store.dispatch(actions.setFilterValue('lessons', FN_DATE_FILTER, { from: day('2026-03-01'), to: day('2026-03-07') })));

    datePresetsUnchecked();
    expect(screen.getByText('filters.date-filter.start')).toBeInTheDocument();
  });

  it('yesterday from the day picker keeps the day picker open', () => {
    const { store } = renderPage(<DateFilter namespace="lessons" />);
    act(() => store.dispatch(actions.setFilterValue('lessons', FN_DATE_FILTER, { from: day('2026-03-14'), to: day('2026-03-14') })));

    datePresetsUnchecked();
    expect(screen.getByRole('textbox')).toBeInTheDocument();
    expect(screen.queryByText('filters.date-filter.start')).not.toBeInTheDocument();
  });

  it('shows counts on search only', () => {
    const byId           = { TODAY: 3, LAST_7_DAYS: 12, LAST_30_DAYS: 40 };
    const preloadedState = { filtersAside: { search: { [FN_DATE_FILTER]: { byId } }, lessons: { [FN_DATE_FILTER]: { byId } } } };

    const search = renderPage(<DateFilter namespace="search" />, { preloadedState });
    expect(['(3)', '(12)', '(40)'].map(n => screen.getByText(n))).toHaveLength(3);
    search.unmount();

    renderPage(<DateFilter namespace="lessons" />, { preloadedState });
    expect(screen.queryByText('(3)')).not.toBeInTheDocument();
  });
});

function datePresetsUnchecked() {
  for (const p of ['TODAY', 'LAST_7_DAYS', 'LAST_30_DAYS']) expect(box(p)).not.toBeChecked();
}

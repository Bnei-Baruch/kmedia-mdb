import {
  CUSTOM_DAY, CUSTOM_RANGE, LAST_30_DAYS, LAST_7_DAYS, TODAY,
  isValidDateRange, presetToRange, rangeToPreset
} from './helper';

const day = s => new Date(`${s}T12:00:00`);
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

describe('date filter helper', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(day('2026-03-15'));
  });
  afterEach(() => vi.useRealTimers());

  it('turns presets into ranges ending today', () => {
    const r = Object.fromEntries(Object.entries(presetToRange).map(([k, f]) => {
      const { from, to } = f();
      return [k, [ymd(from), ymd(to)]];
    }));
    expect(r).toEqual({
      [TODAY]       : ['2026-03-15', '2026-03-15'],
      [LAST_7_DAYS] : ['2026-03-09', '2026-03-15'],
      [LAST_30_DAYS]: ['2026-02-14', '2026-03-15'],
    });
  });

  it('names a range by its preset', () => {
    expect(rangeToPreset(day('2026-03-15'), day('2026-03-15'))).toBe(TODAY);
    expect(rangeToPreset(day('2026-03-09'), day('2026-03-15'))).toBe(LAST_7_DAYS);
    expect(rangeToPreset(day('2026-02-14'), day('2026-03-15'))).toBe(LAST_30_DAYS);
  });

  it('names other ranges custom', () => {
    expect(rangeToPreset(day('2026-03-01'), day('2026-03-01'))).toBe(CUSTOM_DAY);
    expect(rangeToPreset(day('2026-03-01'), day('2026-03-04'))).toBe(CUSTOM_RANGE);
    // the presets end today: the same lengths ending another day are custom
    expect(rangeToPreset(day('2026-02-01'), day('2026-03-02'))).toBe(CUSTOM_RANGE);
    expect(rangeToPreset(day('2026-03-01'), day('2026-03-07'))).toBe(CUSTOM_RANGE);
    // yesterday has no checkbox: a custom day, so its picker stays open
    expect(rangeToPreset(day('2026-03-14'), day('2026-03-14'))).toBe(CUSTOM_DAY);
  });

  it('a range is valid when both ends are dates, in order, not after today', () => {
    expect(isValidDateRange(day('2026-03-01'), day('2026-03-15'))).toBe(true);
    expect(isValidDateRange(day('2026-03-15'), day('2026-03-15'))).toBe(true);
    expect(isValidDateRange(day('2026-03-10'), day('2026-03-01'))).toBe(false);
    expect(isValidDateRange(day('2026-03-01'), day('2026-03-16'))).toBe(false);
    expect(isValidDateRange('nonsense', day('2026-03-15'))).toBe(false);
  });
});

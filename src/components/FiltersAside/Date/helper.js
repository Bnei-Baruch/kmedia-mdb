import dayjs from '../../../helpers/dayjs';

import 'react-day-picker/style.css';
import { today } from '../../../helpers/date';

export const TODAY        = 'TODAY';
export const LAST_7_DAYS  = 'LAST_7_DAYS';
export const LAST_30_DAYS = 'LAST_30_DAYS';
export const CUSTOM_RANGE = 'CUSTOM_RANGE';
export const CUSTOM_DAY   = 'CUSTOM_DAY';

export const datePresets = [
  TODAY,
  LAST_7_DAYS,
  LAST_30_DAYS
];

export const presetToRange = {
  [TODAY]: () => {
    const nToday = today().toDate();
    return ({ from: nToday, to: nToday });
  },
  [LAST_7_DAYS]: () => ({
    from: today().subtract(6, 'days').toDate(),
    to: today().toDate()
  }),
  [LAST_30_DAYS]: () => ({
    from: today().subtract(29, 'days').toDate(),
    to: today().toDate()
  })
};

// The preset whose checkbox shows a range. A range that ends on another day than today is custom: the presets
// all end today, and only they have checkboxes.
export const rangeToPreset = (from, to) => {
  const mFrom = dayjs(from);
  const mTo   = dayjs(to);

  if (mTo.isSame(today(), 'day')) {
    if (mFrom.isSame(mTo, 'day')) return TODAY;
    if (mTo.subtract(6, 'days').isSame(mFrom, 'day')) return LAST_7_DAYS;
    if (mTo.subtract(29, 'days').isSame(mFrom, 'day')) return LAST_30_DAYS;
  }

  return mFrom.isSame(mTo, 'day') ? CUSTOM_DAY : CUSTOM_RANGE;
};

export const isValidDateRange = (from, to) => {
  const mFrom = dayjs(from);
  const mTo   = dayjs(to);

  return mFrom.isValid()
    && mTo.isValid()
    && mFrom.isSameOrBefore(mTo, 'day')
    && mTo.isSameOrBefore(today(), 'day');
};

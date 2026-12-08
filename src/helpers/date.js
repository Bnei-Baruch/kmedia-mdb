import dayjs from './dayjs';

import { DATE_FORMAT } from './consts';

/**
 * Prints a localized from-to date string, i.e., [25-27 of August 2017], [25-27 Августа 2017], [25-27 לאוגוסט 2017]
 * @param {import('dayjs').Dayjs | string} from
 * @param {import('dayjs').Dayjs | string} to
 * @return {string}
 */
export function fromToLocalized(from, to) {
  const parse = d => (d ? dayjs.utc(d, DATE_FORMAT) : null);
  let mFrom   = parse(from);
  let mTo     = parse(to);
  if (!mFrom?.isValid()) mFrom = null;
  if (!mTo?.isValid()) mTo = null;

  // Missing dates (e.g. music collections have none) – render nothing instead of "Invalid Date"
  if (!mFrom && !mTo) return '';
  if (!mFrom || !mTo) return (mFrom || mTo).format('DD MMMM YYYY');

  const toStr    = mTo.format('DD MMMM YYYY');
  const SEPARATOR = ' - ';

  let fromFormat;
  if (mFrom.year() !== mTo.year()) {
    fromFormat = 'DD MMMM YYYY';
  } else if (mFrom.month() !== mTo.month()) {
    fromFormat = 'DD MMMM';
  } else if (mFrom.date() !== mTo.date()) {
    fromFormat = 'DD';
  }

  return fromFormat ? mFrom.format(fromFormat) + SEPARATOR + toStr : toStr;
}

/**
 * Compares two dates, returns true is both defined and are the same date.
 * @param {Date} a
 * @param {Date} b
 * @return {boolean}
 */
export function sameDate(a, b) {
  if (!a || !b) {
    return false;
  }

  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function today() {
  return dayjs().startOf('day');
}

export function setCookie(name, value) {
  // Check if in browser.
  if (typeof window === 'object') {
    // document.cookie = `${name}=${value}; path=/; Max-Age=${365 * 24 * 60 * 60}; Secure; SameSite=Lax`;
    document.cookie = `${name}=${value}; path=/; Max-Age=${365 * 24 * 60 * 60}; SameSite=Lax`;
  }
}

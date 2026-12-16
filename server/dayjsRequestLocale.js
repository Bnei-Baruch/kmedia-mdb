import { AsyncLocalStorage } from 'async_hooks';
import dayjs from '../src/helpers/dayjs';

// dayjs keeps its current locale in one global. The server renders several requests at once, so a request in
// another language switched the dates of a page that was still waiting for its data: an English page could get
// Russian month names, and the browser then threw a hydration mismatch (React #418).
// Inside withDayjsLocale the locale is fixed to the page's language, as the browser starts hydration with it: the
// settings listener, which follows the language saved in the cookie, can't change it. Outside dayjs works as usual.
const requestLocale = new AsyncLocalStorage();

const globalLocale = dayjs.locale;

dayjs.locale = (preset, object, isLocal) =>
  (isLocal ? undefined : requestLocale.getStore()) ?? globalLocale(preset, object, isLocal);

dayjs.extend((_, Dayjs) => {
  const { parse } = Dayjs.prototype;

  Dayjs.prototype.parse = function parseWithRequestLocale(cfg) {
    const locale = requestLocale.getStore();
    if (locale && !cfg.locale) this.$L = locale;
    return parse.call(this, cfg);
  };
});

export const withDayjsLocale = (locale, fn) => requestLocale.run(locale, fn);

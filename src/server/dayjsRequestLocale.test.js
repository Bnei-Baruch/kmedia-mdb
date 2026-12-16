import { withDayjsLocale } from '../../server/dayjsRequestLocale';
import { LANG_UI_LANGUAGES } from '../helpers/consts';
import dayjs, { setDayjsLocale } from '../helpers/dayjs';
import { getLanguageLocaleWORegion } from '../helpers/i18n-utils';

const DATE = '2024-01-15';
const tick = () => new Promise(resolve => setTimeout(resolve, 1));

describe('dayjs locale of a server request', () => {
  afterEach(() => setDayjsLocale('en'));

  test('requests rendered at once keep their own language', async () => {
    const render = locale => withDayjsLocale(locale, async () => {
      await tick();
      return dayjs(DATE).format('MMMM');
    });

    expect(await Promise.all(['en', 'ru', 'he'].map(render))).toEqual(['January', 'январь', 'ינואר']);
  });

  test('changing the language during a request does not change its dates or other requests', async () => {
    const month = await withDayjsLocale('en', async () => {
      setDayjsLocale('ru');
      await tick();
      return dayjs(DATE).format('MMMM');
    });

    expect(month).toBe('January');
    expect(dayjs(DATE).format('MMMM')).toBe('January');
  });

  test('covers utc dates, clones and the locale data, and an explicit locale wins', () => {
    withDayjsLocale('ru', () => {
      expect(dayjs.utc(DATE, 'YYYY-MM-DD').format('MMMM')).toBe('январь');
      expect(dayjs(DATE).add(1, 'month').format('MMMM')).toBe('февраль');
      expect(dayjs.locale()).toBe('ru');
      expect(dayjs.localeData().longDateFormat('L')).toBe('DD.MM.YYYY');
      expect(dayjs(DATE).locale('en').format('MMMM')).toBe('January');
    });
  });

  test.each(LANG_UI_LANGUAGES)('%s: dates are the same as in the browser', uiLang => {
    const format = () => `${dayjs(DATE).format('DD MMMM YYYY')} ${dayjs.localeData().longDateFormat('L')}`;

    const onServer = withDayjsLocale(getLanguageLocaleWORegion(uiLang), format);
    setDayjsLocale(uiLang);
    expect(onServer).toBe(format());
  });

  test('outside a request the global locale works as before', () => {
    setDayjsLocale('ru');
    expect(dayjs(DATE).format('MMMM')).toBe('январь');
  });
});

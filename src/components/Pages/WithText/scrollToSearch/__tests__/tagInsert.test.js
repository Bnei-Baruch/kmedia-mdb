import { prepareScrollToSearch } from '../helper';

import { data, expected_withP, data_speedTest, expected_highlightBorder } from '../__fixtures__/tagInsert_data';

describe('Scroll to search, prepareScrollToSearch:', () => {

  test('test_data_separated_to_p', () => {
    const srchend     = 'readers seem to consider';
    const searchStart = 'Body and Soul';
    const result      = prepareScrollToSearch(data, { srchstart: searchStart, srchend }, true);
    expect(result).toEqual(expected_withP);
  });

  test('highlight_border', () => {
    const srchend     = 'readers seem to consider';
    const searchStart = 'Body and Soul';
    const result      = prepareScrollToSearch(data, { srchstart: searchStart, srchend }, false);
    expect(result).toEqual(expected_highlightBorder);
  });

  test('Speed_test', () => {
    const start = 'here to speak only through critique of empirical';
    const end   = 'reality from the perspective of provision';

    const nowStart = Date.now();
    // ~1.5ms/iteration on CircleCI under Vitest coverage (~0.2ms locally): the
    // budget leaves about 3x headroom there and still catches a real slowdown.
    for (let i = 0; i < 2 * 1000; i++) {
      prepareScrollToSearch(data_speedTest, { srchstart: start, srchend: end }, true);
    }

    const nowEnd = Date.now();
    expect(nowEnd - nowStart).toBeLessThan(10000);
  }, 15000);
});

import { render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import GAPageView from './GAPageView';

const at = (pathname, search = '') => ({ pathname, search });

describe('GAPageView', () => {
  afterEach(() => delete window.dataLayer);

  it('pushes a virtual_page_view to the dataLayer on each in-app page change, not on the first page', () => {
    window.dataLayer = [{ event: 'gtm.js' }];
    const { rerender } = render(<GAPageView location={at('/en')} />);
    expect(window.dataLayer).toHaveLength(1);

    rerender(<GAPageView location={at('/en/lessons', '?page=2')} />);
    rerender(<GAPageView location={at('/en/lessons', '?page=2')} />);
    rerender(<GAPageView location={at('/en/topics')} />);

    expect(window.dataLayer.slice(1)).toEqual([
      { event: 'virtual_page_view', page_path: '/en/lessons?page=2', page_location: `${window.location.origin}/en/lessons?page=2` },
      { event: 'virtual_page_view', page_path: '/en/topics', page_location: `${window.location.origin}/en/topics` }
    ]);
  });

  it('creates the dataLayer when GTM has not loaded', () => {
    const { rerender } = render(<GAPageView location={at('/en')} />);
    rerender(<GAPageView location={at('/en/music')} />);

    expect(window.dataLayer).toEqual([expect.objectContaining({ event: 'virtual_page_view', page_path: '/en/music' })]);
  });
});

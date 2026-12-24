import { act, waitFor } from '@testing-library/react';

import FiltersHydrator from './FiltersHydrator';
import { renderPage } from '../../testing/renderPage';
import { FN_MEDIA_TYPE } from '../../helpers/consts';

describe('FiltersHydrator', () => {
  it('reads the filters from the url once, then reports the namespace hydrated', async () => {
    const onHydrated = vi.fn();
    const { store } = renderPage(<FiltersHydrator namespace="lessons" onHydrated={onHydrated} />, { path: '/en/lessons?media_type=audio' });

    await waitFor(() => expect(onHydrated).toHaveBeenCalledWith('lessons'));
    expect(onHydrated).toHaveBeenCalledTimes(1);
    expect(store.getState().filters.lessons[FN_MEDIA_TYPE].values).toEqual(['audio']);
    // done: the flag goes back down, and the url is not read again
    expect(store.getState().filters.isHydrated.lessons).toBe(false);
  });

  it('works without a callback', async () => {
    const { store } = renderPage(<FiltersHydrator namespace="events" />, { path: '/en/events?media_type=video' });
    await waitFor(() => expect(store.getState().filters.events?.[FN_MEDIA_TYPE]?.values).toEqual(['video']));
  });

  it('reads the url only on mount: following it later is useFiltersFollowUrl’s job', async () => {
    const onHydrated = vi.fn();
    const { store, history } = renderPage(<FiltersHydrator namespace="lessons" onHydrated={onHydrated} />, { path: '/en/lessons?media_type=audio' });
    await waitFor(() => expect(onHydrated).toHaveBeenCalledTimes(1));

    act(() => history.push('/en/lessons?media_type=video'));
    expect(store.getState().filters.lessons[FN_MEDIA_TYPE].values).toEqual(['audio']);
    expect(onHydrated).toHaveBeenCalledTimes(1);
  });
});

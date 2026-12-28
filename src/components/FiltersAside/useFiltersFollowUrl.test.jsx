import { act } from '@testing-library/react';

import { useFiltersFollowUrl } from './useFiltersFollowUrl';
import { renderPage } from '../../testing/renderPage';
import { FN_MEDIA_TYPE } from '../../helpers/consts';
import { actions } from '../../redux/modules/filters';

const Follow = ({ namespace }) => {
  useFiltersFollowUrl(namespace);
  return null;
};

const mediaType = store => store.getState().filters.lessons?.[FN_MEDIA_TYPE]?.values;

describe('useFiltersFollowUrl', () => {
  it('brings the filters to the url when they differ', () => {
    const { store, history } = renderPage(<Follow namespace="lessons" />, { path: '/en/lessons?media_type=audio' });
    expect(mediaType(store)).toEqual(['audio']);

    // Back to a url without the filter (a cached list, or a menu link)
    act(() => history.push('/en/lessons'));
    expect(mediaType(store)).toBeUndefined();
  });

  it('leaves the filters alone when they match the url', () => {
    const { store, history } = renderPage(<Follow namespace="lessons" />, { path: '/en/lessons' });
    act(() => store.dispatch(actions.setFilterValue('lessons', FN_MEDIA_TYPE, 'video')));
    expect(history.location.search).toBe('?media_type=video');

    const before = store.getState().filters.lessons;
    act(() => history.push('/en/lessons?media_type=video'));
    expect(store.getState().filters.lessons).toBe(before);
  });
});

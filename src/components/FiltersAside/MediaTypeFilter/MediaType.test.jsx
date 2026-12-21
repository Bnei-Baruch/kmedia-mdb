import { fireEvent, screen } from '@testing-library/react';

import MediaType from './MediaType';
import { renderPage } from '../../../testing/renderPage';
import { FN_MEDIA_TYPE } from '../../../helpers/consts';
import { asideState, values } from '../testing';

const box = id => screen.getByRole('checkbox', { name: `filters.media-types.${id}` });

describe('MediaType filter', () => {
  it('lists video, text and image with their counts; a value with no items is disabled', () => {
    renderPage(<MediaType namespace="lessons" />, { preloadedState: asideState('lessons', FN_MEDIA_TYPE, { video: 7, text: 3, image: 0 }) });

    expect(screen.getByText('(7)')).toBeInTheDocument();
    expect(screen.getByText('(3)')).toBeInTheDocument();
    expect(box('image')).toBeDisabled();
    expect(box('video')).toBeEnabled();
  });

  it('adds and removes values one by one', () => {
    const { store } = renderPage(<MediaType namespace="lessons" />, { preloadedState: asideState('lessons', FN_MEDIA_TYPE, { video: 7, text: 3 }) });

    fireEvent.click(box('video'));
    fireEvent.click(box('text'));
    expect(values(store, 'lessons', FN_MEDIA_TYPE)).toEqual(['video', 'text']);
    expect(box('video')).toBeChecked();

    fireEvent.click(box('video'));
    expect(values(store, 'lessons', FN_MEDIA_TYPE)).toEqual(['text']);
  });

  it('shows nothing before the counts arrive', () => {
    const { container } = renderPage(<MediaType namespace="lessons" />);
    expect(container).toBeEmptyDOMElement();
  });
});

import { act, fireEvent, screen } from '@testing-library/react';

import OriginalLanguage from './OriginalLanguage';
import { renderPage } from '../../../testing/renderPage';
import { FN_ORIGINAL_LANGUAGES } from '../../../helpers/consts';
import { actions } from '../../../redux/modules/filters';
import { asideState, values } from '../testing';

const counts = { he: 10, en: 8, ru: 6, es: 4, fi: 2, xx: 1 };

describe('OriginalLanguage filter', () => {
  it('popular languages first, the rest behind “show more”, unknown codes left out', () => {
    const { store } = renderPage(<OriginalLanguage namespace="lessons" />, { preloadedState: asideState('lessons', FN_ORIGINAL_LANGUAGES, counts) });
    expect(screen.getAllByRole('checkbox')).toHaveLength(4);

    fireEvent.click(screen.getByRole('button', { name: /topics.show-more/ }));
    expect(screen.getAllByRole('checkbox')).toHaveLength(5);

    const [first] = screen.getAllByRole('checkbox');
    fireEvent.click(first);
    expect(values(store, 'lessons', FN_ORIGINAL_LANGUAGES)).toEqual(['he']);
    fireEvent.click(first);
    expect(values(store, 'lessons', FN_ORIGINAL_LANGUAGES)).toEqual([]);
  });

  it('shows nothing without known languages', () => {
    const { container } = renderPage(<OriginalLanguage namespace="lessons" />, { preloadedState: asideState('lessons', FN_ORIGINAL_LANGUAGES, { xx: 1 }) });
    expect(container).toBeEmptyDOMElement();
  });

  it('a selected rare language shows in the short list too', () => {
    const { store } = renderPage(<OriginalLanguage namespace="lessons" />, { preloadedState: asideState('lessons', FN_ORIGINAL_LANGUAGES, counts) });
    act(() => store.dispatch(actions.setFilterValueMulti('lessons', FN_ORIGINAL_LANGUAGES, ['fi'])));

    expect(screen.getAllByRole('checkbox')).toHaveLength(5);
    expect(screen.getAllByRole('checkbox').at(-1)).toBeChecked();
  });
});

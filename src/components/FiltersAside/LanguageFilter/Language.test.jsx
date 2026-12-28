import { act, fireEvent, screen } from '@testing-library/react';

import Language from './Language';
import { renderPage } from '../../../testing/renderPage';
import { FN_LANGUAGES, LANGUAGES } from '../../../helpers/consts';

const name = id => LANGUAGES[id].name;
import { actions } from '../../../redux/modules/filters';
import { asideState, values } from '../testing';

const counts = { he: 10, en: 8, ru: 6, es: 4, fi: 2, xx: 1 };

describe('Language filter', () => {
  it('shows the popular languages first, the rest behind “show more”', () => {
    renderPage(<Language namespace="lessons" />, { preloadedState: asideState('lessons', FN_LANGUAGES, counts) });

    for (const id of ['he', 'en', 'ru', 'es'])
      expect(screen.getByRole('checkbox', { name: name(id) })).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: name('fi') })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /topics.show-more/ }));
    expect(screen.getByRole('checkbox', { name: name('fi') })).toBeInTheDocument();
    // a code the site doesn't know is left out
    expect(screen.getAllByRole('checkbox')).toHaveLength(5);

    fireEvent.click(screen.getByRole('button', { name: /topics.show-less/ }));
    expect(screen.queryByRole('checkbox', { name: name('fi') })).not.toBeInTheDocument();
  });

  it('no “show more” when there are only popular languages', () => {
    renderPage(<Language namespace="lessons" />, { preloadedState: asideState('lessons', FN_LANGUAGES, { he: 1, en: 1 }) });
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('adds and removes languages', () => {
    const { store } = renderPage(<Language namespace="lessons" />, { preloadedState: asideState('lessons', FN_LANGUAGES, counts) });

    fireEvent.click(screen.getByRole('checkbox', { name: name('en') }));
    fireEvent.click(screen.getByRole('checkbox', { name: name('he') }));
    expect(values(store, 'lessons', FN_LANGUAGES)).toEqual(['en', 'he']);

    fireEvent.click(screen.getByRole('checkbox', { name: name('en') }));
    expect(values(store, 'lessons', FN_LANGUAGES)).toEqual(['he']);
    expect(screen.getByText('(10)')).toBeInTheDocument();
  });

  it('a selected rare language shows in the short list too (from a link, after the url is read)', () => {
    const { store } = renderPage(<Language namespace="lessons" />, { preloadedState: asideState('lessons', FN_LANGUAGES, counts) });
    act(() => store.dispatch(actions.setFilterValueMulti('lessons', FN_LANGUAGES, ['fi'])));

    expect(screen.getByRole('checkbox', { name: name('fi') })).toBeChecked();
    expect(screen.getAllByRole('checkbox')).toHaveLength(5);

    fireEvent.click(screen.getByRole('checkbox', { name: name('fi') }));
    expect(screen.queryByRole('checkbox', { name: name('fi') })).not.toBeInTheDocument();
  });
});

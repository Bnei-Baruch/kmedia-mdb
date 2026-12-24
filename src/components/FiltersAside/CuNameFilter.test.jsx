import { act, fireEvent, screen } from '@testing-library/react';

import CuName from './CuNameFilter';
import { renderPage } from '../../testing/renderPage';
import { FN_FREE_TEXT } from '../../helpers/consts';
import { actions } from '../../redux/modules/filters';
import { values } from './testing';

describe('CuName filter', () => {
  afterEach(() => vi.useRealTimers());

  it('sets the name half a second after typing stops', () => {
    vi.useFakeTimers();
    const { store } = renderPage(<CuName namespace="lessons" />);

    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'lov' } });
    act(() => vi.advanceTimersByTime(300));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'love' } });
    act(() => vi.advanceTimersByTime(400));
    expect(values(store, 'lessons', FN_FREE_TEXT)).toBeUndefined();

    act(() => vi.advanceTimersByTime(100));
    expect(values(store, 'lessons', FN_FREE_TEXT)).toEqual(['love']);
  });

  it('clears the name at once', () => {
    const { store } = renderPage(<CuName namespace="lessons" />);
    act(() => store.dispatch(actions.setFilterValue('lessons', FN_FREE_TEXT, 'love')));
    expect(screen.getByRole('textbox')).toHaveValue('love');

    fireEvent.change(screen.getByRole('textbox'), { target: { value: '' } });
    expect(values(store, 'lessons', FN_FREE_TEXT)).toEqual([]);
  });
});

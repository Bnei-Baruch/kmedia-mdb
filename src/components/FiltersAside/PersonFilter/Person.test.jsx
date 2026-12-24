import { act, fireEvent, screen } from '@testing-library/react';

import Person from './Person';
import { renderPage } from '../../../testing/renderPage';
import { FN_PERSON } from '../../../helpers/consts';
import { actions as mdbActions } from '../../../redux/modules/mdb';
import { asideState, values } from '../testing';

describe('Person filter', () => {
  it('lists persons by name with counts and selects them', () => {
    const { store } = renderPage(<Person namespace="lessons" />, { preloadedState: asideState('lessons', FN_PERSON, { rb: 5, ml: 0 }) });
    act(() => store.dispatch(mdbActions.receivePersons([{ id: 'rb', name: 'Rav Baruch Ashlag' }, { id: 'ml', name: 'Michael Laitman' }])));

    expect(screen.getByRole('checkbox', { name: 'Michael Laitman' })).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Rav Baruch Ashlag' }));
    expect(values(store, 'lessons', FN_PERSON)).toEqual(['rb']);
    expect(screen.getByText('(5)')).toBeInTheDocument();
  });
});

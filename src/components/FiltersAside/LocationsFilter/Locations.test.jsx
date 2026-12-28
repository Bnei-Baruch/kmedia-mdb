import { fireEvent, screen, within } from '@testing-library/react';

import Locations from './Locations';
import { renderPage } from '../../../testing/renderPage';
import { FN_LOCATIONS } from '../../../helpers/consts';
import { values } from '../testing';

// t gives the key followed by its options: the default value ends up in the label
const country = name => screen.getByRole('checkbox', { name: new RegExp(`^locations\\.${name.toLowerCase()} `) });

const preloadedState = {
  filtersAside: {
    events: {
      [FN_LOCATIONS]: {
        tree           : ['Spain', 'Israel', 'Italy', ''],
        byId           : { Madrid: 2, Barcelona: 3, 'Tel Aviv': 4, Rome: 1 },
        byCountry      : { Spain: 5, Israel: 0, Italy: 1 },
        citiesByCountry: { Spain: ['Madrid', 'Barcelona'], Israel: ['Tel Aviv'], Italy: ['Rome'] }
      }
    }
  }
};

const render = () => renderPage(<Locations namespace="events" />, { preloadedState });

const openCities = name => {
  const row = country(name).closest('.filters-aside-ct');
  fireEvent.click(row.querySelector('[data-icon^="arrow_"]'));
  return screen.getByRole('dialog');
};

const city = (dialog, name) => within(dialog).getByRole('checkbox', { name: new RegExp(name) });

// the page behind an open dialog is inert
const close = dialog => fireEvent.click(within(dialog).getAllByRole('button', { name: 'buttons.close' })[0]);

describe('Locations filter', () => {
  it('lists countries in order with their totals; a country with no items is disabled', () => {
    render();
    const names = screen.getAllByRole('checkbox').map(x => x.parentElement.textContent);
    expect(names).toEqual([expect.stringMatching(/^locations.israel/), expect.stringMatching(/^locations.italy/), expect.stringMatching(/^locations.spain/)]);
    expect(country('Israel')).toBeDisabled();
    expect(screen.getByText('(5)')).toBeInTheDocument();
  });

  it('a country selects itself instead of its cities', () => {
    const { store } = render();
    const dialog = openCities('Spain');
    fireEvent.click(city(dialog, 'madrid'));
    expect(values(store, 'events', FN_LOCATIONS)).toEqual(['Madrid']);
    close(dialog);
    expect(country('Spain').indeterminate).toBe(true);

    fireEvent.click(country('Spain'));
    expect(values(store, 'events', FN_LOCATIONS)).toEqual(['Spain']);
    expect(country('Spain').indeterminate).toBe(false);
  });

  it('unchecking a city of a selected country keeps its other cities', () => {
    const { store } = render();
    fireEvent.click(country('Spain'));
    const dialog = openCities('Spain');
    expect(city(dialog, 'madrid')).toBeChecked();

    fireEvent.click(city(dialog, 'madrid'));
    expect(values(store, 'events', FN_LOCATIONS)).toEqual(['Barcelona']);
  });

  it('the last city of a country becomes the country; other locations stay', () => {
    const { store } = render();
    fireEvent.click(country('Italy'));
    const dialog = openCities('Spain');

    fireEvent.click(city(dialog, 'madrid'));
    fireEvent.click(city(dialog, 'barcelona'));
    expect(values(store, 'events', FN_LOCATIONS)).toEqual(['Italy', 'Spain']);
    expect(city(dialog, 'madrid')).toBeChecked();
  });

  it('closes the cities', () => {
    render();
    const dialog = openCities('Spain');
    close(dialog);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows nothing without locations', () => {
    const { container } = renderPage(<Locations namespace="events" />);
    expect(container).toBeEmptyDOMElement();
  });
});

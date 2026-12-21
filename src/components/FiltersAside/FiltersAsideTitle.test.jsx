import { render, screen } from '@testing-library/react';

import FiltersAsideTitle from './FiltersAsideTitle';

it('FiltersAsideTitle names the panel', () => {
  render(<FiltersAsideTitle />);
  expect(screen.getByRole('heading', { name: 'filters.aside-filter.filters-title' })).toBeInTheDocument();
});

import { fireEvent, render, screen } from '@testing-library/react';

import FilterHeader from './FilterHeader';

describe('FilterHeader', () => {
  it('shows the filter title and its content, and folds it away', () => {
    render(<FilterHeader filterName="language-filter"><p>content</p></FilterHeader>);
    expect(screen.getByText('filters.aside-filter.language-filter')).toBeInTheDocument();
    expect(screen.getByText('content')).toBeInTheDocument();

    fireEvent.click(document.querySelector('[data-icon="arrow_drop_up"]'));
    expect(screen.queryByText('content')).not.toBeInTheDocument();

    fireEvent.click(document.querySelector('[data-icon="arrow_drop_down"]'));
    expect(screen.getByText('content')).toBeInTheDocument();
  });
});

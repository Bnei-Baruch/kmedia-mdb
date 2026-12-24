import { cleanup, render } from '@testing-library/react';

import { Splash } from './Splash';

afterEach(cleanup);

it('renders like ErrorSplash', () => {
  const text = 'Server Error', subtext = 'No response from server';

  const { getByText, getByTestId, container } = render(<Splash
    icon='warning sign'
    color='red'
    text={text}
    subtext={subtext}
    isLoading={false}
  />);
  expect(getByText(text)).toBeInTheDocument();
  expect(getByTestId('header.subHeader')).toHaveTextContent(subtext);

  const icon = container.querySelector('[data-icon="warning"]');
  expect(icon).toHaveClass('text-red-500');
  expect(icon).not.toHaveClass('animate-spin');
});

it('does not render the subheader when subtext is not supplied', () => {
  const text = 'Server Error';

  const { getByText, queryByTestId, container } = render(<Splash
    icon='circle notch'
    color='red'
    text={text}
    isLoading={true}
  />);
  expect(getByText(text)).toBeInTheDocument();
  expect(queryByTestId('header.subHeader')).toBeNull();
  expect(container.querySelector('[data-icon="progress_activity"]')).toHaveClass('animate-spin');
});

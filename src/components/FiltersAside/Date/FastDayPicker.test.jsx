import { fireEvent, render, screen } from '@testing-library/react';

import FastDayPicker from './FastDayPicker';
import { DeviceInfoContext } from '../../../helpers/app-contexts';
import dayjs from '../../../helpers/dayjs';

const day  = s => new Date(`${s}T12:00:00`);
const ymd  = d => dayjs(d).format('YYYY-MM-DD');
const show = (props, device = {}) => render(
  <DeviceInfoContext.Provider value={device}>
    <FastDayPicker language="en" {...props} />
  </DeviceInfoContext.Provider>
);

describe('FastDayPicker', () => {
  beforeEach(() => {
    dayjs.locale('en');
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(day('2026-03-15'));
  });
  afterEach(() => vi.useRealTimers());

  it('shows the value in the language’s short format, with the label', () => {
    show({ value: day('2026-03-05'), label: 'Start' });
    expect(screen.getByRole('textbox')).toHaveValue('3/5/2026');
    expect(screen.getByText('Start')).toBeInTheDocument();
  });

  it('a typed date counts once it is whole and valid', () => {
    const onDayChange = vi.fn();
    show({ onDayChange });

    fireEvent.change(screen.getByRole('textbox'), { target: { value: '3/5' } });
    expect(onDayChange).not.toHaveBeenCalled();
    expect(screen.getByRole('textbox')).toHaveValue('3/5');

    fireEvent.change(screen.getByRole('textbox'), { target: { value: '3/5/2026' } });
    expect(ymd(onDayChange.mock.calls[0][0])).toBe('2026-03-05');
  });

  it('opens a calendar on focus; a day picks and closes it', () => {
    const onDayChange = vi.fn();
    show({ onDayChange, value: day('2026-03-05') });

    fireEvent.focus(screen.getByRole('textbox'));
    expect(screen.getByRole('grid')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /March 10th, 2026/ }));
    expect(ymd(onDayChange.mock.calls[0][0])).toBe('2026-03-10');
    expect(screen.queryByRole('grid')).not.toBeInTheDocument();
  });

  it('days after today cannot be picked', () => {
    show({ value: day('2026-03-05') });
    fireEvent.focus(screen.getByRole('textbox'));
    expect(screen.getByRole('button', { name: /March 20th, 2026/ })).toBeDisabled();
  });

  it('phones use the native date input', () => {
    const onDayChange = vi.fn();
    const { container } = show({ onDayChange, value: day('2026-03-05') }, { isMobile: true });
    const input = container.querySelector('input[type=date]');
    expect(input).toHaveValue('2026-03-05');
    expect(input).toHaveAttribute('max', '2026-03-15');

    fireEvent.change(input, { target: { value: '2026-03-01' } });
    expect(ymd(onDayChange.mock.calls[0][0])).toBe('2026-03-01');
  });
});

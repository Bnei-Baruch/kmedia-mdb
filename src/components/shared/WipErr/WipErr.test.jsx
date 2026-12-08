import { describe, expect, test, vi } from 'vitest';
import { render } from '@testing-library/react';
import WipErr from './WipErr';
import { formatError } from '../../../helpers/utils';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: k => k }) }));

const text = err => render(<WipErr err={err} />).container.textContent;

describe('formatError', () => {
  test('an RTK Query error with the backend reason', () => {
    expect(formatError({ status: 500, data: { error: 'boom' } })).toBe('500: boom');
  });

  test('an RTK Query error without a reason is its status', () => {
    expect(formatError({ status: 502, data: 'Bad Gateway' })).toBe('502');
  });

  test('an RTK Query fetch error is its message', () => {
    expect(formatError({ status: 'FETCH_ERROR', error: 'TypeError: Failed to fetch' })).toBe('TypeError: Failed to fetch');
    expect(formatError({ status: 'FETCH_ERROR', error: 'net::ERR_CONNECTION_REFUSED' })).toBe('Connection refused. No response from server');
  });

  test('a thunk error (helpers/http) is read as before', () => {
    expect(formatError({ message: 'Request failed with status code 500', response: { status: 500, statusText: 'Internal Server Error', data: { error: 'boom' } } }))
      .toBe('Internal Server Error: boom');
    expect(formatError({ message: 'Request failed with status code 500', response: { status: 500, data: {} } }))
      .toBe('Request failed with status code 500');
    expect(formatError({ message: 'fetch failed', request: {} })).toBe('No response from server');
  });
});

describe('WipErr', () => {
  test('a 404 from RTK Query or a thunk is "not found"', () => {
    expect(text({ status: 404, data: {} })).toContain('messages.not-found');
    expect(text({ message: 'x', response: { status: 404 } })).toContain('messages.not-found');
  });

  test('another error is a server error with its reason', () => {
    const t = text({ status: 500, data: { error: 'boom' } });
    expect(t).toContain('messages.server-error');
    expect(t).toContain('500: boom');
  });
});

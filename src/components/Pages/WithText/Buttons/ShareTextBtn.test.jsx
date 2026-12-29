import { configureStore } from '@reduxjs/toolkit';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { describe, expect, it, vi } from 'vitest';

import { DeviceInfoContext } from '../../../../helpers/app-contexts';
import ShareTextBtn from './ShareTextBtn';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: k => k }) }));
vi.mock('../../../Share/ShareBar', () => ({ default: ({ url }) => <div data-testid="share-url">{url}</div> }));

const URL_BASE = 'https://kabbalahmedia.info/en/sources/abc';

const renderBtn = file => {
  const textPage = { file, urlInfo: { url: URL_BASE, search: { source_language: 'en' }, select: null } };
  const store    = configureStore({
    reducer: {
      textPage: (state = textPage, { type, payload }) =>
        type === 'select' ? { ...state, urlInfo: { ...state.urlInfo, select: payload } } : state,
      settings: (state = { urlLanguage: 'en', uiLang: 'en' }) => state,
    },
  });
  render(
    <Provider store={store}>
      <DeviceInfoContext value={{ isMobile: false }}>
        <ShareTextBtn />
      </DeviceInfoContext>
    </Provider>
  );
  return store;
};

const trigger = () => screen.getByRole('button', { name: 'page-with-text.buttons.web.share' });

describe('ShareTextBtn', () => {
  it.each([
    ['Enter', () => fireEvent.keyDown(trigger(), { key: 'Enter' })],
    ['click', () => fireEvent.click(trigger())],
  ])('shares the current selection when opened by %s, and keeps it while open', async (_, open) => {
    const store = renderBtn({ id: 'f1', language: 'en' });
    await act(async () => store.dispatch({ type: 'select', payload: { srchstart: 'word' } }));
    await act(async () => open());

    const expected = `${URL_BASE}?srchstart=word&source_language=en`;
    expect(screen.getByTestId('share-url').textContent).toBe(expected);

    await act(async () => store.dispatch({ type: 'select', payload: null }));
    expect(screen.getByTestId('share-url').textContent).toBe(expected);
  });

  it('is not focusable and does not open without a text file', async () => {
    renderBtn(null);
    expect(trigger().hasAttribute('tabindex')).toBe(false);
    expect(trigger().getAttribute('aria-disabled')).toBe('true');

    await act(async () => fireEvent.click(trigger()));
    expect(screen.queryByTestId('share-url')).toBeNull();
  });
});

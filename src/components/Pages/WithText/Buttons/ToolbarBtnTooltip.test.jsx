import { Popover } from '@headlessui/react';
import { configureStore } from '@reduxjs/toolkit';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { describe, expect, it, vi } from 'vitest';

import { DeviceInfoContext } from '../../../../helpers/app-contexts';
import ToolbarBtnTooltip from './ToolbarBtnTooltip';
import ToolbarPopoverButton from './ToolbarPopoverButton';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: k => k }) }));

const NAME = 'page-with-text.buttons.web.print';
const icon = <span data-icon="print" aria-hidden="true" />;

const renderDesktop = children => {
  const store = configureStore({
    reducer: {
      textPage: (state = { file: { id: 'f1', language: 'en' } }) => state,
      settings: (state = { urlLanguage: 'en', uiLang: 'en' }) => state,
    },
  });
  render(
    <Provider store={store}>
      <DeviceInfoContext value={{ isMobile: false }}>{children}</DeviceInfoContext>
    </Provider>
  );
};

describe('ToolbarBtnTooltip on desktop', () => {
  it('is a button named by its tooltip', () => {
    renderDesktop(<ToolbarBtnTooltip textKey="print" icon={icon} />);
    expect(screen.getAllByRole('button', { name: NAME })).toHaveLength(1);
  });

  it('keeps the role of another element', () => {
    renderDesktop(<ToolbarBtnTooltip textKey="print" icon={icon} as="a" href="/en" />);
    expect(screen.getByRole('link', { name: NAME })).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('is not a second button inside a popover button', () => {
    renderDesktop(
      <Popover>
        <ToolbarPopoverButton textKey="print">
          <ToolbarBtnTooltip textKey="print" icon={icon} />
        </ToolbarPopoverButton>
      </Popover>
    );
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(screen.getByRole('button', { name: NAME })).toBeTruthy();
  });
});

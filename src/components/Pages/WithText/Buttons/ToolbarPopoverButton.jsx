import { PopoverButton } from '@headlessui/react';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';

import { textPageGetFileSelector } from '../../../../redux/selectors';
import { InPopoverButtonContext } from './ToolbarBtnTooltip';

// Popover trigger of a text toolbar button. It stays a div by default (the ToolbarBtnTooltip inside is one too),
// so it gets role="button" — Headless UI sets aria-expanded, which a plain div may not have — and tabIndex
// for the keyboard (Headless UI handles Enter/Space). The label is the tooltip text: the button shows an icon only.
// Disabled: same default as ToolbarBtnTooltip (no text file). Headless UI ignores only clicks then, not Enter/Space,
// so a disabled div must not be focusable.
const ToolbarPopoverButton = ({ textKey, as = 'div', disabled, children, ...rest }) => {
  const { t }  = useTranslation();
  const noFile = !useSelector(textPageGetFileSelector);

  const isDisabled = disabled ?? noFile;
  const divProps   = as === 'button' ? {} : {
    role: 'button',
    tabIndex: isDisabled ? undefined : 0,
    'aria-disabled': isDisabled || undefined,
  };

  return (
    <PopoverButton
      as={as}
      {...divProps}
      disabled={isDisabled}
      aria-label={t(`page-with-text.buttons.web.${textKey}`)}
      {...rest}
    >
      <InPopoverButtonContext value={true}>{children}</InPopoverButtonContext>
    </PopoverButton>
  );
};

export default ToolbarPopoverButton;

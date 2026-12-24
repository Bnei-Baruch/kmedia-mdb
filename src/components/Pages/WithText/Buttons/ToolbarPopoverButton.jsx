import { PopoverButton } from '@headlessui/react';
import { useTranslation } from 'react-i18next';

// Popover trigger of a text toolbar button. It stays a div by default (the ToolbarBtnTooltip inside is one too),
// so it gets role="button" — Headless UI sets aria-expanded, which a plain div may not have — and tabIndex
// for the keyboard (Headless UI handles Enter/Space). The label is the tooltip text: the button shows an icon only.
const ToolbarPopoverButton = ({ textKey, as = 'div', children, ...rest }) => {
  const { t } = useTranslation();

  const divProps = as === 'button' ? {} : { role: 'button', tabIndex: 0 };

  return (
    <PopoverButton as={as} {...divProps} aria-label={t(`page-with-text.buttons.web.${textKey}`)} {...rest}>
      {children}
    </PopoverButton>
  );
};

export default ToolbarPopoverButton;

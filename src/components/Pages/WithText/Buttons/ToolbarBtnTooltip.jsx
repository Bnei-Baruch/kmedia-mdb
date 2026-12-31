import { useContext, createContext } from 'react';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { settingsGetUIDirSelector, textPageGetFileSelector } from '../../../../redux/selectors';
import { DeviceInfoContext } from '../../../../helpers/app-contexts';
import { clsx } from 'clsx';

export const ToolbarMenuContext = createContext(false);
// true inside ToolbarPopoverButton: that one is the button and has the name
export const InPopoverButtonContext = createContext(false);

const ToolbarBtnTooltip = ({ textKey, disabled, icon, className: extraClass, active, content, as: As = 'div', ...rest }) => {
  const { t } = useTranslation();

  const { isMobile } = useContext(DeviceInfoContext);
  const inMenu             = useContext(ToolbarMenuContext);
  const inPopoverButton    = useContext(InPopoverButtonContext);
  const dir                = useSelector(settingsGetUIDirSelector);
  const noFile             = !useSelector(textPageGetFileSelector);

  disabled = disabled ?? noFile;
  if (inMenu) {
    return (
      <As
        {...rest}
        className={clsx('text_toolbar__item_btn', extraClass, { 'opacity-30 pointer-events-none cursor-default': disabled })}
      >
        {icon}
        <span>{t(`page-with-text.buttons.mobile.${textKey}`)}</span>
      </As>
    );
  }

  if (isMobile) {
    return (
      <As
        {...rest}
        className={clsx('button text_toolbar_btn_with_text flex flex-col items-center gap-[2px]', extraClass, { disabled })}
      >
        {icon}
        <span className="title">
          {t(`page-with-text.buttons.mobile.${textKey}`)}
        </span>
      </As>
    );
  }

  // icon only: its name is the tooltip's text (a caller's own aria-label wins). A plain div may not have a name.
  const a11yProps = inPopoverButton ? {} : {
    role: As === 'div' ? 'button' : undefined,
    'aria-label': content ? undefined : t(`page-with-text.buttons.web.${textKey}`),
    'aria-disabled': disabled || undefined,
  };

  return (
    <div className="relative inline-block group">
      <As
        {...a11yProps}
        {...rest}
        className={clsx('button', extraClass, { active, disabled })}
      >
        {icon}
        {content}
      </As>
      {/* Hidden while its popup is open, so it doesn't cover the popup. */}
      {!disabled && !active && (
        <div
          className="absolute top-full left-1/2 -translate-x-1/2 mt-1 hidden group-hover:block rounded bg-gray-800 px-2 py-1 text-xs text-white whitespace-nowrap z-10 pointer-events-none"
          dir={dir}
        >
          {t(`page-with-text.buttons.web.${textKey}`)}
        </div>
      )}
    </div>
  );
};

export default ToolbarBtnTooltip;

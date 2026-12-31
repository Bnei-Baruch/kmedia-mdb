import { useContext } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { Listbox, ListboxButton, ListboxOption, ListboxOptions } from '@headlessui/react';
import { clsx } from 'clsx';

import { getOptions } from '../../../../helpers/language';
import { actions } from '../../../../redux/modules/textPage';
import { textPageGetSubjectSelector, textPageGetFileSelector } from '../../../../redux/selectors';
import { DeviceInfoContext } from '../../../../helpers/app-contexts';
import ToolbarBtnTooltip, { ToolbarMenuContext } from './ToolbarBtnTooltip';
import { isEmpty } from '../../../../helpers/utils';

const icon = <span className="material-symbols-outlined" data-icon="Translate" aria-hidden="true" />;

const LanguageTextBtn = () => {
  const { t }    = useTranslation();
  const dispatch = useDispatch();

  const { isMobile } = useContext(DeviceInfoContext);
  const inMenu       = useContext(ToolbarMenuContext);

  const { language }  = useSelector(textPageGetFileSelector);
  const { languages } = useSelector(textPageGetSubjectSelector);

  const onChange = value => dispatch(actions.changeLanguage(value));

  const options = getOptions({ languages });
  const noLangs = isEmpty(options);
  const label   = t('page-with-text.buttons.web.languages');

  // Mobile: the system picker over the button.
  if (isMobile || inMenu) {
    return (
      <div className="text__language_popup relative">
        <ToolbarBtnTooltip textKey="languages" icon={icon} disabled={noLangs} />
        <select
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          aria-label={label}
          disabled={noLangs}
          value={language}
          onChange={e => onChange(e.target.value)}
        >
          {options.map(opt => (
            <option key={opt.value} value={opt.value}>{opt.text}</option>
          ))}
        </select>
      </div>
    );
  }

  // Desktop: a list with room between the languages (the native one is cramped).
  return (
    <Listbox value={language} onChange={onChange} disabled={noLangs}>
      {({ open }) => (
        <div className="text__language_popup relative">
          <ListboxButton aria-label={label}>
            <ToolbarBtnTooltip textKey="languages" active={open} icon={icon} disabled={noLangs} />
          </ListboxButton>
          <ListboxOptions className="sources-settings absolute start-0 z-20 mt-2 min-w-[200px] focus:outline-none">
            <div className="menu flex flex-col">
              {options.map(opt => (
                <ListboxOption
                  key={opt.value}
                  value={opt.value}
                  className={({ focus, selected }) => clsx('item cursor-pointer whitespace-nowrap', {
                    // The text color, so it shows on every theme's background.
                    'bg-current/10': focus,
                    'font-bold' : selected
                  })}
                >
                  {opt.text}
                </ListboxOption>
              ))}
            </div>
          </ListboxOptions>
        </div>
      )}
    </Listbox>
  );
};

export default LanguageTextBtn;

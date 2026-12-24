import { useRef, useState } from 'react';

import { useClickOutside } from '../shared/useClickOutside';

import { ALL_LANGUAGES, LANGUAGES } from '../../helpers/consts';
import Link from '../Language/MultiLanguageLink';
import { useTranslation } from 'react-i18next';

const LanguagesDropdown = ({ disabled, trigger, language, selected, asLink }) => {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  useClickOutside(() => setIsOpen(false), [dropdownRef]);

  return (
    <div className="relative inline-block" ref={dropdownRef}>
      <div
        onClick={() => !disabled && setIsOpen(!isOpen)}
        className={disabled ? 'opacity-50 pointer-events-none' : 'cursor-pointer'}
      >
        {trigger || (
          <button aria-label={t('languages.language')} disabled={disabled} className="flex items-center gap-1 px-2 py-1">
            <span className="material-symbols-outlined small" data-icon="arrow_drop_down" aria-hidden="true" />
          </button>
        )}
      </div>
      {isOpen && (
        <div className="absolute z-20 bg-white border rounded shadow-lg max-h-60 overflow-y-auto min-w-37.5">
          {ALL_LANGUAGES.map(lang => {
            const isActive = lang === language;
            const className = `block px-4 py-2 hover:bg-gray-100 cursor-pointer small ${isActive ? 'bg-blue-50 font-bold' : ''}`;

            if (asLink) {
              return (
                <Link
                  key={lang}
                  language={`${lang}`}
                  className={className}
                  onClick={() => {
                    selected(lang);
                    setIsOpen(false);
                  }}
                >
                  {LANGUAGES[lang].name}
                </Link>
              );
            }

            return (
              <div
                key={lang}
                className={className}
                onClick={() => {
                  selected(lang);
                  setIsOpen(false);
                }}
              >
                {LANGUAGES[lang].name}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default LanguagesDropdown;

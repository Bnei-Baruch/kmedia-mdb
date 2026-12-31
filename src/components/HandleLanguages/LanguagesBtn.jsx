
import { useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import { DeviceInfoContext } from '../../helpers/app-contexts';
import { settingsGetUrlLangSelector } from '../../redux/selectors';


const LanguagesBtn = ({ ref, ...props }) => {
  const urlLang = useSelector(settingsGetUrlLangSelector);
  const { isMobile } = useContext(DeviceInfoContext);
  const { t } = useTranslation();

  return (
    <div ref={ref} {...props} role="button" tabIndex={0} aria-label={t('languages.language')} className="flex items-center">
      {isMobile ? (
        <span className="material-symbols-outlined text-3xl no-margin" data-icon="language" aria-hidden="true" />
      ) : (
        <div className="language-trigger">
          {urlLang && <span className="material-symbols-outlined" data-icon="link_off" aria-hidden="true" />}
          {!urlLang && <span className="material-symbols-outlined" data-icon="tune" aria-hidden="true" />}
          {t('languages.language')}
        </div>
      )}
    </div>
  );
};

export default LanguagesBtn;

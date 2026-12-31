import { useContext } from 'react';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { Popover, PopoverButton, PopoverPanel } from '@headlessui/react';

import { DeviceInfoContext } from '../../helpers/app-contexts';
import Link from '../Language/MultiLanguageLink';
import { login, logout, KC_API_WITH_REALM } from '../../pkg/ksAdapter/adapter';
import useLoginState from '../shared/useLoginState';
import { settingsGetUILangSelector, authGetUserSelector } from '../../redux/selectors';

const Login = () => {
  const { t } = useTranslation();
  const { isMobile } = useContext(DeviceInfoContext);
  const uiLang = useSelector(settingsGetUILangSelector);
  const user = useSelector(authGetUserSelector);
  const nameLetter = !!user && !!user.name ? user.name[0].toUpperCase() : '';
  const loginState = useLoginState();

  const renderAccount = () => (
    <Popover className="relative">
      <PopoverButton as="div" role="button" tabIndex={0} aria-label={user?.name} className="auth-button">
        {nameLetter}
      </PopoverButton>
      <PopoverPanel
        anchor="bottom"
        className="z-1899 mt-2 rounded-md bg-white shadow-lg ring-1 ring-black/5 p-4 w-48"
      >
        <div className="font-semibold small mb-2">{user?.name}</div>
        <hr className="border-gray-200 mb-2" />
        <ul className="space-y-1.5 small">
          <li>
            <Link to="/personal" className="block hover:text-semantic-blue">
              {t('nav.sidebar.personal')}
            </Link>
          </li>
          <li>
            <a href={`${KC_API_WITH_REALM}/account/?kc_locale=${uiLang}`} className="block hover:text-semantic-blue">
              {t('personal.account')}
            </a>
          </li>
          <li>
            <button type="button" onClick={logout} className="block cursor-pointer hover:text-semantic-blue">
              {t('personal.logout')}
            </button>
          </li>
        </ul>
      </PopoverPanel>
    </Popover>
  );

  const renderLogin = () => (
    <button
      type="button"
      onClick={login}
      aria-label={isMobile ? t('personal.login') : undefined}
      className={`cursor-pointer inline-flex items-center border border-semantic-blue text-semantic-blue rounded hover:bg-semantic-blue hover:text-white transition-colors ${isMobile ? 'auth-button w-8 h-8 justify-center rounded-full p-0' : 'donate-button gap-[5.5px] h-[33px] px-[14.6px] text-[13px] leading-none'}`}
    >
      <span className="material-symbols-outlined text-[14px]! leading-none! opacity-80" data-icon="account_circle" aria-hidden="true" />
      {isMobile ? null : t('personal.login')}
    </button>
  );

  // Logged in last time, Keycloak not answered yet: the account button's place, without a name.
  if (loginState === 'pending') {
    return <div className="auth-button" aria-hidden="true"/>;
  }

  return loginState ? renderAccount() : renderLogin();
};

export default Login;

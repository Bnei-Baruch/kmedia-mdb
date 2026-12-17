import { useMemo, useSyncExternalStore } from 'react';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { login } from '../../../pkg/ksAdapter/adapter';
import { settingsGetUIDirSelector, authGetUserSelector } from '../../../redux/selectors';
import { LoadingSplash } from '../../shared/Splash/Splash';

const ShowNeedToLogin = () => {
  const { t } = useTranslation();
  const uiDir = useSelector(settingsGetUIDirSelector);

  return (
    <div className="need_to_login">
      <div dir={uiDir}>
        <h1 className="weight-normal">{t('nav.sidebar.personal')}</h1>
        <h2 className="weight-normal">{t('personal.needToLogin')}</h2>
        <hr className="invisible my-4"/>
        <a
          className="inline-flex items-center gap-2 rounded border border-blue-500 px-4 py-2 large text-blue-500"
          target="_blank"
          onClick={login}
          rel="noreferrer"
        >
          <span className="material-symbols-outlined" data-icon="account_circle" aria-hidden="true" />
          {t('personal.login')}
        </a>
      </div>
    </div>
  );
};

const LoginStatusLoading = () => {
  const { t } = useTranslation();
  return <LoadingSplash text={t('messages.loading')} subtext={t('messages.loading-subtext')}/>;
};

// The server does not know a visitor's login, while the browser does already when it
// hydrates (initKC runs first). So the server and the hydrating render both show
// a loading state: the markup matches, and a logged-in user sees no login prompt.
const NeedToLogin = () => {
  const isClient = useSyncExternalStore(() => () => {}, () => true, () => false);
  const user     = useSelector(authGetUserSelector);

  return useMemo(() => {
    if (!isClient) return <LoginStatusLoading/>;
    return !user ? <ShowNeedToLogin/> : null;
  }, [isClient, user]);
};

export default NeedToLogin;

import { clsx } from 'clsx';
import PropTypes from 'prop-types';
import { useTranslation } from 'react-i18next';
import identity from 'lodash/identity';
import { useSelector } from 'react-redux';
import { faUser, faRss, faAppleWhole } from '@fortawesome/free-solid-svg-icons';

import { getPodcastLinkByLangs, getRSSLinkByLangs } from '../../helpers/utils';
import NavLink from '../Language/MultiLanguageNavLink';
import Icon from '../Icon';
import DonateNow, { VirtualHomeButton } from './DonateNow';
import FeedBurner from './FeedBurner';
import { MY_NAMESPACE_BOOKMARKS } from '../../helpers/consts';
import useLoginState from '../shared/useLoginState';
import { login } from '../../pkg/ksAdapter/adapter';
import { settingsGetContentLanguagesSelector } from '../../redux/selectors';

const ITEMS = [
  'lessons',
  'programs',
  'sources',
  'likutim',
  'events',
  'topics',
  'publications',
  'music',
  'simple-mode',
  'sketches',
  'about',
  'help'
];

const MenuItems = ({ simple = false, visible = false, onItemClick = identity }) => {
  const { t } = useTranslation();
  const contentLanguages = useSelector(settingsGetContentLanguagesSelector);
  // 'pending' (logged in last time, Keycloak not answered yet) shows the logged-in link.
  const loginState       = useLoginState();

  const items = ITEMS.map(x => (
    <NavLink
      key={x}
      to={`/${x}`}
      className="sidebar-nav__link"
      activeClassName="active"
      onClick={onItemClick}
    >
      {t(`nav.sidebar.${x}`)}
    </NavLink>
  ));

  const personal = loginState === false ? (
    <div key="personal" className="sidebar-nav__personal p-2">
      <h3 className="text-[18px] font-normal">
        {t('nav.sidebar.personal')}
        <span className="block mx-1 text-[14px] leading-[1.2]">{t('personal.needToLogin')}</span>
      </h3>
      <a
        className="sidebar-nav__login"
        onClick={login}
        target="_blank"
        rel="noreferrer"
      >
        <Icon icon={faUser} />
        {t('personal.login')}
      </a>
    </div>
  ) : (
    <NavLink
      key="personal"
      to="/personal"
      className="sidebar-nav__link"
      activeClassName="active"
      onClick={onItemClick}
    >
      {t('nav.sidebar.personal')}
    </NavLink>
  );

  const bookmark = loginState !== false ? (
    <NavLink
      key={MY_NAMESPACE_BOOKMARKS}
      to={`/${MY_NAMESPACE_BOOKMARKS}`}
      className="sidebar-nav__link"
      activeClassName="active"
      onClick={onItemClick}
    >
      {t(`nav.sidebar.${MY_NAMESPACE_BOOKMARKS}`)}
    </NavLink>
  ) : null;

  if (simple) {
    return (
      <nav className="sidebar-nav">
        {personal}
        {bookmark}
        {items}
        <div className="gap-4 mt-4 px-4 flex flex-col">
          <DonateNow />
          <VirtualHomeButton />
        </div>
        <div className="sidebar-nav__rss">
          <a
            className="sidebar-nav__rss-btn sidebar-nav__rss-btn--orange"
            href={getRSSLinkByLangs(contentLanguages)}
            aria-label="RSS"
          >
            <Icon icon={faRss} />
          </a>
          <span className="sidebar-nav__rss-label">RSS</span>
          <a
            className="sidebar-nav__rss-btn sidebar-nav__rss-btn--grey"
            href={getPodcastLinkByLangs(contentLanguages)}
            aria-label={t('nav.sidebar.podcast')}
          >
            <Icon icon={faAppleWhole} />
          </a>
          <span className="sidebar-nav__rss-label">{t('nav.sidebar.podcast')}</span>
        </div>
        <div className="sidebar-nav__feed">
          <FeedBurner />
        </div>
      </nav>
    );
  }

  return (
    <aside className={clsx('sidebar-nav sidebar-nav--aside', { 'is-hidden': !visible })}>
      {personal}
      {bookmark}
      {items}
    </aside>
  );
};

MenuItems.propTypes = {
  simple     : PropTypes.bool,
  visible    : PropTypes.bool,
  onItemClick: PropTypes.func
};

export default MenuItems;

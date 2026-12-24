import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import { getRSSLinkByLangs } from '../../helpers/utils';
import { CookieSettings } from '../../images/icons';
import { settingsGetContentLanguagesSelector } from '../../redux/selectors';

const Footer = () => {
  const contentLanguages   = useSelector(settingsGetContentLanguagesSelector);
  const year               = new Date().getFullYear();
  const { t }              = useTranslation();
  const [hasCky, setHasCky] = useState(false);

  // CookieYes is loaded async by GTM and may be blocked
  useEffect(() => {
    const check = () => setHasCky(typeof window.revisitCkyConsent === 'function');
    check();
    document.addEventListener('cookieyes_banner_load', check);
    return () => document.removeEventListener('cookieyes_banner_load', check);
  }, []);

  const getBottomText = () => (
    <>
      <br/>
      {t('nav.footer.bottomTextStart')}
      <a href={t('nav.footer.bottomTextLink')}>{t('nav.footer.bottomTextLink')}</a>
      {t('nav.footer.bottomTextEnd')}
    </>
  );

  return (
    <div className="layout__footer">
      <div className="mx-auto">
        <div className="flex items-center justify-between p-4 max-md:flex-col max-md:items-start max-md:gap-4 max-md:px-[14px]">
          <h5 className="font-lato! text-white">
            {t('nav.top.header')}
            <br/>
            <small className="text-[#767676]">
              {t('nav.footer.copyright', { year })}
              {' '}
              {t('nav.footer.rights')}
              {t('nav.footer.bottomTextStart') && getBottomText()}
            </small>
          </h5>

          <div className="flex items-center gap-2">
            <a
              aria-label={t('buttons.rss')}
              href={getRSSLinkByLangs(contentLanguages)}
              className="inline-flex items-center px-2 py-1 border border-brand-orange text-brand-orange rounded text-xs hover:bg-brand-orange hover:text-white transition-colors"
            >
              <span className="material-symbols-outlined small" data-icon="rss_feed" aria-hidden="true" />
            </a>

            {/* Reopens the CookieYes preferences; hides its floating widget where this footer is shown (not in embeds) */}
            {hasCky && (
              <>
                <style>{'.cky-btn-revisit-wrapper { display: none !important; }'}</style>
                <button
                  type="button"
                  className="inline-flex items-center px-2 py-1 border border-white/60 rounded text-xs hover:bg-white/10 transition-colors"
                  title={t('nav.footer.cookieSettings')}
                  aria-label={t('nav.footer.cookieSettings')}
                  onClick={() => window.revisitCkyConsent()}
                >
                  <CookieSettings className="text-[18px]" />
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Footer;


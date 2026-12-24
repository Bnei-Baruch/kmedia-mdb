import { useState, useEffect, useRef, useContext, cloneElement } from 'react';
import { createPortal } from 'react-dom';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { useAutoScroll, MIN_WPM, MAX_WPM } from '../hooks/useAutoScroll';
import ToolbarBtnTooltip from './ToolbarBtnTooltip';
import { settingsGetUIDirSelector } from '../../../../redux/selectors';
import { DeviceInfoContext } from '../../../../helpers/app-contexts';

// Lightweight hover hint via the native `title` attribute — avoids semantic-ui's
// Popup (which relies on ReactDOM.findDOMNode, removed/unavailable here) and adds
// no wrapper DOM that could shift the panel layout.
const Tip = ({ textKey, children, isMobile }) => {
  const { t } = useTranslation();
  if (isMobile) return children;
  return cloneElement(children, { title: t(`page-with-text.buttons.web.${textKey}`) });
};

const AutoScrollBtn = () => {
  const { t }                                                                        = useTranslation();
  const [isOpen, setIsOpen]                                                          = useState(false);
  const { isScrolling, wpm, minsLeft, finished, calcNow, setWpm, speedUp, speedDown, start, pause,
    skipForward, skipBackward }                                                       = useAutoScroll();
  const dir                                                                          = useSelector(settingsGetUIDirSelector);
  const isRTL                                                                        = dir === 'rtl';
  const { isMobileDevice }                                                           = useContext(DeviceInfoContext);

  const [wpmInput, setWpmInput] = useState(String(wpm));

  useEffect(() => {
    setWpmInput(String(wpm));
  }, [wpm]);

  useEffect(() => {
    if (finished) setIsOpen(false);
  }, [finished]);

  const handleClose = () => {
    if (isScrolling) pause();
    setIsOpen(false);
  };

  const commitWpm = val => {
    const n = parseInt(val, 10);
    if (!isNaN(n) && n > 0) setWpm(n);
    else setWpmInput(String(wpm));
  };

  const actionsRef   = useRef({});
  actionsRef.current = {
    togglePlay: () => isScrolling ? pause() : start(),
    speedUp,
    speedDown,
    skipForward,
    skipBackward,
  };

  useEffect(() => {
    const handleKey = e => {
      if (!isOpen && !isScrolling) return;
      switch (e.code) {
        case 'Space':      e.preventDefault(); actionsRef.current.togglePlay();   break;
        case 'ArrowUp':    e.preventDefault(); actionsRef.current.speedUp();      break;
        case 'ArrowDown':  e.preventDefault(); actionsRef.current.speedDown();    break;
        case 'ArrowRight': e.preventDefault(); actionsRef.current.skipForward();  break;
        case 'ArrowLeft':  e.preventDefault(); actionsRef.current.skipBackward(); break;
        default: break;
      }
    };

    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, isScrolling]);

  return (
    <>
      <ToolbarBtnTooltip
        textKey="auto-scroll"
        active={isOpen || isScrolling}
        icon={<span className="material-symbols-outlined auto-scroll-icon" data-icon="slow_motion_video" aria-hidden="true" />}
        onClick={() => {
          setIsOpen(true); calcNow();
        }}
        disabled={false}
      />

      {isOpen && createPortal(
        <div className={`auto-scroll-panel${isRTL ? ' auto-scroll-panel--rtl' : ''}`}>
          <Tip isMobile={isMobileDevice} textKey="auto-scroll-close">
            <button aria-label={t('page-with-text.buttons.web.auto-scroll-close')} className="auto-scroll-close" onClick={handleClose}>
              <span className="material-symbols-outlined" data-icon="close" aria-hidden="true" />
            </button>
          </Tip>

          <div className="auto-scroll-player">
            <Tip isMobile={isMobileDevice} textKey="auto-scroll-skip-back">
              <button aria-label={t('page-with-text.buttons.web.auto-scroll-skip-back')} type="button" className="auto-scroll-skip" onClick={skipBackward}>
                <span className="material-symbols-outlined" data-icon="skip_previous" aria-hidden="true" />
              </button>
            </Tip>
            <Tip isMobile={isMobileDevice} textKey={isScrolling ? 'auto-scroll-pause' : 'auto-scroll-play'}>
              <button aria-label={t(isScrolling ? 'page-with-text.buttons.web.auto-scroll-pause' : 'page-with-text.buttons.web.auto-scroll-play')} type="button" className="auto-scroll-play-btn" onClick={() => isScrolling ? pause() : start()}>
                <span className="material-symbols-outlined" data-icon={isScrolling ? 'pause' : 'play_arrow'} aria-hidden="true" />
              </button>
            </Tip>
            <Tip isMobile={isMobileDevice} textKey="auto-scroll-skip-fwd">
              <button aria-label={t('page-with-text.buttons.web.auto-scroll-skip-fwd')} type="button" className="auto-scroll-skip" onClick={skipForward}>
                <span className="material-symbols-outlined" data-icon="skip_next" aria-hidden="true" />
              </button>
            </Tip>
          </div>

          {minsLeft !== null && (
            <div className="auto-scroll-time-left">
              {t('page-with-text.buttons.web.auto-scroll-time', { mins: Math.ceil(minsLeft) })}
            </div>
          )}

          <div className="auto-scroll-speed-section">
            <div className="auto-scroll-speed-label">{t('page-with-text.buttons.web.auto-scroll-speed')}</div>
            <div className="auto-scroll-speed-controls">
              <Tip isMobile={isMobileDevice} textKey="auto-scroll-slower">
                <button aria-label={t('page-with-text.buttons.web.auto-scroll-slower')} type="button" onClick={speedDown} disabled={wpm <= MIN_WPM}>
                  <span className="material-symbols-outlined" data-icon="remove" aria-hidden="true" />
                </button>
              </Tip>
              <input
                className="auto-scroll-speed-value"
                type="number"
                min={MIN_WPM}
                max={MAX_WPM}
                value={wpmInput}
                onChange={e => setWpmInput(e.target.value)}
                onBlur={e => commitWpm(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && commitWpm(e.target.value)}
              />
              <Tip isMobile={isMobileDevice} textKey="auto-scroll-faster">
                <button aria-label={t('page-with-text.buttons.web.auto-scroll-faster')} type="button" onClick={speedUp} disabled={wpm >= MAX_WPM}>
                  <span className="material-symbols-outlined" data-icon="add" aria-hidden="true" />
                </button>
              </Tip>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
};

export default AutoScrollBtn;

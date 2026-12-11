import { useEffect, useContext } from 'react';
import { useSelector } from 'react-redux';
import { settingsGetUIDirSelector } from '../redux/selectors';
import { DeviceInfoContext } from '../helpers/app-contexts';

// On mobile the Usersnap FEEDBACK button is moved to the side and rotated,
// so it doesn't cover the bottom text toolbar.
// The widget script is loaded with defer and usually appears after the app has mounted,
// so wait for <us-button> and its shadow root before styling it.
const StyleShadowDOM = () => {
  const { isMobile } = useContext(DeviceInfoContext);
  const uiDir        = useSelector(settingsGetUIDirSelector);
  const isLtr        = uiDir === 'ltr';

  useEffect(() => {
    if (!isMobile) return undefined;

    const sheet  = new CSSStyleSheet();
    const _style = isLtr ? '{transform: rotate(-90deg); bottom: 200px; right: 0; left: auto;}'
      : '{transform: rotate(90deg); bottom: 60px; left: 0; right: auto;}';
    sheet.replaceSync(`#appRoot ${_style} `);

    let shadow;
    const apply = () => {
      shadow = document.querySelector('us-button')?.shadowRoot;
      if (!shadow) return false;
      shadow.adoptedStyleSheets = [...shadow.adoptedStyleSheets, sheet];
      return true;
    };

    // the shadow root is attached after <us-button> is inserted, so a MutationObserver
    // on body is not enough — poll until it shows up (give up after ~1 min)
    let tries   = 0;
    const timer = !apply() && setInterval(() => {
      if (apply() || ++tries > 120) clearInterval(timer);
    }, 500);

    return () => {
      timer && clearInterval(timer);
      if (shadow) shadow.adoptedStyleSheets = shadow.adoptedStyleSheets.filter(s => s !== sheet);
    };
  }, [isLtr, isMobile]);

  return null;
};

export default StyleShadowDOM;

import { useEffect, useRef, useState } from 'react';

// Hides the site header while scrolling down and shows it again on scrolling up.
// Replaces react-headroom (unmaintained, React <= 18) with the same markup, class names and
// thresholds, so the header CSS (z-index, offset under the menu) applies unchanged.

const PIN_START      = 0; // at or above this scroll position the header sits in the page flow
const UP_TOLERANCE   = 5; // px scrolled up before the header comes back
const DOWN_TOLERANCE = 0; // px scrolled down before it hides

/**
 * What the header does when the page scrolls from lastY to y.
 * height: the header's height; state: 'unfixed' (in the page flow), 'pinned' (shown, fixed) or
 * 'unpinned' (hidden above the viewport). Returns 'pin', 'unpin', 'unpin-snap', 'unfix' or 'none'.
 */
export const headroomAction = (lastY, y, height, state) => {
  const down     = y >= lastY;
  const distance = Math.abs(y - lastY);
  const shown    = state === 'pinned' || state === 'unfixed';

  if (y <= PIN_START && state !== 'unfixed') return 'unfix';
  // still within the header's own height on the way down: let it scroll away with the page
  if (y <= height && down && state === 'unfixed') return 'none';
  // jumped past the header while it sat in the page flow: hide it without a transition
  if (y > height + PIN_START && down && state === 'unfixed') return 'unpin-snap';
  if (down && shown && y > height + PIN_START && distance > DOWN_TOLERANCE) return 'unpin';
  if (!down && !shown && (distance > UP_TOLERANCE || y <= height)) return 'pin';
  return 'none';
};

const VIEWS = {
  pin         : { translateY: '0', className: 'headroom headroom--pinned', animation: true, state: 'pinned' },
  unpin       : { translateY: '-100%', className: 'headroom headroom--unpinned', animation: true, state: 'unpinned' },
  'unpin-snap': { translateY: '-100%', className: 'headroom headroom--unpinned headroom-disable-animation', animation: false, state: 'unpinned' },
};
const UNFIXED = { translateY: '0', className: 'headroom headroom--unfixed', animation: false, state: 'unfixed' };

// Overscroll (rubber-band past the top or bottom) must not pin or unpin the header.
const isOutOfBound = y => {
  const { body, documentElement: html } = document;
  const scrollerHeight = Math.max(body.scrollHeight, html.scrollHeight, body.offsetHeight, html.offsetHeight, body.clientHeight, html.clientHeight);
  return y < 0 || y + (window.innerHeight || html.clientHeight) > scrollerHeight;
};

export const useHeadroom = () => {
  const innerRef            = useRef(null);
  const [height, setHeight] = useState(null);
  const [view, setView]     = useState(UNFIXED);
  const heightRef           = useRef(0);
  const viewRef             = useRef(UNFIXED);

  heightRef.current = height || 0;
  viewRef.current   = view;

  // The header's height: on mount and whenever it changes (search panel on phones, resize).
  useEffect(() => {
    const el = innerRef.current;
    if (!el) return undefined;

    // offsetHeight, as react-headroom: the logo overflows the bar, and scrollHeight would count it
    const measure = () => setHeight(el.offsetHeight);
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }

    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    let lastY   = window.scrollY;
    let ticking = false;
    let timer;

    const apply = action => {
      if (action === 'unfix') {
        // back in the page flow: drop the transform at once, then leave fixed positioning
        setView(v => ({ ...v, translateY: '0', className: 'headroom headroom--unfixed headroom-disable-animation', animation: false }));
        timer = setTimeout(() => setView(v => ({ ...v, state: 'unfixed' })), 0);
      } else if (VIEWS[action]) {
        setView(VIEWS[action]);
      }
    };

    const update = () => {
      const y = window.scrollY;
      if (!isOutOfBound(y)) {
        apply(headroomAction(lastY, y, heightRef.current, viewRef.current.state));
      }

      lastY   = y;
      ticking = false;
    };

    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(update);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      clearTimeout(timer);
    };
  }, []);

  return { innerRef, height, view };
};

const Headroom = ({ children }) => {
  const { innerRef, height, view } = useHeadroom();

  const style = {
    position : view.state === 'unfixed' ? 'relative' : 'fixed',
    top      : 0,
    left     : 0,
    right    : 0,
    zIndex   : 1,
    transform: `translate3D(0, ${view.translateY}, 0)`,
    ...(view.animation && { transition: 'all .2s ease-in-out' }),
  };

  return (
    <div className="headroom-wrapper" style={{ height: height || undefined }}>
      <div ref={innerRef} style={style} className={view.animation ? `${view.className} headroom--scrolled` : view.className}>
        {children}
      </div>
    </div>
  );
};

export default Headroom;

import { useEffect, useRef } from 'react';

/**
 * Tells Google Tag Manager about in-app page changes: a `virtual_page_view`
 * event on its dataLayer. The first page is skipped, since GTM's own tags
 * already count the page load. GTM needs a trigger on this event to send it
 * on (e.g. as a GA4 page_view).
 */
export const pushPageView = path => {
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({
    event        : 'virtual_page_view',
    page_path    : path,
    page_location: window.location.origin + path
  });
};

const GAPageView = ({ location: { pathname, search } }) => {
  const isFirst = useRef(true);

  useEffect(() => {
    if (isFirst.current) {
      isFirst.current = false;
      return;
    }

    pushPageView(pathname + search);
  }, [pathname, search]);

  return null;
};

export default GAPageView;

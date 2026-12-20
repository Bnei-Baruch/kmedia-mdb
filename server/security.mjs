/* eslint-disable quotes -- CSP tokens such as "'self'" must stay double-quoted */
import helmet from 'helmet';

// Kept in a dedicated module so the allow-lists stay easy to review and update.
const options = {
  frameguard: false, // we want to allow embed in iframes
  dnsPrefetchControl: false, // we use dns prefetch in index.html to speed things up.
  crossOriginEmbedderPolicy: false,
  contentSecurityPolicy: {
    directives: {
      'default-src': [
        "'self'",
        '*.kbb1.com',
        '*.kli.one',
        'kabbalahmedia.info',
        '*.kabbalahmedia.info',
        'archive', // suitcase
        '*.archive', // suitcase
        '*.usersnap.com',
        '*.twimg.com',
        '*.youtube.com',
        '*.youtube-nocookie.com',
        '*.google-analytics.com',
        '*.analytics.google.com',
        'analytics.google.com',
        '*.googletagmanager.com',
        '*.g.doubleclick.net',
        '*.kab.info',
        '*.kab.sh',
        '*.jwplayer.com',
        '*.jwpcdn.com', // jwplayer fetches its UI translations (translations/he.json)
        'cdn-cookieyes.com', // CookieYes CMP
        '*.cookieyes.com', // CookieYes config + consent log (connect-src falls back to default-src)
      ],
      'script-src': [
        "'self'",
        "'unsafe-inline'",
        "'unsafe-eval'",
        '*.google-analytics.com',
        '*.googletagmanager.com',
        'kabbalahmedia.info',
        'archive', // suitcase
        '*.usersnap.com',
        'cdnjs.cloudflare.com', // for pdf worker
        'cdn.jwplayer.com',
        '*.jwpcdn.com',
        '*.hlsjs.js',
        'blob:',
        'cdn-cookieyes.com', // CookieYes loader
      ],
      'style-src': ["'self'", "'unsafe-inline'", '*.googleapis.com'],
      'font-src': [
        "'self'",
        'data:',
        'fonts.gstatic.com',
        'cdnjs.cloudflare.com', // for sketches ionic icons. remove when possible
      ],
      'img-src': [
        "'self'",
        'data:',
        'blob:',
        '*.kbb1.com',
        'kabbalahmedia.info',
        '*.kabbalahmedia.info',
        'archive', // suitcase
        '*.archive', // suitcase
        'laitman.ru',
        'www.laitman.ru',
        'laitman.com',
        'laitman.es',
        'laitman.co.il',
        '*.google-analytics.com',
        '*.analytics.google.com',
        '*.googletagmanager.com',
        '*.g.doubleclick.net',
        '*.google.co.il',
        '*.google.com',
        '*.usersnap.com',
        '*.twimg.com',
        '*.jwpltx.com',
        'cdn-cookieyes.com', // CookieYes banner assets
      ],
      'media-src': [
        "'self'",
        'data:',
        'blob:',
        '*.kabbalahmedia.info',
        '*.kab.info',
        '*.kab.sh',
        '*.twimg.com', // videos in the Twitter feed
      ],
      // 'self' is required: the *. wildcard does not match the apex domain, and the
      // pdf.js worker is bundled and served from our own origin (/static/).
      'worker-src': ["'self'", 'blob:', '*.kabbalahmedia.info'],
      'frame-ancestors': ['*'],
      'object-src': ['*.youtube.com'],
    },
    browserSniff: false, // we're not targeting really old browsers
  },
};

const withUpgrade    = helmet(options);
// WebKit (Safari, the iPhone e2e projects) applies upgrade-insecure-requests to http://localhost too,
// asks for every script over https://localhost and the page stays blank. Chrome exempts localhost.
const withoutUpgrade = helmet({
  ...options,
  contentSecurityPolicy: {
    ...options.contentSecurityPolicy,
    directives: { ...options.contentSecurityPolicy.directives, 'upgrade-insecure-requests': null },
  },
});

const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1]|[\w.-]+\.localhost)(:\d+)?$/i;
export const isLocalHost = (host = '') => LOCAL_HOST.test(host);

// Security headers (CSP, frameguard, etc.); a local build leaves out upgrade-insecure-requests.
export const securityHeaders = (req, res, next) =>
  (isLocalHost(req.headers.host) ? withoutUpgrade : withUpgrade)(req, res, next);

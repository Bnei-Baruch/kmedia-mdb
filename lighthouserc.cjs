// Lighthouse CI config — https://github.com/GoogleChrome/lighthouse-ci/blob/main/docs/configuration.md
//
//   yarn lighthouse                 desktop, core pages, 3 runs each
//   yarn lighthouse:mobile          the same with mobile emulation (the site detects mobile by User-Agent)
//
// Env:
//   LH_BASE_URL   site to measure (default http://localhost:3001 — a production build: `yarn build && yarn start:prod`;
//                 the Vite dev server is meaningless for performance)
//   LH_PRESET     desktop | mobile (default desktop)
//   LH_ROUTES     core | all (default core). `all` = one URL per public route of src/route/routes.jsx
//   LH_LANGS      comma-separated (default he,en)
//   LH_RUNS       runs per URL (default 3; the median is asserted)
//   (Not LHCI_*: lhci reads LHCI_<NAME> as its own --<name> option, and LHCI_PRESET broke `lhci assert`.)

const BASE   = (process.env.LH_BASE_URL || 'http://localhost:3001').replace(/\/$/, '');
const PRESET = process.env.LH_PRESET === 'mobile' ? 'mobile' : 'desktop';
const LANGS  = (process.env.LH_LANGS || 'he,en').split(',').map(s => s.trim()).filter(Boolean);
const RUNS   = Number(process.env.LH_RUNS || 3);

// Content IDs are the same ones the e2e tests rely on (e2e/**).
const CORE_ROUTES = [
  '',
  'lessons',
  'lessons/daily/latest',
  'sources/hFeGidcS',
];

// Routes needing login (personal, bookmarks, playlists) or query state (excerpt) are left out.
const ALL_ROUTES = [
  '',
  'lessons',
  'lessons/daily/latest',
  'programs',
  'programs/c/ZXFhALqn',
  'programs/cu/QzW54n3t',
  'events',
  'events/c/kjJg1okl',
  'events/cu/XAsi5l26',
  'music',
  'music/c/Wf6hSJ3m',
  'publications',
  'publications/articles/c/qWEUE1Wg',
  'publications/articles/cu/xt21yW6c',
  'publications/blog/laitman-com/344634',
  'sources',
  'sources/hFeGidcS',
  'topics',
  'topics/VUpFlBnu',
  'persons/baal-hasulam',
  'likutim',
  'likutim/P47yOzSu',
  'sketches',
  'search?q=%D7%90%D7%95%D7%A8',
  'simple-mode',
  'help',
  'about',
];

const ALL    = process.env.LH_ROUTES === 'all';
const routes = ALL ? ALL_ROUTES : CORE_ROUTES;
const url    = LANGS.flatMap(lang => routes.map(r => `${BASE}/${lang}/${r}`));

module.exports = {
  ci: {
    collect: {
      url,
      numberOfRuns: RUNS,
      settings: {
        ...(PRESET === 'desktop' ? { preset: 'desktop' } : {}), // no preset = Lighthouse's mobile emulation
        chromeFlags: '--no-sandbox --headless=new',
        // Every page keeps the network busy after load, so Lighthouse would wait the full default 45s per run;
        // the metrics are captured long before that.
        maxWaitForLoad: 20000,
        // Keep CI page loads out of production analytics (GTM and whatever tags it loads, GA, chronicles).
        // The numbers then leave out GTM's cost; prod pays it, so expect prod to score a little lower.
        blockedUrlPatterns: [
          '*googletagmanager.com*',
          '*google-analytics.com*',
          '*analytics.google.com*',
          '*chronicles.kli.one*',
          // JW Player's analytics beacon only; the player library (cdn.jwplayer.com, *.jwpcdn.com) still loads
          '*jwpltx.com*',
        ],
      },
    },
    // Gates are set just below the Dec 2026 baseline (yarn lighthouse:all, prod and a local prod build):
    // they catch regressions, not the current state. Raise them as things get fixed.
    // `error` fails the run; `warn` only reports. Performance is machine/backend dependent — warn only.
    // With LH_ROUTES=all (search, publications… have known SEO/a11y gaps) everything is a warning.
    assert: {
      assertions: {
        'categories:performance'   : ['warn', { minScore: PRESET === 'desktop' ? 0.7 : 0.4, aggregationMethod: 'median-run' }],
        'categories:accessibility' : [ALL ? 'warn' : 'error', { minScore: PRESET === 'desktop' ? 0.7 : 0.65, aggregationMethod: 'median-run' }],
        'categories:best-practices': ['warn', { minScore: 0.85, aggregationMethod: 'median-run' }],
        'categories:seo'           : [ALL ? 'warn' : 'error', { minScore: 0.75, aggregationMethod: 'median-run' }],
        // Core Web Vitals "good" thresholds — targets, not gates
        'cumulative-layout-shift'  : ['warn', { maxNumericValue: 0.1, aggregationMethod: 'median-run' }],
        'largest-contentful-paint' : ['warn', { maxNumericValue: PRESET === 'desktop' ? 2500 : 4000, aggregationMethod: 'median-run' }],
        'total-blocking-time'      : ['warn', { maxNumericValue: PRESET === 'desktop' ? 200 : 600, aggregationMethod: 'median-run' }],
      },
    },
    upload: {
      target   : 'filesystem',
      outputDir: '.lighthouseci/reports',
    },
  },
};

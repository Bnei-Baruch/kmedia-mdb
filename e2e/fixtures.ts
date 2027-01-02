/**
 * Shared test fixtures.
 *
 * Specs import `test` / `expect` from here instead of '@playwright/test'.
 * For regular projects nothing changes. For the `android-*` projects
 * (enabled with ANDROID_E2E=1, see playwright.config.ts) every test runs in
 * the real Chrome on a connected Android device.
 *
 * Playwright connects to Chrome's DevTools socket over adb (CDP), so no Chrome flags
 * are needed — only USB (or Wi-Fi) debugging with this computer authorised
 * (`adb devices` lists the phone). Each test gets its own incognito-like context,
 * the phone's normal Chrome profile is not touched.
 *
 * ANDROID_SERIAL selects the device; otherwise the first physical device
 * (or the first emulator if there is none) is used.
 */
import { execFileSync } from 'child_process';
import { test as base, expect, chromium, type Browser } from '@playwright/test';

type Viewport = { width: number; height: number };

type WorkerFixtures = {
  androidDevice: boolean;
  _android: { browser: Browser; viewport: Viewport } | null;
};

const BASE        = process.env.BASE_URL || 'http://localhost:3000';
const CDP_PORT    = Number(process.env.ANDROID_CDP_PORT || 9223);
const CHROME_PKG  = 'com.android.chrome';
const CDP_SOCKET  = 'chrome_devtools_remote';

const adb = (serial: string, ...args: string[]) =>
  execFileSync('adb', ['-s', serial, ...args], { encoding: 'utf8' });

const pickSerial = () => {
  if (process.env.ANDROID_SERIAL) return process.env.ANDROID_SERIAL;

  const serials = execFileSync('adb', ['devices'], { encoding: 'utf8' })
    .split('\n').slice(1)
    .map(l => l.trim().split(/\s+/))
    .filter(([, state]) => state === 'device')
    .map(([s]) => s);
  const serial = serials.find(s => !s.startsWith('emulator-')) ?? serials[0];
  if (!serial) throw new Error('No Android device found: check `adb devices`');
  return serial;
};

// CookieYes throws this on every host not registered in its account (localhost, staging). It says
// nothing about our code; on production it would mean the banner is misconfigured, so it counts there.
const UNREGISTERED_HOST = /^Looks like your website URL has changed/;
const isProduction      = new URL(BASE).hostname === 'kabbalahmedia.info';
export const isOwnPageError = (message: string) => isProduction || !UNREGISTERED_HOST.test(message);
// staging-archive.kabbalahmedia.info and the other staging hosts.
export const isStaging = /^staging/.test(new URL(BASE).hostname);

// Where CookieYes is registered (production) its consent banner shows until a choice is made, and on
// phones it covers the bottom of the page, so taps on the text toolbar land on the banner. Every test
// starts as if the reader had clicked "Reject All": CookieYes's own cookie, nothing else changes.
const CONSENT_COOKIE = {
  name : 'cookieyes-consent',
  // Not url-encoded: CookieYes reads the value as is and shows the banner for an encoded one.
  value: 'consentid:e2e,consent:no,action:yes,necessary:yes,functional:no,analytics:no,performance:no,advertisement:no,other:no',
  url  : new URL(BASE).origin,
};

type TestFixtures = {
  // Uncaught errors on the page since the test started, without third-party noise (see isOwnPageError).
  pageErrors: string[];
};

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

const connectChrome = async (serial: string) => {
  // Chrome opens its DevTools socket only while running.
  adb(serial, 'shell', 'am', 'start', '-n', `${CHROME_PKG}/com.google.android.apps.chrome.Main`);
  for (let i = 0; i < 20 && !adb(serial, 'shell', 'cat', '/proc/net/unix').includes(`@${CDP_SOCKET}`); i++) {
    await sleep(500);
  }

  adb(serial, 'forward', `tcp:${CDP_PORT}`, `localabstract:${CDP_SOCKET}`);
  return chromium.connectOverCDP(`http://localhost:${CDP_PORT}`);
};

// A local server is reachable from the device only through `adb reverse`.
const reversePort = (serial: string) => {
  const { hostname, port } = new URL(BASE);
  if (!['localhost', '127.0.0.1'].includes(hostname)) return;
  const p = port || '80';
  adb(serial, 'reverse', `tcp:${p}`, `tcp:${p}`);
};

export const test = base.extend<TestFixtures, WorkerFixtures>({
  pageErrors: async ({ page }, use) => {
    const errors: string[] = [];
    page.on('pageerror', err => isOwnPageError(err.message) && errors.push(err.message));
    await use(errors);
  },

  androidDevice: [false, { option: true, scope: 'worker' }],

  _android: [async ({ androidDevice }, use) => {
    if (!androidDevice) {
      await use(null);
      return;
    }

    const serial  = pickSerial();
    reversePort(serial);
    const browser = await connectChrome(serial);

    // Viewport can't be emulated on Android Chrome (Browser.setWindowBounds is refused),
    // so contexts use the real screen. Measure it once for page.viewportSize().
    const probe = await browser.newContext({ viewport: null });
    const page  = await probe.newPage();
    await page.setContent('<meta name="viewport" content="width=device-width, initial-scale=1">');
    const viewport = await page.evaluate(() => ({ width: window.innerWidth, height: window.innerHeight }));
    await probe.close();

    await use({ browser, viewport });

    await browser.close(); // disconnects; Chrome on the device keeps running
    adb(serial, 'forward', '--remove', `tcp:${CDP_PORT}`);
  }, { scope: 'worker' }],

  // Regular projects keep Playwright's default context. (On Android that default one is
  // still created in a local headless browser, but nothing uses it.)
  context: async ({ _android: android, context, baseURL }, use) => {
    if (!android) {
      await context.addCookies([CONSENT_COOKIE]);
      await use(context);
      return;
    }

    const ctx = await android.browser.newContext({ viewport: null, hasTouch: true, baseURL });
    await ctx.addCookies([CONSENT_COOKIE]);
    await use(ctx);
    await ctx.close();
  },

  page: async ({ _android: android, page }, use) => {
    if (android) {
      page.viewportSize = () => android.viewport;

      // Chrome on a real device always has background requests in flight, so 'networkidle'
      // is never reached. It's only used before screenshots, which aren't compared here.
      const waitForLoadState = page.waitForLoadState.bind(page);
      page.waitForLoadState  = (state, options) =>
        waitForLoadState(state === 'networkidle' ? 'load' : state, options);
    }
    await use(page);
  },
});

export { expect };

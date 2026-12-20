/**
 * Smoke tests in real Safari on a USB-connected iPhone (`yarn e2e:ios`).
 *
 * Playwright can't drive Safari on iOS, so these run on WebdriverIO + Apple's safaridriver,
 * (started in onPrepare below). One-time setup:
 *   - iPhone: Settings → Safari → Advanced → Web Inspector and Remote Automation ON;
 *     Developer Mode ON (Settings → Privacy & Security); "Trust this computer" accepted.
 *   - Mac: the phone shows up in `xcrun xctrace list devices` (not under "Offline").
 *
 * The phone opens the site over Wi-Fi, so it must be on the same network as the Mac and the
 * server must listen on all interfaces: the SSR server (`yarn start`, port 3001) already does,
 * Vite needs `yarn start-js --host`. A localhost BASE_URL is rewritten to the Mac's LAN IP.
 *
 * Env: BASE_URL (default http://localhost:3000), IOS_HOST (the Mac's IP as seen from the phone,
 * default: Wi-Fi address), IOS_UDID (device id, if several are connected),
 * IOS_DRIVER_PORT (safaridriver port, default 4799).
 * Specs are *.e2e.ts so Playwright (testDir ./e2e) doesn't pick them up.
 */
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { spawn, type ChildProcess } from 'node:child_process';

// Wi-Fi (en0) first: the phone reaches the Mac over Wi-Fi. Link-local 169.254.* is skipped.
const lanIp = () => {
  if (process.env.IOS_HOST) return process.env.IOS_HOST;
  const nets = os.networkInterfaces();
  const ifaces = [...(nets.en0 ?? []), ...Object.values(nets).flat()];
  const ip = ifaces.find(i => i && i.family === 'IPv4' && !i.internal && !i.address.startsWith('169.254.'))?.address;
  if (!ip) throw new Error('No LAN IPv4 address: connect the Mac to the same Wi-Fi as the iPhone');
  return ip;
};

const baseUrl = (() => {
  const url = new URL(process.env.BASE_URL || 'http://localhost:3000');
  if (['localhost', '127.0.0.1'].includes(url.hostname)) url.hostname = lanIp();
  return url.origin;
})();

const resultsDir = path.resolve('test-results/ios');

const capabilities = {
  browserName: 'safari',
  platformName: 'iOS',
  'safari:deviceType': 'iPhone',
  ...(process.env.IOS_UDID ? { 'safari:deviceUDID': process.env.IOS_UDID } : {}),
  // Default is 300s per page: an unreachable server would make every test hang for 5 minutes.
  timeouts: { pageLoad: 60_000 },
};

// safaridriver discovers devices a moment after it starts listening: a session requested
// right away fails with "Some devices were found, but could not be used" and no reason,
// which is what WebdriverIO's own driver startup does. So start it here, and wait until it
// can open (and close) a session on the phone before the tests connect to it.
const DRIVER_PORT = Number(process.env.IOS_DRIVER_PORT || 4799);
const driverUrl   = `http://localhost:${DRIVER_PORT}`;
let driver: ChildProcess | undefined;

// Setup failures stop the run: WebdriverIO's own SevereServiceError isn't recognised from a
// tsx-loaded config (different module instance), and the tests would then run anyway.
class SetupError extends Error {}

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

const driverPost = async (path: string, body: object) => {
  const res = await fetch(`${driverUrl}${path}`, {
    method : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body   : JSON.stringify(body),
  });
  return (await res.json()).value;
};

// The Mac reaching the server doesn't mean the phone does (other network, Wi-Fi client
// isolation). Open the site in the probe session; without a response Safari stays on about:blank.
const phoneReachesSite = async (sessionId: string) => {
  await driverPost(`/session/${sessionId}/url`, { url: `${baseUrl}/en/` });
  for (let i = 0; i < 20; i++) {
    const href = await driverPost(`/session/${sessionId}/execute/sync`, { script: 'return location.href', args: [] });
    if (typeof href === 'string' && href.startsWith(baseUrl)) return true;
    await sleep(1_000);
  }
  return false;
};

const waitForDevice = async () => {
  let lastError = '';
  for (let i = 0; i < 30; i++) {
    try {
      const value = await driverPost('/session', {
        capabilities: { alwaysMatch: { ...capabilities, pageLoadStrategy: 'none' } },
      });
      if (value?.sessionId) {
        let reachable = false;
        try {
          reachable = await phoneReachesSite(value.sessionId);
        } finally {
          // safaridriver allows one session per device: always close the probe's.
          await fetch(`${driverUrl}/session/${value.sessionId}`, { method: 'DELETE' }).catch(() => {});
        }

        if (!reachable) {
          throw new SetupError(
            `The iPhone can't open ${baseUrl}: put it on the same Wi-Fi as the Mac ` +
            '(guest/office networks often block device-to-device traffic) or set IOS_HOST.');
        }
        return;
      }
      lastError = value?.message ?? JSON.stringify(value);
    } catch (e) {
      if (e instanceof SetupError) throw e;
      lastError = String(e); // driver not listening yet
    }
    await sleep(1_000);
  }
  throw new SetupError(`iPhone is not available to safaridriver: ${lastError}`);
};

// Fail fast with a clear message instead of long Safari timeouts in every test.
const prepare = async () => {
  try {
    // 'manual': any answer counts, even a redirect to an address the Mac can't reach.
    await fetch(baseUrl, { redirect: 'manual', signal: AbortSignal.timeout(10_000) });
  } catch {
    throw new SetupError(`${baseUrl} is not reachable. Is the server running and listening on all interfaces?`);
  }
  console.log(`iOS e2e against ${baseUrl}`);

  driver = spawn('/usr/bin/safaridriver', [`--port=${DRIVER_PORT}`], { stdio: 'inherit' });
  await waitForDevice();
};

export const config: WebdriverIO.Config = {
  runner: 'local',
  specs: ['./*.e2e.ts'],
  maxInstances: 1, // one phone, one Safari session

  capabilities: [capabilities],
  // Connect to the driver started in onPrepare instead of letting WebdriverIO start one.
  hostname: 'localhost',
  port: DRIVER_PORT,

  baseUrl,
  logLevel: 'warn',
  strictSelectors: false, // $() takes the first match, like Playwright's .first()
  waitforTimeout: 30_000,
  connectionRetryTimeout: 120_000,
  connectionRetryCount: 1,

  framework: 'mocha',
  mochaOpts: { ui: 'bdd', timeout: 120_000 },
  reporters: ['spec'],

  onPrepare: async () => {
    try {
      await prepare();
    } catch (e) {
      driver?.kill(); // onComplete doesn't run when onPrepare fails
      console.error(`\n${e instanceof SetupError ? e.message : e}\n`);
      process.exit(1);
    }
  },

  onComplete: () => {
    driver?.kill();
  },

  afterTest: async (test, _ctx, { passed }) => {
    if (passed) return;
    fs.mkdirSync(resultsDir, { recursive: true });
    const name = `${test.parent} ${test.title}`.replace(/[^\w-]+/g, '_').slice(0, 120);
    await browser.saveScreenshot(path.join(resultsDir, `${name}.png`));
  },
};

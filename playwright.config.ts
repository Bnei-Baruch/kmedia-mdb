import { defineConfig, devices } from '@playwright/test';

const isCI = !!process.env.CI;
// Run the mobile specs in Chrome on a connected Android device (see e2e/fixtures.ts).
const isAndroid = !!process.env.ANDROID_E2E;

const BASE = process.env.BASE_URL || 'http://localhost:3000';
const baseEN = `${BASE}/en/`;
const baseHE = `${BASE}/he/`;
// A local https build (yarn certs) uses a certificate only this machine trusts; Playwright's
// bundled browsers may not read that trust store, so accept it there. Never for a real host.
const isLocalHttps = /^https:\/\/(localhost|127\.0\.0\.1|\[::1]|[\w.-]+\.localhost)(:\d+)?(\/|$)/i.test(BASE);

export default defineConfig<{}, { androidDevice: boolean }>({
  testDir: './e2e',
  fullyParallel: true,
  retries: isCI ? 2 : 0,
  workers: isCI || isAndroid ? 1 : undefined,
  reporter: [['html', { open: 'never' }], ['list']],

  expect: { timeout: 15_000 },

  use: {
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    ignoreHTTPSErrors: isLocalHttps,
  },

  projects: [
    // LTR — English
    {
      name: 'desktop-en',
      use: { ...devices['Desktop Chrome'], baseURL: baseEN },
      testIgnore: '**/*-mobile.spec.ts',
    },
    {
      name: 'mobile-en',
      use: { ...devices['iPhone 14'], baseURL: baseEN },
      testIgnore: '**/*-desktop.spec.ts',
    },

    // RTL — Hebrew
    {
      name: 'desktop-he',
      use: { ...devices['Desktop Chrome'], baseURL: baseHE },
      testIgnore: '**/*-mobile.spec.ts',
    },
    {
      name: 'mobile-he',
      use: { ...devices['iPhone 14'], baseURL: baseHE },
      testIgnore: '**/*-desktop.spec.ts',
    },

    // Real Android device — only with ANDROID_E2E=1 (one device → one worker).
    // Snapshot baselines are prod screenshots in iPhone 14 size, so screenshots aren't compared here.
    ...(isAndroid ? [
      {
        name: 'android-en',
        use: { baseURL: baseEN, androidDevice: true },
        timeout: 90_000, // a real phone is slower than desktop emulation
        testIgnore: '**/*-desktop.spec.ts',
        ignoreSnapshots: true,
      },
      {
        name: 'android-he',
        use: { baseURL: baseHE, androidDevice: true },
        timeout: 90_000,
        testIgnore: '**/*-desktop.spec.ts',
        ignoreSnapshots: true,
      },
    ] : []),
  ],

  snapshotPathTemplate: 'e2e/snapshots/{projectName}/{testFilePath}/{arg}{ext}',
});

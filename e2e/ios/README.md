# iOS e2e: smoke tests in real Safari on an iPhone

```bash
BASE_URL=https://kabbalahmedia.info yarn e2e:ios   # production
BASE_URL=http://localhost:3001 yarn e2e:ios        # local SSR server (see "Local server")
```

Playwright can't drive Safari on iOS: its WebKit is a desktop build, and real iOS Safari only speaks
WebDriver (`safaridriver`) or the WebKit Inspector protocol. So this suite runs on
**WebdriverIO + Apple's `safaridriver`**, separately from the Playwright specs.
The Playwright `mobile-*` projects still cover iPhone layout in WebKit emulation; this suite checks the
real thing: the real iOS User-Agent, viewport, fonts and Safari quirks.

## Files

| File | |
|---|---|
| `wdio.conf.ts` | Config: starts `safaridriver`, waits for the phone, checks that the phone can open the site, then runs the specs |
| `helpers.ts` | `open(lang, path)` waits for `.layout` and for the local Keycloak reload; `horizontalOverflow()` |
| `smoke.e2e.ts` | For `en` and `he`: home, lessons list, lesson item (mobile player, no volume control), no horizontal scroll, `<html dir>` |

Specs are named `*.e2e.ts`, so Playwright (`testDir: ./e2e`) doesn't pick them up.
Failed tests save a screenshot to `test-results/ios/`.

## One-time setup

**iPhone**
1. Settings → Apps → Safari → Advanced: turn on **Web Inspector** and **Remote Automation**.
2. Settings → Privacy & Security → **Developer Mode** on. The phone restarts and asks to confirm.
3. Connect it by USB and accept **Trust this computer**.

**Mac**
- `xcrun xctrace list devices` lists the phone under `== Devices ==`, not under `Offline`.
- `safaridriver` comes with Safari (`/usr/bin/safaridriver`); there's nothing to install.

## Local server

The phone opens the site **over the network**, not over USB (iOS has no equivalent of `adb reverse`):
- A `localhost` / `127.0.0.1` in `BASE_URL` is replaced with the Mac's Wi-Fi IP (`en0`).
- The server must listen on all interfaces. The SSR server (`yarn start`, port 3001) already does;
  Vite needs `yarn start-js --host`.
- **The iPhone and the Mac must be on the same network, and it must allow device-to-device traffic.**
  Office and guest Wi-Fi often block it (client isolation). Quick check: open `http://<Mac IP>:3001/en/`
  in Safari on the phone.
- If Wi-Fi doesn't work, turn on the iPhone's Personal Hotspot and connect the Mac to it by USB.
  The Mac gets an address like `172.20.10.x`; pass it with `IOS_HOST` if it isn't picked up.
- **Keycloak must accept the Mac's IP.** Every page load runs Keycloak check-sso with the page as its
  `redirect_uri`. The `kmedia-public` client accepts `localhost` and production, but not a LAN IP:
  the phone then stops on Keycloak's "Invalid parameter: redirect_uri" page, and the run fails with
  `Keycloak rejects http://<IP>:3001 as a redirect_uri`. A Keycloak admin has to add
  `http://<Mac IP>:3001/*` to the client's Valid Redirect URIs; until then, run against a deployed site.
- Note: `/` redirects to `REACT_APP_BASE_URL` from `.env` (`http://localhost:3000/`), which the phone
  can't open. The specs always open `/en/...` and `/he/...` directly.

## Environment variables

| Variable | Default | |
|---|---|---|
| `BASE_URL` | `http://localhost:3000` | Site under test |
| `IOS_HOST` | Wi-Fi IP of the Mac | Replaces `localhost` in `BASE_URL` |
| `IOS_UDID` | first iPhone | Device id when several are connected (`xcrun xctrace list devices`) |
| `IOS_DRIVER_PORT` | `4799` | `safaridriver` port |

## Why the config does what it does

- **Starts `safaridriver` itself instead of letting WebdriverIO start it.** `safaridriver` finds devices a
  moment after it starts listening. A session requested right away fails with
  `Some devices were found, but could not be used:` and no reason, and that's exactly the timing
  WebdriverIO's own startup has. The config retries a probe session for up to 30 s.
- **Opens the site from the probe session before running tests.** The Mac being able to reach the
  server doesn't mean the phone can. If the phone can't, Safari stays on `about:blank`, and each
  `browser.url()` would hang until the page-load timeout. The probe fails the run in ~20 s with a clear
  message instead.
- **`timeouts.pageLoad: 60s`** (the default is 300 s per page).
- **Setup errors call `process.exit(1)`.** WebdriverIO's `SevereServiceError` isn't recognised from a
  tsx-loaded config (it gets a different module instance), so the tests would still start.
- **`strictSelectors: false`.** In WebdriverIO v10, `$()` throws when a selector matches more than one
  element. This makes `$()` take the first match, like Playwright's `.first()`.

## Troubleshooting

| Message | Fix |
|---|---|
| `Web Inspector is not enabled on device` | See the iPhone setup above |
| `device is not paired` | Unlock the phone and accept "Trust this computer". This also appears for other USB devices, such as an Android phone; ignore it there |
| `iPhone is not available to safaridriver: …` | The phone is locked, offline in `xctrace`, or still applying settings: unlock it and retry |
| `The iPhone can't open http://…` | The network: see "Local server" |
| `Keycloak rejects http://… as a redirect_uri` | The Mac's IP isn't allowed by the Keycloak client: see "Local server" |
| `the app did not get ready: …` | The page did not hydrate in 30 s: a JS error, or Keycloak did not answer. Open the url in Safari on the phone and check Web Inspector |
| `signal-exit does not provide an export named 'onExit'` | Broken `node_modules` layout: `rm -rf node_modules/execa && yarn install` |
| `Error getting context: unknown command` (WARN) | Harmless: WebdriverIO asks for a command `safaridriver` doesn't have |

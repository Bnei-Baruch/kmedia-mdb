# E2E: failing tests TODO

Run: 2026-12-09, project `desktop-en`, `BASE_URL=http://localhost:3001`, `--ignore-snapshots`.
Each test below fails **on both** `master` (c80aa84df) and the RTK stack (`rtk/29-rtk-errors`, PR #1215),
so they are pre-existing, not regressions from the stack. Result: 42 failed / 210 passed.

Run again with:
```sh
BASE_URL=http://localhost:3001 npx playwright test --project=desktop-en --ignore-snapshots
```

## 1. `waitForLoadState('networkidle')` times out (30s) — 20 tests

Cause: the Keycloak health check (`src/pkg/ksAdapter/adapter.js`) never read the response body, so the
browser kept that request open and the page never went network-idle. Fixed by reading the body; the
tests below now get past the wait (some still fail for reasons listed in the other sections).

- [ ] `lessons/lesson-item.spec.ts:55` — materials tab "sources" renders content
- [ ] `lessons/lesson-item.spec.ts:55` — materials tab "transcription" renders content
- [ ] `lessons/lesson-item.spec.ts:55` — materials tab "sketches" renders content
- [ ] `lessons/lesson-item.spec.ts:55` — materials tab "downloads" renders content
- [ ] `sources/source-item-responsive-desktop.spec.ts:52` — desktop snapshot matches
- [ ] `sources/source-item-responsive-desktop.spec.ts:87` — snapshot at tablet (768px)
- [ ] `sources/source-item-responsive-desktop.spec.ts:87` — snapshot at computer (1200px)
- [ ] `sources/source-item-responsive-desktop.spec.ts:87` — snapshot at large (1490px)
- [ ] `sources/source-item-responsive-desktop.spec.ts:87` — snapshot at widescreen (1920px)
- [ ] `sources/source-item.spec.ts:66` — source page matches snapshot
- [ ] `sources/source-item.spec.ts:78` — source page with TOC open matches snapshot
- [ ] `sources/sources-list.spec.ts:41` — clicking a source link navigates to source route
- [ ] `topics/topics-list.spec.ts:38` — clicking a topic link navigates to topic route
- [ ] `with-text/text-layout-desktop.spec.ts:57` — desktop snapshot matches
- [ ] `with-text/text-layout-desktop.spec.ts:86` — snapshot at tablet / computer / large / widescreen (4 tests)
- [ ] `with-text/text-layout.spec.ts:68` — default view matches snapshot
- [ ] `with-text/text-layout.spec.ts:79` — search bar open matches snapshot

## 2. WithText layout (text page) — 11 tests

- [ ] `with-text/text-layout-desktop.spec.ts:20` and `:79` (×4 widths) — strict mode violation:
      `.text__content-wrapper` matches **2 elements** (5 tests)
- [ ] `with-text/text-layout-desktop.spec.ts:28` — toolbar is at the top: expected `< 120`, got `12162` (toolbar sits far down the page)
- [ ] `with-text/text-layout-desktop.spec.ts:36` — `.text__search_on_page input` doesn't get focus when search opens
- [ ] `with-text/text-layout-desktop.spec.ts:44` — `.text__search_on_page` not visible (search bar ↔ toolbar)
- [ ] `with-text/text-layout.spec.ts:23` — `.text__content-wrapper` not visible
- [ ] `with-text/text-layout.spec.ts:29` — search bar doesn't appear on search button click
- [ ] `with-text/text-layout.spec.ts:39` — search bar close: `.text__search_on_page` not visible

## 3. Elements not found (selectors out of date after the Tailwind migration, or a real bug) — 11 tests

- [ ] `bookmarks/bookmarks.spec.ts:29` — `footer` not visible
- [ ] `lessons/lesson-item.spec.ts:19` — sidebar with playlist: `.max-w-[36%]` not visible
- [ ] `lessons/lessons-responsive-desktop.spec.ts:33` — sidebar: `.max-w-[36%]` not visible
- [ ] `lessons/lessons-list.spec.ts:29` — pagination `.ui.pagination, [aria-label="Pagination"]` not visible
- [ ] `simple-mode/simple-mode-responsive-desktop.spec.ts:12` — calendar `.DayPicker` not visible
- [ ] `simple-mode/simple-mode.spec.ts:48` — prev-day button: `waitForURL` timeout, URL doesn't change
- [ ] `sources/sources-responsive-desktop.spec.ts:41` — source list columns: got `NaN`, expected `> 1`
- [ ] `topics/topic-item.spec.ts:5` — breadcrumb `nav ol` not visible
- [ ] `topics/topic-item.spec.ts:22` — `.media_item` not visible
- [ ] `topics/topic-item.spec.ts:31` — pagination `[aria-label="Pagination"]` not visible
- [ ] `topics/topics-list.spec.ts:24` — `.search-omnibox` not visible

## 4. Unstable / environment (failed on master only, passed on the branch)

- [ ] "no errors" tests catch a console error from **CookieYes** on `localhost`
      ("website URL has changed"). Ignore CookieYes messages in the error collector.
      Affected: `lessons/lessons-list.spec.ts:38` (tabs series, women), `search/search.spec.ts:14`,
      `simple-mode/simple-mode.spec.ts:13`
- [ ] `seo/bot-rendering-desktop.spec.ts:42` — `/programs` for bot UA has no `media_item` (dev HTML) — flaky?
- [ ] `sources/sources-responsive-desktop.spec.ts:14` — authors list `display` is `block`, expected `flex` — flaky?

## Not checked yet

- [ ] Projects `desktop-he`, `mobile-en`, `mobile-he`

---

# New functional tests: WithText and WithPlayer

Priorities come from real usage in `~/projects/archive-analytics/findings.md` (Chronicles, site, 2025-10 … 2026-10):
- **Source text = a book during the morning lesson** (F9): ~800 devices/day open `/sources/<uid>`, 66% desktop,
  96% land directly by link (first page of the session), 17% of those links point to a quote (`srchstart`). Text language switch — 1–2%.
- **Today's lesson in recording** (F10): ~1.9k devices/day, 65% mobile, 60% listen to the translator's audio track,
  28% come from the previous unit (next part), 5–10% open a fragment (`sstart`/`send`), 85% of fragments come from shared links.
- **Unit page tabs per week** (users): transcription 1832, downloads 1097, sources 856, summary 148, research 6.
- Recommendations and "My" as a path to content — ≤2%; "My" is used by logged-in users only.

Implemented in PR #1217: `e2e/with-text/text-functional.spec.ts`, `e2e/player/player-functional-{desktop,mobile}.spec.ts`.
Run them with `--workers=1` locally: with 4 workers the dev server can't keep up with video streams and pages time out.

## WithText — P1
- [x] Direct open of `/sources/<uid>` as the first page (cold load, SSR): text, title, TOC render; no console errors
- [x] Quote link `?srchstart=…&srchend=…`: fragment highlighted and scrolled into view (17% of entries)
- [x] Create a quote link: select text → share/copy → URL has `srchstart`/`srchend`; opening it highlights the same text
- [x] TOC: click a chapter → opens it, URL updated
- [ ] TOC: back/forward restores position
- [x] Text settings: zoom ±, theme; theme persists after reload
- [ ] **Bug:** font sans-serif has no effect (`.is-sans-serif` has no CSS rule, `.en_styles` forces Georgia; prod too) — test is `test.fail()`
- [x] Search on page: type → highlights, next/prev, counter, close clears highlight
- [x] Toolbar on desktop hides while scrolling down and comes back on scroll up (same as prod, not sticky)
- [x] Hebrew UI: `rtl`, `lang=he`
- [ ] Same check for ru/es UI
## WithText — P2
- [x] Language switch of the text (`LanguageTextBtn`) — rare (1–2%), but must not break
- [ ] Scan toggle: PDF scan shows, zoom, download
- [x] Copy link to selection, download text, print (stub `window.print`)
- [ ] Share modal
- [ ] Auto-scroll start/stop/speed, scroll-to-top button
- [x] Anonymous: bookmark → login prompt (desktop toolbar and mobile "more" menu)
- [ ] Anonymous: note / label → login prompt
## WithText — P3 (needs a Keycloak test user)
- [ ] Notes: create, edit, delete; bookmarks and labels show up in "My"

## WithPlayer — P1
- [x] Mobile (iPhone UA): play → timecode moves, pause stops it; tap shows/hides controls (65% of today's lesson views are mobile)
- [x] Audio language / translator track: switching changes the HLS audio track; choice persists for the next unit
- [ ] Check: the language is not kept after page reload (back to the UI language) — intended?
- [x] Audio ↔ video (`MediaTypeControl`): source changes (`no_video=true`), `mediaType` in URL
- [x] Fragment link `?sstart=…&send=…`: starts at `sstart`, `SlicesBar` shows the slice (desktop and mobile)
- [ ] Stops at `send`
- [x] Create a fragment: share panel start → URL contains `sstart`; reset to full clears it
- [x] Next part: next button (desktop), playlist tab (mobile)
- [ ] Auto-advance at the end of the file
- [x] Seek: progress bar click and ±5s buttons change current time
- [x] Materials tabs in usage order — transcription, downloads, sources, summary: each renders real content
      (fix `networkidle` timeouts first); `?activeTab=` opens the right tab
- [x] Downloads: links answer (ranged GET — the CDN returns 405 for HEAD)
- [ ] Downloads: language filter works
## WithPlayer — P2
- [x] Rate: `video.playbackRate` really changes
- [ ] Quality and subtitles toggles
- [x] Lesson date picker opens the lesson of the chosen date (Asia/Jerusalem and America/New_York) — **bug found and fixed in #1217**: east of UTC it opened the previous day
- [ ] Transcription tab → WithText features work inside the unit page (search, settings)
- [ ] Recommendations load and a click opens another unit (low usage, smoke only)
- [x] Anonymous: save to playlist → login prompt
- [ ] Tag for anonymous opens the tagging panel, not a login prompt — check if intended

## Both pages
- [ ] No console errors (filter CookieYes on localhost), no hydration error #418
- [x] SSR: `<title>`, `og:*`, canonical for the unit page; text and `<article lang>` for the source page
- [ ] **Bug:** back/forward changes `?activeTab` but not the active tab (prod too) — test is `test.fail()`
- [ ] Back/forward restores time, language, scroll position

## Chronicles events in e2e
Intercept `POST …/appends` and assert the payload, so analytics doesn't break silently during refactors (RTK stack, PR #1180–1215).
Spec: `e2e/chronicles/chronicles.spec.ts`; unit test: `src/helpers/__tests__/clientChronicles.test.js` (PR #1216).
- [x] `/cu/<uid>` → `unit-page-enter` with `unit_uid`
- [x] `/c/<uid>` → `collection-page-enter` with `collection_uid` (was `undefined`, fixed in #1216)
- [x] query-only change (`?activeTab=`) sends no page leave/enter (was sent on every URL change, fixed in #1216)
- [x] unit materials tab → `tab-select` with `unit_uid`, `tab` (new in #1216)
- [x] closing the tab delivers `page-leave` (`pagehide` + keepalive, #1216; unit test only — Playwright aborts intercepted requests on unload)
- [ ] play/pause → `player-play` / `player-stop` with `unit_uid`, `file_uid`, `file_language`, `current_time`, `duration`
- [ ] search → `search`, click on result → `search-selected` with `searchId`, `rank`
- [ ] download button → `download` with `url`, `uid`
- [ ] logged-in user (needs a Keycloak test user): `keycloak_id` is the user id; login/logout during the session is reflected
      (today `auth/*` actions never reach `onAction`, so `keycloakId` is set once at startup)

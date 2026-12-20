# v4 comparison — what came from where

> This folder is the base dashboard with the v4 improvements below applied; the same files are pushed to https://github.com/revatverma/model-radar (branch `main`) and served at https://radar.revai.dev/.

Model Radar v4 is a new folder (`ai-models-radar-v4`). No existing folder was modified.

| Source folder | What it was | What v4 takes | What v4 leaves behind |
|---|---|---|---|
| **`ai-models-radar`** (base — live on GitHub Pages at https://radar.revai.dev/) | Original dashboard + static-site deployment pipeline | **Everything as the base**: Overview / Models / Platforms / Compare / Sources, 340 models, 4 charts with table twins, market intel, static export (`scripts/export-static.mjs`), static mode + cache-buster, CSP/OG meta, `CNAME`, 14-check `scripts/security-check.mjs`, preview server, GitHub Actions + Netlify config, `DEPLOYMENT.md` | Nothing removed |
| **`ai-models-radar-v2`** | FREE edition variant (default FREE) + BEST toggle | FREE edition logic and copy, edition CSS, leaderboard/spotlight sections (as part of the v2-best merge below) | Default-FREE behaviour (v4 defaults to ALL) |
| **`ai-models-radar-v2-best`** | BEST edition default (with FREE toggle) | Edition switch UI and logic (extended with a new **ALL** mode), hero stats, KPIs, charts, leaderboard, spotlight, free-tier charts, edition-aware Sources cards | BEST-only default scope (v4 adds ALL as default so the full 340-model base view is preserved) |
| **`ai-models-radar-v3`** | v2-best + AI assistant front-end (`ai.js`) | Nothing unique beyond v3-deploy (v3 is a subset of v3-deploy) | AI assistant |
| **`ai-models-radar-v3-deploy`** | v3 + hardened server, Docker/Render configs, security docs & tests | Hardened `server.mjs` (security headers, CSP, host guard, refresh rate limit + cooldown, SSE cap, timeouts, allowlist), `Dockerfile`, `render.yaml`, `.env.example`, `SECURITY.md`, `DEPLOY.md`, `security-test.mjs` ideas, static source guard | **AI assistant removed** (`public/ai.js`, `POST /api/ai`, OpenRouter key handling, AI rate limits and prompt forwarding — kept in v3/v3-deploy only); serverless/static variants (redundant with the base static pipeline) |

## New in v4 (not in any earlier folder)
- **ALL edition (default)** alongside FREE and BEST: ALL shows the full 340-model catalogue (same scope as the live base); BEST shows the 40 benchmarked models; FREE shows the 13 zero-cost / free-tier models. The choice is remembered in `localStorage` (`modelRadar.edition.v4`).
- **Same-origin `Origin` guard** on `POST /api/refresh` (cross-origin → 403) and a stricter default host guard (loopback binds only answer to localhost; `ALLOWED_HOSTS` for production).
- **Default bind `127.0.0.1:8792`**; `CNAME` is not served by the Node server; API surface is only `/api/models`, `/api/status`, `/api/refresh`, `/api/events`, `/api/health`.
- **Offset GitHub cron** `7,37 * * * *` (avoids GitHub's top-of-hour high-load window that delayed the base's `*/30` schedule).
- `security-test.mjs` now checks 10 endpoint behaviours including `/api/ai` and `/ai.js` returning 404 and no AI strings in served HTML.

## Verification results (local, 20 Dec 2026)
| Check | Result |
|---|---|
| `npm run check` (syntax) | PASS |
| `node security-check.mjs` (source guard) | **12/12 PASS** |
| `node security-test.mjs` (isolated endpoint tests) | **10/10 PASS** |
| `node scripts/export-static.mjs` | 340 models · 57 labs · 452 variants · 330 platforms · dist 1,303 KB |
| `node scripts/security-check.mjs` (dist scan) | **14/14 PASS** |
| Headless Chrome, live mode (port 8797) | ALL 340 → BEST 40 → FREE 13 → ALL 340; Sources cards; Compare (4 models, 46 rows); 390 px mobile; **0 console errors / 0 failed requests** |
| Headless Chrome, static build (port 8796) | Same edition flow; Sources shows “Static build & rebuild pipeline”; no AI panel/script (`/ai.js` 404); **0 console errors** |
| AI assistant in v4 | Absent: no `public/ai.js`, `/api/ai` and `/ai.js` return 404, 0 AI references in served HTML/JS, no API-key handling |
| v3 / v3-deploy | Untouched — AI assistant and key handling remain there |


## Security-gap remediation (post-audit, 20 Dec 2026)

Applied locally in this D: copy **and** in the C: base repo working tree (uncommitted, not pushed):

| Gap found in audit | Fix applied |
|---|---|
| Dead `'/ai.js'` entry in server static allowlist | Removed from `server.mjs` (file absent, now no dead route; `/ai.js` still 404) |
| Clickjacking fallback when hosted on GitHub Pages (cannot send `frame-ancestors`) | Added a frame-busting guard at the top of `app.js`: navigates the top window to the site if framed, and hides the page if the frame is sandboxed |
| Base repo `server.mjs` had no hardening | Replaced the base working-tree server with the hardened server (security headers/CSP/HSTS, host guard, same-origin `Origin` check, refresh rate limit + cooldown, SSE cap, timeouts, `ALLOWED_HOSTS`); added `security-check.mjs`, `security-test.mjs`, `package.json` to the base working tree |
| Base repo workflow cron `*/30` (schedule never fired) | Set to `7,37 * * * *` in the base working-tree workflow |
| Full header set on GitHub Pages | **Closed in code + live:** added synchronous `public/frame-guard.js` (blocks frame flash / hides framed UI before paint) and network-only `public/sw.js` service worker that injects CSP (incl. `frame-ancestors 'none'`), X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy, COOP, CORP, X-Permitted-Cross-Domain-Policies and HSTS on every navigation after activation. `_headers` remains for Cloudflare Pages / Netlify and the Node server sends headers directly. Verified on header-less host and on live radar.revai.dev (9 headers after reload, 0 console errors). First-ever request before worker activation still relies on meta CSP + synchronous frame guard; non-browser clients see GitHub default headers. |

Re-verification after fixes:
- D: copy - syntax PASS, source guard **12/12**, endpoint tests **10/10**, static export 340 models, static scan **14/14**, browser live + static (ALL/BEST/FREE, Sources, Compare, 390 px) **0 console errors**, compare view overflow 0 px.
- Base repo working tree (C:) - syntax PASS, source guard **12/12**, endpoint tests **10/10**, static scan **14/14**, local server headers present (CSP, nosniff, frame deny, referrer, permissions, COOP/CORP, HSTS in production), cross-origin refresh 403, browser **0 console errors**.
- Remote GitHub repo / live site were **not** changed (no commit, no push). Live site still lacks header-level protections and the remote workflow still has `*/30`.

## Final status (after commit c87310e)

- Base repo `https://github.com/revatverma/model-radar` pushed to `main` at `c87310e` ("Harden server, add frame guard and security-header service worker, offset rebuild cron"); deploy workflow run 50644582070 succeeded.
- Live `https://radar.revai.dev/`: `/frame-guard.js` and `/sw.js` return 200; Service Worker activated (scope `https://radar.revai.dev/`), controlled reload received 9 security headers (CSP with frame-ancestors, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy, COOP, CORP, X-Permitted-Cross-Domain-Policies, HSTS) with 0 console errors; Overview (340 models, LIVE) and Compare (2 models, 46 rows, no overflow) passed.
- Base working-tree checks (same source as pushed commit): syntax PASS, source guard 13/13, endpoint tests 10/10, static export 340 models, static scan 14/14.
- D: copy remains a local-only folder (no .git) with the same code fixes plus editions/branding; checks: 13/13 source, 10/10 endpoint, 14/14 static, browser 0 errors, overflow 0 px.
- Remaining: (1) the first navigation before the service worker activates relies on the synchronous frame guard + meta CSP (header set applies from activation onward); (2) confirm the first scheduled workflow run at :07/:37 actually fires (history earlier showed only push/manual runs); (3) optional account hardening: GitHub 2FA, secret scanning/push protection, security.txt contact.

## Live edition release (commit 7c95362)

- D: copy re-verified: syntax PASS, source guard 13/13, endpoint tests 10/10, static export 340 models, static scan 14/14; browser live/static: ALL 340 -> BEST 40 -> FREE 13 -> ALL 340, Compare, mobile, 0 console errors, overflow 0 px.
- Security runtime tests: Service Worker on header-less host injects 8 headers on HTTP (9 on HTTPS); frame-guard escapes same-origin framing; cross-origin framing after activation blocked by CSP frame-ancestors none.
- Pushed byte-identical build to revatverma/model-radar main at commit 7c95362 (deploy run 50646338650 success); live https://radar.revai.dev/ shows MODEL RADAR, ALL/FREE/BEST switch working (340/40/13), SW 9 headers, 0 console errors.
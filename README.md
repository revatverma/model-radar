# Model Radar — live AI model intelligence dashboard

**Live public website:** https://radar.revai.dev/ (custom domain on GitHub Pages; also reachable at https://revatverma.github.io/model-radar/, which redirects) — static build, rebuilt every 30 minutes by GitHub Actions

A local, zero-dependency dashboard of every AI model in the OpenRouter catalog, enriched with models.dev release metadata and 330+ access platforms (OpenRouter, Kilo Gateway, Vercel AI Gateway, Amazon Bedrock, Groq, …).

## Run

```bash
cd C:\test-claude-openrouter\ai-models-radar
node server.mjs
```

Or double-click `start-model-radar.cmd`. The browser opens at **http://127.0.0.1:8792/**.

- No API keys, no npm install, Node 18+ (built-ins only).
- Catalog refresh: every **5 minutes** automatically (`REFRESH_MINUTES` env overrides), plus the refresh button in the header.
- Already registered in the Central Command Center (port 8792, card “AI Model Radar”).

## What is inside

| Tab | What it shows |
|---|---|
| **Overview** | Hero console, newest-model signal ticker, global filters (search, lab multi-select, pricing, 8 capability switches), KPI tiles, four charts (intelligence vs price scatter, monthly listings, median price by lab, capability heatmap — each with a table twin), six **Market intel** picks, latest arrivals and a live change feed. |
| **Models** | 340 models as cards or a sortable table: pricing (input/output/cache/per-request), context, max output, modality & capability chips, AA Intelligence Index, “New” badges. Up to 4 models can be ticked for compare; click any model for its full dossier. |
| **Platforms** | 330 providers grouped as Routers & gateways, Cloud & inference, and First-party APIs, with coverage meters, API base URLs, docs, SDK packages and env variable names. Click a platform to see the catalog models it serves. |
| **Compare** | Side-by-side table of 2–4 models: pricing (with best-value tags and bars), capacity, modalities, capabilities, reasoning, benchmarks, platform availability, description. |
| **Sources** | Every reference with links, live pipeline status, formulas, data dictionary, buyer checklist and caveats. |

## Data sources & references

- **OpenRouter Models API** — `https://openrouter.ai/api/v1/models` ([catalog](https://openrouter.ai/models), [docs](https://openrouter.ai/docs)): model IDs, pricing, context, modalities, parameters, reasoning, endpoints, benchmarks.
- **models.dev** — `https://models.dev/api.json` ([site](https://models.dev)): release dates, knowledge cutoffs, reasoning options, open weights, 330 providers and their model lists/API bases/docs/SDKs.
- **Artificial Analysis** — https://artificialanalysis.ai — Intelligence, Coding Agent and category indices (republished in OpenRouter's catalog).
- **Design Arena** — https://www.designarena.ai — Elo, rank and win rate per category (republished in OpenRouter's catalog).

## How live refresh works

1. `server.mjs` fetches both catalogs in parallel, normalises them (grouping `:batch`, `:free`, `:tee` offers under one model and attaching `~…-latest` aliases to their targets), and diffs against the previous snapshot.
2. New models, price moves, context/output changes, new capability flags and new platforms are appended to the change feed (`data/changes.json`).
3. The snapshot is persisted to `data/snapshot.json`, so a restart serves the last good data immediately.
4. Open browser tabs receive an SSE `updated` event (`/api/events`) and re-render in place without losing filters or the compare selection; the header shows `LIVE`, sync age and the auto-refresh countdown. A 12-second `/api/status` poll is the fallback.
5. If a fetch fails, the last good snapshot stays in place and the error is surfaced in the header/status.

## API (local)

| Endpoint | Purpose |
|---|---|
| `GET /api/models` | Normalised snapshot: `meta`, `models`, `labs`, `platforms`, `changes`. |
| `GET /api/status` | Sync state, next refresh time, source health. |
| `POST /api/refresh` | Trigger a sync now. |
| `GET /api/events` | Server-Sent Events: `updated`, `status`, `hello`. |
| `GET /api/health` | Lightweight health probe. |

## Deploy as a public static website

Model Radar also builds to a static site (no server, no API keys, no database in production):

```powershell
node scripts/export-static.mjs        # builds dist/ with data/snapshot.json + static config.js + _headers
node scripts/security-check.mjs       # 14 pre-deploy checks (secrets, CSP, headers, XSS sinks, links…)
node scripts/preview-static.mjs       # local preview on http://127.0.0.1:8795/ with production headers
```

- `public/config.js` selects runtime mode: local live server (API + SSE) or static snapshot (polls `data/snapshot.json` every 60 s and hot-swaps when a new build appears).
- Included deployment: **GitHub Actions + GitHub Pages** (`.github/workflows/deploy.yml`) rebuilds every 30 minutes, runs the security check, and deploys `dist/`. `netlify.toml` and `dist/_headers` cover Cloudflare Pages / Netlify.
- Full step-by-step guide, hosting comparison, security checklist and troubleshooting: **[DEPLOYMENT.md](DEPLOYMENT.md)**.
- Never push the parent `C:\test-claude-openrouter` folder (it holds local secrets); push `ai-models-radar` as its own repository.

## Environment variables

- `MODEL_RADAR_PORT` — preferred port (default `8792`; falls forward if busy).
- `REFRESH_MINUTES` — auto-refresh interval (default `5`, minimum `1`).
- `MODEL_RADAR_NO_OPEN=1` — do not open a browser on start.

## Caveats

Prices are OpenRouter list prices at sync time; benchmark coverage is partial and republished from OpenRouter's catalog; platform matching uses model IDs from models.dev, so counts are a conservative lower bound. Full caveats and attribution are in the **Sources** tab.

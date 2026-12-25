# Model Radar — Monetization Setup Guide

Two revenue tracks are wired into the static site (radar.revai.dev):

1. **Affiliate / referral links** on outbound platform links and CTAs.
2. **AI Price Watch** — a weekly email digest with a hosted signup page and an automated issue generator.

Both are **config-gated**: the site builds with them switched off until you add real values (no broken links, no placeholders shown to visitors).

---

## 1. Affiliate / referral links

### How it works

- Registry: a JSON object `{ "<hostname without www>": "https://your-referral-url" }`.
- Two ways to supply it (env wins):
  - **Deployed site (GitHub Actions):** repository variable `AFFILIATES_JSON` → *GitHub repo → Settings → Secrets and variables → Actions → Variables → New repository variable*. Name `AFFILIATES_JSON`, value the JSON object.
  - **Local builds:** `affiliates.json` in the repo root (git-ignored).
- The build writes `window.RADAR_AFFILIATES` into `dist/config.js`. At runtime `public/app.js`:
  - merges the referral URL's query parameters into matching outbound links (docs, OpenRouter model page, Hugging Face, source links);
  - adds a labelled **“Try &lt;platform&gt;”** CTA on platform cards and the platform dossier (and **“Get an OpenRouter API key”** on the model dossier when `openrouter.ai` is in the map) that points at the raw referral URL;
  - marks every affiliate link `rel="sponsored noopener noreferrer"`.
- The disclosure page `/disclosure.html` already states that some outbound links may be affiliate links and that data/rankings are never influenced.

Example value for `AFFILIATES_JSON`:

```json
{"elevenlabs.io":"https://elevenlabs.io/?from=YOUR_PARTNER_ID","llmgateway.io":"https://llmgateway.io/?ref=YOUR_REF_CODE","runpod.io":"https://www.runpod.io/?ref=YOUR_REF_CODE"}
```

### Which programs actually exist (checked Dec 2026 — re-verify before joining)

| Platform | Program | Terms found | Fits Model Radar? |
|---|---|---|---|
| ElevenLabs | Affiliate via PartnerStack (`elevenlabs.io`) | ~22% on Starter/Creator/Pro/Scale for 12 months; 11% Business | Yes — audio platform |
| RunPod | Referral (credits) / Affiliate (cash) (`runpod.io`) | Referral: 5% serverless + 3% pod spend credits for 6 months; cash affiliate needs 25 paying referrals | Yes — cloud GPU provider |
| LLM Gateway | Referral (`llmgateway.io`) | “Earn 1% of referred LLM spend” | Yes — router in the platform list |
| OpenRouter, Together AI, Replicate, Groq, Fireworks, Hugging Face | No public affiliate program found | — | Do not add codes you do not hold |

> The “AI API affiliate” niche is thin: most platforms only run startup-credit or research programs. Check each provider's own site/terms before adding a code, and never add a referral link you are not enrolled in.

### Steps

1. Apply/join the program(s) above (or any platform whose docs are linked from Model Radar). Get your referral URL.
2. Add the variable: repo → **Settings → Secrets and variables → Actions → Variables → New repository variable** → `AFFILIATES_JSON` = the JSON object.
3. Re-run the “Build and deploy Model Radar” workflow (push any change, or **Actions → Run workflow**).
4. Verify on the live site: open **Platforms**, find the platform (e.g. Latency/LLM Gateway), confirm the **Try …** chip appears, the link contains your ref code, and it carries `rel="sponsored noopener noreferrer"` (right-click → Inspect).
5. Locally: `AFFILIATES_JSON='{"llmgateway.io":"https://llmgateway.io/?ref=TEST"}' node scripts/export-static.mjs` and look for the `Affiliates : 1 registry active (llmgateway.io)` line in the build log.

---

## 2. AI Price Watch newsletter

### How it works

- Signup is a **link to the provider's hosted subscribe page** (Buttondown by default). The site's strict CSP (`script-src 'self'`, `form-action 'self'`, no cookies/analytics) is deliberately unchanged: no third-party script, no cross-origin form post, no API key in the page.
- Config: `newsletter.json` in the repo root (public — not a secret), or repository variables `NEWSLETTER_URL` (+ optional `NEWSLETTER_PROVIDER`).
- When configured, the build shows:
  - the **AI Price Watch** band on the dashboard (above the footer) with a “Subscribe free →” button;
  - a CTA band above the footer on every static SEO page;
  - the dedicated page `/newsletter.html` (what you get, how it works, privacy, archive link).
- When not configured, the band is hidden and `/newsletter.html` says signup opens shortly.

### Steps (about 5 minutes)

1. Create a free [Buttondown](https://buttondown.com) account (free for the first 100 subscribers) and pick your username — your hosted page is `https://buttondown.com/<username>`.
2. Either:
   - copy `newsletter.example.json` → `newsletter.json`, set `"subscribeUrl": "https://buttondown.com/<username>"`, commit and push; **or**
   - repo → Settings → Secrets and variables → Actions → Variables → `NEWSLETTER_URL` = `https://buttondown.com/<username>` (and optionally `NEWSLETTER_PROVIDER` = `buttondown`).
3. Re-run the deploy workflow. Build log should show `Newsletter : AI Price Watch -> https://buttondown.com/<username> (buttondown)`.
4. Test: open https://radar.revai.dev/, scroll to the band, click **Subscribe free →**, subscribe with a test address, confirm the Buttondown double-opt-in email arrives.

### Weekly digest (AI Price Watch emails)

- Generator: `node scripts/newsletter-digest.mjs` — fetches the live snapshot, diffs it against `newsletter/baseline.json`, writes `newsletter/issues/<date>.md` and `.html` (subject, price drops/increases, new models, capability upgrades, cheapest picks, free picks) and updates the baseline.
  - `--draft` also creates a **draft** email in Buttondown when `BUTTONDOWN_API_KEY` is set (nothing is sent automatically — review and send from Buttondown).
  - `--snapshot <url|file>`, `--date YYYY-MM-DD`, `--no-update` for testing.
- Automation: `.github/workflows/newsletter.yml` runs it every Monday 06:30 UTC and commits the issue + baseline.
  - **Note:** the workflow file was blocked by the assistant's auto mode when first created. Add `.github/workflows/newsletter.yml` manually (content delivered with this change) or approve the write, then set secret `BUTTONDOWN_API_KEY` (repo → Settings → Secrets and variables → Actions → Secrets) if you want drafts created automatically.
- First run with no baseline just seeds `newsletter/baseline.json`; the following Monday produces the first real issue.

### Suggested cadence

- Every Monday 07:00 IST: issue generated (draft) → you skim it in Buttondown → send.
- Same issue linked from X/LinkedIn as a weekly “price watch” post.

---

## KPIs to watch

| Metric | Where | 30-day target |
|---|---|---|
| Newsletter subscribers | Buttondown dashboard | 100 (free tier ceiling; upgrade or switch when full) |
| Affiliate CTA clicks | referral network reporting | 50+ |
| Affiliate signups | network reporting | 1–3 |
| Organic sessions | Search Console | +30% vs launch week |
| `/newsletter.html` views | Search Console / referrer logs | 100+ |

## Files touched

- `scripts/export-static.mjs` — `loadAffiliates()` (file + `AFFILIATES_JSON`), `loadNewsletter()` (file + `NEWSLETTER_URL`), `window.RADAR_AFFILIATES` / `window.RADAR_NEWSLETTER` in `config.js`.
- `public/app.js` — `affiliateRef()`, `extRel()`, affiliate CTAs, `initNewsletter()`.
- `scripts/seo-pages.mjs` — footer CTA band, footer links, `/newsletter.html` page.
- `public/index.html`, `public/styles.css`, `public/seo.css` — newsletter band + CTA styles.
- `scripts/security-check.mjs` — `rel` check accepts `sponsored` alongside `noopener`.
- `scripts/newsletter-digest.mjs` — weekly digest generator.
- `newsletter.example.json`, `affiliates.example.json` — templates.
- `partners.json` — affiliate partners that have no platform card (currently RunPod `https://runpod.io?ref=p6jpib7l` and ElevenLabs PartnerStack Creator Affiliate `https://try.elevenlabs.io/0ffccj3d624y`, approved 25 Dec 2026). Rendered as a labelled "Partner tools" strip on the Platforms view + every static page, `rel="sponsored noopener noreferrer"`.

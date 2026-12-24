# Model Radar — 2-Week Monetization Ship Plan (25 Dec 2026 – 7 Jan 2027)

Goal for the two weeks: **affiliate links live with at least one real program**, **AI Price Watch signup live and collecting**, **issue #1 sent**, and the first measurable numbers.

Status legend: ✅ shipped in code · ⏳ needs your action · 📅 scheduled.

---

## What is already shipped (24 Dec 2026)

- ✅ Affiliate registry now reaches the deployed build: `AFFILIATES_JSON` repo variable (plus git-ignored `affiliates.json` locally). Affiliate hosts get merged referral params, a **Try &lt;platform&gt;** CTA on platform cards/dossiers, a **Get an OpenRouter API key** CTA on model dossiers, and `rel="sponsored noopener noreferrer"`. Disclosure page already live at `/disclosure.html`.
- ✅ Newsletter scaffolding: **AI Price Watch** band on the dashboard (hidden until configured), CTA band + link on every static SEO page, dedicated `/newsletter.html`, config via `newsletter.json` or repo variable `NEWSLETTER_URL` (Buttondown hosted signup page — no CSP relaxation, no third-party scripts).
- ✅ Weekly digest generator `scripts/newsletter-digest.mjs` (price drops/increases, new models, capability upgrades, cheapest & free picks; `--draft` creates a Buttondown draft if `BUTTONDOWN_API_KEY` is set) + seeded `newsletter/baseline.json`.
- ⏳ `.github/workflows/newsletter.yml` (Monday 06:30 UTC cron) — auto mode blocked the write; copy `docs/newsletter-workflow.template.yml` into place (or approve the write).
- 📄 Full setup guide: `docs/MONETIZATION.md`.

---

## Week 1 — Switch it on (25–31 Dec)

| Day | Date | Task | Owner | Done when |
|---|---|---|---|---|
| 1 | Fri 25 Dec | Create free Buttondown account; set username (e.g. `modelradar`). | You (5 min) | Hosted page `buttondown.com/<username>` exists |
| 1 | Fri 25 Dec | Set repo variable `NEWSLETTER_URL=https://buttondown.com/<username>` (and `NEWSLETTER_PROVIDER=buttondown`). | You or Claude | Deploy log shows `Newsletter : AI Price Watch -> …` |
| 1 | Fri 25 Dec | Add `.github/workflows/newsletter.yml` from `docs/newsletter-workflow.template.yml`; commit + push. | You or Claude | Workflow visible in Actions tab |
| 2 | Sat 26 Dec | Join affiliate programs: **ElevenLabs** (PartnerStack), **LLM Gateway** referral, **RunPod** referral. Get referral URLs. | You | Partner dashboards created |
| 2 | Sat 26 Dec | Set repo variable `AFFILIATES_JSON` with the real URLs; redeploy; click-test “Try …” CTA on Platforms page. | You or Claude | CTA visible, URL carries ref code, Inspect shows `rel="sponsored noopener noreferrer"` |
| 3 | Sun 27 Dec | Test signup end-to-end with a personal address; confirm double opt-in email; confirm subscriber in Buttondown. | You | Subscriber count = 1 |
| 3 | Sun 27 Dec | Publish launch post: “AI Price Watch — a weekly email for AI model prices” (X + LinkedIn Page + Product Hunt comment update). Link `/newsletter.html`. | Claude drafts, you post | Post live with link |
| 4 | Mon 28 Dec | Add newsletter link to LinkedIn Page (website button / About CTA) and X bio link. | You | Links live |
| 4 | Mon 28 Dec | Run digest locally: `node scripts/newsletter-digest.mjs --snapshot dist/data/snapshot.json --date 2027-01-04` (dry preview of the format) and review subject/format. | Claude | Issue draft reviewed |
| 5 | Tue 29 Dec | Seed `newsletter/baseline.json` from today's live snapshot (already seeded 24 Dec — re-seed if you want the first issue to cover 29 Dec → 4 Jan). | Claude | Baseline commit present |
| 5 | Tue 29 Dec | Submit newsletter to 3 free directories/newsletters: AI Tool Report, Ben's Bites (via form), TLDR AI sponsorship inquiry (pricing only). | You | 3 submissions sent |
| 6 | Wed 30 Dec | Add “Sponsor / Advertise” outreach email (repo contact or dedicated address) to `sponsor.html` — currently only GitHub link. | Claude | Page updated |
| 6 | Wed 30 Dec | SEO pass: request indexing in Search Console for `/newsletter.html` and updated `/models/cheapest.html`. | You | Indexing requested |
| 7 | Thu 31 Dec | Weekly review: subscribers, CTA clicks in partner dashboards, Search Console impressions. | You + Claude | Numbers logged |

## Week 2 — Send issue #1 and iterate (1–7 Jan)

| Day | Date | Task | Owner | Done when |
|---|---|---|---|---|
| 8 | Fri 1 Jan | Write X/LinkedIn teaser for issue #1 (“Monday: AI Price Watch #1”). | Claude drafts | Posts scheduled |
| 9 | Sat 2 Jan | Optional: add a second affiliate program (any accepted application) to `AFFILIATES_JSON`. | You | ≥1 live program accepted |
| 10 | Sun 3 Jan | Preview Monday's issue from the digest script; adjust subject line; confirm Buttondown sender/domain settings (SPF/DKIM if custom domain). | You | Draft ready in Buttondown |
| 11 | Mon 4 Jan | **Send issue #1** (07:00–09:00 IST). Cross-post highlights to X + LinkedIn with `/newsletter.html` link. | You | Issue sent, open rate recorded |
| 12 | Tue 5 Jan | A/B subject line for next week (record open rate of #1). | You | Baseline open rate known |
| 13 | Wed 6 Jan | Add social proof to `/newsletter.html`: “Join N readers” (after ≥25 subscribers) — small build change. | Claude | Page updated |
| 14 | Thu 7 Jan | Review KPIs vs targets (table below); decide next levers (Pro API tier, sponsored placement, Beehiiv upgrade). | You + Claude | Decision note in `docs/` |

---

## Targets by 7 Jan 2027

| Metric | Target | Where to check |
|---|---|---|
| Newsletter subscribers | **100** (free Buttondown ceiling) | Buttondown dashboard |
| Issue #1 delivered / open rate | ≥ 40% opens | Buttondown |
| Affiliate CTA clicks | 50+ | PartnerStack / RunPod / LLM Gateway dashboards |
| Affiliate signups | 1–3 | Same dashboards |
| Organic impressions | +30% vs launch week | Search Console |
| Recurring tasks automated | Weekly digest workflow green | GitHub Actions |

## Risks / notes

- **Buttondown free tier is 100 subscribers** — when full, upgrade (~$9/mo class) or move to Beehiiv free (2,500). Moving = change `NEWSLETTER_URL`; the form is just a link, so switching providers costs one variable + a redirect note.
- **Affiliate reality check (Dec 2026):** only ElevenLabs, RunPod and LLM Gateway had public programs among the platforms tracked. Don't hold up launch on affiliate approvals — the newsletter audience is the asset; affiliate income follows traffic.
- **Disclosure:** keep `/disclosure.html` accurate; add any sponsored/paid placement label before selling one.
- **CSP stays strict:** signup is a link to the hosted page. If you later want an inline email field on radar.revai.dev, that needs a one-line CSP `form-action` change (approve that explicitly).

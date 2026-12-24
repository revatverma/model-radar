# Affiliate Sign-up — Detailed Steps (RunPod, ElevenLabs, LLM Gateway)

Researched 24 Dec 2026 from each program's official pages; re-check terms when you apply. Do them in this order (easiest first).

| # | Program | How to get the link | Effort | What you earn | Shows on site automatically? |
|---|---|---|---|---|---|
| 1 | RunPod | Instant — self-serve dashboard | 2 min | 5% serverless + 3% pod spend (credits, 6 months) | No — RunPod is not in the 330-platform catalogue yet (needs a labelled partner strip) |
| 2 | ElevenLabs | PartnerStack application → approval | ~10 min + wait | 22% on Starter/Creator/Pro/Scale, 11% Business, first 12 months | No — not in the catalogue yet (needs a labelled partner strip) |
| 3 | LLM Gateway | Unlocks after $100 credit purchases (or email for early unlock) | 5 min + wait | 1% of referred paid usage as platform credits | **Yes** — `llmgateway.io` already appears on 2 platform cards |

---

## 1. RunPod referral (instant, no application)

1. Sign in to the RunPod console: https://console.runpod.io (Google SSO is the smoothest).
2. Open the referral dashboard: https://console.runpod.io/user/referrals ("Refer & Earn").
3. Copy your unique link — format `https://runpod.io?ref=XXXXXXXX` (the `ref=` value is your code).
4. Optionally note your referral stats from the same page (referrals, credits balance).

**Terms to know**
- You earn **5% of referred Serverless spend and 3% of Pods spend for the first 6 months** (+1% on Templates lifetime), paid as RunPod credits.
- A referral only qualifies if the new user: is a **first-time RunPod user**, signs up with **Google SSO** through your link, and **loads at least $10**.
- Bonus credits for both sides after the referral loads $10 (randomised $5–$500, most get ~$5–$10; EU fixed $5).
- After **25 paying referrals** you can opt into the cash affiliate tier via PartnerStack (10% cash, first 6 months) — permanent choice, not reversible.
- Official docs: https://docs.runpod.io/accounts-billing/referrals

---

## 2. ElevenLabs affiliate (PartnerStack)

**Before you start:** have an ElevenLabs account created with the email you will apply with. The program terms (updated 10 Jun 2026) say **only natural persons (individuals) may register — not companies**; one referral account per person; no self-referrals.

1. Go to https://elevenlabs.io/affiliates and enter your ElevenLabs account email.
2. You are redirected to **PartnerStack** to complete onboarding (`dash.partnerstack.com/application?company=elevenlabsinc`).
3. Fill the application — suggested answers for Model Radar:
   - **Business / entity name:** your own legal name (individual registration; you can mention Model Radar as your project). 
   - **How did you hear about us:** search / social / other.
   - **How do you plan to promote:** tick **Website** (and Social / LinkedIn / X if you post there).
   - **Promotion URL (one direct URL, not a hyperlink):** `https://radar.revai.dev/` (the site is live and yours — they may ask you to verify ownership).
   - **Audience size on your most active channel:** give your honest current number (no need to inflate; small but targeted is fine).
   - **Country:** India.
4. Accept PartnerStack + ElevenLabs program terms and submit. Watch for the approval email (typically days).
5. Once approved: PartnerStack dashboard → **ElevenLabs** program → **Links** → create a link (e.g. name "Model Radar — platform CTA", destination `https://elevenlabs.io/`). Copy the generated link (format `https://elevenlabs.io/?from=...` or a PartnerStack tracking URL).
6. Set up payouts now so commissions are not held: **Commissions → Setup Withdrawals** → bank/tax details (KYC/KYB documents may be requested on request).
7. Send me the generated link.

**Terms to know**
- **22%** commission on Starter / Creator / Pro / Scale plans; **11%** on Business — on the referred subscriber's payments in their **first 12 months**. No commission on enterprise deals.
- Paid via PartnerStack at the **end of the third month** after the commission is earned (90-day vesting); payout window 1st–15th of each month.
- Disclosure is mandatory near every affiliate link/endorsement; our `/disclosure.html` covers the site — on X/LinkedIn posts add "affiliate link" where relevant.
- No coupon-site misrepresentation, browser extensions, impersonation or paid search on the brand name.
- Sources: https://elevenlabs.io/affiliates · https://elevenlabs.io/affiliate-partner-guide · https://elevenlabs.io/affiliates-terms

---

## 3. LLM Gateway referral (1% in credits)

1. Create or sign in to your LLM Gateway organisation at https://llmgateway.io.
2. Eligibility gate: your organisation needs **$100 in credit purchases (after refunds)** before the referral link unlocks. Check **Dashboard → Referrals**.
   - Want it sooner? Email **contact@llmgateway.io** from your account email and ask to unlock the referral program early for your org (they accept early-unlock requests).
3. When unlocked, copy your unique link — format `https://llmgateway.io/ref/<your-org-id>`.
4. Send me the link.

**Terms to know**
- You earn **1% of eligible paid usage** (post-discount; free/unpaid traffic excluded) as **platform credits** — non-withdrawable, but usable on any model/provider in LLM Gateway.
- Dashboard tracks "Users Referred" and "Total Earnings". Referred users get a bonus-percentage credit on their first top-up (per the Jun 2026 changelog).
- Limit: 10 referrals per org per rolling 24 hours. Self-referrals don't count. Refunds reverse related earnings.
- Source: https://llmgateway.io/referrals

---

## When you have the links — wiring them in

Send me the links (or paste the JSON) and I will set the GitHub repo variable `AFFILIATES_JSON` and re-run the deploy:

```json
{
  "llmgateway.io": "https://llmgateway.io/ref/<your-org-id>",
  "elevenlabs.io": "https://elevenlabs.io/?from=<your-code>",
  "runpod.io": "https://runpod.io?ref=<your-code>"
}
```

What happens automatically after that:
- `llmgateway.io`: the two LLM Gateway platform cards + dossier get a **Try LLM Gateway / Try DevPass (LLM Gateway)** CTA and sponsored rel; matching doc links get your ref param.
- `elevenlabs.io` and `runpod.io`: there are currently **0 outbound links** to those hosts on Model Radar (they are not among the 330 platforms tracked from models.dev), so the map entry alone would not display anything. To show them I can add a small, clearly labelled **"Partner tools"** strip on the Platforms view (and/or the newsletter page) listing ElevenLabs and RunPod with `rel="sponsored noopener noreferrer"` — say the word when you have the links.
- `openrouter.ai`, `huggingface.co`, `fireworks.ai`, `kilo.ai` are the other hosts currently linked from the dashboard — only add them if you actually hold a program code for them.

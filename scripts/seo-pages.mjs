// Static SEO pages for Model Radar (crawlable HTML, no scripts, no third-party assets).
// Generated into dist/ by scripts/export-static.mjs:
//   catalogue.html, models/<category>.html, compare/<a>-vs-<b>.html, sitemap.xml, robots.txt, .well-known/security.txt
// Every page is self-contained semantic HTML + one local stylesheet, so it works with the strict CSP.

import fs from 'node:fs';
import path from 'node:path';

const DEFAULT_BASE = 'https://radar.revai.dev';
// Site-wide build context set by buildSeoPages(): newsletter config (or null when not configured).
const SITE = { newsletter: null, partners: [], intervalMinutes: 30 };

// Display name for the newsletter provider id (stored lowercase, e.g. "buttondown").
function providerDisplayName(provider) {
  const id = String(provider || '').trim().toLowerCase();
  const known = { buttondown: 'Buttondown', beehiiv: 'Beehiiv', substack: 'Substack', mailerlite: 'MailerLite', convertkit: 'ConvertKit', mailchimp: 'Mailchimp' };
  return known[id] || (id ? id.charAt(0).toUpperCase() + id.slice(1) : 'our email provider');
}

// Labelled affiliate "Partner tools" strip for partners that have no platform card of their own (e.g. RunPod, ElevenLabs).
function partnersBand(p) {
  const list = SITE.partners;
  if (!Array.isArray(list) || !list.length) return '';
  return `<aside class="partners" aria-label="Partner tools">
  <div class="partners-head"><b>Partner tools</b> <span class="partners-disc">Sponsored · we may earn a commission — <a href="${p}disclosure.html">disclosure</a></span></div>
  ${list.map(x => `<a class="partner" href="${esc(x.url)}" target="_blank" rel="sponsored noopener noreferrer"><span class="partner-main"><b>${esc(x.name)}</b> <span class="partner-cat">${esc(x.category)}</span>${x.tagline ? `<span class="partner-tag">${esc(x.tagline)}</span>` : ''}</span><span class="partner-go">Visit ${esc(x.name)} →</span></a>`).join('\n  ')}
</aside>\n`;
}

function newsletterBand() {
  const nl = SITE.newsletter;
  if (!nl) return '';
  return `<aside class="nl-cta" aria-label="Newsletter">
  <div><b>${esc(nl.title)}</b> — ${esc(nl.blurb)}</div>
  <a class="cta" href="${esc(nl.subscribeUrl)}" target="_blank" rel="noopener noreferrer">${esc(nl.button)} →</a>
</aside>\n`;
}

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function slugify(s) {
  return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
}

function fmtCtx(n) {
  if (!Number.isFinite(n) || n <= 0) return '—';
  if (n >= 1000000) return (n / 1000000).toFixed(n % 1000000 === 0 ? 0 : 1) + 'M';
  if (n >= 1000) return Math.round(n / 1000) + 'K';
  return String(n);
}

function fmtPrice(n) {
  if (n === 0) return 'Free';
  if (!Number.isFinite(n)) return '—';
  if (n < 0.01) return '$' + n.toFixed(4).replace(/0+$/, '');
  return '$' + n.toFixed(2);
}

function hasCap(m, k) { return Boolean(m && m.caps && m.caps[k]); }

function capList(m) {
  const out = [];
  if (hasCap(m, 'imageIn')) out.push('Image in');
  if (hasCap(m, 'pdfIn')) out.push('PDF in');
  if (hasCap(m, 'audioIn')) out.push('Audio in');
  if (hasCap(m, 'videoIn')) out.push('Video in');
  if (hasCap(m, 'reasoning')) out.push('Reasoning');
  if (hasCap(m, 'tools')) out.push('Tools');
  if (m.openWeights || hasCap(m, 'openWeights')) out.push('Open weights');
  return out;
}

function isFree(m) {
  return Boolean(m.pricing && (m.pricing.free === true || (m.pricing.input === 0 && m.pricing.output === 0)));
}

function blended(m) {
  const i = Number(m.pricing && m.pricing.input);
  const o = Number(m.pricing && m.pricing.output);
  if (!Number.isFinite(i) || !Number.isFinite(o)) return Infinity;
  return i + 3 * o;
}

const CATEGORIES = [
  {
    slug: 'cheapest',
    nav: 'Cheapest models',
    h1: 'Cheapest AI Models (Live Price Comparison)',
    title: 'Cheapest AI Models — Live Price Comparison | Model Radar',
    desc: 'Live ranking of the cheapest paid AI models by blended token price (input + 3× output per million tokens), with context window and capabilities.',
    filter: m => m.pricing && !isFree(m) && Number.isFinite(m.pricing.input) && Number.isFinite(m.pricing.output),
    sort: (a, b) => blended(a) - blended(b),
    limit: 60,
    note: 'Ranked by blended price = input price + 3 × output price (USD per 1M tokens). Prices update automatically from the live catalogue.',
  },
  {
    slug: 'free',
    nav: 'Free models',
    h1: 'Free AI Models (Live List)',
    title: 'Free AI Models — Live List with Context & Capabilities | Model Radar',
    desc: 'Every AI model currently listed at $0 input and $0 output, with context window and capability details.',
    filter: isFree,
    sort: (a, b) => (b.context || 0) - (a.context || 0),
    limit: 80,
    note: 'Models listed at $0 per token on the aggregated catalogue. Availability and rate limits depend on the provider.',
  },
  {
    slug: 'long-context',
    nav: 'Long context',
    h1: 'AI Models with Long Context Windows',
    title: 'AI Models with 200K+ Context Windows — Live List | Model Radar',
    desc: 'AI models with context windows of 200,000 tokens or more, ranked by largest context window first.',
    filter: m => (m.context || 0) >= 200000,
    sort: (a, b) => (b.context || 0) - (a.context || 0),
    limit: 60,
    note: 'Only models with a context window of at least 200,000 tokens are listed.',
  },
  {
    slug: 'vision',
    nav: 'Image input',
    h1: 'AI Models with Image Input (Vision)',
    title: 'AI Models with Image Input (Vision) — Live List | Model Radar',
    desc: 'AI models that accept image input, with pricing, context window and other capabilities.',
    filter: m => hasCap(m, 'imageIn'),
    sort: (a, b) => (b.context || 0) - (a.context || 0),
    limit: 80,
  },
  {
    slug: 'pdf',
    nav: 'PDF input',
    h1: 'AI Models with PDF Input',
    title: 'AI Models with PDF Input — Live List | Model Radar',
    desc: 'AI models that accept PDF documents as input, with pricing, context window and capabilities.',
    filter: m => hasCap(m, 'pdfIn'),
    sort: (a, b) => (b.context || 0) - (a.context || 0),
    limit: 60,
  },
  {
    slug: 'audio',
    nav: 'Audio input',
    h1: 'AI Models with Audio Input',
    title: 'AI Models with Audio Input — Live List | Model Radar',
    desc: 'AI models that accept audio input, with pricing, context window and capabilities.',
    filter: m => hasCap(m, 'audioIn'),
    sort: (a, b) => (b.context || 0) - (a.context || 0),
    limit: 60,
  },
  {
    slug: 'video',
    nav: 'Video input',
    h1: 'AI Models with Video Input',
    title: 'AI Models with Video Input — Live List | Model Radar',
    desc: 'AI models that accept video input, with pricing, context window and capabilities.',
    filter: m => hasCap(m, 'videoIn'),
    sort: (a, b) => (b.context || 0) - (a.context || 0),
    limit: 60,
  },
  {
    slug: 'reasoning',
    nav: 'Reasoning models',
    h1: 'Reasoning AI Models',
    title: 'Reasoning AI Models — Live List & Pricing | Model Radar',
    desc: 'AI models with reasoning support, with pricing, context window and capabilities.',
    filter: m => hasCap(m, 'reasoning') || Boolean(m.reasoning && m.reasoning.supported),
    sort: (a, b) => (b.context || 0) - (a.context || 0),
    limit: 80,
  },
  {
    slug: 'open-weights',
    nav: 'Open weights',
    h1: 'Open-Weight AI Models',
    title: 'Open-Weight AI Models — Live List & Pricing | Model Radar',
    desc: 'AI models with open weights, with pricing, context window and capabilities.',
    filter: m => m.openWeights === true || hasCap(m, 'openWeights'),
    sort: (a, b) => (b.context || 0) - (a.context || 0),
    limit: 80,
  },
];

function pageShell({ title, description, canonical, depth, body, jsonLd, assetVersion }) {
  const p = depth === 0 ? './' : '../';
  const v = assetVersion ? '?' + assetVersion : '';
  let origin = DEFAULT_BASE;
  try { origin = new URL(canonical).origin; } catch { /* keep default */ }
  const ogImage = origin + '/og-image.png';
  const ld = jsonLd ? `<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>\n` : '';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="robots" content="index,follow">
<meta name="color-scheme" content="dark">
<meta name="theme-color" content="#0b0f1a">
<link rel="canonical" href="${esc(canonical)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Model Radar">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:image" content="${esc(ogImage)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Model Radar — live AI model intelligence">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${esc(ogImage)}">
<link rel="alternate" type="application/rss+xml" title="Model Radar — AI model changes" href="${p}feed.xml">
<link rel="icon" type="image/svg+xml" href="${p}favicon.svg">
<link rel="stylesheet" href="${p}seo.css${v}">
${ld}</head>
<body>
<header class="top">
  <a class="brand" href="${p}">Model Radar</a>
  <nav><a href="${p}catalogue.html">Catalogue</a><a href="${p}models/cheapest.html">Cheapest</a><a href="${p}dataset.html">Dataset</a><a href="${p}embed.html">Embed</a><a href="${p}about.html">About</a><a href="${p}">Live dashboard</a></nav>
</header>
<main>
${body}
</main>
${partnersBand(p)}${newsletterBand()}<footer>
  <p>Model Radar is a RevAI project at <a href="${p}">radar.revai.dev</a> — live AI model intelligence, rebuilt every ${SITE.intervalMinutes} minutes from public catalogues; prices in USD per 1M tokens. Source code: <a href="https://github.com/revatverma/model-radar">github.com/revatverma/model-radar</a>.</p>
  <p>Free to use, with no account and no API key. Revenue comes from clearly labelled affiliate and sponsored placements, which never affect model data, prices or rankings — see the <a href="${p}disclosure.html">affiliate disclosure</a>.</p>
  <p><a href="${p}">Live dashboard</a> · <a href="${p}about.html">About</a> · <a href="${p}privacy.html">Privacy</a> · <a href="${p}terms.html">Terms</a> · <a href="${p}contact.html">Contact</a> · <a href="${p}dataset.html">Open dataset</a> · <a href="${p}embed.html">Embed</a> · <a href="${p}newsletter.html">AI Price Watch newsletter</a> · <a href="${p}sponsor.html">Sponsor</a> · <a href="${p}disclosure.html">Affiliate disclosure</a></p>
</footer>
</body>
</html>
`;
}

function modelTable(models, limit) {
  const rows = models.slice(0, limit).map(m => {
    const caps = capList(m);
    return `<tr>
<td class="m"><strong>${esc(m.name)}</strong><span class="id">${esc(m.id)}</span></td>
<td>${esc(m.companyName || m.company || '—')}</td>
<td class="n">${fmtCtx(m.context)}</td>
<td class="n">${fmtCtx(m.maxOutput)}</td>
<td class="n">${isFree(m) ? 'Free' : fmtPrice(m.pricing && m.pricing.input)}</td>
<td class="n">${isFree(m) ? 'Free' : fmtPrice(m.pricing && m.pricing.output)}</td>
<td>${caps.length ? esc(caps.join(', ')) : '—'}</td>
</tr>`;
  }).join('\n');
  return `<div class="wrap"><table>
<thead><tr><th>Model</th><th>Lab</th><th class="n">Context</th><th class="n">Max output</th><th class="n">Input /1M</th><th class="n">Output /1M</th><th>Capabilities</th></tr></thead>
<tbody>
${rows}
</tbody>
</table></div>`;
}

function findFlagship(models, labKey, labName) {
  const bad = /(^|[-_/ ])(free|mini|nano|flash|lite|haiku|small|exp|preview|embed|guard|whisper|tts|lyria|banana|imagen|sora|veo|music|moderation|rerank|search|gemma|gpt-oss|codestral|devstral|pixtral)/i;
  const isOpen = m => m.openWeights === true || hasCap(m, 'openWeights');
  const base = models.filter(m => (m.company === labKey || m.companyName === labName) && m.caps && m.caps.textOut !== false && m.caps.textIn !== false && !bad.test(m.id + ' ' + m.name));
  const closed = base.filter(m => !isOpen(m));
  const list = closed.length ? closed : base;
  const ranked = list.slice().sort((a, b) => {
    const ra = (a.caps && a.caps.reasoning ? 1 : 0), rb = (b.caps && b.caps.reasoning ? 1 : 0);
    if (ra !== rb) return rb - ra;
    const ca = a.context || 0, cb = b.context || 0;
    if (ca !== cb) return cb - ca;
    return String(b.releaseDate || b.listedAt || '').localeCompare(String(a.releaseDate || a.listedAt || ''));
  });
  return ranked[0] || list[0] || null;
}

// Stable brand slugs per lab, so comparison URLs (e.g. /compare/claude-vs-gpt.html) never change
// even when a lab's flagship model is replaced. The page content always shows the current flagships.
const LAB_BRANDS = {
  openai: 'gpt', anthropic: 'claude', google: 'gemini', deepseek: 'deepseek',
  'x-ai': 'grok', meta: 'muse', mistralai: 'mistral', qwen: 'qwen', 'z-ai': 'zai',
};

function buildPairs(snapshot) {
  const models = snapshot.models || [];
  const labs = snapshot.labs || [];
  const entries = [];
  for (const l of labs) {
    const brand = LAB_BRANDS[l.key];
    if (!brand) continue;
    const model = findFlagship(models, l.key, l.name);
    if (model) entries.push({ brand, lab: l, model });
  }
  const pairs = [];
  for (let i = 0; i < entries.length; i++) {
    for (let j = i + 1; j < entries.length; j++) {
      const x = entries[i], y = entries[j];
      const first = x.brand < y.brand ? x : y, second = x.brand < y.brand ? y : x;
      pairs.push({ slug: first.brand + '-vs-' + second.brand, a: first.model, b: second.model });
    }
  }
  return pairs;
}

function compareBody(a, b) {
  const row = (label, va, vb) => `<tr><th scope="row">${esc(label)}</th><td>${va}</td><td>${vb}</td></tr>`;
  const yes = v => v ? 'Yes' : 'No';
  const price = (m, k) => isFree(m) ? 'Free' : fmtPrice(m.pricing && m.pricing[k]);
  const rows = [
    row('Lab', esc(a.companyName || a.company || '—'), esc(b.companyName || b.company || '—')),
    row('Context window', fmtCtx(a.context) + ' tokens', fmtCtx(b.context) + ' tokens'),
    row('Max output', fmtCtx(a.maxOutput) + ' tokens', fmtCtx(b.maxOutput) + ' tokens'),
    row('Input price / 1M', price(a, 'input'), price(b, 'input')),
    row('Output price / 1M', price(a, 'output'), price(b, 'output')),
    row('Image input', yes(hasCap(a, 'imageIn')), yes(hasCap(b, 'imageIn'))),
    row('PDF input', yes(hasCap(a, 'pdfIn')), yes(hasCap(b, 'pdfIn'))),
    row('Audio input', yes(hasCap(a, 'audioIn')), yes(hasCap(b, 'audioIn'))),
    row('Video input', yes(hasCap(a, 'videoIn')), yes(hasCap(b, 'videoIn'))),
    row('Reasoning', yes(hasCap(a, 'reasoning')), yes(hasCap(b, 'reasoning'))),
    row('Tools', yes(hasCap(a, 'tools')), yes(hasCap(b, 'tools'))),
    row('Open weights', yes(a.openWeights || hasCap(a, 'openWeights')), yes(b.openWeights || hasCap(b, 'openWeights'))),
  ].join('\n');
  const diffs = [];
  const ia = Number(a.pricing && a.pricing.input), ib = Number(b.pricing && b.pricing.input);
  const oa = Number(a.pricing && a.pricing.output), ob = Number(b.pricing && b.pricing.output);
  if (Number.isFinite(ia) && Number.isFinite(ib) && ia !== ib) diffs.push(`${esc(ia < ib ? a.name : b.name)} has the lower input price (${fmtPrice(Math.min(ia, ib))} vs ${fmtPrice(Math.max(ia, ib))} per 1M tokens).`);
  if (Number.isFinite(oa) && Number.isFinite(ob) && oa !== ob) diffs.push(`${esc(oa < ob ? a.name : b.name)} has the lower output price (${fmtPrice(Math.min(oa, ob))} vs ${fmtPrice(Math.max(oa, ob))} per 1M tokens).`);
  if ((a.context || 0) !== (b.context || 0)) diffs.push(`${esc((a.context || 0) > (b.context || 0) ? a.name : b.name)} offers the larger context window (${fmtCtx(Math.max(a.context || 0, b.context || 0))} vs ${fmtCtx(Math.min(a.context || 0, b.context || 0))} tokens).`);
  const ca = capList(a), cb = capList(b);
  const onlyA = ca.filter(c => !cb.includes(c)), onlyB = cb.filter(c => !ca.includes(c));
  if (onlyA.length) diffs.push(`${esc(a.name)} additionally lists: ${esc(onlyA.join(', '))}.`);
  if (onlyB.length) diffs.push(`${esc(b.name)} additionally lists: ${esc(onlyB.join(', '))}.`);
  if (!diffs.length) diffs.push('Both flagships have very similar published specifications — use the live radar for the latest prices and benchmarks.');
  return `<h1>${esc(a.name)} vs ${esc(b.name)}</h1>
<p class="lede">Side-by-side comparison of <strong>${esc(a.name)}</strong> (${esc(a.companyName || a.company || '')}) and <strong>${esc(b.name)}</strong> (${esc(b.companyName || b.company || '')}): price per million tokens, context window, modalities and capabilities.</p>
<p class="note">This URL compares the current flagship models of each lab and is refreshed with every build; the page address stays the same as flagships change.</p>
<div class="wrap"><table class="cmp">
<thead><tr><th></th><th>${esc(a.name)}</th><th>${esc(b.name)}</th></tr></thead>
<tbody>
${rows}
</tbody>
</table></div>
<h2>Key differences</h2>
<ul>
${diffs.map(d => `<li>${d}</li>`).join('\n')}
</ul>
<p><a class="cta" href="../#compare">Open the live side-by-side comparison →</a></p>`;
}

function csvCell(v) {
  if (v === null || v === undefined) return '';
  const s = String(v);
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

function buildModelsCsv(models) {
  const head = ['id', 'name', 'lab', 'context_window', 'max_output', 'input_price_per_1m', 'output_price_per_1m', 'free', 'image_in', 'pdf_in', 'audio_in', 'video_in', 'reasoning', 'tools', 'open_weights', 'knowledge_cutoff', 'release_date', 'openrouter_url'];
  const rows = models.map(m => [
    m.id, m.name, m.companyName || m.company || '',
    m.context ?? '', m.maxOutput ?? '',
    m.pricing && m.pricing.input != null ? m.pricing.input : '',
    m.pricing && m.pricing.output != null ? m.pricing.output : '',
    isFree(m) ? 'true' : 'false',
    hasCap(m, 'imageIn') ? 'true' : 'false',
    hasCap(m, 'pdfIn') ? 'true' : 'false',
    hasCap(m, 'audioIn') ? 'true' : 'false',
    hasCap(m, 'videoIn') ? 'true' : 'false',
    (hasCap(m, 'reasoning') || (m.reasoning && m.reasoning.supported)) ? 'true' : 'false',
    hasCap(m, 'tools') ? 'true' : 'false',
    (m.openWeights === true || hasCap(m, 'openWeights')) ? 'true' : 'false',
    m.knowledgeCutoff || '', m.releaseDate || '',
    m.openrouterUrl || '',
  ].map(csvCell).join(','));
  return head.join(',') + '\n' + rows.join('\n') + '\n';
}

function xmlEsc(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function buildFeed(snapshot, baseUrl) {
  const changes = (snapshot.meta && Array.isArray(snapshot.meta.changes) ? snapshot.meta.changes : []).slice(0, 60);
  const built = (snapshot.meta && snapshot.meta.fetchedAt) || new Date().toISOString();
  const items = changes.map(c => {
    const at = new Date(c.at || built);
    const when = isNaN(at.getTime()) ? built : at.toISOString();
    const what = c.detail || (c.type === 'added' ? 'New model listed' : c.type === 'removed' ? 'Model delisted' : 'Model updated');
    const title = `${c.name || c.modelId || 'Model'}${c.companyName ? ' (' + c.companyName + ')' : ''} - ${c.type || 'change'}: ${what}`.slice(0, 180);
    // Deep-link straight to the dossier (#model=/#platform= in public/app.js). A removed model
    // has no dossier any more, so it links to the models catalogue instead of a dead deep link.
    const link = c.platformId
      ? baseUrl + '/#platform=' + encodeURIComponent(c.platformId)
      : (c.type === 'removed' || !c.modelId)
        ? baseUrl + '/#models'
        : baseUrl + '/#model=' + encodeURIComponent(c.modelId);
    return `  <item>\n    <title>${xmlEsc(title)}</title>\n    <link>${xmlEsc(link)}</link>\n    <guid isPermaLink="false">${xmlEsc(String(c.type || 'change') + ':' + String(c.modelId || '') + ':' + when)}</guid>\n    <pubDate>${xmlEsc(new Date(when).toUTCString())}</pubDate>\n    <description>${xmlEsc(`${what} - ${c.modelId || ''}`)}</description>\n  </item>`;
  }).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n<channel>\n<title>Model Radar — AI model changes</title>\n<link>${xmlEsc(baseUrl + '/')}</link>\n<atom:link href="${xmlEsc(baseUrl + '/feed.xml')}" rel="self" type="application/rss+xml"/>\n<description>New AI models, price changes and capability updates detected by Model Radar's live catalogue.</description>\n<lastBuildDate>${xmlEsc(new Date(built).toUTCString())}</lastBuildDate>\n${items}\n</channel>\n</rss>\n`;
}

function buildEmbedSnippet(models, baseUrl) {
  const top = models.filter(m => m.pricing && !isFree(m) && Number.isFinite(m.pricing.input) && Number.isFinite(m.pricing.output))
    .slice().sort((a, b) => blended(a) - blended(b)).slice(0, 10);
  const cell = 'padding:6px 10px;border-top:1px solid #1d283c';
  const rows = top.map(m => `    <tr><td style="${cell}">${esc(m.name)}</td><td style="${cell};text-align:right">${fmtCtx(m.context)}</td><td style="${cell};text-align:right">${fmtPrice(m.pricing.input)}</td><td style="${cell};text-align:right">${fmtPrice(m.pricing.output)}</td></tr>`).join('\n');
  return `<table style="border-collapse:collapse;width:100%;max-width:560px;font:13px/1.5 system-ui,-apple-system,Segoe UI,Arial,sans-serif;background:#0b0f1a;color:#e6edf7;border:1px solid #1d283c;border-radius:8px">
  <thead>
    <tr><th colspan="4" style="padding:10px;text-align:left">Cheapest AI models — live prices per 1M tokens</th></tr>
    <tr><th style="padding:8px 10px;text-align:left">Model</th><th style="padding:8px 10px;text-align:right">Context</th><th style="padding:8px 10px;text-align:right">Input</th><th style="padding:8px 10px;text-align:right">Output</th></tr>
  </thead>
  <tbody>
${rows}
  </tbody>
  <tfoot>
    <tr><td colspan="4" style="padding:10px;border-top:1px solid #1d283c">Prices by <a href="${esc(baseUrl)}/models/cheapest.html" style="color:#7cc4ff">Model Radar</a> — updated every build; re-copy for fresh prices.</td></tr>
  </tfoot>
</table>`;
}

// Pretty-URL alias page (e.g. /cheapest-ai-models/ -> ../models/cheapest.html): a script-free meta-refresh
// redirect with a relative target (works at any mount point), an absolute canonical to the real page,
// an h1, JSON-LD and a human link — the same shape security-check.mjs §4b requires of every static page.
// Aliases are noindex,follow and stay out of the sitemap: they are redirects, not content, and
// listing them would ask search engines to index dozens of duplicate redirect URLs.
function redirectPage({ label, canonical, relativeTarget }) {
  const title = label + ' | Model Radar';
  const description = label + ' — this page has moved to ' + canonical + ' on Model Radar, the live AI model catalogue.';
  const jsonLd = { '@context': 'https://schema.org', '@type': 'WebPage', name: label, description, url: canonical };
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="robots" content="noindex,follow">
<meta name="color-scheme" content="dark">
<meta name="theme-color" content="#0b0f1a">
<meta http-equiv="refresh" content="0; url=${esc(relativeTarget)}">
<link rel="canonical" href="${esc(canonical)}">
<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>
<style>body{margin:0;font:16px/1.6 system-ui,-apple-system,Segoe UI,Arial,sans-serif;background:#0b0f1a;color:#e6edf7}main{max-width:720px;margin:0 auto;padding:64px 20px}a{color:#7cc4ff}</style>
</head>
<body>
<main>
<h1>${esc(label)}</h1>
<p>This page has moved. Continue to <a href="${esc(relativeTarget)}">${esc(label)}</a> on Model Radar.</p>
</main>
</body>
</html>
`;
}

export function buildSeoPages(snapshot, opts = {}) {
  const baseUrl = String(opts.baseUrl || DEFAULT_BASE).replace(/\/+$/, '');
  const assetVersion = opts.assetVersion || '';
  const distDir = opts.distDir;
  SITE.newsletter = opts.newsletter || null;
  SITE.partners = Array.isArray(opts.partners) ? opts.partners : [];
  // Rebuild cadence stated in page copy: passed by export-static (BUILD_INTERVAL_MINUTES),
  // falling back to the snapshot meta so direct callers still state the real interval.
  const interval = Number(opts.intervalMinutes ?? (snapshot.meta && snapshot.meta.refreshMinutes) ?? (snapshot.meta && snapshot.meta.build && snapshot.meta.build.intervalMinutes));
  SITE.intervalMinutes = Number.isFinite(interval) && interval > 0 ? interval : 30;
  if (!distDir) throw new Error('buildSeoPages: distDir is required');
  const models = (snapshot.models || []).slice();
  const lastmod = String((snapshot.meta && snapshot.meta.fetchedAt) || new Date().toISOString()).slice(0, 10);
  const urls = [{ loc: baseUrl + '/', lastmod }];

  const write = (rel, content) => {
    const file = path.join(distDir, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
  };

  // 1. Full catalogue (root-level, relative assets)
  {
    const sorted = models.slice().sort((a, b) => String(a.companyName || a.company || '').localeCompare(String(b.companyName || b.company || '')) || String(a.name).localeCompare(String(b.name)));
    const title = 'All AI Models — Pricing, Context & Capabilities (Live Catalogue) | Model Radar';
    const desc = `Complete live catalogue of ${models.length} AI models with price per million tokens, context window, max output and capabilities.`;
    const canonical = baseUrl + '/catalogue.html';
    const body = `<h1>All AI Models — Live Catalogue</h1>
<p class="lede">${models.length} models across ${(snapshot.labs || []).length} labs, with price per million tokens, context window and capabilities. <a href="./">Open the live dashboard</a> for charts, filters and benchmarks.</p>
${modelTable(sorted, sorted.length)}`;
    write('catalogue.html', pageShell({
      title, description: desc, canonical, depth: 0, body, assetVersion,
      jsonLd: { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'All AI Models', description: desc, url: canonical },
    }));
    urls.push({ loc: canonical, lastmod });
  }

  // 2. Category pages
  for (const cat of CATEGORIES) {
    const list = models.filter(cat.filter).sort(cat.sort).slice(0, cat.limit || 60);
    const canonical = baseUrl + '/models/' + cat.slug + '.html';
    const body = `<p class="crumbs"><a href="../">Model Radar</a> / <a href="../catalogue.html">Catalogue</a> / ${esc(cat.nav)}</p>
<h1>${esc(cat.h1)}</h1>
<p class="lede">${esc(cat.desc)}</p>
${cat.note ? `<p class="note">${esc(cat.note)}</p>` : ''}
<p>Showing ${list.length} model${list.length === 1 ? '' : 's'}.</p>
${list.length ? modelTable(list, list.length) : '<p>No models currently match this category.</p>'}
<p><a class="cta" href="../#models">Open the live dashboard →</a></p>`;
    write(path.join('models', cat.slug + '.html'), pageShell({
      title: cat.title, description: cat.desc, canonical, depth: 1, body, assetVersion,
      jsonLd: { '@context': 'https://schema.org', '@type': 'CollectionPage', name: cat.h1, description: cat.desc, url: canonical },
    }));
    urls.push({ loc: canonical, lastmod });
  }

  // 3. Comparison pages
  const pairs = buildPairs(snapshot);
  for (const { slug, a, b } of pairs) {
    const canonical = baseUrl + '/compare/' + slug + '.html';
    const title = `${a.name} vs ${b.name} — Price, Context & Capabilities | Model Radar`;
    const description = `${a.name} (${a.companyName || ''}) vs ${b.name} (${b.companyName || ''}): compare pricing per million tokens, context window, input modalities and capabilities.`;
    write(path.join('compare', slug + '.html'), pageShell({
      title, description, canonical, depth: 1, body: compareBody(a, b), assetVersion,
      jsonLd: { '@context': 'https://schema.org', '@type': 'WebPage', name: `${a.name} vs ${b.name}`, description, url: canonical },
    }));
    urls.push({ loc: canonical, lastmod });
  }

  // 3b. Open dataset (CSV) + dataset page
  write(path.join('data', 'models.csv'), buildModelsCsv(models));
  {
    const canonical = baseUrl + '/dataset.html';
    const title = 'Model Radar Open Dataset — AI Model Pricing & Capabilities (CSV / JSON)';
    const desc = `Download the live Model Radar dataset of ${models.length} AI models: pricing per million tokens, context window, modalities, reasoning and open-weight flags as CSV or JSON.`;
    const body = `<h1>Model Radar Open Dataset</h1>
<p class="lede">The full live catalogue as machine-readable files, rebuilt with every sync: ${models.length} models from ${(snapshot.labs || []).length} labs.</p>
<ul>
<li><a href="./data/models.csv">data/models.csv</a> — one row per model: id, name, lab, context window, max output, input/output price per 1M tokens, free flag, image/PDF/audio/video input, reasoning, tools, open weights, knowledge cutoff, release date, OpenRouter URL.</li>
<li><a href="./data/snapshot.json">data/snapshot.json</a> — full JSON snapshot (models, labs, platforms, pricing variants, benchmarks, change feed).</li>
<li><a href="./feed.xml">feed.xml</a> — RSS feed of new models, price moves and capability changes.</li>
</ul>
<p class="note">Source data is aggregated from public catalogues (OpenRouter Models API, models.dev, Artificial Analysis, Design Arena). Prices are USD per 1M tokens and change frequently. Please attribute Model Radar and the upstream sources when reusing.</p>
<p><a class="cta" href="./">Open the live dashboard →</a></p>`;
    write('dataset.html', pageShell({ title, description: desc, canonical, depth: 0, body, assetVersion, jsonLd: { '@context': 'https://schema.org', '@type': 'DataCatalog', name: 'Model Radar Open Dataset', description: desc, url: canonical } }));
    urls.push({ loc: canonical, lastmod });
  }

  // 3c. Embed page (copy-paste snippet, no scripts, no iframe)
  {
    const canonical = baseUrl + '/embed.html';
    const snippet = buildEmbedSnippet(models, baseUrl);
    const title = 'Embed Model Radar — Free AI Model Price Table Snippet';
    const desc = 'Copy-paste HTML snippet showing the cheapest AI models with context window and input/output prices, powered by Model Radar.';
    const body = `<h1>Embed Model Radar — AI Model Price Table</h1>
<p class="lede">Paste this self-contained HTML snippet into any blog post or docs page. It lists the 10 cheapest paid models with live prices from Model Radar, needs no scripts, and links back to the live ranking.</p>
<h2>Copy-paste snippet</h2>
<pre><code>${esc(snippet)}</code></pre>
<h2>Live preview</h2>
${snippet}
<p class="note">The snippet is a snapshot of this build. For fresh prices at all times, link to the <a href="./models/cheapest.html">cheapest models page</a> or pull the <a href="./data/models.csv">open CSV dataset</a>.</p>`;
    write('embed.html', pageShell({ title, description: desc, canonical, depth: 0, body, assetVersion, jsonLd: { '@context': 'https://schema.org', '@type': 'WebPage', name: 'Embed Model Radar', description: desc, url: canonical } }));
    urls.push({ loc: canonical, lastmod });
  }

  // 3d. Sponsor page
  {
    const canonical = baseUrl + '/sponsor.html';
    const title = 'Sponsor Model Radar — Featured Listings for AI Platforms & Model Makers';
    const desc = 'Reach developers comparing AI model pricing, context windows and capabilities. Featured placement options for model makers, routers and API platforms.';
    const body = `<h1>Sponsor Model Radar</h1>
<p class="lede">Model Radar is a live comparison dashboard and static catalogue used by developers who compare AI model pricing, context windows, modalities and platforms.</p>
<h2>Placement options</h2>
<ul>
<li><b>Featured listing</b> — highlighted placement for a platform, router or model maker on the dashboard and catalogue pages, clearly labelled as sponsored.</li>
<li><b>Sponsored comparison</b> — a labelled note on a relevant category or comparison page.</li>
<li><b>Custom</b> — tell us what you have in mind.</li>
</ul>
<p class="note">The dashboard is free to use, with no account and no API key. Sponsorships and affiliate links are how it is funded, and they never change model data, prices, rankings or comparisons. All paid placements are labelled and disclosed — see <a href="./about.html">About Model Radar</a> and the <a href="./disclosure.html">affiliate disclosure</a>.</p>
<p>Get in touch via the project repository: <a href="https://github.com/revatverma/model-radar">github.com/revatverma/model-radar</a>.</p>`;
    write('sponsor.html', pageShell({ title, description: desc, canonical, depth: 0, body, assetVersion, jsonLd: { '@context': 'https://schema.org', '@type': 'WebPage', name: 'Sponsor Model Radar', description: desc, url: canonical } }));
    urls.push({ loc: canonical, lastmod });
  }

  // 3e. Affiliate disclosure
  {
    const canonical = baseUrl + '/disclosure.html';
    const title = 'Affiliate Disclosure | Model Radar';
    const desc = 'How Model Radar may earn from outbound affiliate or referral links, and why it never affects prices, rankings or comparison data.';
    const body = `<h1>Affiliate Disclosure</h1>
<p class="lede">Model Radar is free to use. To support hosting and data refresh, some outbound links on this site may be affiliate or referral links.</p>
<h2>What this means</h2>
<ul>
<li>If you sign up or purchase through an affiliate or referral link, Model Radar may earn a commission or credit at no extra cost to you.</li>
<li>Model data, prices, capabilities, rankings and side-by-side comparisons are generated from public catalogues and are never influenced by affiliate relationships or sponsorships.</li>
<li>Paid or sponsored placements are always labelled.</li>
</ul>
<p>Questions or corrections: open an issue at <a href="https://github.com/revatverma/model-radar">github.com/revatverma/model-radar</a>.</p>`;
    write('disclosure.html', pageShell({ title, description: desc, canonical, depth: 0, body, assetVersion, jsonLd: { '@context': 'https://schema.org', '@type': 'WebPage', name: 'Affiliate Disclosure', description: desc, url: canonical } }));
    urls.push({ loc: canonical, lastmod });
  }

  // 3f. Newsletter page (AI Price Watch)
  {
    const nl = SITE.newsletter;
    const canonical = baseUrl + '/newsletter.html';
    const title = 'AI Price Watch — Weekly AI Model Price & Release Digest | Model Radar';
    const desc = 'A free weekly email digest of AI model price moves, new releases, free picks and capability changes, built from the live Model Radar catalogue.';
    const signup = nl
      ? `<p><a class="cta" href="${esc(nl.subscribeUrl)}" target="_blank" rel="noopener noreferrer">${esc(nl.button)} →</a></p>
<p class="note">Signup and delivery are handled by our email provider (${esc(providerDisplayName(nl.provider))}). One email a week; unsubscribe in one click.</p>`
      : `<p class="note">Email signup opens shortly. In the meantime, follow new models and price moves through the <a href="./feed.xml">RSS change feed</a> or the <a href="./dataset.html">open dataset</a>.</p>`;
    const body = `<h1>AI Price Watch — Weekly AI Model Digest</h1>
<p class="lede">One short email every Monday: what moved in AI model pricing, what launched, what got cheaper — and which models are the best value right now.</p>
<h2>What you get</h2>
<ul>
<li><b>Price moves</b> — the biggest input/output price drops and increases across labs, per 1M tokens.</li>
<li><b>New models</b> — every model added to the Model Radar catalogue, with its lab, context window and price.</li>
<li><b>Free picks</b> — new zero-cost models and free-tier offers worth knowing about.</li>
<li><b>Cheapest right now</b> — the best blended-price picks (input + 3× output) for cost-sensitive workloads.</li>
<li><b>Capability changes</b> — new context windows, modalities, reasoning flags and open-weight releases.</li>
</ul>
<h2>What an issue contains</h2>
<p>This is the format of a typical issue, generated from the catalogue diff since the previous issue — it is a description of the sections, not a past issue:</p>
<ol>
<li><b>The short version</b> — how many models joined the radar, and how many got cheaper or more expensive.</li>
<li><b>Price drops</b> — models whose blended price (input + 3× output per 1M tokens) fell, with before/after prices.</li>
<li><b>Price increases</b> — the same, for models that got more expensive.</li>
<li><b>New on the radar</b> — newly listed models with lab, context window, price and capabilities.</li>
<li><b>Capability upgrades</b> — models that gained image/PDF/audio/video input, reasoning, tool calling or open weights.</li>
<li><b>Cheapest paid models right now</b> and <b>free models worth a look</b> — the current best-value and zero-cost picks.</li>
</ol>
<p class="note">Sections with nothing to report that week are left out. Generated issues are archived in the <a href="https://github.com/revatverma/model-radar/tree/main/newsletter/issues">newsletter/issues folder on GitHub</a>; if that folder is empty, the first issue has not been published yet.</p>
<h2>Subscribe</h2>
${signup}
<h2>How it works</h2>
<ul>
<li>Built automatically from the same live public catalogues that power <a href="./">the Model Radar dashboard</a> — no hand-picked picks, no paid placement.</li>
<li>One email a week. No spam, no selling your address, unsubscribe in one click from every issue.</li>
<li>Generated issues are archived publicly: <a href="https://github.com/revatverma/model-radar/tree/main/newsletter/issues">newsletter archive on GitHub</a>.</li>
</ul>
<h2>Privacy</h2>
<p class="note">Your email address is stored by the newsletter provider only to send AI Price Watch. Model Radar sets no cookies or analytics; signup happens on the provider's page, governed by their privacy policy. See our <a href="./privacy.html">privacy policy</a> and <a href="./disclosure.html">affiliate disclosure</a>.</p>`;
    write('newsletter.html', pageShell({ title, description: desc, canonical, depth: 0, body, assetVersion, jsonLd: { '@context': 'https://schema.org', '@type': 'WebPage', name: 'AI Price Watch', description: desc, url: canonical } }));
    urls.push({ loc: canonical, lastmod });
  }

  // 3f2. Trust pages: About / Privacy / Terms / Contact.
  // Copy is limited to what the repo proves: RevAI domain (radar.revai.dev), public GitHub repo
  // (revatverma/model-radar), Buttondown newsletter when configured, and the public build's actual
  // behaviour (static site; no cookies/analytics/accounts/API keys; localStorage edition + compare).
  {
    const nl = SITE.newsletter;
    const repo = 'https://github.com/revatverma/model-radar';
    const newsletterLine = nl
      ? ` You can also subscribe to <a href="./newsletter.html">${esc(nl.title)}</a>, the free weekly digest sent via ${esc(providerDisplayName(nl.provider))}.`
      : '';
    const pages = [
      {
        file: 'about.html',
        name: 'About Model Radar',
        title: 'About Model Radar — What It Is, Who Runs It & How It Is Funded',
        desc: `Model Radar is a free RevAI dashboard for comparing AI models by price, context, capabilities, benchmarks and platform availability, rebuilt every ${SITE.intervalMinutes} minutes from public catalogues.`,
        body: `<h1>About Model Radar</h1>
<p class="lede">Model Radar is a free dashboard for developers and buyers choosing an AI model. It puts pricing, context windows, capabilities, benchmarks and platform availability for the models in the public catalogues in one place, so you can compare options side by side instead of tab-hopping between pricing pages.</p>
<h2>Who it is for, and why not just one catalogue</h2>
<p>A single provider or router catalogue tells you what that platform lists. Model Radar adds the cross-checks around it:</p>
<ul>
<li><b>Cross-platform availability</b> — which gateways, clouds and first-party APIs serve a model, from the models.dev provider catalogue.</li>
<li><b>Benchmarks next to prices</b> — Artificial Analysis and Design Arena scores as republished in the OpenRouter catalogue, shown alongside cost so capability and price can be weighed together.</li>
<li><b>Price-change tracking</b> — a change feed of new models, price moves and capability changes, also available as an <a href="./feed.xml">RSS feed</a> and the weekly <a href="./newsletter.html">AI Price Watch</a> digest.</li>
<li><b>FREE and BEST editions</b> — one-click views of zero-cost / free-tier models and of models with a published Artificial Analysis Intelligence Index, on top of the full catalogue.</li>
<li><b>An <a href="./dataset.html">open dataset</a></b> (CSV/JSON) and an <a href="./embed.html">embeddable price table</a> for your own analysis or writing.</li>
</ul>
<h2>Who runs it</h2>
<p>Model Radar is a RevAI project, published at <a href="./">radar.revai.dev</a>. The source code is in the public GitHub repository <a href="${repo}">github.com/revatverma/model-radar</a> — the dashboard, the static-site build and the newsletter generator are all there. Questions, corrections and suggestions go through <a href="./contact.html">Contact</a>.</p>
<h2>Data sources and method</h2>
<p>Model data is aggregated from public catalogues: the OpenRouter Models API (models, pricing, modalities, and the republished Artificial Analysis and Design Arena benchmark fields) and models.dev (providers/platforms, release dates, reasoning options). The public site is a static build rebuilt every ${SITE.intervalMinutes} minutes; prices are USD per 1M tokens unless noted and are indicative — always confirm on the provider's own page before committing spend. The dashboard's <a href="./#sources">Sources &amp; method</a> view documents where every field comes from and how derived figures (such as blended price) are computed.</p>
<h2>Free, and how it is funded</h2>
<p>The dashboard is free to use, with no account and no API key, and it sets no cookies and runs no analytics (see <a href="./privacy.html">Privacy</a>). Revenue comes from clearly labelled affiliate links and sponsored placements, which never affect model data, prices, rankings or comparisons. The details are in the <a href="./disclosure.html">affiliate disclosure</a>; if you want to reach the same audience, see <a href="./sponsor.html">Sponsor Model Radar</a>.</p>
<p><a class="cta" href="./">Open the live dashboard →</a></p>`,
      },
      {
        file: 'privacy.html',
        name: 'Privacy Policy',
        title: 'Privacy Policy | Model Radar',
        desc: 'Model Radar sets no cookies, runs no analytics and needs no account or API key. The only browser storage is your edition choice and compare selection, kept on your device.',
        body: `<h1>Privacy Policy</h1>
<p class="lede">Model Radar is built to need as little of your data as possible: the public site at radar.revai.dev is a static website with no accounts, no cookies, no analytics and no API keys.</p>
<h2>What Model Radar stores in your browser</h2>
<p>The dashboard uses your browser's <code>localStorage</code> for exactly two things, both kept only on your device and never sent to Model Radar:</p>
<ul>
<li><code>modelRadar.edition.v4</code> — which edition you last selected (ALL, FREE or BEST).</li>
<li><code>modelRadar.compare.v1</code> — the model IDs in your compare selection.</li>
</ul>
<p>You can remove both at any time by clearing site data for radar.revai.dev in your browser. A small service worker is registered to add security headers the static host cannot set; it is network-only and caches nothing.</p>
<h2>What Model Radar does not collect</h2>
<ul>
<li>No cookies are set, and no analytics, advertising or tracking scripts are loaded.</li>
<li>There are no user accounts, logins or API keys, and no server-side code runs for visitors on the public build.</li>
<li>Your searches, filters and comparisons happen in your browser against a public data snapshot.</li>
</ul>
<p>As with any website, the hosting and network infrastructure that delivers these pages may process basic request data (such as IP address and browser user-agent) to serve them; Model Radar itself does not use that data for tracking or profiling.</p>
<h2>Newsletter</h2>
<p>If you subscribe to <a href="./newsletter.html">AI Price Watch</a>, signup happens on the email provider's hosted page${nl ? ` (${esc(providerDisplayName(nl.provider))})` : ''}, and your email address is stored by that provider only to send the digest. Unsubscribe in one click from every issue. The provider's own privacy policy governs that processing.</p>
<h2>Outbound, affiliate and sponsored links</h2>
<p>Model Radar links out to model providers, platforms, benchmark sites and its GitHub repository. Once you follow a link, that site's privacy policy applies. Some outbound links are affiliate or referral links, and some placements are sponsored; both are labelled, and affiliate links carry <code>rel="sponsored"</code>. See the <a href="./disclosure.html">affiliate disclosure</a>.</p>
<h2>Contact and changes</h2>
<p>Questions about this policy: see <a href="./contact.html">Contact</a> (GitHub issues are public, so do not post personal data there). If the site's behaviour changes — for example if analytics were ever added — this page will be updated to say so.</p>`,
      },
      {
        file: 'terms.html',
        name: 'Terms of Use',
        title: 'Terms of Use | Model Radar',
        desc: 'Terms for using Model Radar: indicative catalogue data, verify prices with providers, labelled affiliate/sponsored links that never affect rankings, and no warranty.',
        body: `<h1>Terms of Use</h1>
<p class="lede">By using Model Radar at radar.revai.dev you agree to these terms. The dashboard, catalogue pages, dataset and newsletter are provided free of charge, with no account required.</p>
<h2>Catalogue data is indicative</h2>
<ul>
<li>Model names, prices, context windows, capabilities, benchmarks and platform availability are aggregated from public catalogues (OpenRouter, models.dev, and Artificial Analysis / Design Arena scores as republished by OpenRouter) and rebuilt every ${SITE.intervalMinutes} minutes. They can be incomplete, delayed or wrong.</li>
<li>Prices are list prices in USD per 1M tokens unless noted. Promotions, volume tiers, regional pricing, rate limits and free-tier terms are set by each provider and can differ from what is shown here.</li>
<li>Nothing on Model Radar is financial, investment or professional advice. Verify pricing, limits and terms on the provider's own site before buying, integrating or committing spend.</li>
</ul>
<h2>Affiliate and sponsored content</h2>
<p>Some outbound links are affiliate or referral links and some placements are sponsored. Both are labelled, and they never affect model data, prices, rankings or comparisons, which are generated from the public catalogues. See the <a href="./disclosure.html">affiliate disclosure</a> and <a href="./sponsor.html">sponsor page</a>.</p>
<h2>Dataset and reuse</h2>
<p>You may reuse the <a href="./dataset.html">open dataset</a> and <a href="./embed.html">embed snippet</a> with attribution to Model Radar and the upstream sources named on the dataset page. Model and platform names belong to their respective owners; listing a model or platform does not imply endorsement by, or affiliation with, its maker.</p>
<h2>Acceptable use</h2>
<p>Do not misrepresent Model Radar data as your own live feed, present sponsored or affiliate material as if it were Model Radar's ranking, or use the site in a way that disrupts it for others. External sites linked from Model Radar are governed by their own terms.</p>
<h2>No warranty; liability</h2>
<p>Model Radar is provided "as is", without warranties of any kind, including accuracy, availability or fitness for a particular purpose. To the extent permitted by law, Model Radar and RevAI are not liable for losses arising from reliance on catalogue data, from provider pricing or availability differing from what is shown, or from third-party sites and services linked here.</p>
<h2>Changes</h2>
<p>These terms, the site and its data sources may change; the current version is the one published on this page. Questions: see <a href="./contact.html">Contact</a>. See also <a href="./privacy.html">Privacy</a> and <a href="./about.html">About</a>.</p>`,
      },
      {
        file: 'contact.html',
        name: 'Contact Model Radar',
        title: 'Contact Model Radar — Corrections, Questions & Sponsorship',
        desc: 'Contact Model Radar through the public GitHub repository (issues for corrections and questions) or the AI Price Watch newsletter.',
        body: `<h1>Contact Model Radar</h1>
<p class="lede">The fastest way to reach Model Radar is through its public GitHub repository. There is no contact form on this site, and the dashboard needs no account.</p>
<h2>Corrections, bugs and questions</h2>
<p>Open an issue at <a href="${repo}/issues">github.com/revatverma/model-radar/issues</a>. For a data correction, include the model ID, what the dashboard shows, and a link to the provider or catalogue page that shows the correct value — that makes it fixable in one pass. Issues are public, so do not post personal data, API keys or anything private there.</p>
<h2>Source code</h2>
<p>The dashboard, static build and newsletter generator live at <a href="${repo}">github.com/revatverma/model-radar</a>.</p>
<h2>Sponsorship and partnerships</h2>
<p>See <a href="./sponsor.html">Sponsor Model Radar</a> for placement options, then get in touch via the repository above. Sponsored and affiliate placements are always labelled and never affect data or rankings (see the <a href="./disclosure.html">affiliate disclosure</a>).</p>
<h2>Newsletter</h2>
<p>For a weekly summary of price moves and new models instead of checking the dashboard, see <a href="./newsletter.html">AI Price Watch</a>.${newsletterLine}</p>
<p class="note">Model Radar is a RevAI project at radar.revai.dev. For what the site does and how it is funded, see <a href="./about.html">About</a>; for what it stores in your browser, see <a href="./privacy.html">Privacy</a>.</p>`,
      },
    ];
    for (const page of pages) {
      const canonical = baseUrl + '/' + page.file;
      write(page.file, pageShell({
        title: page.title, description: page.desc, canonical, depth: 0, body: page.body, assetVersion,
        jsonLd: { '@context': 'https://schema.org', '@type': 'WebPage', name: page.name, description: page.desc, url: canonical },
      }));
      urls.push({ loc: canonical, lastmod });
    }
  }

  // 3g. Pretty-URL aliases: <alias>/index.html redirecting to the canonical .html page above.
  // Only aliases whose target page was actually generated are emitted (categories/compare pairs vary per build).
  const CATEGORY_ALIASES = {
    cheapest: 'cheapest-ai-models', free: 'free-ai-models', 'long-context': 'long-context-ai-models',
    vision: 'vision-ai-models', pdf: 'pdf-ai-models', audio: 'audio-ai-models', video: 'video-ai-models',
    reasoning: 'reasoning-ai-models', 'open-weights': 'open-weight-ai-models',
  };
  const aliases = [
    ['catalogue', 'catalogue.html', 'All AI Models — Live Catalogue'],
    ['ai-models', 'catalogue.html', 'All AI Models — Live Catalogue'],
    ...CATEGORIES.filter(cat => CATEGORY_ALIASES[cat.slug])
      .map(cat => [CATEGORY_ALIASES[cat.slug], 'models/' + cat.slug + '.html', cat.h1]),
    ...pairs.map(({ slug, a, b }) => [slug, 'compare/' + slug + '.html', a.name + ' vs ' + b.name]),
    ['dataset', 'dataset.html', 'Model Radar Open Dataset'],
    ['data/dataset', 'dataset.html', 'Model Radar Open Dataset'],
    ['embed', 'embed.html', 'Embed Model Radar — AI Model Price Table'],
    ['sponsor', 'sponsor.html', 'Sponsor Model Radar'],
    ['affiliate-disclosure', 'disclosure.html', 'Affiliate Disclosure'],
    ['disclosure', 'disclosure.html', 'Affiliate Disclosure'],
    ['about', 'about.html', 'About Model Radar'],
    ['privacy', 'privacy.html', 'Privacy Policy'],
    ['terms', 'terms.html', 'Terms of Use'],
    ['contact', 'contact.html', 'Contact Model Radar'],
    ['newsletter', 'newsletter.html', 'AI Price Watch — Weekly AI Model Digest'],
    ['ai-price-watch', 'newsletter.html', 'AI Price Watch — Weekly AI Model Digest'],
  ];
  const seenAliases = new Set();
  let aliasPages = 0;
  for (const [alias, target, label] of aliases) {
    if (seenAliases.has(alias)) continue;
    seenAliases.add(alias);
    // Relative target computed from the alias depth: /x/ -> ../target, /data/dataset/ -> ../../target.
    const relativeTarget = '../'.repeat(alias.split('/').length) + target;
    write(path.join(alias, 'index.html'), redirectPage({ label, canonical: baseUrl + '/' + target, relativeTarget }));
    // Deliberately NOT added to `urls`: alias redirects are noindex and must not be in the sitemap.
    aliasPages++;
  }

  // 3h. RSS change feed
  write('feed.xml', buildFeed(snapshot, baseUrl));

  // 4. sitemap.xml
  // Extra hand-written static pages served from public/ (not generated here) still belong in the sitemap.
  urls.push({ loc: `${baseUrl}/scicalyx/privacy.html`, lastmod });
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls.map(u => `  <url><loc>${esc(u.loc)}</loc><lastmod>${esc(u.lastmod)}</lastmod></url>`).join('\n') + `\n</urlset>\n`;
  write('sitemap.xml', sitemap);

  // 5. robots.txt
  write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${baseUrl}/sitemap.xml\n`);

  // 6. security.txt
  write(path.join('.well-known', 'security.txt'), `Contact: ${baseUrl}/\nExpires: 2027-12-31T00:00:00.000Z\nPreferred-Languages: en\nCanonical: ${baseUrl}/.well-known/security.txt\n`);

  return { pages: urls.length - 1, comparePages: pairs.length, categoryPages: CATEGORIES.length, aliasPages, urls };
}

// Static SEO pages for Model Radar (crawlable HTML, no scripts, no third-party assets).
// Generated into dist/ by scripts/export-static.mjs:
//   catalogue.html, models/<category>.html, compare/<a>-vs-<b>.html, sitemap.xml, robots.txt, .well-known/security.txt
// Every page is self-contained semantic HTML + one local stylesheet, so it works with the strict CSP.

import fs from 'node:fs';
import path from 'node:path';

const DEFAULT_BASE = 'https://radar.revai.dev';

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
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<link rel="icon" type="image/svg+xml" href="${p}favicon.svg">
<link rel="stylesheet" href="${p}seo.css${v}">
${ld}</head>
<body>
<header class="top">
  <a class="brand" href="${p}">Model Radar</a>
  <nav><a href="${p}catalogue.html">Catalogue</a><a href="${p}models/cheapest.html">Cheapest</a><a href="${p}">Live dashboard</a></nav>
</header>
<main>
${body}
</main>
<footer>
  <p>Model Radar — live AI model intelligence. Data aggregated from public catalogues; prices in USD per 1M tokens. <a href="${p}">Open the live dashboard</a>.</p>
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

function buildPairs(snapshot) {
  const models = snapshot.models || [];
  const labs = (snapshot.labs || []).filter(l => l.kind !== 'platform' && l.key !== 'openrouter' && (l.count || 0) >= 3)
    .slice().sort((a, b) => (b.count || 0) - (a.count || 0)).slice(0, 6);
  const flagships = labs.map(l => ({ lab: l, model: findFlagship(models, l.key, l.name) })).filter(x => x.model);
  const pairs = [];
  for (let i = 0; i < flagships.length; i++) {
    for (let j = i + 1; j < flagships.length; j++) {
      const a = flagships[i].model, b = flagships[j].model;
      const slug = slugify(a.name) + '-vs-' + slugify(b.name);
      pairs.push({ slug, a, b });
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

export function buildSeoPages(snapshot, opts = {}) {
  const baseUrl = String(opts.baseUrl || DEFAULT_BASE).replace(/\/+$/, '');
  const assetVersion = opts.assetVersion || '';
  const distDir = opts.distDir;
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

  // 4. sitemap.xml
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls.map(u => `  <url><loc>${esc(u.loc)}</loc><lastmod>${esc(u.lastmod)}</lastmod></url>`).join('\n') + `\n</urlset>\n`;
  write('sitemap.xml', sitemap);

  // 5. robots.txt
  write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${baseUrl}/sitemap.xml\n`);

  // 6. security.txt
  write(path.join('.well-known', 'security.txt'), `Contact: ${baseUrl}/\nExpires: 2027-12-31T00:00:00.000Z\nPreferred-Languages: en\nCanonical: ${baseUrl}/.well-known/security.txt\n`);

  return { pages: urls.length - 1, comparePages: pairs.length, categoryPages: CATEGORIES.length, urls };
}

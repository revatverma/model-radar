// Build the deployable static website into dist/ (for GitHub Pages, Cloudflare Pages, Netlify, Vercel, S3…).
// It reuses the exact normaliser from server.mjs, so the static site shows the same catalogue as the local dashboard.
//
// Usage:
//   node scripts/export-static.mjs [--previous <previous-snapshot.json>] [--out <dir>]
// Env:
//   BUILD_INTERVAL_MINUTES  rebuild cadence shown in the UI (default 30)
//   OPENROUTER_URL / MODELSDEV_URL  override public sources (optional)
//
// Output: dist/index.html, styles.css, app.js, charts.js, favicon.svg, config.js (static mode),
//         data/snapshot.json, _headers (CSP + security headers for Cloudflare Pages/Netlify), robots.txt, .nojekyll

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildMdIndex, buildCatalog, buildPlatforms, seedChanges, diffCatalogs, diffPlatforms } from '../server.mjs';
import { buildSeoPages } from './seo-pages.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const OPENROUTER_URL = process.env.OPENROUTER_URL || 'https://openrouter.ai/api/v1/models';
const MODELSDEV_URL = process.env.MODELSDEV_URL || 'https://models.dev/api.json';
const BUILD_INTERVAL_MINUTES = Math.max(5, Number(process.env.BUILD_INTERVAL_MINUTES || 30));
const SITE_URL = (process.env.SITE_URL || 'https://radar.revai.dev').replace(/\/+$/, '');
const COPY_FILES = ['index.html', 'styles.css', 'app.js', 'charts.js', 'favicon.svg', 'CNAME', 'frame-guard.js', 'sw.js', 'seo.css', 'og-image.png', 'c5b0ddd0-f015-4c95-9cab-89f991644d08.txt'];
const EXTRA_FILES = ['scicalyx/privacy.html'];
// Per-build cache-busting token: new HTML always points at fresh JS/CSS/config/frame-guard URLs, so a stale cached
// HTML shell can never be paired with a newer app.js (GitHub Pages caches files for ~10 minutes).
const ASSET_VERSION = 'v=' + Date.now().toString(36);

function arg(name) {
  const i = process.argv.indexOf('--' + name);
  return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : null;
}
const OUT_DIR = path.resolve(arg('out') || path.join(ROOT, 'dist'));
const PREV_FILE = arg('previous') ? path.resolve(arg('previous')) : null;

function readPrevious() {
  if (!PREV_FILE || !fs.existsSync(PREV_FILE)) return null;
  try {
    const stat = fs.statSync(PREV_FILE);
    if (!stat.size) return null;
    const j = JSON.parse(fs.readFileSync(PREV_FILE, 'utf8'));
    if (j && Array.isArray(j.models) && j.models.length) return j;
  } catch (e) { console.warn('[previous] ignored: ' + e.message); }
  return null;
}

async function fetchJson(url, label) {
  const t0 = Date.now();
  const res = await fetch(url, {
    headers: { Accept: 'application/json', 'User-Agent': 'model-radar-static-builder/1.0' },
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(label + ' HTTP ' + res.status);
  const data = await res.json();
  return { data, ms: Date.now() - t0 };
}

const HEADERS_FILE = `# Security headers for Cloudflare Pages and Netlify (GitHub Pages ignores this file; the CSP is also in index.html).
/*
  Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'; upgrade-insecure-requests
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=(), magnetometer=(), gyroscope=(), interest-cohort=()
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Resource-Policy: same-origin
  X-DNS-Prefetch-Control: off

/index.html
  Cache-Control: public, max-age=0, must-revalidate

/
  Cache-Control: public, max-age=0, must-revalidate

/data/*
  Cache-Control: public, max-age=60, stale-while-revalidate=300

/catalogue.html
  Cache-Control: public, max-age=300, must-revalidate

/models/*
  Cache-Control: public, max-age=300, must-revalidate

/compare/*
  Cache-Control: public, max-age=300, must-revalidate

/sitemap.xml
  Cache-Control: public, max-age=3600

/feed.xml
  Cache-Control: public, max-age=300, must-revalidate

/og-image.png
  Cache-Control: public, max-age=86400

/*.js
  Cache-Control: public, max-age=300, must-revalidate

/*.css
  Cache-Control: public, max-age=300, must-revalidate

/favicon.svg
  Cache-Control: public, max-age=86400
`;

// Standalone 404 page: GitHub Pages serves dist/404.html for unknown paths at any depth, where the
// dashboard's relative assets/data URLs would break — so this page is self-contained (inline styles,
// no scripts or assets) and links out with absolute SITE_URL URLs.
const NOT_FOUND_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Page not found | Model Radar</title>
<meta name="description" content="That page does not exist on Model Radar, the live AI model catalogue.">
<meta name="robots" content="noindex">
<meta name="color-scheme" content="dark">
<meta name="theme-color" content="#0b0f1a">
<style>body{margin:0;font:16px/1.6 system-ui,-apple-system,Segoe UI,Arial,sans-serif;background:#0b0f1a;color:#e6edf7}main{max-width:720px;margin:0 auto;padding:64px 20px}a{color:#7cc4ff}nav a{margin-right:16px}</style>
</head>
<body>
<main>
<h1>404 — page not found</h1>
<p>That page does not exist on Model Radar. The model, comparison or category you are looking for is probably one of these:</p>
<nav>
<a href="${SITE_URL}/">Live dashboard</a>
<a href="${SITE_URL}/catalogue.html">All AI models</a>
<a href="${SITE_URL}/models/cheapest.html">Cheapest models</a>
<a href="${SITE_URL}/dataset.html">Open dataset</a>
<a href="${SITE_URL}/newsletter.html">AI Price Watch newsletter</a>
</nav>
</main>
</body>
</html>
`;

// Affiliate / referral registry: host -> https URL carrying the referral query params.
// Sources (later wins): affiliates.json in the repo root (git-ignored, local builds) and the AFFILIATES_JSON env var
// (JSON object; set it as a GitHub Actions repository variable so the deployed build can see the codes).
function loadAffiliates() {
  const out = {};
  const add = (raw, source) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return;
    for (const [host, url] of Object.entries(raw)) {
      if (/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(host) && typeof url === 'string' && /^https:\/\//i.test(url)) out[host.toLowerCase()] = url;
    }
  };
  try {
    const afFile = path.join(ROOT, 'affiliates.json');
    if (fs.existsSync(afFile)) add(JSON.parse(fs.readFileSync(afFile, 'utf8')), 'affiliates.json');
  } catch (e) { console.warn('[affiliates] affiliates.json ignored: ' + e.message); }
  if (process.env.AFFILIATES_JSON) {
    try { add(JSON.parse(process.env.AFFILIATES_JSON), 'AFFILIATES_JSON'); }
    catch (e) { console.warn('[affiliates] AFFILIATES_JSON ignored: ' + e.message); }
  }
  return out;
}

// Newsletter signup config (public, not a secret). Sources: newsletter.json in the repo root, overridden by
// NEWSLETTER_URL / NEWSLETTER_PROVIDER env vars (GitHub Actions repository variables).
// The signup is a link to the provider's hosted subscribe page (Buttondown, Beehiiv, Substack, MailerLite...), which keeps
// the site's strict CSP untouched (no external scripts, no cross-origin form posts) and needs no API key in the page.
function loadNewsletter() {
  let cfg = null;
  try {
    const file = path.join(ROOT, 'newsletter.json');
    if (fs.existsSync(file)) cfg = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) { console.warn('[newsletter] newsletter.json ignored: ' + e.message); }
  if (process.env.NEWSLETTER_URL) {
    cfg = Object.assign({}, cfg || {}, { subscribeUrl: process.env.NEWSLETTER_URL, provider: process.env.NEWSLETTER_PROVIDER || (cfg && cfg.provider) || 'buttondown' });
  }
  if (!cfg || typeof cfg.subscribeUrl !== 'string') return null;
  let u;
  try { u = new URL(cfg.subscribeUrl); } catch { console.warn('[newsletter] invalid subscribeUrl - newsletter disabled'); return null; }
  if (u.protocol !== 'https:') { console.warn('[newsletter] subscribeUrl must be https - newsletter disabled'); return null; }
  if (/YOUR[-_]|USERNAME|REPLACE/i.test(cfg.subscribeUrl)) return null; // template placeholder left in place
  return {
    provider: String(cfg.provider || 'custom').toLowerCase().slice(0, 32),
    subscribeUrl: u.toString(),
    title: String(cfg.title || 'AI Price Watch').slice(0, 80),
    blurb: String(cfg.blurb || "The week's AI model price moves, new releases and free picks - one short email, every Monday.").slice(0, 240),
    button: String(cfg.button || 'Subscribe free').slice(0, 40),
  };
}

// Partner tools strip (public config): affiliate partners that are NOT in the models.dev platform catalogue and so have
// no platform card to attach a CTA to. Listed in partners.json as [{ name, url, category, tagline }]. Rendered as a
// clearly labelled "Partner tools" strip (rel="sponsored noopener noreferrer") on the Platforms view and static pages.
function loadPartners() {
  let raw = null;
  try {
    const file = path.join(ROOT, 'partners.json');
    if (fs.existsSync(file)) raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) { console.warn('[partners] partners.json ignored: ' + e.message); }
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const p of raw) {
    if (!p || typeof p.name !== 'string' || typeof p.url !== 'string') continue;
    let u;
    try { u = new URL(p.url); } catch { continue; }
    if (u.protocol !== 'https:') continue;
    out.push({
      name: p.name.trim().slice(0, 60),
      url: u.toString(),
      category: String(p.category || 'Partner').slice(0, 32),
      tagline: String(p.tagline || '').slice(0, 200),
    });
    if (out.length >= 8) break;
  }
  return out;
}

async function main() {
  const started = Date.now();
  console.log('Model Radar static export');
  console.log('  OpenRouter : ' + OPENROUTER_URL);
  console.log('  models.dev : ' + MODELSDEV_URL);
  console.log('  Output     : ' + OUT_DIR);

  const [orRes, mdRes] = await Promise.allSettled([fetchJson(OPENROUTER_URL, 'OpenRouter'), fetchJson(MODELSDEV_URL, 'models.dev')]);

  if (orRes.status !== 'fulfilled') {
    console.error('FATAL: OpenRouter catalog unavailable: ' + (orRes.reason && orRes.reason.message || orRes.reason));
    process.exit(1);
  }
  const orList = Array.isArray(orRes.value.data) ? orRes.value.data : (orRes.value.data && Array.isArray(orRes.value.data.data) ? orRes.value.data.data : null);
  if (!orList || !orList.length) { console.error('FATAL: OpenRouter returned an unexpected payload.'); process.exit(1); }

  let mdIndex = null;
  const nowIso = new Date().toISOString();
  const sources = {
    openrouter: { ok: true, ms: orRes.value.ms, count: orList.length, fetchedAt: nowIso, error: null },
    modelsdev: { ok: false, ms: null, count: 0, fetchedAt: null, error: null },
  };
  if (mdRes.status === 'fulfilled') {
    mdIndex = buildMdIndex(mdRes.value.data);
    if (mdIndex.modelCount > 0) sources.modelsdev = { ok: true, ms: mdRes.value.ms, count: mdIndex.modelCount, providers: mdIndex.providerCount, fetchedAt: nowIso, error: null };
    else { mdIndex = null; sources.modelsdev.error = 'Empty catalog'; }
  } else {
    sources.modelsdev.error = String(mdRes.reason && mdRes.reason.message || mdRes.reason).slice(0, 200);
    console.warn('[models.dev] unavailable, continuing without enrichment: ' + sources.modelsdev.error);
  }

  const built = buildCatalog(orList, mdIndex);
  const platforms = buildPlatforms(mdIndex ? mdRes.value.data : {}, built.models);

  const prev = readPrevious();
  let changes;
  let previousAt = null;
  if (prev) {
    previousAt = prev.meta && prev.meta.fetchedAt || null;
    const diff = diffCatalogs(prev.models, built.models, nowIso).concat(diffPlatforms(prev.platforms || [], platforms, nowIso));
    changes = diff.concat(prev.meta && Array.isArray(prev.meta.changes) ? prev.meta.changes : []).slice(0, 120);
  } else {
    changes = seedChanges(built.models);
  }

  const counts = {
    models: built.models.length,
    labs: built.labs.length,
    variants: built.variantCount,
    rawOpenRouter: sources.openrouter.count,
    rawModelsDev: sources.modelsdev.count,
    providersModelsDev: mdIndex ? mdIndex.providerCount : 0,
    platforms: platforms.length,
    platformCategories: platforms.reduce((acc, p) => { acc[p.category] = (acc[p.category] || 0) + 1; return acc; }, { router: 0, cloud: 0, 'first-party': 0 }),
    platformsListedModels: platforms.reduce((s, p) => s + p.listed, 0),
    platformLinks: platforms.reduce((s, p) => s + p.matched, 0),
    benchmarkCoverage: {
      artificialAnalysis: built.models.filter(m => m.benchmarks && m.benchmarks.aa).length,
      designArena: built.models.filter(m => m.benchmarks && m.benchmarks.designArena).length,
    },
  };

  const snapshot = {
    meta: {
      app: 'Model Radar',
      version: 1,
      static: true,
      versionId: nowIso + '#' + Date.now().toString(36),
      fetchedAt: nowIso,
      lastAttemptAt: nowIso,
      nextRefreshAt: Date.now() + BUILD_INTERVAL_MINUTES * 60000,
      refreshMinutes: BUILD_INTERVAL_MINUTES,
      refreshing: false,
      lastError: null,
      consecutiveFailures: 0,
      sources,
      counts,
      changes,
      build: { previousSnapshotAt: previousAt, builtAt: nowIso, intervalMinutes: BUILD_INTERVAL_MINUTES, generator: 'scripts/export-static.mjs' },
    },
    models: built.models,
    labs: built.labs,
    platforms,
  };

  // --- write dist ---
  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(path.join(OUT_DIR, 'data'), { recursive: true });
  for (const f of COPY_FILES) {
    const src = path.join(PUBLIC_DIR, f);
    if (!fs.existsSync(src)) throw new Error('Missing public file: ' + f);
    fs.copyFileSync(src, path.join(OUT_DIR, f));
  }
  // Extra nested static pages (served from the same GitHub Pages site), e.g. app privacy policies.
  for (const f of EXTRA_FILES) {
    const src = path.join(PUBLIC_DIR, f);
    if (!fs.existsSync(src)) throw new Error('Missing public file: ' + f);
    const dst = path.join(OUT_DIR, f);
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
  }
  // Optional affiliate/referral registry (host -> https URL with query params). See affiliates.example.json.
  const affiliates = loadAffiliates();
  const newsletter = loadNewsletter();
  const partners = loadPartners();
  fs.writeFileSync(path.join(OUT_DIR, 'config.js'), `// Generated by scripts/export-static.mjs — static website configuration.\nwindow.RADAR_CONFIG = {\n  static: true,\n  dataUrl: './data/snapshot.json',\n  snapshotIntervalMinutes: ${BUILD_INTERVAL_MINUTES},\n};\nwindow.RADAR_AFFILIATES = ${JSON.stringify(affiliates)};\nwindow.RADAR_NEWSLETTER = ${JSON.stringify(newsletter)};\nwindow.RADAR_PARTNERS = ${JSON.stringify(partners)};\n`);
  fs.writeFileSync(path.join(OUT_DIR, 'data', 'snapshot.json'), JSON.stringify(snapshot));
  fs.writeFileSync(path.join(OUT_DIR, '_headers'), HEADERS_FILE);
  const seo = buildSeoPages(snapshot, { baseUrl: SITE_URL, distDir: OUT_DIR, assetVersion: ASSET_VERSION, affiliates, newsletter, partners, intervalMinutes: BUILD_INTERVAL_MINUTES });
  // Cache-busting asset URLs in the built HTML and the charts import inside app.js.
  let indexHtml = fs.readFileSync(path.join(OUT_DIR, 'index.html'), 'utf8');
  for (const asset of ['styles.css', 'frame-guard.js', 'config.js', 'app.js']) {
    indexHtml = indexHtml.split('"./' + asset + '"').join('"./' + asset + '?' + ASSET_VERSION + '"');
  }
  // Pre-JS hero claim must already be correct in the static build (no "every — min" flash, and
  // right with JS off): inject the real rebuild verb + interval. app.js re-asserts the same
  // values from config.js/meta once it loads, and corrects them in local-server mode.
  indexHtml = indexHtml
    .replace(/(<span id="heroRefreshVerb">)[^<]*(<\/span>)/, '$1Rebuilt$2')
    .replace(/(<b id="heroRefreshMin">)[^<]*(<\/b>)/, '$1' + BUILD_INTERVAL_MINUTES + '$2');
  fs.writeFileSync(path.join(OUT_DIR, 'index.html'), indexHtml);
  const appBuilt = fs.readFileSync(path.join(OUT_DIR, 'app.js'), 'utf8').split("from './charts.js'").join("from './charts.js?" + ASSET_VERSION + "'");
  fs.writeFileSync(path.join(OUT_DIR, 'app.js'), appBuilt);
  fs.writeFileSync(path.join(OUT_DIR, '404.html'), NOT_FOUND_HTML);
  fs.writeFileSync(path.join(OUT_DIR, '.nojekyll'), '');

  const snapBytes = fs.statSync(path.join(OUT_DIR, 'data', 'snapshot.json')).size;
  const totalBytes = fs.readdirSync(OUT_DIR, { withFileTypes: true }).reduce((sum, e) => {
    if (e.isFile()) return sum + fs.statSync(path.join(OUT_DIR, e.name)).size;
    if (e.isDirectory()) return sum + fs.readdirSync(path.join(OUT_DIR, e.name)).reduce((s2, f) => s2 + fs.statSync(path.join(OUT_DIR, e.name, f)).size, 0);
    return sum;
  }, 0);
  const newChanges = changes.filter(c => c.at === nowIso).length;
  console.log(`  Catalogue  : ${built.models.length} models · ${built.labs.length} labs · ${built.variantCount} variants · ${platforms.length} platforms`);
  console.log(`  Changes    : ${newChanges} new this build` + (prev ? ` (diffed against snapshot from ${previousAt})` : ' (no previous snapshot — seeded from newest listings)'));
  console.log(`  SEO pages  : ${seo.pages} static HTML pages (${seo.categoryPages} categories, ${seo.comparePages} comparisons) + ${seo.aliasPages} noindex alias redirects (excluded from sitemap.xml) · base ${SITE_URL}`);
  console.log(`  Affiliates : ${Object.keys(affiliates).length} registr${Object.keys(affiliates).length === 1 ? 'y' : 'ies'} active` + (Object.keys(affiliates).length ? ' (' + Object.keys(affiliates).join(', ') + ')' : ' (set affiliates.json or AFFILIATES_JSON to enable)'));
  console.log(`  Newsletter : ${newsletter ? newsletter.title + ' -> ' + newsletter.subscribeUrl + ' (' + newsletter.provider + ')' : 'not configured (copy newsletter.example.json to newsletter.json or set NEWSLETTER_URL)'}`);
  console.log(`  Partners   : ${partners.length ? partners.map(p => p.name).join(', ') + ' (labelled Partner tools strip, rel=sponsored)' : 'none (add partners.json to list affiliate partners outside the platform catalogue)'}`);
  console.log(`  Snapshot   : ${(snapBytes / 1024).toFixed(0)} KB JSON · dist total ${(totalBytes / 1024).toFixed(0)} KB · built in ${Date.now() - started} ms -> ${OUT_DIR}`);
}

main().catch(err => { console.error('FATAL: ' + (err && err.stack || err)); process.exit(1); });

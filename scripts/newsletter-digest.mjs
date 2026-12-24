// AI Price Watch - weekly newsletter digest generator for Model Radar.
// Compares the live snapshot with the saved baseline (last issue) and writes a ready-to-send issue:
//   newsletter/issues/<date>.md   (archive / review)
//   newsletter/issues/<date>.html (HTML email body)
// and updates newsletter/baseline.json to the current compact snapshot.
//
// Usage:
//   node scripts/newsletter-digest.mjs [--snapshot <url|file>] [--baseline <file>] [--out <dir>] [--date YYYY-MM-DD] [--draft] [--no-update]
//   --draft  also create a DRAFT email in Buttondown (needs env BUTTONDOWN_API_KEY; API base override BUTTONDOWN_API_BASE)
// Env: SNAPSHOT_URL overrides the default live snapshot URL.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SITE = (process.env.SITE_URL || 'https://radar.revai.dev').replace(/\/+$/, '');

function arg(name, fallback = null) {
  const i = process.argv.indexOf('--' + name);
  return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}
const hasFlag = name => process.argv.includes('--' + name);

const SNAPSHOT = arg('snapshot', process.env.SNAPSHOT_URL || SITE + '/data/snapshot.json');
const BASELINE = path.resolve(arg('baseline', path.join(ROOT, 'newsletter', 'baseline.json')));
const OUT_DIR = path.resolve(arg('out', path.join(ROOT, 'newsletter', 'issues')));
const DATE = arg('date', new Date().toISOString().slice(0, 10));
if (!/^\d{4}-\d{2}-\d{2}$/.test(DATE)) { console.error('FATAL: --date must be YYYY-MM-DD'); process.exit(1); }

const CAP_LABEL = { imageIn: 'image input', pdfIn: 'PDF input', audioIn: 'audio input', videoIn: 'video input', reasoning: 'reasoning', tools: 'tool calling', openWeights: 'open weights' };
const CAP_KEYS = Object.keys(CAP_LABEL);
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const money = n => (n === 0 ? 'Free' : !Number.isFinite(n) ? '—' : n < 0.01 ? '$' + n.toFixed(4).replace(/0+$/, '') : '$' + n.toFixed(2));
const ctxFmt = n => (!Number.isFinite(n) || n <= 0 ? '—' : n >= 1e6 ? (n / 1e6).toFixed(n % 1e6 === 0 ? 0 : 1) + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'K' : String(n));
const blended = p => (Number.isFinite(p.in) && Number.isFinite(p.out) ? p.in + 3 * p.out : Infinity);

function compact(snapshot) {
  const models = (snapshot.models || []).map(m => ({
    id: m.id,
    name: m.name,
    lab: m.companyName || m.company || '',
    in: m.pricing && Number.isFinite(m.pricing.input) ? m.pricing.input : null,
    out: m.pricing && Number.isFinite(m.pricing.output) ? m.pricing.output : null,
    free: Boolean(m.pricing && (m.pricing.free === true || (m.pricing.input === 0 && m.pricing.output === 0))),
    ctx: m.context || 0,
    caps: CAP_KEYS.filter(k => m.caps && m.caps[k]),
    url: m.openrouterUrl || '',
  }));
  return models;
}

async function loadSnapshot() {
  if (/^https?:\/\//i.test(SNAPSHOT)) {
    const res = await fetch(SNAPSHOT, { headers: { Accept: 'application/json', 'User-Agent': 'model-radar-newsletter/1.0' }, signal: AbortSignal.timeout(30000) });
    if (!res.ok) throw new Error('Snapshot HTTP ' + res.status + ' from ' + SNAPSHOT);
    return res.json();
  }
  return JSON.parse(fs.readFileSync(path.resolve(SNAPSHOT), 'utf8'));
}

function diff(prev, cur) {
  const before = new Map(prev.map(m => [m.id, m]));
  const now = new Map(cur.map(m => [m.id, m]));
  const added = cur.filter(m => !before.has(m.id));
  const removed = prev.filter(m => !now.has(m.id));
  const drops = [], hikes = [], capUps = [];
  for (const m of cur) {
    const b = before.get(m.id);
    if (!b) continue;
    const paidB = !b.free && Number.isFinite(b.in) && Number.isFinite(b.out);
    const paidN = !m.free && Number.isFinite(m.in) && Number.isFinite(m.out);
    if (paidB && paidN) {
      const bb = blended({ in: b.in, out: b.out }), bn = blended({ in: m.in, out: m.out });
      if (bb > 0 && bn !== bb) {
        const pct = ((bn - bb) / bb) * 100;
        const row = { m, fromIn: b.in, fromOut: b.out, pct };
        if (pct < -0.5) drops.push(row); else if (pct > 0.5) hikes.push(row);
      }
    }
    const newCaps = m.caps.filter(c => !b.caps.includes(c));
    if (newCaps.length) capUps.push({ m, newCaps });
  }
  drops.sort((a, b) => a.pct - b.pct);
  hikes.sort((a, b) => b.pct - a.pct);
  return { added, removed, drops, hikes, capUps };
}

function pickLists(cur) {
  const paid = cur.filter(m => !m.free && Number.isFinite(m.in) && Number.isFinite(m.out)).sort((a, b) => blended(a) - blended(b));
  const free = cur.filter(m => m.free).sort((a, b) => b.ctx - a.ctx);
  return { cheapest: paid.slice(0, 5), freeTop: free.slice(0, 5), counts: { models: cur.length, labs: new Set(cur.map(m => m.lab)).size, free: cur.filter(m => m.free).length } };
}

function buildIssue(cur, d, lists, date) {
  const week = new Date(date + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const moveCount = d.drops.length + d.hikes.length;
  const subject = `AI Price Watch — ${week}: ${d.added.length} new model${d.added.length === 1 ? '' : 's'}, ${moveCount} price move${moveCount === 1 ? '' : 's'}`.slice(0, 140);
  const preheader = `${d.added.length} new model${d.added.length === 1 ? '' : 's'}, ${d.drops.length} price drop${d.drops.length === 1 ? '' : 's'} and the cheapest picks right now.`;
  const pctTxt = p => (p > 0 ? '+' : '') + p.toFixed(1) + '%';
  const modelUrl = m => m.url || SITE + '/';

  // ---- Markdown (archive) ----
  const md = [];
  md.push(`# ${subject}`, '', `_Week of ${week} · Model Radar · ${lists.counts.models} models tracked from ${lists.counts.labs} labs_`, '');
  md.push(`**The short version:** ${d.added.length} new model${d.added.length === 1 ? '' : 's'} joined the radar, ${d.drops.length} paid model${d.drops.length === 1 ? '' : 's'} got cheaper and ${d.hikes.length} got more expensive since the last issue.`, '');
  if (d.drops.length) {
    md.push('## Price drops', '', '| Model | Lab | Input /1M | Output /1M | Blended change |', '|---|---|---|---|---|');
    for (const r of d.drops.slice(0, 8)) md.push(`| [${r.m.name}](${modelUrl(r.m)}) | ${r.m.lab} | ${money(r.m.in)} (was ${money(r.fromIn)}) | ${money(r.m.out)} (was ${money(r.fromOut)}) | **${pctTxt(r.pct)}** |`);
    md.push('');
  }
  if (d.hikes.length) {
    md.push('## Price increases', '', '| Model | Lab | Input /1M | Output /1M | Blended change |', '|---|---|---|---|---|');
    for (const r of d.hikes.slice(0, 5)) md.push(`| [${r.m.name}](${modelUrl(r.m)}) | ${r.m.lab} | ${money(r.m.in)} (was ${money(r.fromIn)}) | ${money(r.m.out)} (was ${money(r.fromOut)}) | ${pctTxt(r.pct)} |`);
    md.push('');
  }
  if (d.added.length) {
    md.push('## New on the radar', '');
    for (const m of d.added.slice(0, 15)) md.push(`- **${m.name}** (${m.lab || 'lab n/a'}) — ${m.free ? 'free' : money(m.in) + ' in / ' + money(m.out) + ' out per 1M'} · ${ctxFmt(m.ctx)} context${m.caps.length ? ' · ' + m.caps.map(c => CAP_LABEL[c] || c).join(', ') : ''}`);
    if (d.added.length > 15) md.push(`- …and ${d.added.length - 15} more in the [full catalogue](${SITE}/catalogue.html)`);
    md.push('');
  }
  if (d.capUps.length) {
    md.push('## Capability upgrades', '');
    for (const c of d.capUps.slice(0, 10)) md.push(`- **${c.m.name}** (${c.m.lab}) gained: ${c.newCaps.map(k => CAP_LABEL[k] || k).join(', ')}`);
    md.push('');
  }
  md.push('## Cheapest paid models right now', '', '| Model | Lab | Input /1M | Output /1M | Context |', '|---|---|---|---|---|');
  for (const m of lists.cheapest) md.push(`| ${m.name} | ${m.lab} | ${money(m.in)} | ${money(m.out)} | ${ctxFmt(m.ctx)} |`);
  md.push('', `## Free models worth a look (${lists.counts.free} free listings)`, '');
  for (const m of lists.freeTop) md.push(`- **${m.name}** (${m.lab}) — ${ctxFmt(m.ctx)} context`);
  md.push('', '---', '', `Compare any two models side by side at [${SITE}](${SITE}/), browse the [cheapest list](${SITE}/models/cheapest.html) or download the [open dataset](${SITE}/dataset.html).`, '');
  md.push(`_You are receiving this because you subscribed to AI Price Watch. Prices are USD per 1M tokens from public catalogues and change frequently. [Unsubscribe]({{unsubscribe_url}})._`, '');

  // ---- HTML email ----
  const H = (t, s) => `<h2 style="margin:28px 0 10px;font:700 18px/1.3 system-ui,-apple-system,Segoe UI,Arial,sans-serif;color:#0f172a">${esc(t)}</h2>${s ? `<p style="margin:0 0 12px;color:#475569;font:14px/1.55 system-ui,-apple-system,Segoe UI,Arial,sans-serif">${s}</p>` : ''}`;
  const th = 'padding:8px 10px;text-align:left;font:600 12px/1.3 system-ui,Arial,sans-serif;color:#475569;border-bottom:1px solid #cbd5e1;background:#f1f5f9';
  const td = 'padding:8px 10px;font:14px/1.45 system-ui,-apple-system,Segoe UI,Arial,sans-serif;color:#0f172a;border-bottom:1px solid #e2e8f0;vertical-align:top';
  const tdn = td + ';text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums';
  const link = (href, text) => `<a href="${esc(href)}" style="color:#0369a1;text-decoration:none">${esc(text)}</a>`;
  const table = (head, rows) => `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-collapse:collapse;margin:0 0 16px"><tr>${head.map(h => `<th style="${th}">${esc(h)}</th>`).join('')}</tr>${rows.join('')}</table>`;
  let html = `<!doctype html><html lang="en"><body style="margin:0;padding:0;background:#f8fafc"><div style="max-width:640px;margin:0 auto;padding:24px 20px 32px;background:#ffffff">
<p style="margin:0 0 6px;font:600 11px/1.4 system-ui,Arial,sans-serif;letter-spacing:.16em;text-transform:uppercase;color:#0369a1">AI PRICE WATCH · Model Radar</p>
<span style="display:none;font-size:1px;color:#ffffff;max-height:0;overflow:hidden">${esc(preheader)}</span>
<h1 style="margin:0 0 8px;font:800 26px/1.2 system-ui,-apple-system,Segoe UI,Arial,sans-serif;color:#0f172a">Week of ${esc(week)}</h1>
<p style="margin:0 0 16px;font:15px/1.6 system-ui,-apple-system,Segoe UI,Arial,sans-serif;color:#334155">${esc(preheader)} <b>${lists.counts.models} models</b> tracked from <b>${lists.counts.labs} labs</b> — refreshed every 30 minutes on the live radar.</p>`;
  if (d.drops.length) {
    html += H('Price drops', 'Blended price = input + 3× output per 1M tokens.');
    html += table(['Model', 'Lab', 'In /1M', 'Out /1M', 'Change'], d.drops.slice(0, 8).map(r => `<tr><td style="${td}"><b>${link(modelUrl(r.m), r.m.name)}</b></td><td style="${td}">${esc(r.m.lab)}</td><td style="${tdn}">${money(r.m.in)} <span style="color:#64748b;font-size:12px">was ${money(r.fromIn)}</span></td><td style="${tdn}">${money(r.m.out)} <span style="color:#64748b;font-size:12px">was ${money(r.fromOut)}</span></td><td style="${tdn};color:#047857;font-weight:700">${pctTxt(r.pct)}</td></tr>`));
  }
  if (d.hikes.length) {
    html += H('Price increases');
    html += table(['Model', 'Lab', 'In /1M', 'Out /1M', 'Change'], d.hikes.slice(0, 5).map(r => `<tr><td style="${td}"><b>${link(modelUrl(r.m), r.m.name)}</b></td><td style="${td}">${esc(r.m.lab)}</td><td style="${tdn}">${money(r.m.in)} <span style="color:#64748b;font-size:12px">was ${money(r.fromIn)}</span></td><td style="${tdn}">${money(r.m.out)} <span style="color:#64748b;font-size:12px">was ${money(r.fromOut)}</span></td><td style="${tdn};color:#b91c1c;font-weight:700">${pctTxt(r.pct)}</td></tr>`));
  }
  if (d.added.length) {
    html += H(`New on the radar (${d.added.length})`);
    html += `<ul style="margin:0 0 16px;padding-left:20px;font:14px/1.7 system-ui,-apple-system,Segoe UI,Arial,sans-serif;color:#0f172a">` + d.added.slice(0, 15).map(m => `<li style="margin:0 0 4px"><b>${esc(m.name)}</b> <span style="color:#64748b">(${esc(m.lab || 'lab n/a')})</span> — ${m.free ? 'free' : money(m.in) + ' in / ' + money(m.out) + ' out per 1M'} · ${ctxFmt(m.ctx)} context${m.caps.length ? ' · ' + esc(m.caps.map(c => CAP_LABEL[c] || c).join(', ')) : ''}</li>`).join('') + `</ul>`;
    if (d.added.length > 15) html += `<p style="margin:-8px 0 16px;font:13px/1.5 system-ui,Arial,sans-serif;color:#64748b">…and ${d.added.length - 15} more in the ${link(SITE + '/catalogue.html', 'full catalogue')} (note: catalogue lists the latest editions).</p>`;
  }
  if (d.capUps.length) {
    html += H('Capability upgrades');
    html += `<ul style="margin:0 0 16px;padding-left:20px;font:14px/1.7 system-ui,-apple-system,Segoe UI,Arial,sans-serif;color:#0f172a">` + d.capUps.slice(0, 10).map(c => `<li><b>${esc(c.m.name)}</b> <span style="color:#64748b">(${esc(c.m.lab)})</span> gained: ${esc(c.newCaps.map(k => CAP_LABEL[k] || k).join(', '))}</li>`).join('') + `</ul>`;
  }
  html += H('Cheapest paid models right now');
  html += table(['Model', 'Lab', 'In /1M', 'Out /1M', 'Context'], lists.cheapest.map(m => `<tr><td style="${td}"><b>${link(modelUrl(m), m.name)}</b></td><td style="${td}">${esc(m.lab)}</td><td style="${tdn}">${money(m.in)}</td><td style="${tdn}">${money(m.out)}</td><td style="${tdn}">${ctxFmt(m.ctx)}</td></tr>`));
  html += H(`Free models worth a look (${lists.counts.free} free listings)`);
  html += `<ul style="margin:0 0 16px;padding-left:20px;font:14px/1.7 system-ui,-apple-system,Segoe UI,Arial,sans-serif;color:#0f172a">` + lists.freeTop.map(m => `<li><b>${esc(m.name)}</b> <span style="color:#64748b">(${esc(m.lab)})</span> — ${ctxFmt(m.ctx)} context</li>`).join('') + `</ul>`;
  html += `<hr style="border:0;border-top:1px solid #e2e8f0;margin:24px 0 16px">
<p style="margin:0 0 10px;font:14px/1.6 system-ui,Arial,sans-serif;color:#334155">Compare any two models side by side at <a href="${SITE}/" style="color:#0369a1">radar.revai.dev</a>, browse the <a href="${SITE}/models/cheapest.html" style="color:#0369a1">cheapest list</a> or download the <a href="${SITE}/dataset.html" style="color:#0369a1">open dataset</a>.</p>
<p style="margin:0;font:12px/1.6 system-ui,Arial,sans-serif;color:#64748b">You are receiving this because you subscribed to AI Price Watch. Prices are USD per 1M tokens from public catalogues and change frequently. Model Radar is independent; some outbound links may be affiliate links (see <a href="${SITE}/disclosure.html" style="color:#0369a1">disclosure</a>). <a href="{{unsubscribe_url}}" style="color:#0369a1">Unsubscribe</a>.</p>
</div></body></html>`;

  return { subject, preheader, markdown: md.join('\n'), html };
}

async function createDraft(issue) {
  const key = process.env.BUTTONDOWN_API_KEY;
  if (!key) { console.warn('[buttondown] BUTTONDOWN_API_KEY not set - skipping draft'); return; }
  const bases = Array.from(new Set([process.env.BUTTONDOWN_API_BASE || 'https://api.buttondown.com/v1', 'https://api.buttondown.email/v1']));
  for (const base of bases) {
    try {
      const res = await fetch(base + '/emails', {
        method: 'POST',
        headers: { Authorization: 'Token ' + key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ subject: issue.subject, body: issue.markdown, status: 'draft' }),
        signal: AbortSignal.timeout(20000),
      });
      if (res.ok) { const j = await res.json().catch(() => ({})); console.log(`[buttondown] draft created via ${base}: ${j.id || 'ok'}`); return; }
      console.warn(`[buttondown] ${base} HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
    } catch (e) { console.warn(`[buttondown] ${base} failed: ${e.message}`); }
  }
}

async function main() {
  const snapshot = await loadSnapshot();
  const cur = compact(snapshot);
  const prevDoc = fs.existsSync(BASELINE) ? JSON.parse(fs.readFileSync(BASELINE, 'utf8')) : null;
  const prev = prevDoc && Array.isArray(prevDoc.models) ? prevDoc.models : null;
  const lists = pickLists(cur);

  fs.mkdirSync(OUT_DIR, { recursive: true });
  let d;
  if (prev) {
    d = diff(prev, cur);
    const issue = buildIssue(cur, d, lists, DATE);
    const base = path.join(OUT_DIR, DATE);
    fs.writeFileSync(base + '.md', issue.markdown);
    fs.writeFileSync(base + '.html', issue.html);
    console.log(`Issue   : ${base}.md + .html`);
    console.log(`Subject : ${issue.subject}`);
    console.log(`Changes : ${d.added.length} added · ${d.removed.length} removed · ${d.drops.length} price drops · ${d.hikes.length} increases · ${d.capUps.length} capability upgrades`);
    if (hasFlag('draft')) await createDraft(issue);
  } else {
    console.log('Baseline not found - seeding ' + BASELINE + ' (no issue written; the next run will diff against today).');
  }
  if (!hasFlag('no-update')) {
    fs.mkdirSync(path.dirname(BASELINE), { recursive: true });
    fs.writeFileSync(BASELINE, JSON.stringify({ savedAt: new Date().toISOString(), date: DATE, count: cur.length, models: cur }));
    console.log('Baseline: updated (' + cur.length + ' models) -> ' + BASELINE);
  }
}

main().catch(err => { console.error('FATAL: ' + (err && err.stack || err)); process.exit(1); });

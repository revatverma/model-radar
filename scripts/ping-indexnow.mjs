// Ping IndexNow (Bing, Yandex, Seznam, Naver) with the live sitemap URLs after a deploy.
// Best-effort: logs the result and never fails the workflow.
// The key is public by design (it is served at https://radar.revai.dev/<KEY>.txt).
// Usage: node scripts/ping-indexnow.mjs

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const KEY = 'c5b0ddd0-f015-4c95-9cab-89f991644d08';
const HOST = 'radar.revai.dev';
const SITE = 'https://' + HOST;

const keyFile = path.join(ROOT, 'public', KEY + '.txt');
if (!fs.existsSync(keyFile) || fs.readFileSync(keyFile, 'utf8').trim() !== KEY) {
  console.warn('IndexNow: key file missing or mismatched at public/' + KEY + '.txt');
  process.exit(0);
}

try {
  const smRes = await fetch(SITE + '/sitemap.xml', { signal: AbortSignal.timeout(20000) });
  if (!smRes.ok) throw new Error('sitemap HTTP ' + smRes.status);
  const sm = await smRes.text();
  const urls = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)]
    .map(m => m[1])
    .filter(u => u.startsWith(SITE + '/'))
    .slice(0, 10000);
  if (!urls.length) throw new Error('no URLs in sitemap');
  const res = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: HOST, key: KEY, keyLocation: SITE + '/' + KEY + '.txt', urlList: urls }),
    signal: AbortSignal.timeout(20000),
  });
  console.log('IndexNow: submitted ' + urls.length + ' URLs -> HTTP ' + res.status + ((res.status === 200 || res.status === 202) ? ' (accepted)' : ''));
} catch (e) {
  console.warn('IndexNow ping skipped: ' + (e && e.message || e));
}

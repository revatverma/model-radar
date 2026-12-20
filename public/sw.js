// Model Radar — security-header service worker.
// GitHub Pages ignores custom response headers (_headers), so this network-only service worker wraps every
// same-origin GET response with the full production header set (including frame-ancestors, which a <meta> CSP
// cannot deliver). Nothing is cached: responses always come from the network.
'use strict';

var SECURITY_HEADERS = {
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; object-src 'none'; upgrade-insecure-requests",
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'geolocation=(), microphone=(), camera=(), payment=(), usb=(), magnetometer=(), gyroscope=(), interest-cohort=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'X-Permitted-Cross-Domain-Policies': 'none',
  'X-DNS-Prefetch-Control': 'off',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains'
};

self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;

  event.respondWith((async function () {
    var res;
    try {
      res = await fetch(req);
    } catch (e) {
      return new Response('Offline', { status: 503, statusText: 'Service Unavailable', headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Content-Type-Options': 'nosniff' } });
    }
    var headers = new Headers(res.headers);
    for (var name in SECURITY_HEADERS) {
      if (!Object.prototype.hasOwnProperty.call(SECURITY_HEADERS, name)) continue;
      if (name === 'Strict-Transport-Security' && self.location.protocol !== 'https:') continue;
      headers.set(name, SECURITY_HEADERS[name]);
    }
    // Pass the original status (including 404) and streamed body through with the hardened headers.
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers: headers });
  })());
});

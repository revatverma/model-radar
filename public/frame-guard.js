// Model Radar — synchronous frame guard + service-worker registration.
// Loaded as a classic blocking script in <head>, before the body renders, so framed content never flashes.
// On header-less static hosts (e.g. GitHub Pages) this is the first-line clickjacking control; sw.js then adds
// the full HTTP security-header set to every same-origin response once the worker is active.
(function () {
  var root = document.documentElement;
  try {
    if (window.top !== window.self) {
      var blocked = false;
      try { window.top.location = window.self.location; } catch (e) { blocked = true; }
      // Keep the document hidden even if navigation of the top window is delayed or blocked (sandboxed frame).
      root.style.setProperty('visibility', 'hidden', 'important');
      if (blocked) root.style.setProperty('display', 'none', 'important');
      return;
    }
  } catch (e) {
    root.style.setProperty('display', 'none', 'important');
    return;
  }
  // Service workers require a secure context (HTTPS or localhost/127.0.0.1).
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(function () { /* headers layer is best-effort; meta CSP + frame guard still apply */ });
  }
})();

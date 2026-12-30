// Loaded into a HyperFrames page by server/live.js, after the HyperFrames runtime: gives the page the two things TryCut's
// live preview needs (window.renderOut(t) and window.READY), and lists its <audio> tags so the player can play them.
(() => {
  const num = v => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };
  window.__tcHtml = true;   // the picture is made of page elements, not one canvas
  window.__tcAudio = () => [...document.querySelectorAll('audio')].map(a => ({
    src: a.currentSrc || a.src || a.querySelector('source')?.src || '', start: num(a.dataset.start) ?? 0, dur: num(a.dataset.duration),
    from: num(a.dataset.mediaStart ?? a.dataset.playbackStart) ?? 0, volume: num(a.dataset.volume) ?? (a.hasAttribute('volume') ? num(a.getAttribute('volume')) : 1) ?? 1,
  })).filter(x => x.src);
  const t0 = Date.now();
  const wait = setInterval(() => {
    const p = window.__player, root = document.querySelector('[data-composition-id]');
    if (!p || typeof p.renderSeek !== 'function' || !root) { if (Date.now() - t0 > 20000) { clearInterval(wait); window.__vhError = 'The HyperFrames player did not start.'; } return; }
    const d = Number(p.getDuration?.()) || num(root.dataset.duration) || 0;
    if (!(d > 0)) { if (Date.now() - t0 > 20000) { clearInterval(wait); window.__vhError = 'This HyperFrames video has no length yet.'; } return; }
    clearInterval(wait);
    window.VH_CONFIG = { width: num(root.dataset.width) || 1920, height: num(root.dataset.height) || 1080, duration: d, fps: num(root.dataset.fps) || 30 };
    window.renderOut = t => p.renderSeek(t);
    const fonts = document.fonts?.ready || Promise.resolve();
    Promise.race([fonts, new Promise(r => setTimeout(r, 3000))]).then(() => { window.renderOut(0); window.READY = true; });
  }, 50);
})();

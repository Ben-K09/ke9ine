// ke9ine app shell: service worker (installable app) + Install button
(() => {
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  if (standalone) return;
  let ev = null; const cta = document.querySelector('nav .btn.small');
  const btn = document.createElement('button'); btn.className = 'btn ghost'; btn.style.cssText = 'padding:8px 14px;font-size:.78rem;cursor:pointer'; btn.textContent = 'Install app'; btn.hidden = true;
  if (cta) cta.before(btn);
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ev = e; btn.hidden = false; });
  btn.onclick = async () => { if (!ev) return; ev.prompt(); await ev.userChoice; ev = null; btn.hidden = true; };
  addEventListener('appinstalled', () => { btn.hidden = true; });
  const f = document.querySelector('footer'), s = f && f.querySelector('.social');
  if (s) { const p = document.createElement('p'); p.className = 'muted'; p.style.cssText = 'font-size:.85rem;margin-bottom:14px'; p.textContent = 'Get the app: on iPhone tap Share, then Add to Home Screen. On Android or a computer use the Install app button.'; f.insertBefore(p, s); }
})();

// ke9ine arcade: Neon Road Racer + K9 Fetch (no libraries, high scores saved on the visitor's device)
(() => {
  const host = document.getElementById('arcade');
  if (!host) return;
  const W = 360, H = 540, PINK = '#FF2E93', ORANGE = '#FF7A00', CYAN = '#00F0FF';
  const DOG = new Path2D('M103.2 0.0L75.9 68.3L63.7 66.8L51.6 77.4L1.5 80.4L0.0 88.0L9.1 107.7L19.7 113.8L18.2 118.3L9.1 121.4L16.7 133.5L68.3 141.1L130.5 180.6L176.0 97.1L154.8 85.0Z');
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const store = { get(k) { try { return +localStorage.getItem(k) || 0; } catch (e) { return 0; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  const glow = (g, c, b) => { g.shadowColor = c; g.shadowBlur = b; };
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); };

  const st = document.createElement('style');
  st.textContent = `
  .arc-tabs{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-bottom:16px}
  .arc-tabs button{font:700 .85rem Manrope,sans-serif;color:#fff;background:#141122;border:1px solid #ffffff33;border-radius:99px;padding:8px 18px;cursor:pointer}
  .arc-tabs button[aria-selected=true]{border-color:#00F0FF;color:#00F0FF;box-shadow:0 0 14px #00f0ff55}
  .arc-wrap{width:min(360px,92vw);margin:0 auto}
  #arc{display:block;width:100%;aspect-ratio:2/3;border:2px solid #FF2E93;border-radius:18px;box-shadow:0 0 40px #ff2e9355;background:#0A0812;touch-action:pan-y;outline:none}
  #arc:focus-visible{outline:3px solid #00F0FF;outline-offset:3px}
  .arc-help{text-align:center;color:#aaa3c2;font-size:.9rem;max-width:44ch;margin:14px auto 0}
  .arc-best{text-align:center;color:#00F0FF;font-weight:700;margin-top:6px}`;
  document.head.appendChild(st);

  host.innerHTML = `<div class="arc-tabs" role="tablist" aria-label="Choose a game">
      <button role="tab" data-g="race" aria-selected="true">Neon Road Racer</button>
      <button role="tab" data-g="fetch" aria-selected="false">K9 Fetch</button></div>
    <div class="arc-wrap"><canvas id="arc" tabindex="0" aria-label="Arcade game. Press space or tap to start."></canvas></div>
    <p class="arc-help"></p><p class="arc-best"></p>`;
  const cv = host.querySelector('#arc'), g = cv.getContext('2d');
  const dpr = Math.min(devicePixelRatio || 1, 2);
  cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const helpEl = host.querySelector('.arc-help'), bestEl = host.querySelector('.arc-best');

  // ---------- shared car / item drawing ----------
  function car(c, col, player) {
    c.save(); glow(c, col, player ? 18 : 10); c.fillStyle = col; rr(c, -17, -34, 34, 68, 8); c.fill(); c.shadowBlur = 0;
    c.fillStyle = '#0A0812cc'; rr(c, -12, -18, 24, 16, 4); c.fill(); rr(c, -12, 12, 24, 10, 3); c.fill();
    c.fillStyle = '#fff'; c.fillRect(-14, -33, 6, 3); c.fillRect(8, -33, 6, 3);
    c.fillStyle = '#ff3b3b'; c.fillRect(-14, 31, 7, 3); c.fillRect(7, 31, 7, 3); c.restore();
  }
  function bone(c, x, y, rot, gold) {
    c.save(); c.translate(x, y); c.rotate(rot); const col = gold ? '#ffd54a' : '#fff'; glow(c, col, 12); c.fillStyle = col; rr(c, -13, -4, 26, 8, 3); c.fill();
    for (const sx of [-13, 13]) for (const sy of [-4, 4]) { c.beginPath(); c.arc(sx, sy, 4, 0, 6.3); c.fill(); } c.restore();
  }
  function chilli(c, x, y, rot) {
    c.save(); c.translate(x, y); c.rotate(rot); glow(c, '#ff2020', 12); c.fillStyle = '#e8212b'; c.beginPath(); c.ellipse(0, 0, 15, 6, -.3, 0, 6.3); c.fill();
    c.shadowBlur = 0; c.fillStyle = '#2ecc40'; c.fillRect(-19, -6, 7, 4); c.restore();
  }

  // ---------- game 1: Neon Road Racer ----------
  const LX = [100, 180, 260], PY = 455, CARC = ['#FF7A00', '#00F0FF', '#8f5cff', '#ffe36e'];
  const race = {
    id: 'race', title: 'NEON ROAD RACER',
    help: 'Tap the left or right side (or press \u2190 \u2192 / A D) to change lanes. Dodge traffic and grab the cyan fuel cans before you run dry.',
    reset() { Object.assign(this, { score: 0, dist: 0, bonus: 0, speed: 230, fuel: 100, lane: 1, x: 180, cars: [], pick: [], nc: .7, nf: 2.5, scroll: 0, tilt: 0 }); },
    key(c, d) { if (!d) return; if (c === 'ArrowLeft' || c === 'KeyA') this.lane = Math.max(0, this.lane - 1); if (c === 'ArrowRight' || c === 'KeyD') this.lane = Math.min(2, this.lane + 1); },
    tap(x) { this.lane = clamp(this.lane + (x < W / 2 ? -1 : 1), 0, 2); },
    update(dt) {
      this.speed = Math.min(500, this.speed + 8 * dt);
      this.dist += this.speed * dt / 12; this.score = (this.dist + this.bonus) | 0;
      this.fuel -= (4.5 + this.speed / 180) * dt; if (this.fuel <= 0) return over();
      const tx = LX[this.lane]; this.tilt = (tx - this.x) / 80; this.x += (tx - this.x) * Math.min(1, 11 * dt);
      this.scroll += this.speed * dt; const rel = this.speed * .75;
      this.nc -= dt;
      if (this.nc <= 0) {
        this.nc = rnd(300, 460) / this.speed; const l = (Math.random() * 3) | 0;
        this.cars.push({ l, y: -60, c: CARC[(Math.random() * 4) | 0] });
        if (this.speed > 340 && Math.random() < .35) this.cars.push({ l: (l + 1 + ((Math.random() * 2) | 0)) % 3, y: -60 - rnd(0, 40), c: CARC[(Math.random() * 4) | 0] });
      }
      this.nf -= dt;
      if (this.nf <= 0) { const l = (Math.random() * 3) | 0; if (this.cars.some(c => c.l === l && c.y < 40)) this.nf = .3; else { this.nf = rnd(3, 5); this.pick.push({ l, y: -40 }); } }
      for (const c of this.cars) { c.y += rel * dt; if (Math.abs(c.y - PY) < 60 && Math.abs(LX[c.l] - this.x) < 30) return over(); }
      for (const p of this.pick) { p.y += rel * dt; if (!p.done && Math.abs(p.y - PY) < 40 && Math.abs(LX[p.l] - this.x) < 30) { p.done = 1; this.fuel = Math.min(100, this.fuel + 28); this.bonus += 40; } }
      this.cars = this.cars.filter(c => c.y < H + 80); this.pick = this.pick.filter(p => !p.done && p.y < H + 60);
    },
    draw() {
      const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#0A0812'); gr.addColorStop(1, '#2a0f45'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
      g.strokeStyle = '#00F0FF33'; g.lineWidth = 1; const o = this.scroll % 40;
      for (let y = o - 40; y < H; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(60, y); g.moveTo(300, y); g.lineTo(W, y); g.stroke(); }
      for (const x of [20, 40, 320, 340]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
      g.save(); glow(g, PINK, 14); g.fillStyle = PINK;
      for (let y = (this.scroll % 160) - 160; y < H; y += 160) { g.beginPath(); g.arc(30, y, 4, 0, 6.3); g.arc(330, y, 4, 0, 6.3); g.fill(); } g.restore();
      g.fillStyle = '#14102a'; g.fillRect(60, 0, 240, H);
      g.save(); g.lineWidth = 3; glow(g, PINK, 12); g.strokeStyle = PINK; g.beginPath(); g.moveTo(60, 0); g.lineTo(60, H); g.stroke();
      glow(g, CYAN, 12); g.strokeStyle = CYAN; g.beginPath(); g.moveTo(300, 0); g.lineTo(300, H); g.stroke(); g.restore();
      g.save(); g.strokeStyle = '#ffffff55'; g.lineWidth = 3; g.setLineDash([36, 44]); g.lineDashOffset = -this.scroll;
      for (const x of [140, 220]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } g.restore();
      for (const p of this.pick) { g.save(); glow(g, CYAN, 16); g.fillStyle = CYAN; rr(g, LX[p.l] - 10, p.y - 13, 20, 26, 5); g.fill(); g.shadowBlur = 0; g.fillStyle = '#0A0812'; g.fillRect(LX[p.l] - 4, p.y - 6, 8, 12); g.restore(); }
      for (const c of this.cars) { g.save(); g.translate(LX[c.l], c.y); car(g, c.c, false); g.restore(); }
      g.save(); g.translate(this.x, PY); g.rotate(clamp(this.tilt, -1, 1) * .18); car(g, PINK, true); g.restore();
      g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = '700 16px Manrope, sans-serif'; g.fillText('Score ' + this.score, 14, 28);
      g.fillStyle = '#ffffff22'; g.fillRect(14, 40, 110, 8); g.fillStyle = this.fuel < 25 ? '#ff3b3b' : CYAN; g.fillRect(14, 40, 110 * clamp(this.fuel, 0, 100) / 100, 8);
      g.fillStyle = '#aaa3c2'; g.font = '700 11px Manrope, sans-serif'; g.fillText('FUEL', 130, 48);
    }
  };

  // ---------- game 2: K9 Fetch ----------
  const fetchG = {
    id: 'fetch', title: 'K9 FETCH',
    help: 'Drag (or press \u2190 \u2192 / A D) to move K9 and catch the bones. Dodge the red-hot chillies. You have 5 lives, and missing a bone costs one.',
    reset() {
      Object.assign(this, { score: 0, lives: 5, x: 180, tx: 180, dir: -1, items: [], nx: .6, t: 0, keys: {}, flash: 0, pops: [] });
      this.stars = this.stars || Array.from({ length: 40 }, () => ({ x: rnd(0, W), y: rnd(0, H * .85), r: rnd(.6, 1.6), p: rnd(0, 6) }));
    },
    key(c, d) { this.keys[c] = d; },
    move(x) { this.tx = clamp(x, 36, W - 36); }, tap(x) { this.move(x); },
    update(dt) {
      const K = this.keys; if (K.ArrowLeft || K.KeyA) this.tx -= 360 * dt; if (K.ArrowRight || K.KeyD) this.tx += 360 * dt; this.tx = clamp(this.tx, 36, W - 36);
      const dx = this.tx - this.x; this.x += dx * Math.min(1, 14 * dt); if (Math.abs(dx) > 4) this.dir = dx < 0 ? -1 : 1;
      this.t += dt; const d = Math.min(1, this.t / 80); this.flash = Math.max(0, this.flash - dt);
      this.nx -= dt;
      if (this.nx <= 0) {
        this.nx = rnd(.55, .9) - .4 * d; const r = Math.random(), cp = .28 + .1 * d;
        this.items.push({ type: r < cp ? 'chilli' : r < cp + .06 ? 'gold' : 'bone', x: rnd(30, W - 30), y: -20, v: rnd(130, 190) + d * 200, rot: rnd(0, 6), vr: rnd(-3, 3) });
      }
      for (const it of this.items) {
        it.y += it.v * dt; it.rot += it.vr * dt;
        if (it.y > 445 && it.y < 495 && Math.abs(it.x - this.x) < 40) {
          it.done = 1;
          if (it.type === 'chilli') { this.lives--; this.flash = .5; this.pops.push({ t: 'Ouch!', x: it.x, y: 440, l: .8, c: '#ff3b3b' }); }
          else { const p = it.type === 'gold' ? 5 : 1; this.score += p; this.pops.push({ t: '+' + p, x: it.x, y: 440, l: .7, c: it.type === 'gold' ? '#ffd54a' : '#fff' }); }
        } else if (it.y > H + 10) {
          it.done = 1; if (it.type !== 'chilli') { this.lives--; this.pops.push({ t: 'Miss!', x: it.x, y: H - 30, l: .8, c: '#ff3b3b' }); }
        }
      }
      this.items = this.items.filter(i => !i.done);
      for (const p of this.pops) { p.l -= dt; p.y -= 40 * dt; } this.pops = this.pops.filter(p => p.l > 0);
      if (this.lives <= 0) { this.lives = 0; over(); }
    },
    draw() {
      const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#0A0812'); gr.addColorStop(.7, '#2a0f45'); gr.addColorStop(1, '#5a1850'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
      const now = performance.now() / 600;
      for (const s of this.stars) { g.globalAlpha = .4 + .5 * Math.abs(Math.sin(now + s.p)); g.fillStyle = '#fff'; g.beginPath(); g.arc(s.x, s.y, s.r, 0, 6.3); g.fill(); } g.globalAlpha = 1;
      g.save(); glow(g, CYAN, 12); g.strokeStyle = CYAN; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 508); g.lineTo(W, 508); g.stroke(); g.restore();
      g.strokeStyle = '#00F0FF44'; g.lineWidth = 1;
      for (let x = -120; x <= W + 120; x += 40) { g.beginPath(); g.moveTo(x, 508); g.lineTo(W / 2 + (x - W / 2) * 2.2, H); g.stroke(); }
      for (const it of this.items) { if (it.type === 'chilli') chilli(g, it.x, it.y, it.rot); else bone(g, it.x, it.y, it.rot, it.type === 'gold'); }
      g.save(); g.translate(this.x, 472); g.scale(this.dir < 0 ? .36 : -.36, .36); g.translate(-88, -90);
      if (this.flash > 0 && ((this.flash * 20) | 0) % 2) g.globalAlpha = .35;
      const dg = g.createLinearGradient(0, 0, 176, 0); dg.addColorStop(0, '#E0149F'); dg.addColorStop(1, '#FF9A62');
      glow(g, PINK, 24); g.fillStyle = dg; g.fill(DOG); g.lineWidth = 5; g.strokeStyle = '#ffffffd9'; g.lineJoin = 'round'; g.stroke(DOG); g.restore();
      g.textAlign = 'center'; g.font = '900 18px Manrope, sans-serif';
      for (const p of this.pops) { g.globalAlpha = clamp(p.l * 2, 0, 1); g.fillStyle = p.c; g.fillText(p.t, p.x, p.y); } g.globalAlpha = 1;
      g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = '700 16px Manrope, sans-serif'; g.fillText('Bones ' + this.score, 14, 28);
      g.textAlign = 'right'; g.fillStyle = PINK; g.fillText('\u2665'.repeat(this.lives), W - 14, 28);
    }
  };

  // ---------- engine ----------
  const G = { race, fetch: fetchG }, best = { race: store.get('k9best_race'), fetch: store.get('k9best_fetch') };
  let cur = race, state = 'ready', last = 0, raf = 0, visible = true, lock = 0, playT = 0;
  const px = e => (e.clientX - cv.getBoundingClientRect().left) / cv.getBoundingClientRect().width * W;
  function showBest() { bestEl.textContent = 'Best: ' + best[cur.id]; }
  function overlay() {
    if (state === 'play') return;
    g.fillStyle = '#0A0812d9'; g.fillRect(0, 0, W, H); g.textAlign = 'center'; g.fillStyle = '#fff';
    g.save(); glow(g, PINK, 18); g.font = '900 26px Unbounded, Manrope, sans-serif';
    g.fillText(state === 'over' ? 'GAME OVER' : state === 'paused' ? 'PAUSED' : cur.title, W / 2, 230); g.restore();
    g.font = '700 16px Manrope, sans-serif';
    if (state === 'over') { g.fillText('Score ' + cur.score, W / 2, 275); g.fillStyle = CYAN; g.fillText('Best ' + best[cur.id], W / 2, 303); g.fillStyle = '#fff'; g.fillText('Tap or press Space to play again', W / 2, 345); }
    else { g.fillText(state === 'paused' ? 'Tap or press Space to resume' : 'Tap or press Space to play', W / 2, 280); g.fillStyle = CYAN; g.fillText('Best ' + best[cur.id], W / 2, 310); }
  }
  function render() { cur.draw(); overlay(); }
  function frame(t) {
    raf = 0; const dt = Math.min(.05, (t - last) / 1000 || 0); last = t;
    if (state === 'play') { playT += dt; cur.update(dt); }
    render();
    if (state === 'play' && visible && !document.hidden) raf = requestAnimationFrame(frame);
  }
  function kick() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  function start() {
    if (performance.now() < lock) return;
    if (state === 'ready' || state === 'over') { cur.reset(); playT = 0; }
    state = 'play'; kick();
  }
  function over() {
    state = 'over'; lock = performance.now() + 600;
    if (cur.score > best[cur.id]) { best[cur.id] = cur.score; store.set('k9best_' + cur.id, cur.score); }
    showBest();
    document.dispatchEvent(new CustomEvent('k9:gameover', { detail: { game: cur.id, score: cur.score | 0, secs: Math.max(1, Math.round(playT)) } }));
  }
  function pause() { if (state === 'play') { state = 'paused'; render(); } }
  function select(id) {
    cancelAnimationFrame(raf); raf = 0; cur = G[id]; cur.reset(); state = 'ready';
    host.querySelectorAll('.arc-tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.g === id));
    helpEl.textContent = cur.help; showBest(); render();
    document.dispatchEvent(new CustomEvent('k9:select', { detail: { game: id } }));
  }
  host.querySelectorAll('.arc-tabs button').forEach(b => b.onclick = () => select(b.dataset.g));
  cv.addEventListener('pointerdown', e => { cv.focus({ preventScroll: true }); if (state !== 'play') { start(); return; } if (cur.tap) cur.tap(px(e)); });
  cv.addEventListener('pointermove', e => { if (state === 'play' && cur.move) cur.move(px(e)); });
  cv.addEventListener('keydown', e => {
    const c = e.code; if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Enter'].includes(c)) e.preventDefault();
    if (c === 'Space' || c === 'Enter') { if (state === 'play') pause(); else start(); return; }
    if (!e.repeat && cur.key) cur.key(c, true);
  });
  cv.addEventListener('keyup', e => { if (cur.key) cur.key(e.code, false); });
  cv.addEventListener('blur', () => { if (cur.keys) cur.keys = {}; pause(); });
  new IntersectionObserver(es => { visible = es[0].isIntersecting; if (!visible) pause(); }, { threshold: .2 }).observe(cv);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  select('race');
})();

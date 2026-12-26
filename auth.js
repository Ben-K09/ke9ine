// ke9ine accounts + leaderboard, powered by Supabase (free plan). Games still work without it.
// After you create the Supabase project, paste your two values here. Both are safe to be public.
const K9_CONFIG = {
  url: '',      // Project URL, like https://abcdxyz.supabase.co
  anonKey: '',  // the "anon" / "publishable" key. NEVER paste the service_role / secret key here.
  oauth: []     // optional social logins you switched on in Supabase, e.g. ['discord']
};
(() => {
  const host = document.getElementById('arcade');
  if (!host) return;
  const { url, anonKey, oauth } = K9_CONFIG;
  const NAMES = { race: 'Neon Road Racer', fetch: 'K9 Fetch' };
  const $ = s => document.querySelector(s);
  const st = document.createElement('style');
  st.textContent = `
  .acct{width:min(360px,92vw);margin:16px auto 0;display:flex;gap:10px;align-items:center;justify-content:space-between;font-size:.9rem;color:#d6d0e8}
  .acct-btn{font:700 .82rem Manrope,sans-serif;border:0;border-radius:99px;padding:8px 16px;cursor:pointer;color:#0A0812;background:linear-gradient(95deg,#FF2E93,#FF7A00);white-space:nowrap}
  .acct-btn.alt{background:none;color:#fff;border:1px solid #00F0FF}
  .lb{width:min(360px,92vw);margin:14px auto 0;background:#141122;border:1px solid #ffffff14;border-radius:18px;padding:18px}
  .lb h3{font-size:1rem;margin-bottom:12px}.lb ol{list-style:none;margin:0;padding:0}
  .lb li{display:grid;grid-template-columns:28px 1fr auto;gap:8px;padding:6px 8px;border-radius:8px;border:1px solid transparent}
  .lb li.me{background:#ff2e9333;border-color:#ff2e93}.lb .rk{color:#00F0FF;font-weight:700}.lb .sc{font-weight:700;font-variant-numeric:tabular-nums}
  .lb-msg{color:#aaa3c2;font-size:.85rem;margin-top:10px}
  #loginDlg{width:min(400px,92vw);padding:24px}#loginDlg h3{margin-bottom:8px}#loginDlg p{color:#d6d0e8;font-size:.9rem;margin-bottom:14px}
  #loginDlg input{width:100%;padding:11px 14px;border-radius:12px;border:1px solid #ffffff44;background:#0A0812;color:#fff;font:inherit;margin-bottom:12px}
  #loginDlg .row{display:flex;gap:8px;flex-wrap:wrap}#ldErr{color:#ff6b6b;min-height:1.2em;margin:10px 0 0}`;
  document.head.appendChild(st);

  host.insertAdjacentHTML('beforeend', `
    <div class="acct"><span id="acctText"></span><button class="acct-btn" id="acctBtn" hidden></button></div>
    <div class="lb"><h3>Leaderboard: <span id="lbName"></span></h3><ol id="lbList"></ol><p class="lb-msg" id="lbMsg" aria-live="polite"></p></div>`);
  const say = t => { $('#lbMsg').textContent = t; };
  if (!url || !anonKey) { $('#acctText').textContent = 'Accounts and the leaderboard are coming soon.'; $('#lbName').textContent = 'coming soon'; return; }

  document.body.insertAdjacentHTML('beforeend', `<dialog id="loginDlg" aria-labelledby="ldTitle"><h3 id="ldTitle"></h3><p id="ldText"></p><div id="ldBody"></div><p id="ldErr" role="alert"></p><button class="acct-btn alt" id="ldClose">Close</button></dialog>`);
  const dlg = $('#loginDlg'), err = t => { $('#ldErr').textContent = t || ''; };
  let sb, user = null, profile = null, pending = null, askedName = false, game = host.querySelector('.arc-tabs [aria-selected=true]').dataset.g;
  const myBest = {};

  function openDlg(step, email) {
    err('');
    const T = $('#ldTitle'), X = $('#ldText'), B = $('#ldBody');
    if (step === 'email') {
      T.textContent = 'Sign in'; X.textContent = 'Save your scores and join the leaderboard. We only use your email to send you the sign-in link.';
      B.innerHTML = `<input id="ldEmail" type="email" placeholder="you@email.com" autocomplete="email"><div class="row"><button class="acct-btn" id="ldSend">Email me a sign-in link</button>${oauth.map(p => `<button class="acct-btn alt" data-p="${p}">Continue with ${p[0].toUpperCase() + p.slice(1)}</button>`).join('')}</div>`;
    } else if (step === 'sent') {
      T.textContent = 'Check your email'; X.textContent = 'We sent a sign-in link to ' + email + '. Open it on this device, then come back here.'; B.innerHTML = '';
    } else {
      T.textContent = 'Pick your leaderboard name'; X.textContent = 'This is shown to everyone. Use 3 to 16 letters, numbers or _.';
      B.innerHTML = `<input id="ldName" maxlength="16" placeholder="K9Fan" autocomplete="nickname"><div class="row"><button class="acct-btn" id="ldSave">Save name</button></div>`;
    }
    if (!dlg.open) dlg.showModal();
  }
  dlg.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return; err('');
    if (b.id === 'ldClose') dlg.close();
    else if (b.dataset.p) { const r = await sb.auth.signInWithOAuth({ provider: b.dataset.p, options: { redirectTo: location.origin + location.pathname } }); if (r.error) err(r.error.message); }
    else if (b.id === 'ldSend') {
      const email = $('#ldEmail').value.trim(); if (!/^\S+@\S+\.\S+$/.test(email)) return err('Enter a valid email address.');
      b.disabled = true; const r = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname } });
      if (r.error) { err(r.error.message); b.disabled = false; } else openDlg('sent', email);
    } else if (b.id === 'ldSave') {
      const name = $('#ldName').value.trim(); if (!/^[A-Za-z0-9_]{3,16}$/.test(name)) return err('Use 3 to 16 letters, numbers or _.');
      const r = await sb.rpc('set_username', { p_name: name });
      if (r.error) return err(r.error.code === '23505' ? 'That name is taken, try another.' : r.error.message);
      dlg.close(); await refresh();
    }
  });
  $('#acctBtn').onclick = async () => { if (user) await sb.auth.signOut(); else openDlg('email'); };

  function renderAcct() {
    const t = $('#acctText'), b = $('#acctBtn'); b.hidden = false;
    if (user) { t.textContent = 'Signed in as ' + (profile ? profile.username : (user.email || 'player')); b.textContent = 'Sign out'; }
    else { t.textContent = 'Sign in to save your scores.'; b.textContent = 'Sign in'; }
  }
  async function loadBoard() {
    const g = game; $('#lbName').textContent = NAMES[g];
    const r = await sb.from('best_scores').select('score,user_id,profiles(username)').eq('game', g).order('score', { ascending: false }).limit(10);
    if (g !== game) return;
    const list = $('#lbList'); list.replaceChildren();
    if (r.error) { say('The leaderboard is offline right now.'); return; }
    let mine = user ? r.data.find(x => x.user_id === user.id) : null;
    r.data.forEach((x, i) => {
      const li = document.createElement('li'); if (user && x.user_id === user.id) li.className = 'me';
      [['rk', i + 1], ['nm', x.profiles ? x.profiles.username : '?'], ['sc', x.score]].forEach(([c, v]) => { const s = document.createElement('span'); s.className = c; s.textContent = v; li.append(s); });
      list.append(li);
    });
    if (user && !mine) { const m = await sb.from('best_scores').select('score').eq('user_id', user.id).eq('game', g).maybeSingle(); mine = m.data; if (mine && g === game) say('Your best: ' + mine.score); }
    myBest[g] = mine ? mine.score : 0;
    if (!r.data.length) say('No scores yet. Be the first!'); else if (!(user && !r.data.find(x => x.user_id === user.id) && mine)) say('');
  }
  async function submit(d) {
    if (d.score <= 0) return;
    if (!user) { pending = d; say('Score ' + d.score + '. Sign in to put it on the leaderboard.'); return; }
    if (!profile) { pending = d; openDlg('name'); return; }
    if (d.score <= (myBest[d.game] || 0)) { say('Score ' + d.score + '. Your best is ' + myBest[d.game] + '.'); return; }
    const r = await sb.rpc('submit_score', { p_game: d.game, p_score: d.score, p_secs: d.secs });
    if (r.error) say('Could not save that score: ' + r.error.message); else { await loadBoard(); say('New best saved: ' + d.score + '!'); }
  }
  async function refresh() {
    const s = await sb.auth.getSession(); user = s.data.session ? s.data.session.user : null; profile = null;
    if (user) { const r = await sb.from('profiles').select('username').eq('id', user.id).maybeSingle(); profile = r.data; }
    renderAcct(); await loadBoard();
    if (user && !profile && !askedName) { askedName = true; openDlg('name'); }
    else if (user && profile && pending) { const d = pending; pending = null; submit(d); }
  }
  document.addEventListener('k9:select', e => { game = e.detail.game; loadBoard(); });
  document.addEventListener('k9:gameover', e => submit(e.detail));

  const s = document.createElement('script');
  s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js';
  s.integrity = 'sha384-52qrr4g2otI6DO3GY9aVkrMvpcIQmZsUFXzMF3SqV/x7cWDxfdXmNBaNj1lio1MV'; s.crossOrigin = 'anonymous';
  s.onload = () => { sb = window.supabase.createClient(url, anonKey); sb.auth.onAuthStateChange(() => setTimeout(refresh, 0)); refresh(); };
  s.onerror = () => { $('#acctText').textContent = 'The leaderboard could not load.'; };
  document.head.appendChild(s);
})();

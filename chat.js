// ke9ine community chat: a members-only "app" screen with channels, live messages and moderation tools.
(() => {
  const $ = s => document.querySelector(s);
  const st = document.createElement('style');
  st.textContent = `
  .chat{position:fixed;inset:0;z-index:90;background:#0A0812;display:flex;flex-direction:column;color:#fff}
  .ch-top{display:flex;align-items:center;gap:12px;padding:calc(10px + env(safe-area-inset-top,0px)) 14px 10px;border-bottom:1px solid #ffffff1f;background:#141122}
  .ch-top b{font:900 1rem Unbounded,sans-serif}.ch-top .sp{margin-left:auto;font-size:.8rem;color:#aaa3c2}
  .ch-btn{background:none;border:1px solid #00F0FF;color:#fff;border-radius:99px;padding:6px 14px;font:700 .8rem Manrope,sans-serif;cursor:pointer}
  .ch-btn.hot{border:0;background:linear-gradient(95deg,#FF2E93,#FF7A00);color:#0A0812}
  .ch-body{flex:1;min-height:0;display:flex}
  .ch-chans{width:200px;border-right:1px solid #ffffff1f;padding:10px;overflow:auto;display:flex;flex-direction:column;gap:4px;background:#100c1e}
  .ch-chans button{text-align:left;background:none;border:0;color:#d6d0e8;padding:8px 10px;border-radius:8px;font:700 .9rem Manrope,sans-serif;cursor:pointer}
  .ch-chans button[aria-current=true]{background:#ff2e9333;color:#fff}
  .ch-main{flex:1;min-width:0;display:flex;flex-direction:column}
  .ch-head{padding:10px 16px;border-bottom:1px solid #ffffff14}.ch-head span{color:#aaa3c2;font-size:.85rem;margin-left:8px}
  #chMsgs{flex:1;overflow:auto;list-style:none;margin:0;padding:12px 16px;display:flex;flex-direction:column;gap:12px}
  #chMsgs li{display:grid;grid-template-columns:34px 1fr;gap:10px}
  .av{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;font-weight:900;background:linear-gradient(135deg,#E0149F,#FF9A62);color:#0A0812}
  .mh{font-size:.78rem;color:#aaa3c2}.mh b{color:#fff;font-size:.9rem;margin-right:6px}
  .tag{background:#00F0FF;color:#0A0812;border-radius:6px;padding:0 6px;font-size:.65rem;font-weight:900;margin-right:6px}
  .tx{margin:2px 0 0;overflow-wrap:anywhere;white-space:pre-wrap}
  .ac{display:inline-flex;gap:2px;margin-left:6px;opacity:.65}.ac button{background:none;border:0;cursor:pointer;color:#fff;font-size:.85rem;padding:2px 4px}
  #chForm{display:flex;gap:8px;padding:10px 12px calc(10px + env(safe-area-inset-bottom,0px));border-top:1px solid #ffffff1f}
  #chInput{flex:1;min-width:0;padding:11px 14px;border-radius:12px;border:1px solid #ffffff44;background:#141122;color:#fff;font:inherit}
  .ch-note{color:#ff9a9a;font-size:.8rem;padding:0 14px 6px;min-height:1.2em;margin:0}
  .ch-gate{position:absolute;inset:0;top:56px;display:grid;place-content:center;justify-items:center;text-align:center;gap:14px;padding:24px;background:#0A0812}
  .ch-gate p{max-width:42ch;color:#d6d0e8}
  @media(max-width:700px){.ch-body{flex-direction:column}.ch-chans{width:auto;flex-direction:row;border-right:0;border-bottom:1px solid #ffffff1f;overflow-x:auto}.ch-chans button{white-space:nowrap}}`;
  document.head.appendChild(st);
  document.body.insertAdjacentHTML('beforeend', `
  <div class="chat" id="chatApp" hidden role="dialog" aria-label="Community chat">
    <div class="ch-top"><button class="ch-btn" id="chBack" aria-label="Back to the site">\u2190 Site</button><b>ke9ine community</b><span class="sp" id="chWho"></span></div>
    <div class="ch-body"><div class="ch-chans" id="chChans" role="navigation" aria-label="Channels"></div>
      <div class="ch-main"><div class="ch-head"><b id="chName"></b><span id="chDesc"></span></div>
        <ol id="chMsgs" aria-live="polite"></ol><p class="ch-note" id="chNote" role="alert"></p>
        <form id="chForm"><input id="chInput" maxlength="500" autocomplete="off" aria-label="Message"><button class="ch-btn hot" id="chSend">Send</button></form></div></div>
    <div class="ch-gate" id="chGate" hidden></div>
  </div>`);
  const app = $('#chatApp'), gate = $('#chGate'), list = $('#chMsgs'), note = $('#chNote'), input = $('#chInput');
  let channels = [], ch = null, staff = new Map(), names = new Map(), seen = new Set(), lastId = 0, sub = null, poll = null, entering = false;
  const K = () => window.K9, me = () => K() && K().user && K().user.id, isStaff = () => staff.has(me());
  const say = t => { note.textContent = t || ''; };

  function showGate(text, buttons) {
    gate.hidden = false; gate.replaceChildren();
    const p = document.createElement('p'); p.textContent = text; gate.append(p);
    (buttons || []).forEach(([label, fn]) => { const b = document.createElement('button'); b.className = 'ch-btn hot'; b.textContent = label; b.onclick = fn; gate.append(b); });
  }
  function leave() { if (sub) { K().sb.removeChannel(sub); sub = null; } clearInterval(poll); poll = null; }
  function route() {
    const on = location.hash === '#chat';
    app.hidden = !on; document.documentElement.style.overflow = on ? 'hidden' : '';
    if (on) enter(); else leave();
  }
  function close() { history.replaceState(null, '', location.pathname + location.search); route(); }
  $('#chBack').onclick = close;
  addEventListener('hashchange', route);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !app.hidden && !document.querySelector('dialog[open]')) close(); });
  document.addEventListener('k9:auth', () => { if (!app.hidden) enter(); });

  async function enter() {
    if (entering) return; entering = true;
    try {
      const k = K();
      if (!k) return showGate('Chat is not switched on yet. Check back soon.', [['Back to the site', close]]);
      if (!k.user) { $('#chWho').textContent = ''; return showGate('The community chat is for signed-in members. Sign in with your email to read and join in.', [['Sign in', () => k.login()], ['Back to the site', close]]); }
      if (!k.profile) return showGate('Pick your leaderboard name first. It will be your chat name too.', [['Back to the site', close]]);
      $('#chWho').textContent = k.profile.username;
      let ok = false; try { ok = localStorage.getItem('k9rules') === '1'; } catch (e) {}
      if (!ok) return showGate('Community rules: be kind, no hate, harassment, spam or personal info. You must be 13 or older. Moderators can remove messages and ban accounts. Messages are visible to all members.', [['I agree, let me in', () => { try { localStorage.setItem('k9rules', '1'); } catch (e) {} enter(); }], ['Back to the site', close]]);
      const r = await k.sb.from('channels').select('id,name,description,staff_only').order('sort');
      if (r.error) return showGate('Chat is not available yet (' + r.error.message + ').', [['Back to the site', close]]);
      if (!r.data.length) return showGate('You cannot use the chat right now.', [['Back to the site', close]]);
      gate.hidden = true; channels = r.data;
      const s = await k.sb.from('roles').select('user_id,role'); staff = new Map((s.data || []).map(x => [x.user_id, x.role]));
      const nav = $('#chChans'); nav.replaceChildren();
      channels.forEach(c => { const b = document.createElement('button'); b.textContent = '# ' + c.name + (c.staff_only ? ' \uD83D\uDD12' : ''); b.dataset.id = c.id; b.onclick = () => select(c.id); nav.append(b); });
      await select(ch && channels.some(c => c.id === ch) ? ch : (channels.find(c => c.id === 'general') || channels[0]).id);
    } finally { entering = false; }
  }

  async function nameOf(id) {
    if (names.has(id)) return names.get(id);
    const r = await K().sb.from('profiles').select('username').eq('id', id).maybeSingle();
    const n = r.data ? r.data.username : 'member'; names.set(id, n); return n;
  }
  function row(m, name) {
    const li = document.createElement('li'); li.dataset.id = m.id;
    const av = document.createElement('div'); av.className = 'av'; av.textContent = (name[0] || '?').toUpperCase();
    const box = document.createElement('div'), head = document.createElement('div'); head.className = 'mh';
    const nm = document.createElement('b'); nm.textContent = name; head.append(nm);
    const role = staff.get(m.user_id); if (role) { const t = document.createElement('span'); t.className = 'tag'; t.textContent = role.toUpperCase(); head.append(t); }
    const tm = document.createElement('span'); tm.textContent = new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); head.append(tm);
    const ac = document.createElement('span'); ac.className = 'ac';
    const btn = (a, label, icon) => { const b = document.createElement('button'); b.dataset.a = a; b.title = label; b.setAttribute('aria-label', label); b.textContent = icon; ac.append(b); };
    if (m.user_id !== me()) btn('report', 'Report this message', '\u2691');
    if (m.user_id === me() || isStaff()) btn('del', 'Delete this message', '\uD83D\uDDD1');
    if (isStaff() && m.user_id !== me() && !staff.has(m.user_id)) btn('ban', 'Ban this member', '\u26D4');
    head.append(ac);
    const tx = document.createElement('p'); tx.className = 'tx'; tx.textContent = m.body;
    box.append(head, tx); li.append(av, box); li.dataset.user = m.user_id; li.dataset.name = name; return li;
  }
  async function add(m) {
    if (seen.has(m.id) || m.channel_id !== ch) return; seen.add(m.id); lastId = Math.max(lastId, m.id);
    const near = list.scrollHeight - list.scrollTop - list.clientHeight < 80;
    list.append(row(m, await nameOf(m.user_id)));
    while (list.children.length > 200) list.firstChild.remove();
    if (near || m.user_id === me()) list.scrollTop = list.scrollHeight;
  }
  async function fetchNew() {
    if (!ch || document.hidden) return; const c = ch;
    const r = await K().sb.from('messages').select('id,channel_id,user_id,body,created_at').eq('channel_id', c).gt('id', lastId).order('id').limit(100);
    if (!r.error && c === ch) for (const m of r.data) await add(m);
  }
  async function select(id) {
    leave(); ch = id; seen = new Set(); lastId = 0; list.replaceChildren(); say('');
    const c = channels.find(x => x.id === id);
    $('#chName').textContent = '# ' + c.name; $('#chDesc').textContent = c.description;
    document.querySelectorAll('#chChans button').forEach(b => b.setAttribute('aria-current', b.dataset.id === id));
    const canPost = !c.staff_only || isStaff(); $('#chForm').hidden = !canPost; input.placeholder = 'Message #' + c.name;
    const r = await K().sb.from('messages').select('id,channel_id,user_id,body,created_at').eq('channel_id', id).order('id', { ascending: false }).limit(60);
    if (r.error) { say('Could not load messages: ' + r.error.message); return; }
    for (const m of r.data.reverse()) await add(m);
    if (!r.data.length) say('No messages yet. Say hi!');
    sub = K().sb.channel('chat-' + id)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: 'channel_id=eq.' + id }, p => add(p.new))
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'messages' }, p => { const li = list.querySelector('li[data-id="' + p.old.id + '"]'); if (li) li.remove(); })
      .subscribe();
    poll = setInterval(fetchNew, 15000);
  }

  $('#chForm').addEventListener('submit', async e => {
    e.preventDefault(); const body = input.value.trim(); if (!body || !ch) return;
    const btn = $('#chSend'); btn.disabled = true; say('');
    const r = await K().sb.rpc('send_message', { p_channel: ch, p_body: body });
    btn.disabled = false;
    if (r.error) { say(r.error.message === 'slow down' ? 'Slow down a little.' : r.error.message); return; }
    input.value = ''; fetchNew(); input.focus();
  });
  list.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return; const li = b.closest('li'), id = +li.dataset.id, sb = K().sb;
    if (b.dataset.a === 'del') { if (!confirm('Delete this message?')) return; const r = await sb.rpc('delete_message', { p_id: id }); if (r.error) say(r.error.message); else li.remove(); }
    else if (b.dataset.a === 'report') { if (!confirm('Report this message to the moderators?')) return; const r = await sb.rpc('report_message', { p_id: id, p_reason: 'member report' }); say(r.error ? r.error.message : 'Thanks, the moderators will take a look.'); }
    else if (b.dataset.a === 'ban') { if (!confirm('Ban ' + li.dataset.name + '? Their messages from the last day will be removed.')) return; const r = await sb.rpc('ban_user', { p_user: li.dataset.user, p_reason: 'banned from chat' }); if (r.error) say(r.error.message); else { list.querySelectorAll('li[data-user="' + li.dataset.user + '"]').forEach(x => x.remove()); say('Member banned.'); } }
  });
  if (location.hash === '#chat') route();
})();

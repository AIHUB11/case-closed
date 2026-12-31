'use strict';
/* Iron Ballot client */
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const vibrate = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };

const ROLE_TABLE = { 4: [3, 0], 5: [3, 1], 6: [4, 1], 7: [4, 2], 8: [5, 2], 9: [5, 3], 10: [6, 3], 11: [7, 3], 12: [7, 4], 13: [8, 4], 14: [8, 5], 15: [9, 5], 16: [9, 6] };
const trackFor = (n) => (n <= 6 ? [null, null, 'peek', 'execute', 'execute'] : n <= 8 ? [null, 'investigate', 'special', 'execute', 'execute'] : ['investigate', 'investigate', 'special', 'execute', 'execute']);

/* ---------------- icons (original artwork) ---------------- */
const I = {
  crest: '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"><path d="M32 6l21 8v15c0 13-9 23-21 28C20 52 11 42 11 29V14z"/><path d="M22 27h20M22 35h20M32 18v26" stroke-linecap="round"/></svg>',
  shield: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linejoin="round"><path d="M24 4l16 6v11c0 10-7 18-16 22C15 39 8 31 8 21V10z" fill="currentColor" fill-opacity=".18"/><path d="M17 23l5 5 9-10" stroke-linecap="round"/></svg>',
  dagger: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M24 4l4 8v16h-8V12z" fill="currentColor" fill-opacity=".2"/><path d="M14 28h20M24 28v8"/><circle cx="24" cy="40" r="3.5"/></svg>',
  crown: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linejoin="round"><path d="M7 16l9 8 8-14 8 14 9-8-4 22H11z" fill="currentColor" fill-opacity=".2"/><circle cx="24" cy="29" r="3.5" fill="currentColor"/></svg>',
  eye: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3.2"><path d="M4 24s7-12 20-12 20 12 20 12-7 12-20 12S4 24 4 24z"/><circle cx="24" cy="24" r="5" fill="currentColor"/></svg>',
  lens: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"><circle cx="21" cy="21" r="12"/><path d="M30 30l11 11"/></svg>',
  baton: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 38l20-20M26 10l12 12-6 6-12-12z" fill="currentColor" fill-opacity=".2"/></svg>',
  target: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><circle cx="24" cy="24" r="14"/><circle cx="24" cy="24" r="4" fill="currentColor"/><path d="M24 4v8M24 36v8M4 24h8M36 24h8"/></svg>',
  laurel: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M16 40C8 33 7 21 13 11M32 40c8-7 9-19 3-29"/><path d="M12 30l-5-2M11 22l-5-3M13 14l-4-4M36 30l5-2M37 22l5-3M35 14l4-4"/><path d="M24 18l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z" fill="currentColor"/></svg>',
  help: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01"/></svg>',
  card: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M9 8h6M9 12h6" stroke-linecap="round"/></svg>',
  share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M16 6l-4-4-4 4M12 2v13"/></svg>',
  x: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  bulb: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/></svg>',
};
const POWER = {
  peek: { icon: I.eye, name: 'Policy Peek', short: 'Peek', desc: 'The President secretly looks at the top 3 laws of the deck.' },
  investigate: { icon: I.lens, name: 'Investigate Loyalty', short: 'Investigate', desc: "The President secretly learns one player's team. (The Tyrant shows as Usurper.)" },
  special: { icon: I.baton, name: 'Special Election', short: 'Special', desc: 'The President chooses who will be the next President.' },
  execute: { icon: I.target, name: 'Execution', short: 'Execute', desc: 'The President eliminates a player. If it was the Tyrant, the Loyalists win.' },
};
const ROLE = {
  L: { name: 'Loyalist', team: 'Loyalist team', icon: I.shield, cls: 'L',
    goal: 'Enact 5 Loyalist laws, or find and execute the Tyrant. You do not know who anyone is. Watch the votes, question the President and Chancellor, and trust carefully.' },
  U: { name: 'Usurper', team: 'Usurper team', icon: I.dagger, cls: 'U',
    goal: 'Enact 6 Usurper laws, or get the Tyrant elected Chancellor once 3 Usurper laws are on the board. Blend in, spread doubt and protect the Tyrant.' },
  T: { name: 'The Tyrant', team: 'Usurper team', icon: I.crown, cls: 'T',
    goal: 'You lead the Usurpers. Act like a trustworthy Loyalist. If you are elected Chancellor after 3 Usurper laws are enacted, your team wins instantly. If you are executed, your team loses.' },
};

/* ---------------- state ---------------- */
let S = null, busy = false;
let session = load();
const ui = { sel: null, key: null, screen: null, sections: {} };
const seenTurnKey = { v: null };

function load() { try { return JSON.parse(localStorage.getItem('ib_session') || 'null'); } catch (e) { return null; } }
function save(v) { session = v; try { v ? localStorage.setItem('ib_session', JSON.stringify(v)) : localStorage.removeItem('ib_session'); } catch (e) {} }
function savedName() { try { return localStorage.getItem('ib_name') || ''; } catch (e) { return ''; } }
function setName(n) { try { localStorage.setItem('ib_name', n); } catch (e) {} }
let pendingCode = '';
function urlCode() {
  const q = (new URLSearchParams(location.search).get('room') || '').toUpperCase();
  return /^[A-Z]{4}$/.test(q) ? q : '';
}

/* ---------------- networking ---------------- */
let replaced = false;
const roomStore = {
  get() { try { return JSON.parse(localStorage.getItem('ib_room') || 'null'); } catch (e) { return null; } },
  set(v) { try { v ? localStorage.setItem('ib_room', JSON.stringify(v)) : localStorage.removeItem('ib_room'); } catch (e) {} },
};
const net = IBNet.createNet({
  mqtt, brokers: window.IB_BROKERS, store: roomStore, onMsg,
  mqttBuffer: (u8) => u8,
  visible: () => !document.hidden,
  onStatus: (on) => {
    if (replaced) return;
    $('#conn').textContent = 'Reconnecting…';
    $('#conn').classList.toggle('hidden', on || !session);
  },
});
function send(o) { net.send(o); }
function connect() { replaced = false; if (session) send({ t: 'resume', code: session.code, token: session.token }); }
document.addEventListener('visibilitychange', () => { if (document.hidden) net.hide(); else if (!replaced) net.wake(); });
window.addEventListener('pagehide', () => net.hide());
window.addEventListener('online', () => { if (!replaced) net.wake(); });
document.getElementById('conn').addEventListener('click', () => { if (replaced) { $('#conn').classList.add('hidden'); connect(); } });

function onMsg(m) {
  switch (m.t) {
    case 'joined': ui.setup = false; save({ code: m.code, token: m.token }); busy = false; history.replaceState(null, '', location.pathname); break;
    case 'state': onState(m); break;
    case 'error': busy = false; toast(m.msg, true); vibrate(60); render(); break;
    case 'replaced': replaced = true; $('#conn').textContent = 'Opened on another tab. Tap to use it here.'; $('#conn').classList.remove('hidden'); break;
    case 'resume_failed': save(null); S = null; render(); break;
    case 'kicked': save(null); S = null; toast('You were removed from the lobby', true); render(); break;
    case 'left': save(null); S = null; render(); break;
    case 'chat_history': chat.list = m.list || []; renderChat(true); break;
    case 'chat': onChat(m.msg); break;
    case 'react': floatEmoji(m.emoji, m.name); break;
  }
}

/* ---------------- events / overlays from state diffs ---------------- */
function onState(n) {
  const prev = S;
  S = n;
  const pg = prev && prev.game, ng = n.game;
  if (ng) {
    const newGame = !pg || (pg.phase === 'over' && ng.phase !== 'over');
    if (newGame && ng.phase !== 'over') { showRole(true); }
    if (pg && !newGame) {
      if (ng.lastVote && JSON.stringify(ng.lastVote) !== JSON.stringify(pg.lastVote)) showVoteReveal(ng);
      if (ng.libLaws > pg.libLaws) showLaw('L', ng.tracker === 0 && pg.tracker === 2 && !ng.lastVote?.passed);
      if (ng.usLaws > pg.usLaws) showLaw('U', ng.tracker === 0 && pg.tracker === 2 && !ng.lastVote?.passed);
      ng.players.forEach((p) => {
        const before = pg.players.find((q) => q.id === p.id);
        if (before && before.alive && !p.alive) showExecution(p);
      });
      if (ng.phase === 'power' && pg.phase !== 'power' && ng.presId !== S.you) toast(`President ${nameOf(ng.presId)} gains a power: ${POWER[ng.power].name}`);
      if (ng.phase === 'over' && pg.phase !== 'over') queueOverlay(null, { onShow: () => {}, skip: true, after: confetti });
    }
    const tk = turnKey(ng);
    if (tk && tk !== seenTurnKey.v) { vibrate([30, 60, 30]); if (prev) toast('Your turn!'); }
    seenTurnKey.v = tk;
  }
  render();
}
const stamp = (g) => { const l = g.log[g.log.length - 1]; return l ? l.t + l.text : ''; };
function turnKey(g) {
  const me = S.you;
  if (g.phase === 'nominate' && g.presId === me) return 'n' + stamp(g);
  if (g.phase === 'vote' && g.myVote === null && g.voters.includes(me)) return 'v' + g.nomineeId + stamp(g);
  if (g.phase === 'pres_discard' && g.presId === me) return 'd' + stamp(g);
  if (g.phase === 'chanc_enact' && g.chancId === me) return 'e' + stamp(g);
  if (g.phase === 'veto' && g.presId === me) return 'x' + stamp(g);
  if (g.phase === 'power' && g.presId === me) return 'p' + stamp(g);
  return null;
}

const ovQ = []; let ovOpen = false, ovTimer = null;
function queueOverlay(html, opts = {}) { ovQ.push({ html, opts }); if (!ovOpen) nextOverlay(); }
function nextOverlay() {
  const ov = $('#overlay');
  const it = ovQ.shift();
  if (!it) { ov.classList.remove('show'); ovOpen = false; return; }
  if (it.opts.skip) { it.opts.after && it.opts.after(); return nextOverlay(); }
  ovOpen = true;
  ov.innerHTML = `<div class="ov-inner">${it.html}</div>`;
  ov.classList.add('show');
  it.opts.onShow && it.opts.onShow(ov);
  clearTimeout(ovTimer);
  if (it.opts.auto) ovTimer = setTimeout(closeOverlay, it.opts.auto);
}
function closeOverlay() {
  clearTimeout(ovTimer);
  const ov = $('#overlay');
  ov.classList.remove('show');
  setTimeout(() => { ov.innerHTML = ''; nextOverlay(); }, 320);
}

function roleCardHTML(role, flipped) {
  const r = ROLE[role];
  return `<div class="rolecard ${flipped ? 'flipped' : ''}" data-act="flip">
    <div class="inner">
      <div class="side back">${I.crest}<div class="tap">Tap to reveal</div></div>
      <div class="side front ${r.cls}"><div class="shine"></div>${r.icon}<h3>${r.name}</h3><small>${r.team}</small></div>
    </div></div>`;
}
function showRole(isNew) {
  const g = S.game; if (!g) return;
  const myRole = g.roles[S.you]; if (!myRole) return;
  const others = Object.entries(g.roles).filter(([id]) => id !== S.you);
  let team = '';
  if (myRole !== 'L' && others.length) {
    team = `<div class="team-list">${others.map(([id, r]) => `<span class="${r}">${esc(nameOf(id))} · ${r === 'T' ? 'Tyrant' : 'Usurper'}</span>`).join('')}</div>`;
  } else if (myRole === 'T' && !g.tyrantKnowsTeam) {
    team = `<div class="team-list"><span>Your Usurpers know who you are, but you don't know them</span></div>`;
  } else if (myRole === 'U' && !others.length) {
    team = '';
  }
  const solo = myRole === 'T' && g.players.length === 4 ? '<div class="team-list"><span class="T">With 4 players you are the only Usurper</span></div>' : '';
  queueOverlay(`
    <div class="eyebrow">${isNew ? 'Your secret role' : 'Keep it hidden'}</div>
    <div style="height:14px"></div>
    ${roleCardHTML(myRole, false)}
    <div id="role-after" style="visibility:hidden">
      ${team}${solo}
      <p style="margin-top:16px">${ROLE[myRole].goal}</p>
      <button class="btn" data-act="ov-close">Got it, hide my role</button>
    </div>
    <p class="muted" style="font-size:12px;margin-top:14px">Make sure nobody is looking at your screen.</p>`);
}
function showVoteReveal(g) {
  const lv = g.lastVote;
  // Secret ballots: same cards, no names, Yes first so the order gives nothing away.
  const cards = lv.votes ? Object.keys(lv.votes).map((id) => [lv.votes[id], nameOf(id)]) : [...Array(lv.yes).fill([true, '']), ...Array(lv.no).fill([false, ''])];
  queueOverlay(`
    <div class="eyebrow">The vote for ${esc(nameOf(lv.presId))} &amp; ${esc(nameOf(lv.nomineeId))}</div>
    <div class="vr-grid">${cards.map(([y, name], k) => `<div class="vr"><div class="in" style="animation-delay:${0.15 + k * 0.09}s">
      <div class="fc ${y ? 'y' : 'n'}"><b>${y ? 'YES' : 'NO'}</b>${name ? `<small>${esc(name)}</small>` : ''}</div>
      <div class="fc bk"></div></div></div>`).join('')}</div>
    <div class="verdict ${lv.passed ? 'pass' : 'fail'}" style="animation-delay:${0.3 + cards.length * 0.09}s">${lv.passed ? 'ELECTED' : 'REJECTED'}</div>
    <p style="margin-top:14px">${lv.yes} Yes · ${lv.no} No${lv.votes ? '' : ' (secret ballot)'}. ${lv.passed ? `${esc(nameOf(lv.presId))} and ${esc(nameOf(lv.nomineeId))} now form the government.` : 'A majority of Yes votes was needed. The Election Tracker moves forward.'}</p>
    <button class="btn" data-act="ov-close">Continue</button>`, { auto: 9000, onShow: () => vibrate(40) });
}
function showLaw(type, chaos) {
  const L = type === 'L';
  queueOverlay(`
    ${chaos ? '<div class="eyebrow" style="color:var(--red-2)">Three failed elections: chaos!</div>' : '<div class="eyebrow">A new law is enacted</div>'}
    <div style="height:18px"></div>
    <div style="position:relative"><div class="burst ${type}"></div>
    <div class="biglaw ${type}">${L ? I.shield : I.dagger}<b>${L ? 'LOYALIST' : 'USURPER'} LAW</b></div></div>
    <h2>${L ? 'Loyalist law passed' : 'Usurper law passed'}</h2>
    <p>${chaos ? 'Nobody could form a government, so the top law of the deck was enacted automatically. No power is granted, and term limits are reset.' : L ? 'One step closer to a Loyalist victory.' : 'The Usurpers grow stronger.'}</p>
    <button class="btn" data-act="ov-close">Continue</button>`, { auto: 7000, onShow: () => vibrate(L ? 50 : [60, 40, 60]) });
}
function showExecution(p) {
  queueOverlay(`
    <div class="eyebrow" style="color:var(--red-2)">Execution</div>
    <div style="width:120px;height:120px;margin:20px auto 0;color:var(--red);animation:bigflip 1s var(--spring) both">${I.target}</div>
    <h2>${esc(p.name)} was executed</h2>
    <p>${S.game.phase === 'over' ? 'Their role is revealed…' : 'They were not the Tyrant. Their role stays secret. They can no longer vote, talk about the game or hold office.'}</p>
    <button class="btn" data-act="ov-close">Continue</button>`, { onShow: () => vibrate([100, 50, 200]) });
}
function showRules() {
  queueOverlay(`<div class="card rules" style="text-align:left;max-height:78vh;overflow-y:auto">${rulesHTML()}</div>
    <div style="height:14px"></div><button class="btn" data-act="ov-close">Close</button>`);
}
function confetti() {
  const g = S.game; if (!g) return;
  const colors = g.winner === 'L' ? ['#3f8fe0', '#8cc4ff', '#f1d595', '#fff'] : g.winner === 'U' ? ['#e0474c', '#ff9a9d', '#ffb36b', '#f1d595'] : ['#d8b46a'];
  const box = document.createElement('div'); box.className = 'confetti';
  for (let i = 0; i < 90; i++) {
    const c = document.createElement('i');
    c.style.left = Math.random() * 100 + 'vw';
    c.style.background = colors[i % colors.length];
    c.style.setProperty('--dx', (Math.random() * 40 - 20) + 'vw');
    c.style.setProperty('--r', (Math.random() * 1080 - 540) + 'deg');
    c.style.animationDuration = 2.5 + Math.random() * 2.5 + 's';
    c.style.animationDelay = Math.random() * 0.8 + 's';
    box.appendChild(c);
  }
  document.body.appendChild(box);
  vibrate([80, 60, 80, 60, 160]);
  setTimeout(() => box.remove(), 6000);
}

/* ---------------- chat & reactions ---------------- */
const EMOJIS = ['👍', '👎', '😂', '😮', '😡', '🤔', '🙏', '👀', '🔥', '💀', '🤥', '❤️'];
const PICKER = ['😂', '🤣', '😅', '😏', '😇', '🤔', '🤨', '😳', '😱', '😡', '🤥', '🙄', '😈', '👀', '🫡', '🤝', '👍', '👎', '👏', '🙏', '🔥', '💀', '🗡️', '🛡️', '👑', '🎭', '🗳️', '❤️', '💔', '✅', '❌'];
const chat = { list: [], unread: 0, open: false };
function isMuted() { const g = S && S.game; if (!g || g.phase === 'over') return false; const p = g.players.find((x) => x.id === S.you); return !!(p && !p.alive); }
function onChat(msg) {
  chat.list.push(msg); if (chat.list.length > 150) chat.list.shift();
  if (!chat.open && msg.id !== (S && S.you)) {
    chat.unread++; vibrate(15);
    const fab = $('#chatFab'); fab.classList.remove('bump'); void fab.offsetWidth; fab.classList.add('bump');
    peek(msg);
  }
  renderChat(false);
}
let peekEl = null, peekTimer = null;
function peek(msg) {
  if (peekEl) peekEl.remove();
  peekEl = document.createElement('div'); peekEl.className = 'chat-peek';
  peekEl.innerHTML = `<b>${esc(msg.name)}:</b> ${esc(msg.text)}`;
  document.body.appendChild(peekEl);
  clearTimeout(peekTimer); peekTimer = setTimeout(() => { peekEl && peekEl.remove(); peekEl = null; }, 3200);
}
const onlyEmoji = (t) => /^(\p{Extended_Pictographic}|\p{Emoji_Component}|\u200d|\ufe0f|\s){1,12}$/u.test(t) && !/^[\d#*\s]+$/.test(t);
function renderChat(scrollToEnd) {
  const list = $('#chatList'); if (!list) return;
  const nearBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 80;
  list.innerHTML = chat.list.length ? chat.list.map((m) => {
    const mine = S && m.id === S.you;
    return `<li class="${mine ? 'mine' : ''}">${avatar(m.name)}<div class="bubble ${onlyEmoji(m.text) ? 'big' : ''}">${mine ? '' : `<small>${esc(m.name)}</small>`}${esc(m.text)}</div></li>`;
  }).join('') : '<li class="sys">No messages yet. Accuse someone! 😏</li>';
  if (scrollToEnd || nearBottom) list.scrollTop = list.scrollHeight;
  const b = $('#chatBadge'); b.textContent = chat.unread > 9 ? '9+' : chat.unread; b.classList.toggle('hidden', !chat.unread);
  const inp = $('#chatInput'); const muted = isMuted();
  inp.disabled = muted; inp.placeholder = muted ? 'Executed players stay silent…' : 'Say something…';
}
function openChat(v) {
  chat.open = v;
  $('#chatSheet').classList.toggle('open', v);
  $('#chatSheet').setAttribute('aria-hidden', String(!v));
  if (v) { chat.unread = 0; renderChat(true); if (peekEl) { peekEl.remove(); peekEl = null; } }
  else { $('#chatInput').blur(); }
  syncChrome();
}
function syncChrome() {
  const inRoom = !!S;
  $('#chatFab').classList.toggle('hidden', !inRoom);
  const canReact = inRoom && !chat.open && !isMuted();
  $('#reactFab').classList.toggle('hidden', !canReact);
  if (!canReact) openReacts(false);
  if (!inRoom && chat.open) openChat(false);
}
let reactTimer = null;
function openReacts(v) { // tucked away by default so it never covers the game
  clearTimeout(reactTimer);
  $('#reactBar').classList.toggle('hidden', !v);
  $('#reactFab').setAttribute('aria-expanded', String(v));
  if (v) reactTimer = setTimeout(() => openReacts(false), 4000);
}
function floatEmoji(emoji, name) {
  const f = document.createElement('div'); f.className = 'floater';
  f.style.left = 10 + Math.random() * 75 + 'vw';
  f.style.setProperty('--sway', (Math.random() * 60 - 30) + 'px');
  f.innerHTML = `<b>${esc(emoji)}</b><small>${esc(name)}</small>`;
  $('#floaters').appendChild(f);
  setTimeout(() => f.remove(), 2700);
}
(function initChat() {
  $('#reactBar').innerHTML = EMOJIS.map((e) => `<button data-act="react" data-v="${e}" aria-label="React ${e}">${e}</button>`).join('');
  $('#emojiRow').innerHTML = PICKER.map((e) => `<button type="button" data-act="emoji" data-v="${e}">${e}</button>`).join('');
  $('#chatForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = $('#chatInput'); const text = inp.value.trim();
    if (!text) return;
    send({ t: 'chat', text }); inp.value = ''; inp.focus();
  });
  // swipe down on the grab handle / header closes the sheet
  let y0 = null; const panel = $('.sheet-panel');
  panel.addEventListener('touchstart', (e) => { if (e.target.closest('.sheet-head, .sheet-grab')) y0 = e.touches[0].clientY; }, { passive: true });
  panel.addEventListener('touchend', (e) => { if (y0 != null && e.changedTouches[0].clientY - y0 > 60) openChat(false); y0 = null; }, { passive: true });
})();

/* ---------------- toasts ---------------- */
function toast(msg, err) {
  const t = document.createElement('div');
  t.className = 'toast' + (err ? ' err' : '');
  t.textContent = msg;
  const box = $('#toasts'); while (box.children.length > 1) box.firstChild.remove(); // never pile up over the game
  box.appendChild(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, 2800);
}

/* ---------------- helpers ---------------- */
function nameOf(id) { const m = S && S.members.find((x) => x.id === id); if (m) return m.name; const p = S && S.game && S.game.players.find((x) => x.id === id); return p ? p.name : '?'; }
function hue(s) { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; }
function avatar(name, cls = '') { return `<div class="avatar ${cls}" style="background:linear-gradient(145deg,hsl(${hue(name)} 55% 50%),hsl(${(hue(name) + 40) % 360} 55% 32%))">${esc((name || '?')[0].toUpperCase())}</div>`; }
function lawCard(type, i, extra = '') {
  const L = type === 'L';
  return `<div class="law ${type} ${extra}" ${i != null ? `data-act="pick" data-v="${i}"` : ''}><div class="face">${L ? I.shield : I.dagger}<b>${L ? 'LOYALIST' : 'USURPER'}</b><small>Law</small></div></div>`;
}
function hint(text) { return `<p style="display:flex;gap:8px;align-items:flex-start;font-size:13px;margin:14px 0 0;color:#c5cbd8"><span style="color:var(--gold);flex:none;margin-top:1px">${I.bulb}</span><span>${text}</span></p>`; }
function waiting(text) { return `<div class="waiting"><div class="spinner"></div><div>${text}</div></div>`; }
function sectionClass(name, key) { const same = ui.sections[name] === key; ui.sections[name] = key; return same ? 'still' : ''; }

/* ---------------- render ---------------- */
function render() {
  const app = $('#app');
  let screen, html;
  if (!S) { screen = 'home'; html = homeHTML(); }
  else if (!S.game) { screen = 'lobby'; html = lobbyHTML(); }
  else { screen = 'game'; html = gameHTML(); }
  const changed = ui.screen !== screen;
  ui.screen = screen;
  if (changed) ui.sections = {};
  app.innerHTML = `<div class="${changed ? 'screen' : ''}">${html}</div>`;
  if (screen === 'home') {
    const nm = $('#name'); if (nm && !nm.value) nm.value = savedName();
    chat.list = []; chat.unread = 0;
  }
  syncChrome();
  renderChat(false);
}

const OPTIONS = [
  { key: 'govVotes', title: 'Candidates can vote', on: 'Everyone votes, including the two up for election.', off: 'The President and nominee sit out their own vote.' },
  { key: 'showVotes', title: 'Show who voted what', on: 'Names are shown next to every Yes and No.', off: 'Secret ballot: only the totals are shown.' },
];
const newOpts = { govVotes: true, showVotes: true };
const optsText = (o) => OPTIONS.map((x) => (o[x.key] ? x.on : x.off)).join(' ');
function optionsHTML(o, editable) {
  return `<div class="opts">${OPTIONS.map((x) => `<button class="opt" role="switch" aria-checked="${o[x.key]}" data-act="opt" data-v="${x.key}" ${editable ? '' : 'disabled'}>
    <span><b>${esc(x.title)}</b><small>${o[x.key] ? x.on : x.off}</small></span>${editable ? '<i class="switch"></i>' : `<span class="chip">${o[x.key] ? 'On' : 'Off'}</span>`}</button>`).join('')}</div>`;
}
function setupHTML() {
  return `<div class="topbar"><div class="brand">IRON BALLOT</div><button class="role-btn" data-act="rules">${I.help} Rules</button></div>
    <div class="card"><div class="eyebrow">New game</div><h2 style="font-size:20px;margin:4px 0 2px">Room options</h2>
      <p class="muted" style="margin:0 0 12px;font-size:13px">You can still change these in the lobby until the game starts.</p>
      ${optionsHTML(newOpts, true)}
      <div class="mini-actions"><button class="btn ghost" style="flex:0 0 88px;width:auto" data-act="setup-back" ${busy ? 'disabled' : ''}>Back</button><button class="btn" data-act="create" ${busy ? 'disabled' : ''}>${busy ? 'Creating…' : 'Create game'}</button></div></div>`;
}
function homeHTML() {
  if (ui.setup) return setupHTML();
  const code = pendingCode || urlCode();
  return `<div class="stagger">
    <div class="hero">
      <div class="crest" style="color:var(--gold)">${I.crest}</div>
      <div class="eyebrow">A game of loyalty &amp; betrayal</div>
      <h1 class="brand" style="margin-top:8px">IRON BALLOT</h1>
      <p>Loyalists must pass good laws. Usurpers secretly want to seize power for the hidden Tyrant. Nobody knows who to trust.</p>
    </div>
    <div class="card">
      <label class="field"><span>Your name</span><input id="name" class="input" maxlength="16" placeholder="e.g. Sam" autocomplete="nickname"></label>
      ${code ? `
        <label class="field"><span>Room code</span><input id="code" class="input code" maxlength="4" value="${esc(code)}"></label>
        <button class="btn" data-act="join" ${busy ? 'disabled' : ''}>Join game</button>
        <div class="divider">or</div>
        <button class="btn ghost" data-act="setup" ${busy ? 'disabled' : ''}>Create a new game</button>`
      : `
        <button class="btn" data-act="setup" ${busy ? 'disabled' : ''}>Create a new game</button>
        <div class="divider">or join friends</div>
        <div class="row">
          <input id="code" class="input code" maxlength="4" placeholder="CODE" autocapitalize="characters">
          <button class="btn ghost" style="flex:.7" data-act="join" ${busy ? 'disabled' : ''}>Join</button>
        </div>`}
      ${busy ? `<p class="muted center" style="font-size:12px;margin:12px 0 0">Connecting…</p>` : ''}
    </div>
    <div class="card" style="text-align:center"><button class="btn ghost" data-act="rules">${I.help.replace('<svg', '<svg width="18" height="18"')} How to play</button></div>
    <p class="muted center" style="font-size:12px;margin-top:18px">4–16 players · each on their own phone · about 45 minutes</p>
  </div>`;
}

function setupInfo(n) {
  if (!ROLE_TABLE[n]) return '';
  const [l, u] = ROLE_TABLE[n];
  const tr = trackFor(n).filter(Boolean).map((p) => POWER[p].short);
  return `<div class="setup-grid">
      <div><b style="color:var(--blue-2)">${l}</b><small>Loyalists</small></div>
      <div><b style="color:var(--red-2)">${u}</b><small>Usurpers</small></div>
      <div><b style="color:#ffb36b">1</b><small>Tyrant</small></div>
    </div>
    <p class="muted" style="font-size:12px;margin:10px 0 0">Powers on the Usurper board: ${tr.join(', ')}. ${n <= 6 ? 'The Tyrant knows the Usurpers.' : 'The Tyrant does not know the Usurpers.'}</p>`;
}

function lobbyHTML() {
  const n = S.members.length;
  const isHost = S.hostId === S.you;
  const link = `${location.origin}${location.pathname}?room=${S.code}`;
  return `
  <div class="topbar">
    <div class="brand">IRON BALLOT</div>
    <button class="role-btn" data-act="rules">${I.help} Rules</button>
  </div>
  <div class="card center">
    <div class="eyebrow">Room code</div>
    <div class="bigcode">${S.code.split('').map((c) => `<span>${c}</span>`).join('')}</div>
    <p class="muted" style="margin:0 0 14px;font-size:13px">Friends tap the link you share, or open the same site and enter this code.</p>
    <button class="btn" data-act="share" data-link="${esc(link)}">${I.share.replace('<svg', '<svg width="18" height="18"')} Share invite link</button>
  </div>
  <div class="card">
    <div style="display:flex;justify-content:space-between;align-items:baseline">
      <h3 style="font-size:15px">Players</h3><span class="muted" style="font-size:13px">${n} / ${S.max}</span>
    </div>
    <div class="meter"><i style="width:${(n / S.max) * 100}%"></i></div>
    <ul class="plist" style="margin-top:12px">
      ${S.members.map((m) => `<li>${avatar(m.name)}<span class="name">${esc(m.name)}${m.id === S.you ? ' <span class="muted">(you)</span>' : ''}</span>
        ${m.id === S.hostId ? '<span class="tag gold">Host</span>' : ''}
        <span class="dot ${m.connected ? '' : 'off'}"></span>
        ${isHost && m.id !== S.you ? `<button class="x" data-act="kick" data-v="${m.id}" aria-label="Remove">${I.x}</button>` : ''}</li>`).join('')}
    </ul>
    ${n >= S.min ? setupInfo(n) : `<p class="muted" style="font-size:13px;margin:12px 0 0">Waiting for at least ${S.min} players… (${S.min - n} more)</p>`}
  </div>
  <div class="card"><h3 style="font-size:15px;margin-bottom:10px">Room options</h3>${optionsHTML(S.opts, isHost)}
    ${isHost ? '' : '<p class="muted" style="font-size:12px;margin:8px 0 0">Only the host can change these.</p>'}</div>
  <div class="card">
    ${isHost
      ? `<button class="btn" data-act="start" ${n < S.min ? 'disabled' : ''}>Start game</button>
         <p class="muted center" style="font-size:12px;margin:10px 0 0">Everyone should be sitting together, or on a voice call, so you can argue!</p>`
      : waiting(`Waiting for <b>${esc(nameOf(S.hostId))}</b> to start the game…`)}
    <div style="height:10px"></div>
    <button class="btn ghost sm" style="width:100%" data-act="leave">Leave lobby</button>
  </div>`;
}

function boardsHTML(g) {
  const prevLib = ui.lastLib ?? g.libLaws, prevUs = ui.lastUs ?? g.usLaws;
  const libSlots = Array.from({ length: g.libGoal }, (_, i) => {
    const filled = i < g.libLaws;
    const fresh = filled && i >= prevLib ? 'fresh' : '';
    return `<div class="slot ${i === g.libGoal - 1 ? 'win' : ''}">${filled ? `<div class="law-mini L ${fresh}">${I.shield}</div>` : i === g.libGoal - 1 ? `<div class="pw">${I.laurel}</div>` : ''}</div>`;
  }).join('');
  const usSlots = Array.from({ length: g.usGoal }, (_, i) => {
    const filled = i < g.usLaws;
    const fresh = filled && i >= prevUs ? 'fresh' : '';
    const pw = g.track[i];
    const icon = i === g.usGoal - 1 ? I.laurel : pw ? POWER[pw].icon : '';
    return `<div class="slot ${i === g.usGoal - 1 ? 'win' : ''}" title="${pw ? POWER[pw].name : ''}">${filled ? `<div class="law-mini U ${fresh}">${I.dagger}</div>` : icon ? `<div class="pw">${icon}</div>` : ''}</div>`;
  }).join('');
  ui.lastLib = g.libLaws; ui.lastUs = g.usLaws;
  const danger = g.usLaws >= 3;
  return `<div class="boards">
    <div class="board lib"><div class="board-h"><span>Loyalist laws</span><span>${g.libLaws} / ${g.libGoal}</span></div><div class="slots five">${libSlots}</div></div>
    <div class="board us"><div class="board-h"><span>Usurper laws</span><span>${g.usLaws} / ${g.usGoal}</span></div><div class="slots six">${usSlots}</div>
      <div style="font-size:11px;margin-top:8px;color:${danger ? 'var(--red-2)' : 'var(--muted)'}">
        ${danger ? '<b>Danger zone:</b> electing the Tyrant as Chancellor now wins the game for the Usurpers.' : 'After 3 Usurper laws, electing the Tyrant as Chancellor wins the game for the Usurpers.'}
        ${g.vetoUnlocked ? ' <b style="color:var(--gold-2)">Veto power unlocked.</b>' : ''}
      </div></div>
  </div>
  <div class="status-row">
    <div class="tracker" title="Election Tracker">Failed elections ${[0, 1, 2].map((i) => `<i class="${i < g.tracker ? 'on' : ''}"></i>`).join('')}</div>
    <div class="piles"><span class="pile">Deck <b>${g.deckCount}</b></span><span class="pile">Discard <b>${g.discardCount}</b></span></div>
  </div>`;
}

function choiceGrid(ids, disabled = {}, labels = {}) {
  const g = S.game;
  return `<div class="choices">${g.players.filter((p) => ids.includes(p.id) || disabled[p.id]).map((p) => `
    <button class="choice ${ui.sel === p.id ? 'sel' : ''}" data-act="sel" data-v="${p.id}" ${disabled[p.id] ? 'disabled' : ''}>
      ${avatar(p.name)}<span>${esc(p.name)}${labels[p.id] ? `<br><small class="muted" style="font-weight:500">${labels[p.id]}</small>` : ''}</span></button>`).join('')}</div>`;
}

function actionHTML(g) {
  const me = S.you;
  const meP = g.players.find((p) => p.id === me);
  const isPres = g.presId === me, isChanc = g.chancId === me;
  const pres = esc(nameOf(g.presId)), nom = esc(nameOf(g.nomineeId)), chanc = esc(nameOf(g.chancId));
  const dead = meP && !meP.alive;
  let yours = false, body = '';

  if (g.phase === 'over') return '';

  switch (g.phase) {
    case 'nominate': {
      if (isPres) {
        yours = true;
        const eligible = g.eligible || [];
        const dis = {}; const lab = {};
        g.players.filter((p) => p.alive && p.id !== me && !eligible.includes(p.id)).forEach((p) => { dis[p.id] = true; lab[p.id] = 'just served'; });
        body = `<span class="eyebrow">You are the President</span><h2>Nominate a Chancellor</h2>
          <p>Choose a player to govern with you. Everyone will vote on your team.</p>
          ${choiceGrid(eligible, dis, lab)}
          <div class="mini-actions"><button class="btn" data-act="nominate" ${ui.sel ? '' : 'disabled'}>Nominate</button></div>
          ${hint(`${(g.limited || []).length ? '“Just served” players were in the last government, so they sit this one out. ' : ''}Pick someone others will trust, or someone you want to test.`)}`;
      } else {
        body = `<span class="eyebrow">Nomination</span><h2>${pres} is choosing a Chancellor</h2>
          ${waiting('Discuss who should be nominated. Speak up!')}
          ${hint('The President picks a Chancellor, then everyone votes Yes or No on that pair.')}`;
      }
      break;
    }
    case 'vote': {
      const votedCount = g.players.filter((p) => p.voted).length, voters = g.players.filter((p) => g.voters.includes(p.id)), aliveCount = voters.length;
      const prog = `<div class="vote-progress">${voters.map((p) => `<div title="${esc(p.name)}">${avatar(p.name, p.voted ? 'done' : '')}</div>`).join('')}</div>
        <p class="center muted" style="font-size:12px;margin:8px 0 0">${votedCount} of ${aliveCount} have voted</p>`;
      if (dead) { body = `<span class="eyebrow">Election</span><h2>Voting on ${pres} &amp; ${nom}</h2>${prog}`; break; }
      if (!g.voters.includes(me)) {
        body = `<span class="eyebrow">Election</span><h2>Voting on ${pres} &amp; ${nom}</h2>
          <p>You're up for election, so you sit this vote out.</p>${prog}${hint('In this room the President and nominee don\'t vote. More than half of the other players must say Yes.')}`;
        break;
      }
      yours = g.myVote === null;
      body = `<span class="eyebrow">Election</span><h2>President ${pres} &amp; Chancellor ${nom}?</h2>
        <p>Do you want this government? ${g.opts.showVotes ? 'Everyone will see how you voted once all votes are in.' : 'Secret ballot: only the totals are shown, never who voted what.'}</p>
        <div class="votes">
          <button class="ballot yes ${g.myVote === true ? 'picked' : g.myVote === false ? 'dim' : ''}" data-act="vote" data-v="1">${I.shield.replace('<svg', '<svg style="color:#2f6b45"')}YES</button>
          <button class="ballot no ${g.myVote === false ? 'picked' : g.myVote === true ? 'dim' : ''}" data-act="vote" data-v="0">${I.x.replace('width="16" height="16"', 'width="46" height="46"')}NO</button>
        </div>${prog}
        ${hint(g.usLaws >= 3 ? `<b style="color:var(--red-2)">Careful:</b> 3+ Usurper laws are enacted. If ${nom} is secretly the Tyrant, the Usurpers win the moment this vote passes.` : `More than half ${g.opts.govVotes ? '' : 'of the voters '}must vote Yes. If the vote fails, the next player becomes President. Three failed votes in a row enacts the top law automatically.`)}
        ${g.myVote !== null ? '<p class="center muted" style="font-size:12px;margin:10px 0 0">You can change your vote until the last person votes.</p>' : ''}`;
      break;
    }
    case 'pres_discard': {
      if (isPres) {
        yours = true;
        body = `<span class="eyebrow">Legislative session · secret</span><h2>Discard one law</h2>
          <p>You drew 3 laws. Tap the one to throw away; the other 2 go to Chancellor ${chanc}.</p>
          <div class="hand">${(g.hand || []).map((c, i) => lawCard(c, i, `pick ${ui.sel === String(i) ? 'sel discard' : ''}`)).join('')}</div>
          <div class="mini-actions"><button class="btn red" data-act="discard" ${ui.sel != null ? '' : 'disabled'}>Discard selected law</button></div>
          ${hint('Nobody sees what you drew. Afterwards you may tell the truth about it, or lie.')}`;
      } else {
        body = `<span class="eyebrow">Legislative session</span><h2>President ${pres} is reviewing laws</h2>
          ${waiting(`${pres} drew 3 laws and is discarding 1 in secret.`)}
          ${hint('Remember what they claim they drew. The deck started with 6 Loyalist and 11 Usurper laws.')}`;
      }
      break;
    }
    case 'chanc_enact': {
      if (isChanc) {
        yours = true;
        const canVeto = g.vetoUnlocked && !g.vetoDenied;
        body = `<span class="eyebrow">Legislative session · secret</span><h2>Enact one law</h2>
          <p>President ${pres} passed you these 2 laws. Tap the one to enact; the other is discarded.</p>
          <div class="hand">${(g.hand || []).map((c, i) => lawCard(c, i, `pick ${ui.sel === String(i) ? 'sel' : ''}`)).join('')}</div>
          <div class="mini-actions"><button class="btn" data-act="enact" ${ui.sel != null ? '' : 'disabled'}>Enact selected law</button>
          ${canVeto ? '<button class="btn ghost" data-act="veto">Propose veto</button>' : ''}</div>
          ${g.vetoDenied ? hint('The President refused your veto. You must enact one of these laws.') : canVeto ? hint('Veto is unlocked: if the President also agrees, both laws are thrown away. That counts as a failed election.') : hint('Only you and the President know which laws were in this hand.')}`;
      } else {
        body = `<span class="eyebrow">Legislative session</span><h2>Chancellor ${chanc} is choosing a law</h2>
          ${waiting(`${chanc} received 2 laws and will enact 1.`)}
          ${hint('If a Usurper law comes out, ask both of them what they saw. Do their stories match?')}`;
      }
      break;
    }
    case 'veto': {
      if (isPres) {
        yours = true;
        body = `<span class="eyebrow">Veto proposed</span><h2>Chancellor ${chanc} wants to veto</h2>
          <p>The hand is:</p><div class="hand">${(g.hand || []).map((c) => lawCard(c, null)).join('')}</div>
          <div class="mini-actions"><button class="btn" data-act="vetoYes">Agree to veto</button><button class="btn ghost" data-act="vetoNo">Refuse</button></div>
          ${hint('If you agree, both laws are discarded and the Election Tracker moves forward. If you refuse, the Chancellor must enact one.')}`;
      } else {
        body = `<span class="eyebrow">Veto proposed</span><h2>${chanc} asked to veto</h2>${waiting(`President ${pres} decides whether to accept.`)}`;
      }
      break;
    }
    case 'power': {
      const P = POWER[g.power];
      if (isPres) {
        yours = true;
        if (g.power === 'peek') {
          body = `<span class="eyebrow">Power · ${P.name}</span><h2>The next 3 laws</h2><p>Only you can see this. They stay in this order on top of the deck.</p>
            <div class="peek">${(g.peek || []).map((c) => lawCard(c, null)).join('')}</div>
            <button class="btn" data-act="powerDone">Done</button>${hint('You can share this with the group, or keep it to yourself, or lie.')}`;
        } else if (g.power === 'investigate' && g.investigation) {
          const party = g.investigation.party;
          body = `<span class="eyebrow">Power · ${P.name}</span><h2>${esc(nameOf(g.investigation.targetId))} belongs to…</h2>
            <div class="inv ${party}">${party === 'L' ? I.shield : I.dagger}<b>${party === 'L' ? 'LOYALISTS' : 'USURPERS'}</b></div>
            <button class="btn" data-act="powerDone">Done</button>${hint('Only you saw this. You may reveal it truthfully, or lie. (The Tyrant shows as Usurper.)')}`;
        } else {
          const targets = g.players.filter((p) => p.alive && p.id !== me && !(g.power === 'investigate' && p.investigated)).map((p) => p.id);
          const dis = {}, lab = {};
          if (g.power === 'investigate') g.players.filter((p) => p.alive && p.id !== me && p.investigated).forEach((p) => { dis[p.id] = true; lab[p.id] = 'already checked'; });
          const verb = { investigate: 'Investigate', special: 'Make President', execute: 'Execute' }[g.power];
          body = `<span class="eyebrow">Presidential power</span><h2>${P.name}</h2><p>${P.desc}</p>
            ${choiceGrid(targets, dis, lab)}
            <div class="mini-actions"><button class="btn ${g.power === 'execute' ? 'red' : ''}" data-act="power" ${ui.sel ? '' : 'disabled'}>${verb}</button></div>
            ${hint(g.power === 'execute' ? 'You must execute someone. Discuss with the group first. If you hit the Tyrant, Loyalists win instantly.' : g.power === 'special' ? 'After that player\'s turn as President, the order goes back to normal (continuing after you).' : 'Each player can be investigated only once per game.')}`;
        }
      } else {
        body = `<span class="eyebrow">Presidential power</span><h2>${pres} uses ${P.name}</h2>${waiting(P.desc)}
          ${hint('Powers come from Usurper laws. Even Loyalists get them, so use them wisely.')}`;
      }
      break;
    }
  }
  if (dead) body = `<p style="color:var(--red-2);font-weight:600;margin:0 0 10px">You were executed. You can watch, but don't vote, hint or reveal your role.</p>` + body;
  return { body, yours };
}

function seatsHTML(g) {
  const lv = g.lastVote;
  const showVotes = lv && lv.votes && g.phase !== 'vote';
  return `<div class="seats">${g.players.map((p) => {
    const role = g.roles[p.id];
    const isPres = p.id === g.presId, isChanc = p.id === g.chancId, isNom = g.phase === 'vote' && p.id === g.nomineeId;
    const conn = S.members.find((m) => m.id === p.id);
    const chips = [
      isPres ? '<span class="chip p">President</span>' : isChanc ? '<span class="chip c">Chancellor</span>' : isNom ? '<span class="chip n">Nominee</span>' : '',
      g.limited.includes(p.id) ? '<span class="chip t">Just served</span>' : '',
      role ? `<span class="chip r${role}">${role === 'T' ? 'Tyrant' : role === 'U' ? 'Usurper' : 'Loyalist'}</span>` : '',
      !p.alive ? '<span class="chip ex">Executed</span>' : conn && !conn.connected ? '<span class="chip">Offline</span>' : '',
    ].join('');
    const v = showVotes && p.id in lv.votes ? `<span class="vote ${lv.votes[p.id] ? 'y' : 'n'}">${lv.votes[p.id] ? 'Yes' : 'No'}</span>` : g.phase === 'vote' && p.voted ? '<span class="vote d">Voted</span>' : '';
    return `<button class="seat ${isPres ? 'pres' : ''} ${isChanc || isNom ? 'chanc' : ''} ${p.alive ? '' : 'dead'}" data-act="seat" data-v="${p.id}">
      ${avatar(p.name)}<span class="who"><span class="nm">${esc(p.name)}${p.id === S.you ? ' <i>you</i>' : ''}</span>${chips ? `<span class="chips">${chips}</span>` : ''}</span>${v}</button>`;
  }).join('')}</div>`;
}
function seatInfo(id) {
  const g = S.game, p = g && g.players.find((x) => x.id === id); if (!p) return;
  if (!p.alive) toast(`${p.name} was executed and can't vote or hold office.`);
  else if (g.limited.includes(id)) toast(`${p.name} was just in government, so they can't be Chancellor this round. They can still vote.`);
  else if (id === g.presId) toast(`${p.name} is President and picks the Chancellor.`);
  else if (id === g.chancId) toast(`${p.name} is Chancellor and enacts one of two laws.`);
  else if (g.phase === 'vote' && id === g.nomineeId) toast(`${p.name} is nominated for Chancellor. Vote Yes or No.`);
}

function gameHTML() {
  const g = S.game;
  const isHost = S.hostId === S.you;
  const myRole = g.roles[S.you];
  let top = `<div class="topbar"><div class="brand">IRON BALLOT</div>
    <div style="display:flex;gap:8px;align-items:center">
      <span class="code-chip">${S.code}</span>
      ${myRole && g.phase !== 'over' ? `<button class="role-btn" data-act="role">${I.card} Role</button>` : ''}
      <button class="role-btn" data-act="rules" aria-label="Rules" style="padding:8px">${I.help}</button>
    </div></div>`;

  let main = '';
  if (g.phase === 'over') {
    const w = g.winner || 'N';
    main = `<div class="victory ${w}">
      <div style="color:${w === 'L' ? 'var(--blue-2)' : w === 'U' ? 'var(--red-2)' : 'var(--gold)'}">${(w === 'L' ? I.shield : w === 'U' ? I.crown : I.laurel).replace('<svg', '<svg class="crest-ic"')}</div>
      <div class="eyebrow">Game over</div>
      <h1>${w === 'L' ? 'LOYALISTS WIN' : w === 'U' ? 'USURPERS WIN' : 'GAME ENDED'}</h1>
      <p class="muted" style="margin:0">${esc(g.winReason || '')}</p>
      ${myRole ? `<p style="margin:12px 0 0;font-weight:600">${g.winner && ((g.winner === 'L') === (myRole === 'L')) ? 'Your team won!' : g.winner ? 'Your team lost.' : ''}</p>` : ''}
    </div>
    ${isHost ? `<div class="row"><button class="btn" data-act="again">Play again</button><button class="btn ghost" data-act="lobby">Back to lobby</button></div>`
      : `<div class="card">${waiting(`Waiting for ${esc(nameOf(S.hostId))} (host) to start another round…`)}</div>`}`;
  }
  const act = g.phase === 'over' ? null : actionHTML(g);
  const actKey = [g.phase, g.presId, g.nomineeId, g.chancId, g.power, !!g.investigation, g.vetoDenied, g.myVote === null].join('|');
  if (ui.key !== actKey) { ui.key = actKey; ui.sel = null; }

  const boardsKey = `${g.libLaws}|${g.usLaws}|${g.tracker}|${g.deckCount}`;
  const seatsKey = JSON.stringify([g.players, g.presId, g.chancId, g.nomineeId, g.phase, g.lastVote, g.voters, S.members.map((m) => m.connected)]);
  return `${top}
    <div class="${sectionClass('boards', boardsKey)}">${boardsHTML(g)}</div>
    ${main}
    ${act ? `<div class="action ${act.yours ? 'yours' : ''} ${sectionClass('action', actKey)}">${act.body}</div>` : ''}
    <div class="section-h"><h3>Players</h3><span class="muted" style="font-size:12px">${g.players.filter((p) => p.alive).length} alive</span></div>
    <div class="${sectionClass('seats', seatsKey)}">${seatsHTML(g)}</div>
    <div class="section-h"><h3>History</h3></div>
    <ul class="log ${sectionClass('log', stamp(g))}">${g.log.slice().reverse().map((l) => `<li>${esc(l.text)}</li>`).join('')}</ul>
    ${isHost && g.phase !== 'over' ? `<details style="margin-top:18px"><summary class="muted" style="font-size:12px;color:var(--muted)">Host options</summary>
      <div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap">
        ${g.phase === 'vote' && g.players.some((p) => g.voters.includes(p.id) && !p.voted && !(S.members.find((m) => m.id === p.id) || {}).connected) ? '<button class="btn ghost sm" data-act="forceVotes">Count offline voters as No</button>' : ''}
        <button class="btn ghost sm" data-act="end">End game for everyone</button></div>
      <p class="muted" style="font-size:11px;margin:8px 0 0">If someone's phone dies they can reopen the link and rejoin their seat automatically.</p></details>` : ''}`;
}

function rulesHTML() {
  const rows = Object.keys(ROLE_TABLE).map((n) => { const [l, u] = ROLE_TABLE[n]; return `<tr><td>${n}</td><td style="color:var(--blue-2)">${l}</td><td style="color:var(--red-2)">${u}</td><td style="color:#ffb36b">1</td></tr>`; }).join('');
  return `
  <div class="eyebrow">How to play</div><h2 class="brand" style="font-size:22px;margin:6px 0 4px">Iron Ballot</h2>
  <p>Players are secretly split into two teams. <b style="color:var(--blue-2)">Loyalists</b> are the majority but don't know who anyone is. <b style="color:var(--red-2)">Usurpers</b> know each other and secretly support a hidden leader, <b style="color:#ffb36b">the Tyrant</b>.</p>
  ${S ? `<p><b>This room:</b> ${optsText(S.game ? S.game.opts : S.opts)}</p>` : ''}
  <h4>How to win</h4>
  <ul>
    <li><b style="color:var(--blue-2)">Loyalists</b> win by enacting <b>5 Loyalist laws</b> or by <b>executing the Tyrant</b>.</li>
    <li><b style="color:var(--red-2)">Usurpers</b> win by enacting <b>6 Usurper laws</b> or by getting the <b>Tyrant elected Chancellor</b> after 3 Usurper laws are enacted.</li>
  </ul>
  <h4>Each round</h4>
  <ul>
    <li><b>1. Nominate.</b> The President nominates a Chancellor. Whoever was just in government can't be nominated: with more than 7 players alive that's the last elected President and Chancellor, otherwise only the last Chancellor.</li>
    <li><b>2. Vote.</b> Everyone alive votes Yes or No (the host can have the President and nominee sit out, or keep votes secret). More than half Yes = elected. Otherwise the presidency moves to the next player and the <b>Election Tracker</b> goes up. After 3 failed elections in a row, the top law is enacted automatically (no power, term limits reset).</li>
    <li><b>3. Legislate.</b> The President secretly draws 3 laws and discards 1. The Chancellor gets the other 2 and enacts 1. Nobody else sees the cards, so anyone can lie about them.</li>
    <li><b>4. Power.</b> Some Usurper laws give the President a one-time power (shown on the red board). Then the presidency moves to the next player.</li>
  </ul>
  <h4>Presidential powers</h4>
  <ul>${Object.values(POWER).map((p) => `<li><b>${p.name}:</b> ${p.desc}</li>`).join('')}
    <li><b>Veto:</b> after 5 Usurper laws, the Chancellor can propose throwing away both laws. If the President agrees, it counts as a failed election.</li></ul>
  <h4>The deck</h4>
  <p style="margin:0">17 laws: 6 Loyalist and 11 Usurper. So even honest players sometimes draw only Usurper laws. When fewer than 3 laws are left, the discard pile is shuffled back in.</p>
  <h4>Secrets</h4>
  <ul>
    <li>Usurpers always know who the other Usurpers and the Tyrant are.</li>
    <li>With 4–6 players the Tyrant also knows the Usurpers. With 7 or more, the Tyrant plays blind.</li>
    <li>Executed players can't vote, run for office or reveal anything.</li>
    <li>Talk, accuse, bluff! Just never show your phone's secret screens to anyone.</li>
  </ul>
  <h4>Teams by player count</h4>
  <table><tr><th>Players</th><th>Loyalists</th><th>Usurpers</th><th>Tyrant</th></tr>${rows}</table>
  <h4>Powers by player count</h4>
  <ul><li><b>4–6:</b> 3rd law: Peek · 4th &amp; 5th: Execution</li>
    <li><b>7–8:</b> 2nd: Investigate · 3rd: Special Election · 4th &amp; 5th: Execution</li>
    <li><b>9–16:</b> 1st &amp; 2nd: Investigate · 3rd: Special Election · 4th &amp; 5th: Execution</li></ul>`;
}

/* ---------------- input ---------------- */
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const act = el.dataset.act, v = el.dataset.v;
  const nameVal = () => { const n = ($('#name')?.value || '').trim(); if (!n) { toast('Enter your name first', true); $('#name')?.focus(); return null; } setName(n); return n; };
  switch (act) {
    case 'setup': if (nameVal()) { ui.setup = true; render(); scrollTo(0, 0); } break;
    case 'setup-back': ui.setup = false; render(); break;
    case 'opt': {
      const o = S ? S.opts : newOpts, val = !o[v];
      el.setAttribute('aria-checked', String(val)); vibrate(10);
      if (S) send({ t: 'options', opts: { [v]: val } }); else { newOpts[v] = val; render(); }
      break;
    }
    case 'create': { const n = savedName() || nameVal(); if (n && !busy) { busy = true; send({ t: 'create', name: n, opts: { ...newOpts } }); render(); } break; }
    case 'join': {
      const n = nameVal(); if (!n) break;
      const code = ($('#code')?.value || '').trim().toUpperCase();
      if (code.length !== 4) { toast('Enter the 4-letter room code', true); break; }
      if (busy) break; busy = true; pendingCode = code; send({ t: 'join', name: n, code }); render(); break;
    }
    case 'share': {
      const link = el.dataset.link;
      const text = `Join my Iron Ballot game! Code: ${S.code}`;
      if (navigator.share) navigator.share({ title: 'Iron Ballot', text, url: link }).catch(() => {});
      else navigator.clipboard?.writeText(`${text} ${link}`).then(() => toast('Invite link copied'), () => toast(link));
      break;
    }
    case 'rules': showRules(); break;
    case 'seat': seatInfo(v); break;
    case 'role': showRole(false); break;
    case 'flip': {
      const card = el.classList.contains('rolecard') ? el : el.closest('.rolecard');
      card.classList.add('flipped'); vibrate(30);
      setTimeout(() => { const a = $('#role-after'); if (a) a.style.visibility = 'visible'; }, 650);
      break;
    }
    case 'ov-close': closeOverlay(); break;
    case 'chat-open': openChat(true); break;
    case 'chat-close': openChat(false); break;
    case 'react-toggle': openReacts($('#reactBar').classList.contains('hidden')); break;
    case 'react': send({ t: 'react', emoji: v }); vibrate(12); openReacts(true); break;
    case 'emoji': { const inp = $('#chatInput'); if (!inp.disabled) { inp.value = (inp.value + v).slice(0, 240); } break; }
    case 'forceVotes': if (confirm('Count every offline player who has not voted as voting No?')) send({ t: 'forceVotes' }); break;
    case 'start': el.disabled = true; send({ t: 'start' }); setTimeout(() => { el.disabled = false; }, 1500); break;
    case 'again': el.disabled = true; send({ t: 'start' }); break;
    case 'lobby': send({ t: 'lobby' }); break;
    case 'leave': send({ t: 'leave' }); break;
    case 'end': if (confirm('End the game for everyone?')) send({ t: 'end' }); break;
    case 'kick': send({ t: 'kick', id: v }); break;
    case 'sel':
      ui.sel = v;
      document.querySelectorAll('.choice').forEach((c) => c.classList.toggle('sel', c.dataset.v === v));
      document.querySelectorAll('[data-act="nominate"],[data-act="power"]').forEach((b) => { b.disabled = false; });
      vibrate(10); break;
    case 'pick': {
      ui.sel = v;
      const isDiscard = S.game.phase === 'pres_discard';
      document.querySelectorAll('.law.pick').forEach((c) => { c.classList.toggle('sel', c.dataset.v === v); c.classList.toggle('discard', isDiscard && c.dataset.v === v); });
      document.querySelectorAll('[data-act="discard"],[data-act="enact"]').forEach((b) => { b.disabled = false; });
      vibrate(10); break;
    }
    case 'nominate': if (ui.sel) { el.disabled = true; send({ t: 'nominate', id: ui.sel }); } break;
    case 'vote': send({ t: 'vote', yes: v === '1' }); vibrate(25); break;
    case 'discard': if (ui.sel != null) { el.disabled = true; send({ t: 'discard', i: Number(ui.sel) }); } break;
    case 'enact': if (ui.sel != null) { el.disabled = true; send({ t: 'enact', i: Number(ui.sel) }); } break;
    case 'veto': el.disabled = true; send({ t: 'veto' }); break;
    case 'vetoYes': el.disabled = true; send({ t: 'vetoAnswer', accept: true }); break;
    case 'vetoNo': el.disabled = true; send({ t: 'vetoAnswer', accept: false }); break;
    case 'power': if (ui.sel) { el.disabled = true; send({ t: 'power', id: ui.sel }); } break;
    case 'powerDone': el.disabled = true; send({ t: 'power' }); break;
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && ui.screen === 'home' && !e.target.closest('#chatForm')) { const b = $('[data-act="join"]') && urlCode() ? $('[data-act="join"]') : null; (b || ($('#code')?.value ? $('[data-act="join"]') : $('[data-act="setup"]')))?.click(); }
});

render();
connect();

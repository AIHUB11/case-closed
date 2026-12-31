'use strict';
/* Case Closed client */
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const vibrate = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };

const ROLE_TABLE = { 4: [3, 0], 5: [3, 1], 6: [4, 1], 7: [4, 2], 8: [5, 2], 9: [5, 3], 10: [6, 3], 11: [7, 3], 12: [7, 4], 13: [8, 4], 14: [8, 5], 15: [9, 5], 16: [9, 6] };
const trackFor = (n) => (n <= 6 ? [null, null, 'peek', 'execute', 'execute'] : n <= 8 ? [null, 'investigate', 'special', 'execute', 'execute'] : ['investigate', 'investigate', 'special', 'execute', 'execute']);

/* ---------------- icons (original artwork) ---------------- */
const I = {
  crest: '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><circle cx="27" cy="27" r="17"/><path d="M40 40l15 15" stroke-width="6"/><path d="M19 33c0-9 3-14 8-14s8 5 8 12M24 35c1-3 1-6 1-9M30 36c1-3 1-6 0-9"/></svg>',
  shield: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M24 5l5 4 7-1 1 7 6 4-3 6 3 6-6 4-1 7-7-1-5 4-5-4-7 1-1-7-6-4 3-6-3-6 6-4 1-7 7 1z" fill="currentColor" fill-opacity=".18"/><circle cx="24" cy="24" r="6"/><path d="M28.500 28.500l5 5"/></svg>',
  dagger: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M13 27c0-11 2-17 6-17 2 0 3 2 5 2s3-2 5-2c4 0 6 6 6 17" fill="currentColor" fill-opacity=".2"/><path d="M4 29c5 5 35 5 40 0"/><path d="M13 24c6 2.500 16 2.500 22 0"/><path d="M15 39h6M27 39h6"/></svg>',
  crown: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><circle cx="24" cy="31" r="12"/><path d="M15 12h18l-3 8H18z" fill="currentColor" fill-opacity=".3"/><path d="M15 12l3-5h12l3 5"/></svg>',
  eye: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M6 14h14l4 5h18v20H6z" fill="currentColor" fill-opacity=".15"/><path d="M15 29s3.500-5 9-5 9 5 9 5-3.500 5-9 5-9-5-9-5z"/><circle cx="24" cy="29" r="1.500" fill="currentColor"/></svg>',
  lens: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"><circle cx="21" cy="21" r="12"/><path d="M30 30l11 11"/></svg>',
  baton: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M10 17h22l-6-6M38 31H16l6 6"/></svg>',
  target: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><circle cx="13" cy="30" r="10"/><circle cx="35" cy="30" r="10"/><path d="M13 20c0-9 22-9 22 0"/><path d="M13 30h.01M35 30h.01" stroke-width="6"/></svg>',
  laurel: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M10 8h28v32H10z" fill="currentColor" fill-opacity=".12"/><path d="M17 25l5 5 10-12"/></svg>',
  print: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M12 33c-2-15 3-23 12-23s13 7 12 18M17 37c-2-13 0-20 7-20s8 8 6 21M23 40c1-6 0-11 1-15M35 34c0 2-1 4-1 5"/></svg>',
  forged: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M11 6h18l8 8v28H11z" fill="currentColor" fill-opacity=".15"/><path d="M29 6v8h8M18 21l12 12M30 21L18 33"/></svg>',
  help: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01"/></svg>',
  card: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M9 8h6M9 12h6" stroke-linecap="round"/></svg>',
  share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M16 6l-4-4-4 4M12 2v13"/></svg>',
  x: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  bulb: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/></svg>',
};
const POWER = {
  peek: { icon: I.eye, name: 'Sneak Peek', short: 'Sneak Peek', desc: 'The Chief secretly looks at the next 3 pieces of evidence.' },
  investigate: { icon: I.lens, name: 'Background Check', short: 'Background Check', desc: "The Chief secretly learns which side one player is on. (The Godfather shows up as Mafia.)" },
  special: { icon: I.baton, name: 'Pass the Badge', short: 'Pass the Badge', desc: 'The Chief picks who will be the next Chief.' },
  execute: { icon: I.target, name: 'Arrest', short: 'Arrest', desc: 'The Chief puts one player behind bars, out of the game. If it was the Godfather, the Detectives win.' },
};
const ROLE = {
  L: { name: 'Detective', team: 'Detectives', icon: I.shield, cls: 'L',
    goal: 'Crack the case: file 5 pieces of real evidence, or arrest the Godfather. You don\'t know who anyone is, so watch the votes and compare stories.' },
  U: { name: 'Mafia', team: 'The Mafia', icon: I.dagger, cls: 'U',
    goal: 'Ruin the case: file 6 pieces of planted evidence, or get the Godfather voted in as Partner once 3 are filed. Blend in and keep suspicion off the Godfather.' },
  T: { name: 'Godfather', team: 'The Mafia', icon: I.crown, cls: 'T',
    goal: 'You run the Mafia, so play the honest detective. If you\'re voted in as Partner after 3 pieces of planted evidence are filed, your side wins on the spot. If you\'re arrested, it\'s over.' },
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
      if (ng.phase === 'power' && pg.phase !== 'power' && ng.presId !== S.you) toast(`Chief ${nameOf(ng.presId)} can use: ${POWER[ng.power].name}`);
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
    team = `<div class="team-list">${others.map(([id, r]) => `<span class="${r}">${esc(nameOf(id))} · ${r === 'T' ? 'Godfather' : 'Mafia'}</span>`).join('')}</div>`;
  } else if (myRole === 'T' && !g.tyrantKnowsTeam) {
    team = `<div class="team-list"><span>Your Mafia know who you are, but you don't know them</span></div>`;
  } else if (myRole === 'U' && !others.length) {
    team = '';
  }
  const solo = myRole === 'T' && g.players.length === 4 ? '<div class="team-list"><span class="T">With 4 players, you are the only Mafia member</span></div>' : '';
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
    <div class="verdict ${lv.passed ? 'pass' : 'fail'}" style="animation-delay:${0.3 + cards.length * 0.09}s">${lv.passed ? 'APPROVED' : 'REJECTED'}</div>
    <p style="margin-top:14px">${lv.yes} Yes · ${lv.no} No${lv.votes ? '' : ' (secret ballot)'}. ${lv.passed ? `${esc(nameOf(lv.presId))} and ${esc(nameOf(lv.nomineeId))} are now on the case.` : 'More than half had to say Yes. That counts as a failed vote.'}</p>
    <button class="btn" data-act="ov-close">Continue</button>`, { auto: 9000, onShow: () => vibrate(40) });
}
function showLaw(type, chaos) {
  const L = type === 'L';
  queueOverlay(`
    ${chaos ? '<div class="eyebrow" style="color:var(--red-2)">Three failed votes in a row</div>' : '<div class="eyebrow">New evidence on file</div>'}
    <div style="height:18px"></div>
    <div style="position:relative"><div class="burst ${type}"></div>
    <div class="biglaw ${type}">${L ? I.print : I.forged}<b>${L ? 'REAL' : 'PLANTED'}</b><small>Evidence</small></div></div>
    <h2>${L ? 'Real evidence filed' : 'Planted evidence filed'}</h2>
    <p>${chaos ? 'Nobody could agree on a team, so the next piece of evidence was filed by itself. No power this time, and anyone can be Partner next round.' : L ? 'The Detectives are closing in.' : 'The Mafia is muddying the case.'}</p>
    <button class="btn" data-act="ov-close">Continue</button>`, { auto: 7000, onShow: () => vibrate(L ? 50 : [60, 40, 60]) });
}
function showExecution(p) {
  queueOverlay(`
    <div class="eyebrow" style="color:var(--red-2)">Arrest</div>
    <div style="width:120px;height:120px;margin:20px auto 0;color:var(--red);animation:bigflip 1s var(--spring) both">${I.target}</div>
    <h2>${esc(p.name)} was arrested</h2>
    <p>${S.game.phase === 'over' ? 'Now we find out who they really were…' : 'They weren\'t the Godfather. Which side they were on stays secret, and they\'re out: no voting, no hints, no jobs.'}</p>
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
  inp.disabled = muted; inp.placeholder = muted ? 'No talking from behind bars…' : 'Say something…';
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
  return `<div class="law ${type} ${extra}" ${i != null ? `data-act="pick" data-v="${i}"` : ''}><div class="face">${L ? I.print : I.forged}<b>${L ? 'REAL' : 'PLANTED'}</b><small>Evidence</small></div></div>`;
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
  { key: 'govVotes', title: 'Chief & Partner can vote', on: 'Everyone votes, including the pair being voted on.', off: 'The Chief and their pick sit out their own vote.' },
  { key: 'showVotes', title: 'Show who voted what', on: 'Names are shown next to every Yes and No.', off: 'Secret ballot: only the totals are shown.' },
];
const newOpts = { govVotes: true, showVotes: true };
const optsText = (o) => OPTIONS.map((x) => (o[x.key] ? x.on : x.off)).join(' ');
function optionsHTML(o, editable) {
  return `<div class="opts">${OPTIONS.map((x) => `<button class="opt" role="switch" aria-checked="${o[x.key]}" data-act="opt" data-v="${x.key}" ${editable ? '' : 'disabled'}>
    <span><b>${esc(x.title)}</b><small>${o[x.key] ? x.on : x.off}</small></span>${editable ? '<i class="switch"></i>' : `<span class="chip">${o[x.key] ? 'On' : 'Off'}</span>`}</button>`).join('')}</div>`;
}
function setupHTML() {
  return `<div class="topbar"><div class="brand">CASE CLOSED</div><button class="role-btn" data-act="rules">${I.help} Rules</button></div>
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
      <div class="eyebrow">A game of clues &amp; double-crosses</div>
      <h1 class="brand" style="margin-top:8px">CASE CLOSED</h1>
      <p>The Detectives are building a case. The Mafia is planting evidence to protect their hidden Godfather. Who do you trust?</p>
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
      <div><b style="color:var(--blue-2)">${l}</b><small>Detectives</small></div>
      <div><b style="color:var(--red-2)">${u}</b><small>Mafia</small></div>
      <div><b style="color:#ffb36b">1</b><small>Godfather</small></div>
    </div>
    <p class="muted" style="font-size:12px;margin:10px 0 0">Chief powers in this game: ${tr.join(', ')}. The Godfather ${n <= 6 ? 'knows' : 'doesn\'t know'} who the Mafia are.</p>`;
}

function lobbyHTML() {
  const n = S.members.length;
  const isHost = S.hostId === S.you;
  const link = `${location.origin}${location.pathname}?room=${S.code}`;
  return `
  <div class="topbar">
    <div class="brand">CASE CLOSED</div>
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
    return `<div class="slot ${i === g.libGoal - 1 ? 'win' : ''}">${filled ? `<div class="law-mini L ${fresh}">${I.print}</div>` : i === g.libGoal - 1 ? `<div class="pw">${I.laurel}</div>` : ''}</div>`;
  }).join('');
  const usSlots = Array.from({ length: g.usGoal }, (_, i) => {
    const filled = i < g.usLaws;
    const fresh = filled && i >= prevUs ? 'fresh' : '';
    const pw = g.track[i];
    const icon = i === g.usGoal - 1 ? I.laurel : pw ? POWER[pw].icon : '';
    return `<div class="slot ${i === g.usGoal - 1 ? 'win' : ''}" title="${pw ? POWER[pw].name : ''}">${filled ? `<div class="law-mini U ${fresh}">${I.forged}</div>` : icon ? `<div class="pw">${icon}</div>` : ''}</div>`;
  }).join('');
  ui.lastLib = g.libLaws; ui.lastUs = g.usLaws;
  const danger = g.usLaws >= 3;
  return `<div class="boards">
    <div class="board lib"><div class="board-h"><span>Real evidence</span><span>${g.libLaws} / ${g.libGoal}</span></div><div class="slots five">${libSlots}</div></div>
    <div class="board us"><div class="board-h"><span>Planted evidence</span><span>${g.usLaws} / ${g.usGoal}</span></div><div class="slots six">${usSlots}</div>
      <div style="font-size:11px;margin-top:8px;color:${danger ? 'var(--red-2)' : 'var(--muted)'}">
        ${danger ? '<b>Watch out:</b> if the Godfather is voted in as Partner now, the Mafia wins.' : 'Once 3 are filed, voting in the Godfather as Partner wins it for the Mafia.'}
        ${g.vetoUnlocked ? ' <b style="color:var(--gold-2)">Tossing evidence is unlocked.</b>' : ''}
      </div></div>
  </div>
  <div class="status-row">
    <div class="tracker" title="Failed votes in a row">Failed votes ${[0, 1, 2].map((i) => `<i class="${i < g.tracker ? 'on' : ''}"></i>`).join('')}</div>
    <div class="piles"><span class="pile">Pile <b>${g.deckCount}</b></span><span class="pile">Shredded <b>${g.discardCount}</b></span></div>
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
        body = `<span class="eyebrow">You are the Chief</span><h2>Pick your Partner</h2>
          <p>Choose who works this case with you. Then the table votes on the two of you.</p>
          ${choiceGrid(eligible, dis, lab)}
          <div class="mini-actions"><button class="btn" data-act="nominate" ${ui.sel ? '' : 'disabled'}>Pick Partner</button></div>
          ${hint(`${(g.limited || []).length ? '“Just served” players worked the last case, so they sit this one out. ' : ''}Pick someone others will trust, or someone you want to test.`)}`;
      } else {
        body = `<span class="eyebrow">New case</span><h2>${pres} is picking a Partner</h2>
          ${waiting('Who should it be? Make your case out loud!')}
          ${hint('The Chief picks a Partner, then the table votes Yes or No on the pair.')}`;
      }
      break;
    }
    case 'vote': {
      const votedCount = g.players.filter((p) => p.voted).length, voters = g.players.filter((p) => g.voters.includes(p.id)), aliveCount = voters.length;
      const prog = `<div class="vote-progress">${voters.map((p) => `<div title="${esc(p.name)}">${avatar(p.name, p.voted ? 'done' : '')}</div>`).join('')}</div>
        <p class="center muted" style="font-size:12px;margin:8px 0 0">${votedCount} of ${aliveCount} have voted</p>`;
      if (dead) { body = `<span class="eyebrow">Team vote</span><h2>Voting on ${pres} &amp; ${nom}</h2>${prog}`; break; }
      if (!g.voters.includes(me)) {
        body = `<span class="eyebrow">Team vote</span><h2>Voting on ${pres} &amp; ${nom}</h2>
          <p>This vote is about you, so you sit it out.</p>${prog}${hint('In this room the Chief and their pick don\'t vote. More than half of the others must say Yes.')}`;
        break;
      }
      yours = g.myVote === null;
      body = `<span class="eyebrow">Team vote</span><h2>Chief ${pres} &amp; Partner ${nom}?</h2>
        <p>Do you trust these two with the case? ${g.opts.showVotes ? 'Everyone will see how you voted once all votes are in.' : 'Secret ballot: only the totals are shown, never who voted what.'}</p>
        <div class="votes">
          <button class="ballot yes ${g.myVote === true ? 'picked' : g.myVote === false ? 'dim' : ''}" data-act="vote" data-v="1">${I.shield.replace('<svg', '<svg style="color:#2f6b45"')}YES</button>
          <button class="ballot no ${g.myVote === false ? 'picked' : g.myVote === true ? 'dim' : ''}" data-act="vote" data-v="0">${I.x.replace('width="16" height="16"', 'width="46" height="46"')}NO</button>
        </div>${prog}
        ${hint(g.usLaws >= 3 ? `<b style="color:var(--red-2)">Careful:</b> at least 3 pieces of planted evidence are filed. If ${nom} is the Godfather, a Yes result hands the Mafia the win.` : `More than half ${g.opts.govVotes ? '' : 'of the voters '}must vote Yes. If the vote fails, the badge moves to the next player. After three failed votes in a row, the next piece of evidence is filed by itself.`)}
        ${g.myVote !== null ? '<p class="center muted" style="font-size:12px;margin:10px 0 0">You can change your vote until the last person votes.</p>' : ''}`;
      break;
    }
    case 'pres_discard': {
      if (isPres) {
        yours = true;
        body = `<span class="eyebrow">Evidence room · secret</span><h2>Shred one piece</h2>
          <p>You pulled 3 pieces of evidence. Tap one to shred. Partner ${chanc} gets the other 2.</p>
          <div class="hand">${(g.hand || []).map((c, i) => lawCard(c, i, `pick ${ui.sel === String(i) ? 'sel discard' : ''}`)).join('')}</div>
          <div class="mini-actions"><button class="btn red" data-act="discard" ${ui.sel != null ? '' : 'disabled'}>Shred it</button></div>
          ${hint('Only you know what you pulled. Tell the table the truth later, or don\'t.')}`;
      } else {
        body = `<span class="eyebrow">Evidence room</span><h2>Chief ${pres} is in the evidence room</h2>
          ${waiting(`${pres} pulled 3 pieces and is secretly shredding 1.`)}
          ${hint('Remember what they say they pulled. The pile starts with 6 real and 11 planted pieces.')}`;
      }
      break;
    }
    case 'chanc_enact': {
      if (isChanc) {
        yours = true;
        const canVeto = g.vetoUnlocked && !g.vetoDenied;
        body = `<span class="eyebrow">Evidence room · secret</span><h2>File one piece</h2>
          <p>Chief ${pres} handed you these 2. Tap the one to file. The other gets shredded.</p>
          <div class="hand">${(g.hand || []).map((c, i) => lawCard(c, i, `pick ${ui.sel === String(i) ? 'sel' : ''}`)).join('')}</div>
          <div class="mini-actions"><button class="btn" data-act="enact" ${ui.sel != null ? '' : 'disabled'}>File it</button>
          ${canVeto ? '<button class="btn ghost" data-act="veto">Toss both</button>' : ''}</div>
          ${g.vetoDenied ? hint('The Chief said no to tossing them, so you have to file one.') : canVeto ? hint('You can ask to toss both. If the Chief agrees, nothing is filed and it counts as a failed vote.') : hint('Only you and the Chief know what was in this hand.')}`;
      } else {
        body = `<span class="eyebrow">Evidence room</span><h2>Partner ${chanc} is choosing what to file</h2>
          ${waiting(`${chanc} was handed 2 pieces and will file 1.`)}
          ${hint('If planted evidence gets filed, question them both. Do their stories line up?')}`;
      }
      break;
    }
    case 'veto': {
      if (isPres) {
        yours = true;
        body = `<span class="eyebrow">Toss the evidence?</span><h2>Partner ${chanc} wants to toss both</h2>
          <p>These are the two pieces:</p><div class="hand">${(g.hand || []).map((c) => lawCard(c, null)).join('')}</div>
          <div class="mini-actions"><button class="btn" data-act="vetoYes">Toss both</button><button class="btn ghost" data-act="vetoNo">Refuse</button></div>
          ${hint('If you agree, nothing is filed and it counts as a failed vote. If you refuse, your Partner has to file one.')}`;
      } else {
        body = `<span class="eyebrow">Toss the evidence?</span><h2>${chanc} wants to toss both</h2>${waiting(`Chief ${pres} has the final say.`)}`;
      }
      break;
    }
    case 'power': {
      const P = POWER[g.power];
      if (isPres) {
        yours = true;
        if (g.power === 'peek') {
          body = `<span class="eyebrow">Power · ${P.name}</span><h2>Next in the pile</h2><p>For your eyes only. The next Chief will pull these 3.</p>
            <div class="peek">${(g.peek || []).map((c) => lawCard(c, null)).join('')}</div>
            <button class="btn" data-act="powerDone">Done</button>${hint('Share it, sit on it, or bend the truth.')}`;
        } else if (g.power === 'investigate' && g.investigation) {
          const party = g.investigation.party;
          body = `<span class="eyebrow">Power · ${P.name}</span><h2>${esc(nameOf(g.investigation.targetId))} is with…</h2>
            <div class="inv ${party}">${party === 'L' ? I.shield : I.dagger}<b>${party === 'L' ? 'DETECTIVES' : 'MAFIA'}</b></div>
            <button class="btn" data-act="powerDone">Done</button>${hint('Only you saw this. What you tell the table is up to you. (The Godfather shows up as Mafia.)')}`;
        } else {
          const targets = g.players.filter((p) => p.alive && p.id !== me && !(g.power === 'investigate' && p.investigated)).map((p) => p.id);
          const dis = {}, lab = {};
          if (g.power === 'investigate') g.players.filter((p) => p.alive && p.id !== me && p.investigated).forEach((p) => { dis[p.id] = true; lab[p.id] = 'already checked'; });
          const verb = { investigate: 'Run the check', special: 'Hand over the badge', execute: 'Arrest' }[g.power];
          body = `<span class="eyebrow">Chief power</span><h2>${P.name}</h2><p>${P.desc}</p>
            ${choiceGrid(targets, dis, lab)}
            <div class="mini-actions"><button class="btn ${g.power === 'execute' ? 'red' : ''}" data-act="power" ${ui.sel ? '' : 'disabled'}>${verb}</button></div>
            ${hint(g.power === 'execute' ? 'You have to arrest someone, so hear the table out first. Catch the Godfather and the Detectives win.' : g.power === 'special' ? 'After their turn, the badge carries on from the player after you.' : 'Each player can only be checked once per game.')}`;
        }
      } else {
        body = `<span class="eyebrow">Chief power</span><h2>${pres} uses ${P.name}</h2>${waiting(P.desc)}
          ${hint('Some planted evidence gives the Chief a power, whichever side they\'re on.')}`;
      }
      break;
    }
  }
  if (dead) body = `<p style="color:var(--red-2);font-weight:600;margin:0 0 10px">You're behind bars. Watch all you like, but no voting, hints or revealing your role.</p>` + body;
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
      isPres ? '<span class="chip p">Chief</span>' : isChanc ? '<span class="chip c">Partner</span>' : isNom ? '<span class="chip n">Picked</span>' : '',
      g.limited.includes(p.id) ? '<span class="chip t">Just served</span>' : '',
      role ? `<span class="chip r${role}">${role === 'T' ? 'Godfather' : role === 'U' ? 'Mafia' : 'Detective'}</span>` : '',
      !p.alive ? '<span class="chip ex">Arrested</span>' : conn && !conn.connected ? '<span class="chip">Offline</span>' : '',
    ].join('');
    const v = showVotes && p.id in lv.votes ? `<span class="vote ${lv.votes[p.id] ? 'y' : 'n'}">${lv.votes[p.id] ? 'Yes' : 'No'}</span>` : g.phase === 'vote' && p.voted ? '<span class="vote d">Voted</span>' : '';
    return `<button class="seat ${isPres ? 'pres' : ''} ${isChanc || isNom ? 'chanc' : ''} ${p.alive ? '' : 'dead'}" data-act="seat" data-v="${p.id}">
      ${avatar(p.name)}<span class="who"><span class="nm">${esc(p.name)}${p.id === S.you ? ' <i>you</i>' : ''}</span>${chips ? `<span class="chips">${chips}</span>` : ''}</span>${v}</button>`;
  }).join('')}</div>`;
}
function seatInfo(id) {
  const g = S.game, p = g && g.players.find((x) => x.id === id); if (!p) return;
  if (!p.alive) toast(`${p.name} is behind bars and out of the game.`);
  else if (g.limited.includes(id)) toast(`${p.name} just worked a case, so they can't be Partner this round. They can still vote.`);
  else if (id === g.presId) toast(`${p.name} is Chief and picks the Partner.`);
  else if (id === g.chancId) toast(`${p.name} is Partner and files one of two pieces of evidence.`);
  else if (g.phase === 'vote' && id === g.nomineeId) toast(`${p.name} was picked as Partner. Vote Yes or No.`);
}

function gameHTML() {
  const g = S.game;
  const isHost = S.hostId === S.you;
  const myRole = g.roles[S.you];
  let top = `<div class="topbar"><div class="brand">CASE CLOSED</div>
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
      <h1>${w === 'L' ? 'DETECTIVES WIN' : w === 'U' ? 'THE MAFIA WINS' : 'GAME ENDED'}</h1>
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
    <div class="section-h"><h3>Players</h3><span class="muted" style="font-size:12px">${g.players.filter((p) => p.alive).length} in play</span></div>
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
  <div class="eyebrow">How to play</div><h2 class="brand" style="font-size:22px;margin:6px 0 4px">Case Closed</h2>
  <p>Everyone gets a secret role. The <b style="color:var(--blue-2)">Detectives</b> outnumber the rest but don't know who is who. The <b style="color:var(--red-2)">Mafia</b> know each other, and protect a hidden boss, <b style="color:#ffb36b">the Godfather</b>.</p>
  ${S ? `<p><b>This room:</b> ${esc(optsText(S.game ? S.game.opts : S.opts))}</p>` : ''}
  <h4>How to win</h4>
  <ul>
    <li><b style="color:var(--blue-2)">Detectives:</b> file <b>5 pieces of real evidence</b>, or <b>arrest the Godfather</b>.</li>
    <li><b style="color:var(--red-2)">Mafia:</b> file <b>6 pieces of planted evidence</b>, or get the <b>Godfather voted in as Partner</b> once 3 are filed.</li>
  </ul>
  <h4>Each round</h4>
  <ul>
    <li><b>1. Pick.</b> The Chief picks a Partner. Players who “just served” can't be picked: with more than 7 players still in, that's the last Chief and Partner to be voted in. With 7 or fewer, it's only the last Partner.</li>
    <li><b>2. Vote.</b> The table votes Yes or No on the pair, and more than half must say Yes. The host can choose whether the pair vote too, and whether votes are secret. If the vote fails, the badge moves on. After 3 fails in a row, the next piece of evidence is filed by itself, with no power, and nobody counts as “just served”.</li>
    <li><b>3. File.</b> The Chief pulls 3 pieces of evidence and shreds 1. The Partner gets the other 2 and files 1. Nobody else sees them, so either could be lying.</li>
    <li><b>4. Power.</b> Some planted evidence gives the Chief a power, marked on the red board. Then the badge moves to the next player.</li>
  </ul>
  <h4>Chief powers</h4>
  <ul>${Object.values(POWER).map((p) => `<li><b>${p.name}:</b> ${p.desc}</li>`).join('')}
    <li><b>Toss both:</b> once 5 pieces of planted evidence are filed, the Partner can ask to toss both pieces. If the Chief agrees, it counts as a failed vote.</li></ul>
  <h4>The evidence pile</h4>
  <p style="margin:0">There are 17 pieces: 6 real and 11 planted. An honest Chief can easily pull 3 planted ones, so bad luck isn't proof. When fewer than 3 are left, the shredded pieces are mixed back in.</p>
  <h4>Who knows what</h4>
  <ul>
    <li>The Mafia know each other and the Godfather.</li>
    <li>With 4–6 players the Godfather knows the Mafia too. With 7 or more, they have to work it out.</li>
    <li>Arrested players are out and can't talk about the game.</li>
    <li>Accuse, bluff and argue all you want. Just never show anyone your screen.</li>
  </ul>
  <h4>Teams by player count</h4>
  <table><tr><th>Players</th><th>Detectives</th><th>Mafia</th><th>Godfather</th></tr>${rows}</table>
  <h4>Powers by player count</h4>
  <p style="margin:0">Counted by pieces of planted evidence filed.</p>
  <ul><li><b>4–6:</b> 3rd Sneak Peek · 4th &amp; 5th Arrest</li>
    <li><b>7–8:</b> 2nd Background Check · 3rd Pass the Badge · 4th &amp; 5th Arrest</li>
    <li><b>9–16:</b> 1st &amp; 2nd Background Check · 3rd Pass the Badge · 4th &amp; 5th Arrest</li></ul>`;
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
      const text = `Join my Case Closed game! Code: ${S.code}`;
      if (navigator.share) navigator.share({ title: 'Case Closed', text, url: link }).catch(() => {});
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

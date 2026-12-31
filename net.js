/* Iron Ballot networking: no game server. Phones sync through free public MQTT relays.
 * One phone at a time is the "leader": it applies actions and publishes an encrypted snapshot of the room.
 * Every phone keeps the latest snapshot, so if the leader disappears another phone takes over. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./game'));
  else root.IBNet = factory(root.IBGame);
})(typeof self !== 'undefined' ? self : this, function (G) {
  'use strict';
  const { Game, GameError, MIN_PLAYERS, MAX_PLAYERS } = G;
  const C = globalThis.crypto;
  const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I/O
  const EMOJIS = ['👍', '👎', '😂', '😮', '😡', '🤔', '🙏', '👀', '🔥', '💀', '🤥', '❤️'];
  const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
  const TIMING = { tick: 500, hb: 2000, lost: 6500, rank: 700, ping: 4000, offline: 13000, resend: 1500, giveUp: 20000, find: 12000, probe: 1500, hostGame: 45000, hostLobby: 180000, wake: 5000, maxAge: 6 * 3600e3 };

  const hex = (n) => Array.from(C.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, '0')).join('');
  const randomCode = () => { // rejection sampling keeps letters uniform
    let s = '';
    while (s.length < 4) { const b = C.getRandomValues(new Uint8Array(1))[0]; if (b < 240) s += CODE_CHARS[b % 24]; }
    return s;
  };
  const clean = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
  const cleanOpts = (o) => ({ govVotes: !o || o.govVotes !== false, showVotes: !o || o.showVotes !== false });
  const enc = new TextEncoder(), dec = new TextDecoder();

  // Snapshots are ordered by epoch (leadership term), then leader id (tie-break), then revision.
  function cmp(a, b) { return a.epoch - b.epoch || (a.leader < b.leader ? -1 : a.leader > b.leader ? 1 : 0) || a.rev - b.rev; }
  const sameTerm = (a, b) => a.epoch === b.epoch && a.leader === b.leader;

  function reviveGame(d) { return d ? Object.assign(Object.create(Game.prototype), d, { rnd: Math.random }) : null; }

  function createNet(opts) {
    const T = { ...TIMING, ...opts.timing };
    const brokers = opts.brokers || BROKERS;
    const visible = opts.visible || (() => true);
    const store = opts.store || { get: () => null, set: () => {} };
    const cid = hex(8);
    const emit = opts.onMsg;
    let R = null; // the room this phone is in (or trying to enter)
    let lastTick = Date.now();

    /* ---------- transport ---------- */
    async function openRoom(code, token) {
      closeRoom();
      const r = { code, token, links: [], snap: null, leading: false, lastHb: Date.now(), bye: false, pending: new Map(), confirmed: new Map(), seen: new Set(), recvQ: Promise.resolve(), sendQ: Promise.resolve(),
        opened: Date.now(), onlineSince: 0, offlineSince: Date.now(), lastSeen: {}, mem: {}, joinedOnce: false, claim: 0, replaced: false, lastPing: 0, sentHb: 0, chatN: null, heard: false };
      R = r;
      const bits = new Uint8Array(await C.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('iron-ballot-v1'), iterations: 60000 },
        await C.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveBits']), 512));
      r.key = await C.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']);
      r.topic = 'ironballot1/' + Array.from(bits.slice(32, 48), (b) => b.toString(16).padStart(2, '0')).join('');
      if (R !== r) return null;
      dial(r);
      return r;
    }
    function dial(r) {
      r.links.forEach((l) => { l.dead = true; try { l.end(true); } catch (e) {} });
      r.links = brokers.map((url) => {
        const l = opts.mqtt.connect(url, { clientId: 'ib_' + hex(8), keepalive: 20, reconnectPeriod: 2000, connectTimeout: 8000, clean: true, queueQoSZero: false });
        l.on('connect', () => { if (l.dead) return; l.subscribe(r.topic + '/#', { qos: 0 }, () => { l.ready = true; status(r); r.lastPing = 0; if (r.leading) publishSnap(r); }); });
        l.on('message', (topic, payload) => { if (!l.dead) receive(r, payload); });
        l.on('close', () => { l.ready = false; if (!l.dead) status(r); });
        l.on('error', () => {});
        return l;
      });
      status(r);
    }
    const online = (r) => r.links.some((l) => l.ready);
    function status(r) {
      if (R !== r) return;
      const on = online(r);
      if (on && !r.onlineSince) { r.onlineSince = Date.now(); r.offlineSince = 0; if (!r.leading) r.lastHb = Math.max(r.lastHb, Date.now() - T.lost + T.probe * 2); }
      if (!on && !r.offlineSince) { r.offlineSince = Date.now(); r.onlineSince = 0; }
      opts.onStatus && opts.onStatus(on);
    }
    function closeRoom() {
      const r = R; R = null; if (!r) return;
      // let the last queued messages leave before hanging up
      const hang = () => r.links.forEach((l) => { l.dead = true; try { l.end(); } catch (e) {} });
      r.sendQ.then(() => setTimeout(hang, 300));
      opts.onStatus && opts.onStatus(true);
    }
    function publish(r, sub, obj, retain) {
      const text = JSON.stringify({ ...obj, from: cid, eid: hex(6) });
      r.sendQ = r.sendQ.then(async () => {
        const iv = C.getRandomValues(new Uint8Array(12));
        const ct = new Uint8Array(await C.subtle.encrypt({ name: 'AES-GCM', iv }, r.key, enc.encode(text)));
        const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12);
        const body = typeof Buffer !== 'undefined' ? Buffer.from(out) : out;
        r.links.forEach((l) => { if (l.ready) l.publish(r.topic + '/' + sub, opts.mqttBuffer ? opts.mqttBuffer(body) : body, { qos: retain ? 1 : 0, retain: !!retain }); });
      }).catch((e) => console.error(e));
    }
    function receive(r, payload) {
      if (!payload || payload.length < 29) return;
      const data = new Uint8Array(payload); // copy: libraries may reuse the buffer
      r.recvQ = r.recvQ.then(async () => {
        if (R !== r) return;
        let m;
        try { m = JSON.parse(dec.decode(await C.subtle.decrypt({ name: 'AES-GCM', iv: data.slice(0, 12) }, r.key, data.slice(12)))); } catch (e) { return; }
        if (R !== r || m.from === cid || r.seen.has(m.eid)) return; // the same message arrives once per relay
        r.seen.add(m.eid); if (r.seen.size > 600) r.seen.delete(r.seen.values().next().value);
        onNet(r, m);
      }).catch((e) => console.error(e));
    }

    /* ---------- protocol ---------- */
    function onNet(r, m) {
      switch (m.k) {
        case 'snap': return onSnap(r, m.snap);
        case 'hb': {
          r.heard = true;
          if (r.snap) {
            const c = m.epoch - r.snap.epoch || (m.leader < r.snap.leader ? -1 : m.leader > r.snap.leader ? 1 : 0);
            if (c < 0) { if (r.leading) beat(r); return; }
            if (c === 0 && r.leading) return;
            if (m.bye) { // take over at once, but only from the leaver's final snapshot (it may still be on its way)
              if (c === 0) { r.bye = m.rev <= r.snap.rev; r.byeRev = m.rev; r.lastHb = Date.now(); }
              return;
            }
            r.bye = false; r.byeRev = null; r.lastHb = Date.now();
            if (c > 0 || m.rev > r.snap.rev) publish(r, 'm', { k: 'need' });
          } else if (!m.bye) { r.lastHb = Date.now(); publish(r, 'm', { k: 'need' }); }
          return;
        }
        case 'need': if (r.leading) publishSnap(r); return;
        case 'ping': if (r.leading) touch(r, m.id, m.from); return;
        case 'act': if (r.leading) lead(r, m.from, m.mid, m.msg); return;
        case 'ack': if (m.to === cid) { acked(r, m.mid, m.err, m.at); replay(r); } return;
        case 'react': return emit({ t: 'react', id: m.id, name: m.name, emoji: m.emoji });
      }
    }
    function onSnap(r, s) {
      r.heard = true;
      if (!s || Date.now() - s.at > T.maxAge) return;
      if (r.snap && cmp(s, r.snap) <= 0) { if (r.leading && !sameTerm(s, r.snap)) publishSnap(r); return; }
      if (!r.snap || !sameTerm(s, r.snap)) { r.leading = false; r.bye = false; r.byeRev = null; if (r.snap) r.lastHb = Date.now(); }
      r.snap = s;
      if (r.byeRev != null && s.rev >= r.byeRev) r.bye = true;
      show(r);
      if (R === r) replay(r);
    }
    // If two phones briefly led at once, actions confirmed by the one that stepped down are missing here: send them again.
    function replay(r) {
      if (!r.snap) return;
      for (const [mid, c] of r.confirmed) {
        if (Date.now() - c.at > 20000) { r.confirmed.delete(mid); continue; }
        if (r.snap.done.includes(mid) || sameTerm(c, r.snap) || cmp(r.snap, c) < 0) continue;
        r.confirmed.delete(mid);
        r.pending.set(mid, { msg: c.msg, first: Date.now(), last: Date.now(), quiet: true });
        if (r.leading) lead(r, cid, mid, c.msg); else publish(r, 'm', { k: 'act', mid, msg: c.msg });
      }
    }
    const memberOf = (r) => r.snap && r.snap.members.find((x) => x.token === r.token);

    // Turn the shared snapshot into this phone's own view.
    function show(r) {
      const s = r.snap, me = memberOf(r);
      if (!me) {
        if (r.joinedOnce && !s.gone.includes(r.myId)) { // not removed on purpose: our join was lost in a leader overlap
          if (![...r.pending.values()].some((p) => p.msg.t === 'join')) act(r, { t: 'join', name: r.myName, token: r.token });
          return;
        }
        if (r.joinedOnce) { resign(r); closeRoom(); store.set(null); emit({ t: r.leaving ? 'left' : 'kicked' }); }
        else if (r.resuming) { closeRoom(); store.set(null); emit({ t: 'resume_failed' }); }
        return;
      }
      if (me.cid !== cid) {
        const theirs = me.claim || 0;
        // Only a newer claim means the seat was really opened elsewhere; an older one is just a stale copy.
        if (r.joinedOnce && theirs > r.claim) {
          if (r.leading) resign(r);
          r.replaced = true; closeRoom(); emit({ t: 'replaced' }); return;
        }
        if (theirs >= r.claim) r.claim = theirs + 1;
        if (![...r.pending.values()].some((p) => p.msg.t === 'resume' && p.msg.claim === r.claim)) act(r, { t: 'resume', token: r.token, claim: r.claim });
        return;
      }
      r.claim = me.claim || 0;
      r.myId = me.id; r.myName = me.name;
      if (!r.joinedOnce) { r.joinedOnce = true; emit({ t: 'joined', code: r.code, token: r.token, id: me.id }); }
      store.set(s);
      if (r.chatN === null) { r.chatN = s.chatN; emit({ t: 'chat_history', list: s.chat }); }
      else { const fresh = s.chat.filter((c) => c.n > r.chatN); r.chatN = s.chatN; fresh.forEach((c) => emit({ t: 'chat', msg: c })); }
      const g = reviveGame(s.game);
      emit({ t: 'state', code: r.code, you: me.id, hostId: s.hostId, opts: cleanOpts(s.opts), min: MIN_PLAYERS, max: MAX_PLAYERS,
        members: s.members.map((x) => ({ id: x.id, name: x.name, connected: x.on })), game: g ? JSON.parse(JSON.stringify(g.viewFor(me.id))) : null });
    }

    /* ---------- actions: sent until the leader confirms them ---------- */
    function act(r, msg) {
      const mid = hex(6), now = Date.now();
      r.pending.set(mid, { msg, first: now, last: now });
      if (r.leading && online(r)) lead(r, cid, mid, msg); else publish(r, 'm', { k: 'act', mid, msg });
    }
    function acked(r, mid, err, at) {
      const p = r.pending.get(mid); if (!p) return;
      r.pending.delete(mid);
      if (!err) {
        if (at && !['join', 'resume', 'leave'].includes(p.msg.t)) { r.confirmed.set(mid, { ...at, msg: p.msg, at: Date.now() }); if (r.confirmed.size > 20) r.confirmed.delete(r.confirmed.keys().next().value); }
        return;
      }
      if (p.quiet) return;
      if (p.msg.t === 'leave') r.leaving = false;
      if (p.msg.t === 'join' && r.joinedOnce) { closeRoom(); store.set(null); emit({ t: 'kicked' }); return; }
      if (p.msg.t === 'join' || p.msg.t === 'resume') { closeRoom(); if (p.msg.t === 'resume') { store.set(null); emit({ t: 'resume_failed' }); } }
      emit({ t: 'error', msg: err });
    }

    /* ---------- leader ---------- */
    function beat(r, bye) { r.sentHb = Date.now(); publish(r, 'm', { k: 'hb', epoch: r.snap.epoch, leader: r.snap.leader, rev: r.snap.rev, bye: !!bye }); }
    function publishSnap(r) { publish(r, 's', { k: 'snap', snap: r.snap }, true); }
    function commit(r) {
      const s = r.snap;
      r.snap = { ...s, rev: s.rev + 1, at: Date.now() };
      publishSnap(r);
      show(r);
    }
    function touch(r, id, from) {
      const m = r.snap.members.find((x) => x.id === id && x.cid === from); if (!m) return;
      r.lastSeen[id] = Date.now();
      if (!m.on) { m.on = true; delete m.offAt; fixHost(r); commit(r); }
    }
    function resign(r) { if (!r.leading) return; r.leading = false; r.bye = true; r.lastHb = Date.now(); beat(r, true); }
    function takeOver(r) {
      const now = Date.now(), s = JSON.parse(JSON.stringify(r.snap));
      r.leading = true; r.bye = false; r.lastSeen = {};
      s.members.forEach((m) => { r.lastSeen[m.id] = now; if (!m.on) m.offAt = now; });
      r.snap = { ...s, epoch: s.epoch + 1, leader: cid, rev: 0 };
      commit(r); beat(r);
    }
    // The room's creator is host; if they are away too long someone else can host until they return.
    function fixHost(r) {
      const s = r.snap, now = Date.now(), before = s.hostId;
      const owner = s.members.find((m) => m.id === s.ownerId);
      if (!owner && s.members[0]) s.ownerId = s.members[0].id;
      if (owner && owner.on) s.hostId = owner.id;
      else {
        const h = s.members.find((m) => m.id === s.hostId);
        const limit = s.game && s.game.phase !== 'over' ? T.hostGame : T.hostLobby;
        if (!h || (!h.on && now - (h.offAt || now) > limit)) { const n = s.members.find((m) => m.on) || s.members[0]; if (n) s.hostId = n.id; }
      }
      return s.hostId !== before;
    }
    function lead(r, from, mid, msg) {
      const s = r.snap;
      // `at` names the snapshot that contains the change, so the sender can tell if it later goes missing
      const reply = (err, saved) => {
        const at = saved && r.snap ? { epoch: r.snap.epoch, leader: r.snap.leader, rev: r.snap.rev } : null;
        if (from === cid) acked(r, mid, err, at); else publish(r, 'm', { k: 'ack', to: from, mid, err: err || null, at });
      };
      if (s.done.includes(mid)) return reply(null, true);
      let changed;
      // work on a copy so a rejected action can never leave the room half-changed
      const draft = JSON.parse(JSON.stringify(s));
      draft.game = reviveGame(draft.game);
      try { changed = apply(r, draft, from, msg || {}); }
      catch (e) { if (!(e instanceof GameError)) console.error(e); return reply(e instanceof GameError ? e.message : 'Something went wrong, try again'); }
      if (changed) {
        draft.done.push(mid); if (draft.done.length > 80) draft.done.shift();
        if (draft.game) delete draft.game.rnd;
        r.snap = draft; fixHost(r); commit(r);
      }
      reply(null, changed);
    }
    const deny = (m) => { throw new GameError(m); };
    function newMember(r, name, token, from) {
      const m = { id: hex(6), token, cid: from, name, on: true };
      r.lastSeen[m.id] = Date.now();
      return m;
    }
    function apply(r, s, from, msg) {
      const g = s.game, playing = g && g.phase !== 'over';
      if (msg.t === 'join') {
        const name = clean(msg.name, 16), again = s.members.find((x) => x.token === msg.token);
        if (again) { again.cid = from; return true; }
        if (!name) deny('Enter your name');
        if (typeof msg.token !== 'string' || msg.token.length < 16) deny('Could not join, reload the page');
        if (playing) deny('That game has already started');
        if (s.members.length >= MAX_PLAYERS) deny('That game is full (16 players)');
        if (s.members.some((x) => x.name.toLowerCase() === name.toLowerCase())) deny('Someone already has that name');
        s.members.push(newMember(r, name, msg.token, from));
        return true;
      }
      if (msg.t === 'resume') {
        const m = s.members.find((x) => x.token === msg.token) || deny('That seat no longer exists');
        if ((msg.claim || 0) < (m.claim || 0)) return false; // an old request arriving late
        m.claim = msg.claim || 0; m.cid = from; m.on = true; delete m.offAt; r.lastSeen[m.id] = Date.now();
        return true;
      }
      const me = s.members.find((x) => x.cid === from) || deny('Not in a game');
      const isHost = s.hostId === me.id;
      const p = playing && g.byId(me.id);
      const muted = !!(p && !p.alive);
      const mem = r.mem[me.id] || (r.mem[me.id] = { bucket: 5, at: Date.now(), react: 0 });
      switch (msg.t) {
        case 'chat': {
          const text = clean(msg.text, 240); if (!text) return false;
          if (muted) deny('Executed players cannot talk');
          const now = Date.now(); mem.bucket = Math.min(5, mem.bucket + (now - mem.at) / 1200); mem.at = now;
          if (mem.bucket < 1) deny('Slow down a little');
          mem.bucket--;
          s.chat.push({ n: ++s.chatN, id: me.id, name: me.name, text, at: now }); if (s.chat.length > 60) s.chat.shift();
          return true;
        }
        case 'react': {
          if (!EMOJIS.includes(msg.emoji)) return false;
          if (muted) deny('Executed players cannot react');
          if (Date.now() - mem.react < 400) return false;
          mem.react = Date.now();
          const ev = { k: 'react', id: me.id, name: me.name, emoji: msg.emoji };
          publish(r, 'm', ev); emit({ t: 'react', id: me.id, name: me.name, emoji: msg.emoji });
          return false;
        }
        case 'leave':
          if (playing && p) deny('You cannot leave during a game');
          s.gone.push(me.id); s.members = s.members.filter((x) => x !== me); return true;
        case 'kick': {
          if (!isHost) deny('Only the host can do that');
          if (playing) deny('Cannot remove players during a game');
          if (msg.id === me.id) return false;
          s.gone.push(msg.id); s.members = s.members.filter((x) => x.id !== msg.id); return true;
        }
        case 'start':
          if (!isHost) deny('Only the host can start');
          if (playing) return false;
          if (s.members.length < MIN_PLAYERS) deny(`Need ${MIN_PLAYERS}-${MAX_PLAYERS} players`);
          s.game = new Game(s.members.map((x) => ({ id: x.id, name: x.name })), Math.random, cleanOpts(s.opts)); return true;
        case 'options': if (!isHost) deny('Only the host can do that'); if (playing) deny('Options are locked during a game'); s.opts = cleanOpts({ ...s.opts, ...msg.opts }); return true;
        case 'lobby': if (!isHost) deny('Only the host can do that'); if (playing) return false; s.game = null; return true;
        case 'end': if (!isHost || !playing) return false; g.end(null, `${me.name} (host) ended the game.`); return true;
        case 'forceVotes': {
          if (!isHost || !playing || g.phase !== 'vote') return false;
          const missing = g.voters.filter((x) => !(x.id in g.votes) && !(s.members.find((m) => m.id === x.id) || {}).on);
          if (!missing.length) deny('Nobody offline is missing a vote');
          g.addLog(cleanOpts(g.opts).showVotes ? `Host counted ${missing.map((x) => x.name).join(', ')} (offline) as voting No.` : `Host counted ${missing.length} offline vote${missing.length > 1 ? 's' : ''} as No.`);
          missing.forEach((x) => g.vote(x.id, false)); return true;
        }
      }
      if (!g) deny('No game running');
      switch (msg.t) {
        case 'nominate': g.nominate(me.id, msg.id); break;
        case 'vote': g.vote(me.id, msg.yes); break;
        case 'discard': g.presDiscard(me.id, msg.i); break;
        case 'enact': g.chancEnact(me.id, msg.i); break;
        case 'veto': g.requestVeto(me.id); break;
        case 'vetoAnswer': g.answerVeto(me.id, msg.accept); break;
        case 'power': g.usePower(me.id, msg.id); break;
        default: deny('Unknown action');
      }
      return true;
    }

    /* ---------- clock ---------- */
    function tick() {
      const now = Date.now(), gap = now - lastTick; lastTick = now;
      const r = R; if (!r || !r.key) return;
      if (gap > T.wake) { // this phone was asleep: someone else may be leading now
        if (r.leading) { r.leading = false; }
        r.lastHb = now - T.lost + T.probe * 2; r.lastPing = 0;
        dial(r); return;
      }
      if (r.leading) {
        if (r.offlineSince && now - r.offlineSince > 3000) { r.leading = false; r.lastHb = now; return; }
        if (now - r.sentHb >= T.hb) beat(r);
        let changed = false;
        const mine = memberOf(r); if (mine) r.lastSeen[mine.id] = now;
        r.snap.members.forEach((m) => { if (m.on && now - (r.lastSeen[m.id] || 0) > T.offline) { m.on = false; m.offAt = now; changed = true; } });
        if (fixHost(r)) changed = true;
        if (changed) commit(r);
      } else if (r.snap && online(r) && visible() && !r.replaced) {
        const order = r.snap.members.filter((m) => m.on && m.cid !== r.snap.leader).map((m) => m.cid);
        let rank = order.indexOf(cid); if (rank < 0) rank = order.length + (parseInt(cid.slice(0, 2), 16) % 4);
        if (now - r.lastHb > (r.bye ? 0 : T.lost) + rank * T.rank) takeOver(r);
      }
      if (R !== r) return;
      const me = memberOf(r);
      if (me && me.cid === cid && !r.leading && now - r.lastPing > T.ping) { r.lastPing = now; publish(r, 'm', { k: 'ping', id: me.id }); }
      for (const [mid, p] of r.pending) {
        if (now - p.first > T.giveUp) {
          r.pending.delete(mid);
          if (p.msg.t === 'join') { closeRoom(); emit({ t: 'error', msg: 'Could not reach that game. Check the code and try again.' }); return; }
          if (p.msg.t === 'resume') { show(r); continue; }
          if (p.msg.t === 'leave') r.leaving = false;
          if (p.msg.t !== 'react' && !p.quiet) emit({ t: 'error', msg: 'No connection. Please try that again.' });
        } else if (p.msg.t !== 'react' && now - p.last > T.resend) {
          p.last = now;
          if (r.leading && online(r)) lead(r, cid, mid, p.msg); else publish(r, 'm', { k: 'act', mid, msg: p.msg });
          if (R !== r) return;
        }
      }
      if (!r.snap && !r.heard && r.onlineSince && now - r.onlineSince > T.find && !r.creating) {
        const resuming = r.resuming; closeRoom();
        if (resuming) { store.set(null); emit({ t: 'resume_failed' }); } else emit({ t: 'error', msg: 'No game with that code' });
      }
    }
    const timer = setInterval(tick, T.tick);

    /* ---------- public API ---------- */
    async function create(name, options) {
      name = clean(name, 16); if (!name) return emit({ t: 'error', msg: 'Enter your name' });
      for (let attempt = 0; attempt < 5; attempt++) {
        const r = await openRoom(randomCode(), hex(16)); if (!r) return;
        r.creating = true;
        const t0 = Date.now();
        while (R === r && !online(r) && Date.now() - t0 < 15000) await new Promise((z) => setTimeout(z, 50));
        if (R !== r) return;
        if (!online(r)) { closeRoom(); return emit({ t: 'error', msg: 'No connection. Check your internet and try again.' }); }
        await new Promise((z) => setTimeout(z, T.probe)); // is another group already using this code?
        if (R !== r) return;
        if (r.snap || r.heard) { closeRoom(); continue; }
        const m = newMember(r, name, r.token, cid);
        r.leading = true; r.creating = false;
        r.snap = { epoch: 1, leader: cid, rev: 0, at: Date.now(), hostId: m.id, ownerId: m.id, members: [m], opts: cleanOpts(options), game: null, chat: [], chatN: 0, done: [], gone: [] };
        commit(r); beat(r); return;
      }
      emit({ t: 'error', msg: 'Could not create a game, try again' });
    }
    async function join(name, code) {
      name = clean(name, 16); if (!name) return emit({ t: 'error', msg: 'Enter your name' });
      const token = hex(16);
      const r = await openRoom(String(code).toUpperCase(), token); if (!r) return;
      act(r, { t: 'join', name, token });
    }
    async function resume(sess) {
      const r = await openRoom(sess.code, sess.token); if (!r) return;
      r.resuming = true;
      const saved = store.get();
      if (saved && !r.snap && saved.members && saved.members.some((m) => m.token === sess.token) && Date.now() - saved.at < T.maxAge) { r.snap = saved; show(r); }
    }
    return {
      cid,
      send(msg) {
        if (msg.t === 'create') return create(msg.name, msg.opts);
        if (msg.t === 'join') return join(msg.name, msg.code);
        if (msg.t === 'resume') return resume(msg);
        if (!R || !R.snap) return emit({ t: 'error', msg: 'Still connecting…' });
        if (msg.t === 'leave') R.leaving = true;
        act(R, msg);
      },
      hide() { if (R) resign(R); },              // phone locked or app switched: hand over at once
      wake() { tick(); if (R && !online(R)) dial(R); },
      stop() { clearInterval(timer); const r = R; R = null; if (r) r.links.forEach((l) => { l.dead = true; l.end(true); }); }, // abrupt loss (tests)
      debug: () => R,
    };
  }
  return { createNet, BROKERS };
});

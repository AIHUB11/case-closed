// Multiplayer tests: bot phones sharing local relays, with no game server.
const assert = require('assert'), mqtt = require('mqtt'), broker = require('./broker'), { createNet } = require('../net');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const timing = { tick: 50, hb: 200, lost: 900, rank: 150, ping: 300, offline: 1200, resend: 250, giveUp: 6000, find: 1500, probe: 200, hostGame: 800, hostLobby: 800, wake: 4000 };
async function until(fn, what, ms = 15000) { const t = Date.now(); while (!fn()) { if (Date.now() - t > ms) throw new Error('timeout: ' + what); await sleep(10); } }
class Bot {
  constructor(name, urls, saved) {
    this.name = name; this.urls = urls; this.errors = []; this.chat = []; this.reacts = []; this.events = []; this.saved = saved || null;
    this.net = createNet({ mqtt, brokers: urls, timing, store: { get: () => this.saved, set: (v) => { this.saved = v && JSON.parse(JSON.stringify(v)); } }, onMsg: (m) => {
      this.events.push(m.t);
      if (m.t === 'state') this.state = m;
      if (m.t === 'joined') this.sess = { code: m.code, token: m.token }, this.id = m.id;
      if (m.t === 'error') this.errors.push(m.msg);
      if (m.t === 'chat') this.chat.push(m.msg);
      if (m.t === 'chat_history') this.history = m.list;
      if (m.t === 'react') this.reacts.push(m);
    } });
  }
  send(o) { return this.net.send(o); }
  get g() { return this.state && this.state.game; }
  get leading() { const r = this.net.debug(); return !!(r && r.leading); }
  reopen(saved = this.saved) { this.net.stop(); const b = new Bot(this.name, this.urls, saved); b.send({ t: 'resume', ...this.sess }); return b; }
}
const stop = (bots) => bots.forEach((b) => b.net.stop());
async function room(n, urls, opts) {
  const bots = Array.from({ length: n }, (_, i) => new Bot('P' + i, urls));
  bots[0].send({ t: 'create', name: 'P0', opts }); await until(() => bots[0].sess, 'create');
  for (const b of bots.slice(1)) b.send({ t: 'join', name: b.name, code: bots[0].sess.code.toLowerCase() });
  await until(() => bots.every((b) => b.state && b.state.members.length === n), 'all join'); return bots;
}
async function start(bots) { bots.find((b) => b.id === b.state.hostId).send({ t: 'start' }); await until(() => bots.every((b) => b.g && b.g.phase !== 'over'), 'start'); }
const pub = (b) => { const { phase, libLaws, usLaws, presId, chancId, nomineeId, tracker, deckCount, power, lastVote, winner } = b.g; return JSON.stringify([phase, libLaws, usLaws, presId, chancId, nomineeId, tracker, deckCount, power, lastVote, winner, b.g.players.map((p) => p.alive), b.g.log.length, b.g.log.at(-1)]); };
async function step(bots, votes = () => Math.random() < 0.7) {
  const synced = () => bots.every((b) => pub(b) === pub(bots[0]));
  await until(synced, 'phones in sync'); const g = bots[0].g, before = pub(bots[0]), looked = bots.some((b) => b.g.investigation), by = (id) => bots.find((b) => b.id === id), pres = by(g.presId);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  if (g.phase === 'nominate') pres.send({ t: 'nominate', id: pick(pres.g.eligible) });
  else if (g.phase === 'vote') bots.filter((b) => g.voters.includes(b.id)).forEach((b) => b.send({ t: 'vote', yes: votes() }));
  else if (g.phase === 'pres_discard') { assert.equal(pres.g.hand.length, 3); bots.filter((b) => b !== pres).forEach((b) => assert(!b.g.hand)); pres.send({ t: 'discard', i: 0 }); }
  else if (g.phase === 'chanc_enact') { const c = by(g.chancId); assert.equal(c.g.hand.length, 2); c.send(g.vetoUnlocked && !g.vetoDenied ? { t: 'veto' } : { t: 'enact', i: pick([0, 1]) }); }
  else if (g.phase === 'veto') pres.send({ t: 'vetoAnswer', accept: Math.random() < 0.5 });
  else if (g.phase === 'power') pres.send(g.power === 'peek' || pres.g.investigation ? { t: 'power' } : { t: 'power', id: pick(g.players.filter((p) => p.alive && p.id !== pres.id && !(g.power === 'investigate' && p.investigated))).id });
  await until(() => pub(bots[0]) !== before || (!looked && pres.g.investigation), 'progress from ' + g.phase);
}
async function play(bots) { let k = 0; while (bots[0].g.phase !== 'over') { assert(++k < 600); await step(bots); } await until(() => bots.every((b) => pub(b) === pub(bots[0])), 'final sync'); bots.forEach((b) => assert.deepEqual(b.errors, [])); }

const tests = {
  async 'full 16-player game: in sync, secrets hidden, roles revealed at end'(u) {
    const bots = await room(16, u); await start(bots);
    const roles = bots.map((b) => b.g.roles[b.id]); assert.deepEqual(['L', 'U', 'T'].map((r) => roles.filter((x) => x === r).length), [9, 6, 1]);
    bots.forEach((b) => assert.equal(Object.keys(b.g.roles).length, b.g.roles[b.id] === 'U' ? 7 : 1));
    await play(bots); assert.equal(Object.keys(bots[5].g.roles).length, 16); stop(bots);
  },
  async 'full 4-, 5- and 8-player games'(u) { await Promise.all([4, 5, 8].map(async (n) => { const b = await room(n, u); await start(b); await play(b); stop(b); })); },
  async 'leading phone dies mid-game: another takes over, it rejoins, game finishes'(u) {
    let bots = await room(6, u); await start(bots); await step(bots);
    for (let k = 0; k < 3 && bots[0].g.phase !== 'over'; k++) {
      await until(() => bots.filter((b) => b.leading).length === 1, 'one leader');
      const i = bots.findIndex((b) => b.leading), dead = bots[i], role = dead.g.roles[dead.id], rest = bots.filter((b) => b !== dead); dead.net.stop();
      await until(() => rest.some((b) => b.leading), 'takeover');
      const back = dead.reopen(); bots[i] = back; await until(() => back.g && back.id === dead.id, 'rejoin'); assert.equal(back.g.roles[back.id], role);
      await step(bots);
    }
    await play(bots); stop(bots);
  },
  async 'room options: set on create, host-only, locked in play, secret votes stay secret'(u) {
    const bots = await room(5, u, { govVotes: false, showVotes: false }); bots.forEach((b) => assert.deepEqual(b.state.opts, { govVotes: false, showVotes: false }));
    bots[1].send({ t: 'options', opts: { showVotes: true } }); await until(() => bots[1].errors.length === 1, 'guest refused');
    bots[0].send({ t: 'options', opts: { showVotes: true } }); await until(() => bots.every((b) => b.state.opts.showVotes && !b.state.opts.govVotes), 'changed');
    bots[0].send({ t: 'options', opts: { showVotes: false } }); await until(() => bots.every((b) => !b.state.opts.showVotes), 'changed back'); await start(bots);
    bots[0].send({ t: 'options', opts: { govVotes: true } }); await until(() => bots[0].errors.length === 1, 'locked'); bots.forEach((b) => { b.errors = []; });
    const pres = bots.find((b) => b.id === b.g.presId); pres.send({ t: 'nominate', id: pres.g.eligible[0] }); await until(() => bots.every((b) => b.g.phase === 'vote'), 'vote');
    assert.equal(pres.g.voters.length, 3); pres.send({ t: 'vote', yes: true }); await until(() => pres.errors.length === 1, 'president sits out'); pres.errors = [];
    const v = bots.filter((b) => pres.g.voters.includes(b.id)); v.forEach((b, i) => b.send({ t: 'vote', yes: i < 2 })); await until(() => bots.every((b) => b.g.lastVote), 'result');
    bots.forEach((b) => { const l = b.g.lastVote; assert.deepEqual([l.votes, l.yes, l.no, l.passed], [null, 2, 1, true]); }); await play(bots); stop(bots);
  },
  async 'screen lock hands over quickly and nothing is lost'(u) {
    const bots = await room(5, u); await start(bots); const l = bots.find((b) => b.leading); l.net.hide();
    await until(() => bots.some((b) => b !== l && b.leading), 'handover', 1500); await play(bots); stop(bots);
  },
  async 'one relay goes down mid-game: game continues'() {
    const a = await broker(0), b = await broker(0); const bots = await room(5, [a.url, b.url]); await start(bots); await step(bots); a.kill(); await play(bots); stop(bots); b.kill();
  },
  async 'everyone disconnects, then comes back (even with no saved data)'(u) {
    let bots = await room(5, u); await start(bots); await step(bots); await until(() => bots.every((b) => pub(b) === pub(bots[0])), 'sync'); await sleep(200); const before = pub(bots[0]); bots.forEach((b) => b.net.stop()); await sleep(300);
    bots = bots.map((b, i) => b.reopen(i % 2 ? null : b.saved)); await until(() => bots.every((b) => b.g), 'all back'); assert.equal(pub(bots[0]), before); await play(bots); stop(bots);
  },
  async 'two phones briefly leading at once: no vote is lost'(u) {
    const bots = await room(6, u); await start(bots); const pres = bots.find((b) => b.id === b.g.presId); pres.send({ t: 'nominate', id: pres.g.eligible[0] }); await until(() => bots.every((b) => b.g.phase === 'vote'), 'vote');
    const rival = bots.find((b) => !b.leading), lead = bots.find((b) => b.leading), r = rival.net.debug();
    const stale = JSON.parse(JSON.stringify(r.snap)); // the rival misses these votes...
    bots.filter((b) => b !== rival).slice(0, 3).forEach((b) => b.send({ t: 'vote', yes: true })); await until(() => bots.every((b) => b.g.players.filter((p) => p.voted).length === 3), 'three votes');
    r.snap = { ...stale, epoch: stale.epoch + 1, leader: rival.net.cid, rev: 1 }; r.leading = true; // ...and wins the lead
    await until(() => !lead.leading && bots.every((b) => b.g.players.filter((p) => p.voted).length === 3), 'votes restored'); await sleep(300); bots.forEach((b) => assert.deepEqual(b.errors, [])); stop(bots);
  },
  async 'two phones briefly leading at once: nobody is dropped from the lobby'(u) {
    const bots = await room(4, u); const rival = bots.find((b) => !b.leading), r = rival.net.debug(), stale = JSON.parse(JSON.stringify(r.snap));
    const n = new Bot('Newbie', u); n.send({ t: 'join', name: 'Newbie', code: bots[0].sess.code }); await until(() => [...bots, n].every((b) => b.state && b.state.members.length === 5), 'joined');
    r.snap = { ...stale, epoch: stale.epoch + 1, leader: rival.net.cid, rev: 1 }; r.leading = true;
    await until(() => !bots.some((b) => b !== rival && b.leading) && [...bots, n].every((b) => b.state.members.length === 5), 'still in'); assert(!n.events.includes('kicked')); stop([...bots, n]);
  },
  async 'friend can join while the only phone in the room is asleep'(u) {
    const h = new Bot('Host', u); h.send({ t: 'create', name: 'Host' }); await until(() => h.sess, 'create'); await sleep(200); h.net.stop();
    const f = new Bot('Friend', u); f.send({ t: 'join', name: 'Friend', code: h.sess.code }); await until(() => f.state, 'join'); assert.equal(f.state.members.length, 2);
    const h2 = h.reopen(); await until(() => h2.state && h2.state.members.length === 2 && h2.state.hostId === h2.id, 'host back'); stop([f, h2]);
  },
  async 'wrong code, full room, duplicate name, late join'(u) {
    const x = new Bot('X', u); x.send({ t: 'join', name: 'X', code: 'ZZZZ' }); await until(() => x.errors.length, 'wrong code'); assert.match(x.errors[0], /No game/);
    const bots = await room(4, u); const err = async (m, re) => { const n = x.errors.length; x.send({ t: 'join', code: bots[0].sess.code, ...m }); await until(() => x.errors.length > n, String(re)); assert.match(x.errors.at(-1), re); };
    await err({ name: 'p2' }, /name/); await start(bots); await err({ name: 'New' }, /started/); stop(bots);
    const full = await room(16, u); const n = x.errors.length; x.send({ t: 'join', code: full[0].sess.code, name: 'X' }); await until(() => x.errors.length > n, 'full'); assert.match(x.errors.at(-1), /full/); stop([...full, x]);
  },
  async 'out-of-turn, double and bad actions are rejected'(u) {
    const three = await room(3, u); three[0].send({ t: 'start' }); three[1].send({ t: 'start' }); await until(() => three[0].errors.length && three[1].errors.length, 'start refused'); stop(three);
    const bots = await room(5, u); await start(bots); const pres = bots.find((b) => b.id === b.g.presId), other = bots.find((b) => b !== pres);
    other.send({ t: 'nominate', id: pres.id }); other.send({ t: 'garbage' }); await until(() => other.errors.length === 2, 'refused');
    const id = pres.g.eligible[0]; pres.send({ t: 'nominate', id }); pres.send({ t: 'nominate', id }); await until(() => pres.errors.length === 1 && bots.every((b) => b.g.phase === 'vote'), 'double'); stop(bots);
  },
  async 'offline voter counted as No; host role moves and returns'(u) {
    const bots = await room(6, u); await start(bots); const pres = bots.find((b) => b.id === b.g.presId); pres.send({ t: 'nominate', id: pres.g.eligible[0] }); await until(() => bots.every((b) => b.g.phase === 'vote'), 'vote');
    const off = bots.slice(1).find((b) => !b.leading); off.net.stop(); const live = bots.filter((b) => b !== off); live.forEach((b) => b.send({ t: 'vote', yes: true }));
    await until(() => bots[0].state.members.some((m) => !m.connected) && bots[0].g.players.filter((p) => p.voted).length === 5, 'offline seen'); bots[0].send({ t: 'forceVotes' });
    await until(() => bots[0].g.lastVote, 'forced'); assert.equal(bots[0].g.lastVote.votes[off.id], false);
    bots[0].net.stop(); const w = live[1]; await until(() => w.state.hostId !== bots[0].id, 'host moved'); const h = bots[0].reopen(); await until(() => w.state.hostId === h.id, 'host returned'); stop([...live, h]);
  },
  async 'same seat in a second tab replaces the first'(u) {
    const bots = await room(4, u); const b = bots[2], c = new Bot('tab', u, b.saved); c.send({ t: 'resume', ...b.sess }); await until(() => b.events.includes('replaced') && c.state && c.id === b.id, 'replace'); stop([...bots, c]);
  },
  async 'chat, reactions, spam limit, kick, leave, play again'(u) {
    const bots = await room(6, u); bots[1].send({ t: 'chat', text: 'Hi 👋 <b>x</b>' }); await until(() => bots.every((b) => b.chat.length === 1), 'chat'); assert.equal(bots[4].chat[0].text, 'Hi 👋 <b>x</b>');
    for (let i = 0; i < 8; i++) bots[1].send({ t: 'chat', text: 's' + i }); await until(() => bots[1].errors.length, 'spam');
    bots[2].send({ t: 'react', emoji: '😂' }); bots[2].send({ t: 'react', emoji: '<x>' }); await until(() => bots.every((b) => b.reacts.length === 1), 'react');
    bots[0].send({ t: 'kick', id: bots[5].id }); await until(() => bots[5].events.includes('kicked'), 'kick'); bots[4].send({ t: 'leave' }); await until(() => bots[4].events.includes('left'), 'left');
    const four = bots.slice(0, 4); await until(() => four.every((b) => b.state.members.length === 4), '4 left'); await start(four); bots[0].send({ t: 'end' }); await until(() => four.every((b) => b.g.phase === 'over'), 'end');
    const late = new Bot('Late', u); late.send({ t: 'join', name: 'Late', code: bots[0].sess.code }); await until(() => late.state, 'late'); await start([...four, late]); assert.equal(late.g.players.length, 5);
    stop([...bots, late]);
  },
  async 'host leaving the lobby passes the room on'(u) {
    const bots = await room(4, u); bots[0].send({ t: 'leave' }); const rest = bots.slice(1); await until(() => rest.every((b) => b.state.members.length === 3 && b.state.hostId !== bots[0].id && b.state.hostId === rest[0].state.hostId), 'host passed'); await until(() => rest.some((b) => b.leading), 'leader'); stop(bots);
  },
};
(async () => {
  const relays = [await broker(0), await broker(0)], u = relays.map((r) => r.url); let bad = 0;
  const only = process.argv[2], times = Number(process.argv[3]) || 1; const list = Object.entries(tests).filter(([n]) => !only || n.includes(only)).flatMap((x) => Array(times).fill(x));
  // four rooms at a time, so slow test machines don't look like dropped phones
  const total = list.length;
  await Promise.all([0, 1, 2, 3].map(async () => { for (let x; (x = list.shift());) { const [name, fn] = x; try { await fn(u); console.log('  ✓', name); } catch (e) { bad++; console.log('  ✗', name, '\n', e.stack.split('\n').slice(0, 5).join('\n')); } } }));
  console.log(bad ? bad + ' FAILED' : `\nAll ${total} multiplayer tests passed`); process.exit(bad ? 1 : 0);
})();

// Case Closed - pure game logic (no networking).
// Teams: Detectives (L) vs Mafia (U). The Mafia's hidden boss is the Godfather (T).
// In code: president = Chief, chancellor = Partner, law L/U = real/planted evidence, execute = arrest.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.IBGame = factory();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';

// [loyalists, usurpers (not counting the Tyrant)] for each player count.
// 5-10 follow the classic hidden-role setup; 4 and 11-16 are extensions.
const ROLE_TABLE = {
  4: [3, 0],
  5: [3, 1], 6: [4, 1], 7: [4, 2], 8: [5, 2], 9: [5, 3], 10: [6, 3],
  11: [7, 3], 12: [7, 4], 13: [8, 4], 14: [8, 5], 15: [9, 5], 16: [9, 6],
};
const MIN_PLAYERS = 4;
const MAX_PLAYERS = 16;
// With more living players than this, the last President AND Chancellor are term-limited;
// otherwise only the last Chancellor is.
const BOTH_LIMITED_ABOVE = 7;
const LOYALIST_LAWS_TO_WIN = 5;
const USURPER_LAWS_TO_WIN = 6;
const DECK = { L: 6, U: 11 };

// Power granted when the Nth usurper law (index N-1) is enacted.
function powerTrack(n) {
  if (n <= 6) return [null, null, 'peek', 'execute', 'execute'];
  if (n <= 8) return [null, 'investigate', 'special', 'execute', 'execute'];
  return ['investigate', 'investigate', 'special', 'execute', 'execute'];
}
// Does the Tyrant know who the Usurpers are?
const tyrantKnowsTeam = (n) => n <= 6;

function shuffle(a, rnd = Math.random) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

class GameError extends Error {}
const fail = (m) => { throw new GameError(m); };

class Game {
  constructor(players, rnd = Math.random, opts = {}) {
    // players: [{id, name}] in seating order
    const n = players.length;
    if (n < MIN_PLAYERS || n > MAX_PLAYERS) fail(`Need ${MIN_PLAYERS}-${MAX_PLAYERS} players`);
    this.rnd = rnd;
    // House options: may the President and nominee vote, and are votes shown with names?
    this.opts = { govVotes: opts.govVotes !== false, showVotes: opts.showVotes !== false };
    this.voteNo = 0;
    const [libs, us] = ROLE_TABLE[n];
    const roles = shuffle(['T', ...Array(us).fill('U'), ...Array(libs).fill('L')], rnd);
    this.players = players.map((p, i) => ({ id: p.id, name: p.name, role: roles[i], alive: true, investigated: false }));
    this.n = n;
    this.track = powerTrack(n);
    this.deck = shuffle([...Array(DECK.L).fill('L'), ...Array(DECK.U).fill('U')], rnd);
    this.discard = [];
    this.libLaws = 0;
    this.usLaws = 0;
    this.tracker = 0;
    this.presIdx = Math.floor(rnd() * n);
    this.specialTarget = null; // idx chosen by special election
    this.returnIdx = null;     // idx of president who called the special election
    this.nomineeId = null;
    this.chancId = null;       // chancellor of the current (elected) government
    this.lastPresId = null;    // term limits
    this.lastChancId = null;
    this.votes = {};
    this.lastVote = null;      // {votes:{id:bool}, passed, presId, nomineeId}
    this.hand = [];
    this.vetoDenied = false;
    this.power = null;         // current executive action
    this.peek = null;
    this.investigation = null; // {targetId, party}
    this.phase = 'nominate';
    this.winner = null;
    this.winReason = null;
    this.log = [];
    this.lastEnacted = null;
    this.addLog(`The case is open. ${this.pres.name} is the first Chief.`);
  }

  // ---------- helpers ----------
  addLog(text) { this.log.push({ t: Date.now(), text }); if (this.log.length > 200) this.log.shift(); }
  get pres() { return this.players[this.presIdx]; }
  byId(id) { return this.players.find((p) => p.id === id); }
  idx(id) { return this.players.findIndex((p) => p.id === id); }
  // Who votes in the current election. If sitting out would leave nobody (2 players left), everyone votes.
  get voters() {
    const alive = this.alive;
    if (!this.opts || this.opts.govVotes) return alive;
    const rest = alive.filter((p) => p.id !== this.pres.id && p.id !== this.nomineeId);
    return rest.length ? rest : alive;
  }
  get alive() { return this.players.filter((p) => p.alive); }
  get vetoUnlocked() { return this.usLaws >= 5; }
  nextAliveIdx(from) {
    for (let k = 1; k <= this.n; k++) {
      const i = (from + k) % this.n;
      if (this.players[i].alive) return i;
    }
    return from;
  }
  ensureDeck() {
    if (this.deck.length < 3) {
      this.deck = shuffle([...this.deck, ...this.discard], this.rnd);
      this.discard = [];
      this.addLog('The shredded evidence was mixed back into the pile.');
    }
  }
  eligibleChancellors() {
    const small = this.alive.length <= BOTH_LIMITED_ABOVE;
    const others = this.alive.filter((p) => p.id !== this.pres.id);
    const ok = others
      .filter((p) => p.id !== this.lastChancId)
      .filter((p) => small || p.id !== this.lastPresId);
    // Extension for tiny games (e.g. 4 players after two executions): if term limits
    // would leave nobody eligible, they are lifted for this nomination.
    return (ok.length ? ok : others).map((p) => p.id);
  }
  end(winner, reason) {
    this.winner = winner;
    this.winReason = reason;
    this.phase = 'over';
    this.addLog(reason);
  }
  requirePhase(ph) { if (this.phase !== ph) fail('Not allowed right now'); }
  requirePres(pid) { if (pid !== this.pres.id) fail('Only the Chief can do that'); }

  // ---------- turn flow ----------
  advancePresident() {
    if (this.specialTarget !== null) {
      this.presIdx = this.specialTarget;
      this.specialTarget = null;
    } else if (this.returnIdx !== null) {
      this.presIdx = this.nextAliveIdx(this.returnIdx);
      this.returnIdx = null;
    } else {
      this.presIdx = this.nextAliveIdx(this.presIdx);
    }
    this.nomineeId = null;
    this.chancId = null;
    this.hand = [];
    this.vetoDenied = false;
    this.power = null;
    this.peek = null;
    this.investigation = null;
    this.phase = 'nominate';
    this.addLog(`${this.pres.name} is now Chief.`);
  }

  nominate(pid, targetId) {
    this.requirePhase('nominate');
    this.requirePres(pid);
    if (!this.eligibleChancellors().includes(targetId)) fail('That player is not eligible');
    this.nomineeId = targetId;
    this.votes = {};
    this.phase = 'vote';
    this.addLog(`${this.pres.name} picked ${this.byId(targetId).name} as Partner.`);
  }

  vote(pid, yes) {
    this.requirePhase('vote');
    const p = this.byId(pid);
    if (!p || !p.alive) fail('You cannot vote');
    if (!this.voters.includes(p)) fail('The Chief and their pick sit this vote out');
    this.votes[pid] = !!yes;
    if (this.voters.every((a) => a.id in this.votes)) this.tallyVotes();
  }

  tallyVotes() {
    const voters = this.voters;
    const yes = voters.filter((a) => this.votes[a.id]).length;
    const passed = yes > voters.length / 2;
    const nominee = this.byId(this.nomineeId);
    this.voteNo = (this.voteNo || 0) + 1;
    this.lastVote = { n: this.voteNo, yes, no: voters.length - yes, votes: { ...this.votes }, passed, presId: this.pres.id, nomineeId: this.nomineeId };
    this.addLog(`Vote ${passed ? 'PASSED' : 'FAILED'} (${yes} Yes / ${voters.length - yes} No) for ${this.pres.name} & ${nominee.name}.`);
    if (passed) {
      if (this.usLaws >= 3 && nominee.role === 'T') {
        return this.end('U', `${nominee.name} is the Godfather, and was just voted in as Partner! The Mafia wins.`);
      }
      this.chancId = this.nomineeId;
      this.lastPresId = this.pres.id;
      this.lastChancId = this.nomineeId;
      this.tracker = 0;
      this.ensureDeck();
      this.hand = this.deck.splice(0, 3);
      this.phase = 'pres_discard';
    } else {
      this.failedElection();
    }
  }

  failedElection() {
    this.tracker++;
    if (this.tracker >= 3) {
      this.ensureDeck();
      const card = this.deck.shift();
      this.tracker = 0;
      this.lastPresId = null;
      this.lastChancId = null;
      this.addLog('Three failed votes in a row: the next piece of evidence is filed by itself.');
      this.enact(card, false);
    } else {
      this.advancePresident();
    }
  }

  presDiscard(pid, i) {
    this.requirePhase('pres_discard');
    this.requirePres(pid);
    if (!(i >= 0 && i < 3)) fail('Bad card');
    this.discard.push(this.hand.splice(i, 1)[0]);
    this.phase = 'chanc_enact';
  }

  chancEnact(pid, i) {
    this.requirePhase('chanc_enact');
    if (pid !== this.chancId) fail('Only the Partner can do that');
    if (!(i >= 0 && i < 2)) fail('Bad card');
    const card = this.hand.splice(i, 1)[0];
    this.discard.push(...this.hand);
    this.hand = [];
    this.enact(card, true);
  }

  requestVeto(pid) {
    this.requirePhase('chanc_enact');
    if (pid !== this.chancId) fail('Only the Partner can do that');
    if (!this.vetoUnlocked || this.vetoDenied) fail('Nothing can be tossed right now');
    this.phase = 'veto';
    this.addLog(`Partner ${this.byId(pid).name} wants to toss both pieces.`);
  }

  answerVeto(pid, accept) {
    this.requirePhase('veto');
    this.requirePres(pid);
    if (accept) {
      this.discard.push(...this.hand);
      this.hand = [];
      this.addLog(`Chief ${this.pres.name} agreed. Both pieces were tossed.`);
      this.ensureDeck();
      this.failedElection();
    } else {
      this.vetoDenied = true;
      this.phase = 'chanc_enact';
      this.addLog(`Chief ${this.pres.name} said no.`);
    }
  }

  enact(card, withPower) {
    this.lastEnacted = card;
    if (card === 'L') {
      this.libLaws++;
      this.addLog('Real evidence was filed.');
    } else {
      this.usLaws++;
      this.addLog('Planted evidence was filed.');
    }
    if (this.libLaws >= LOYALIST_LAWS_TO_WIN) return this.end('L', 'Five pieces of real evidence are on file. The Detectives cracked the case!');
    if (this.usLaws >= USURPER_LAWS_TO_WIN) return this.end('U', 'Six pieces of planted evidence are on file. The case falls apart and the Mafia wins!');
    this.ensureDeck();
    const power = card === 'U' && withPower ? this.track[this.usLaws - 1] : null;
    if (power) {
      this.power = power;
      this.phase = 'power';
      if (power === 'peek') this.peek = this.deck.slice(0, 3);
      const label = { peek: 'Sneak Peek', investigate: 'Background Check', special: 'Pass the Badge', execute: 'Arrest' }[power];
      this.addLog(`Chief ${this.pres.name} can use: ${label}.`);
    } else {
      this.advancePresident();
    }
  }

  usePower(pid, targetId) {
    this.requirePhase('power');
    this.requirePres(pid);
    const t = targetId != null ? this.byId(targetId) : null;
    switch (this.power) {
      case 'peek':
        this.addLog(`${this.pres.name} peeked at the next three pieces of evidence.`);
        return this.advancePresident();
      case 'investigate':
        if (this.investigation) { // second call = done
          return this.advancePresident();
        }
        if (!t || !t.alive || t.id === pid || t.investigated) fail('Pick another player');
        t.investigated = true;
        this.investigation = { targetId: t.id, party: t.role === 'L' ? 'L' : 'U' };
        this.addLog(`${this.pres.name} ran a background check on ${t.name}.`);
        return;
      case 'special':
        if (!t || !t.alive || t.id === pid) fail('Pick another player');
        this.returnIdx = this.presIdx;
        this.specialTarget = this.idx(t.id);
        this.addLog(`${this.pres.name} passed the badge: ${t.name} will be the next Chief.`);
        return this.advancePresident();
      case 'execute':
        if (!t || !t.alive || t.id === pid) fail('Pick another player');
        t.alive = false;
        this.addLog(`${this.pres.name} arrested ${t.name}.`);
        if (t.role === 'T') return this.end('L', `${t.name} was the Godfather! The Detectives win.`);
        return this.advancePresident();
      default:
        fail('No power');
    }
  }

  // ---------- views ----------
  knownRolesFor(pid) {
    const me = this.byId(pid);
    const out = {};
    if (!me) return out;
    if (this.phase === 'over') {
      this.players.forEach((p) => { out[p.id] = p.role; });
      return out;
    }
    out[me.id] = me.role;
    if (me.role === 'U' || (me.role === 'T' && tyrantKnowsTeam(this.n))) {
      this.players.forEach((p) => { if (p.role !== 'L') out[p.id] = p.role; });
    }
    return out;
  }

  viewFor(pid) {
    const me = this.byId(pid);
    const showVotes = !this.opts || this.opts.showVotes;
    const isPres = me && this.pres.id === pid;
    const isChanc = me && this.chancId === pid;
    const v = {
      phase: this.phase,
      players: this.players.map((p) => ({
        id: p.id, name: p.name, alive: p.alive, investigated: p.investigated,
        voted: this.phase === 'vote' ? p.id in this.votes : false,
      })),
      roles: this.knownRolesFor(pid),
      tyrantKnowsTeam: tyrantKnowsTeam(this.n),
      libLaws: this.libLaws, usLaws: this.usLaws,
      libGoal: LOYALIST_LAWS_TO_WIN, usGoal: USURPER_LAWS_TO_WIN,
      track: this.track,
      tracker: this.tracker,
      deckCount: this.deck.length, discardCount: this.discard.length,
      presId: this.pres.id, nomineeId: this.nomineeId, chancId: this.chancId,
      lastPresId: this.lastPresId, lastChancId: this.lastChancId,
      vetoUnlocked: this.vetoUnlocked, vetoDenied: this.vetoDenied,
      lastVote: this.lastVote && (showVotes ? this.lastVote : { ...this.lastVote, votes: null }),
      opts: this.opts || { govVotes: true, showVotes: true },
      voters: this.phase === 'vote' ? this.voters.map((p) => p.id) : [],
      power: this.power,
      winner: this.winner, winReason: this.winReason,
      log: this.log.slice(-60),
      myVote: pid in this.votes && this.phase === 'vote' ? this.votes[pid] : null,
    };
    const eligible = this.phase === 'nominate' ? this.eligibleChancellors() : null;
    v.limited = eligible ? this.alive.filter((p) => p.id !== this.pres.id && !eligible.includes(p.id)).map((p) => p.id) : [];
    if (isPres && eligible) v.eligible = eligible;
    if (isPres && this.phase === 'pres_discard') v.hand = this.hand;
    if (isChanc && (this.phase === 'chanc_enact' || this.phase === 'veto')) v.hand = this.hand;
    if (isPres && this.phase === 'veto') v.hand = this.hand;
    if (isPres && this.phase === 'power') {
      if (this.power === 'peek') v.peek = this.peek;
      if (this.power === 'investigate') v.investigation = this.investigation;
    }
    return v;
  }
}

return { Game, GameError, ROLE_TABLE, MIN_PLAYERS, MAX_PLAYERS, powerTrack, tyrantKnowsTeam };
});

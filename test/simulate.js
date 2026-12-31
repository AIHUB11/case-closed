// Plays thousands of random games for every player count and checks rule invariants.
const assert = require('assert');
const { Game, ROLE_TABLE } = require('../game');
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const stats = {};
for (let n = 4; n <= 16; n++) {
  stats[n] = { L: 0, U: 0, steps: 0 };
  for (let k = 0; k < 1500; k++) {
    const g = new Game(Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'P' + i })), Math.random, { govVotes: k % 2 === 0, showVotes: k % 3 > 0 });
    const [l, u] = ROLE_TABLE[n];
    assert.equal(g.players.filter((p) => p.role === 'L').length, l);
    assert.equal(g.players.filter((p) => p.role === 'U').length, u);
    assert.equal(g.players.filter((p) => p.role === 'T').length, 1);
    let steps = 0;
    while (g.phase !== 'over') {
      assert(++steps < 5000, 'game did not terminate');
      assert.equal(g.deck.length + g.discard.length + g.hand.length + g.libLaws + g.usLaws, 17, 'card conservation');
      assert(g.pres.alive, 'president must be alive');
      const pid = g.pres.id;
      switch (g.phase) {
        case 'nominate': {
          const el = g.eligibleChancellors();
          assert(el.length > 0);
          if (g.alive.length > 2) assert(!el.includes(g.lastChancId));
          if (g.alive.length > 7) assert(!el.includes(g.lastPresId));
          else if (g.lastPresId && g.lastPresId !== pid && g.byId(g.lastPresId).alive) assert(el.includes(g.lastPresId));
          g.nominate(pid, pick(el)); break;
        }
        case 'vote': {
          const out = g.alive.filter((p) => !g.voters.includes(p));
          assert.equal(out.length, g.opts.govVotes || g.alive.length <= 2 ? 0 : 2);
          out.forEach((p) => { assert([g.pres.id, g.nomineeId].includes(p.id)); assert.throws(() => g.vote(p.id, true), /sit/); });
          g.voters.forEach((p) => g.vote(p.id, Math.random() < 0.6));
          assert.equal(!!g.viewFor('p0').lastVote.votes, g.opts.showVotes); break;
        }
        case 'pres_discard': assert.equal(g.hand.length, 3); g.presDiscard(pid, Math.floor(Math.random() * 3)); break;
        case 'chanc_enact':
          assert.equal(g.hand.length, 2);
          if (g.vetoUnlocked && !g.vetoDenied && Math.random() < 0.3) g.requestVeto(g.chancId);
          else g.chancEnact(g.chancId, Math.floor(Math.random() * 2));
          break;
        case 'veto': g.answerVeto(pid, Math.random() < 0.5); break;
        case 'power': {
          if (g.power === 'peek') { assert.equal(g.peek.length, 3); assert.deepEqual(g.peek, g.deck.slice(0, 3)); g.usePower(pid); break; }
          const t = g.alive.filter((p) => p.id !== pid && !(g.power === 'investigate' && p.investigated));
          g.usePower(pid, pick(t).id);
          if (g.power === 'investigate' && g.phase === 'power') g.usePower(pid);
          break;
        }
        default: throw new Error('bad phase ' + g.phase);
      }
      // hidden info: a loyalist view never reveals others' roles
      const lib = g.players.find((p) => p.role === 'L');
      if (g.phase !== 'over') assert.deepEqual(Object.keys(g.viewFor(lib.id).roles), [lib.id]);
    }
    stats[n][g.winner]++; stats[n].steps += steps;
  }
}
for (const n in stats) console.log(`${n} players: Loyalists ${(stats[n].L / 15).toFixed(0)}%  Usurpers ${(stats[n].U / 15).toFixed(0)}%  (random play)`);
console.log('All simulations passed');

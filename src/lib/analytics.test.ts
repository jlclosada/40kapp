import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pct, primaryRates, secondaryRates, timeline, turningPoint, winChance, type Game } from './analytics.ts';
import type { MatchPlayer } from './types.ts';

const mp = (id: string, o: Partial<MatchPlayer> = {}) =>
  ({ id, faction: 'orks', secondary_mode: 'tactical', fixed_secondaries: [], battle_ready: false, primary_mission: 'Purge and Secure', result: null, ...o }) as MatchPlayer;

const game = (o: Partial<Game> = {}): Game => ({
  matchId: 'm',
  playedAt: '',
  me: mp('a', { result: 'win' }),
  opp: mp('b', { faction: 'necrons', result: 'loss' }),
  rounds: [
    { id: '1', match_player_id: 'a', round: 2, primary_vp: 10, cp_spent: 0 },
    { id: '2', match_player_id: 'b', round: 1, primary_vp: 8, cp_spent: 0 },
  ],
  secondaries: [
    { id: 's1', match_player_id: 'a', round: 3, drawn_round: 1, card: 'No Prisoners', vp: 5, outcome: 'scored' },
    { id: 's2', match_player_id: 'a', round: 1, drawn_round: 1, card: 'Outflank', vp: 0, outcome: 'active' },
    { id: 's3', match_player_id: 'a', round: 1, drawn_round: 1, card: 'Beacon', vp: 0, outcome: 'discarded', discard_reason: 'swap' },
  ],
  ...o,
});

test('timeline and turning point', () => {
  const g = game();
  assert.deepEqual(timeline(g, 'me'), [0, 10, 15, 15, 15]);
  assert.deepEqual(timeline(g, 'opp'), [8, 8, 8, 8, 8]);
  assert.equal(turningPoint(timeline(g, 'me'), timeline(g, 'opp')), 2);
});

test('secondary completion rates per draw and per round', () => {
  const rates = secondaryRates([game()], 'me');
  const np = rates.find((r) => r.card === 'No Prisoners')!;
  assert.deepEqual(np.overall, { done: 1, total: 1 });
  assert.deepEqual([1, 2, 3, 4].map((n) => np.byRound[n].total), [1, 1, 1, 0]);
  assert.equal(np.byRound[3].done, 1);
  const of = rates.find((r) => r.card === 'Outflank')!;
  assert.equal(pct(of.overall), 0);
  assert.equal(of.byRound[5].total, 1);
  assert.equal(rates.find((r) => r.card === 'Beacon'), undefined);
});

test('primary rates and win chance', () => {
  const pr = primaryRates([game()], 'me')[0];
  assert.equal(pr.avgVp, 10);
  assert.equal(pr.byRound[2].done, 1);
  const wc = winChance([game(), game({ opp: mp('b', { faction: 'tau' }), me: mp('a', { result: 'loss' }) })], 'necrons');
  assert.equal(wc.games, 1);
  assert.ok(wc.pct > 50 && wc.pct < 100);
});

test('group stats, both sides and matchups by detachment', async () => {
  const { bothSides, groupStats, filterBy, keysOf, wilson } = await import('./analytics.ts');
  const g = game({
    me: mp('a', { result: 'win', detachments: ['Waaagh', 'Kult'] } as Partial<MatchPlayer>),
    opp: mp('b', { faction: 'necrons', result: 'loss', detachments: ['Awakened'] } as Partial<MatchPlayer>),
  });
  const views = bothSides([g, g]);
  assert.equal(views.length, 2);
  const byDet = groupStats(views, (v) => keysOf(v.me, 'detachment'));
  assert.equal(byDet.find((x) => x.key === 'orks::Waaagh')!.winRate, 100);
  assert.equal(byDet.find((x) => x.key === 'necrons::Awakened')!.winRate, 0);
  const vsNecrons = groupStats(filterBy(views, 'faction', 'orks'), (v) => keysOf(v.opp, 'detachment'));
  assert.equal(vsNecrons[0].key, 'necrons::Awakened');
  assert.ok(wilson(1, 1).low < 0.6 && wilson(10, 10).low > 0.7);
});

test('card points by group', async () => {
  const { bothSides, cardByGroup, keysOf, secondaryRates, cardPoints } = await import('./analytics.ts');
  const views = bothSides([game()]);
  const rows = cardByGroup(views, 'No Prisoners', (v) => keysOf(v.me, 'faction'));
  assert.equal(rows.length, 1);
  assert.equal(rows[0].perDraw, 5);
  const np = secondaryRates([game()], 'me').find((r) => r.card === 'No Prisoners')!;
  assert.deepEqual(cardPoints(np), { perDraw: 5, whenDone: 5 });
});

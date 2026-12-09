import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeStandings, pairNextRound } from './swiss.ts';

const ids = ['a', 'b', 'c', 'd'];

test('standings: points, vp diff and sorting', () => {
  const s = computeStandings(ids, [
    { a: 'a', b: 'b', vpA: 80, vpB: 60 },
    { a: 'c', b: 'd', vpA: 70, vpB: 70 },
  ]);
  assert.deepEqual(s.map((x) => x.id), ['a', 'c', 'd', 'b']);
  assert.equal(s[0].points, 3);
  assert.equal(s[0].vpDiff, 20);
  assert.equal(s[1].points, 1);
});

test('unreported games count as opponents but not as results', () => {
  const s = computeStandings(ids, [{ a: 'a', b: 'b', vpA: null, vpB: null }]);
  const a = s.find((x) => x.id === 'a')!;
  assert.equal(a.played, 0);
  assert.deepEqual(a.opponents, ['b']);
});

test('round 2 pairs winners together and avoids rematches', () => {
  const s = computeStandings(ids, [
    { a: 'a', b: 'b', vpA: 80, vpB: 60 },
    { a: 'c', b: 'd', vpA: 75, vpB: 50 },
  ]);
  const pairs = pairNextRound(s);
  assert.deepEqual(pairs, [
    { a: 'c', b: 'a' },
    { a: 'b', b: 'd' },
  ]);
});

test('odd number gives bye to lowest ranked without a previous bye', () => {
  const s = computeStandings(['a', 'b', 'c'], [
    { a: 'a', b: 'b', vpA: 80, vpB: 60 },
    { a: 'c', b: null, vpA: null, vpB: null },
  ]);
  const pairs = pairNextRound(s);
  const bye = pairs.find((p) => p.b === null)!;
  assert.equal(bye.a, 'b');
  assert.ok(pairs.some((p) => p.b !== null && [p.a, p.b].sort().join() === 'a,c'));
});

test('falls back to rematches when unavoidable', () => {
  const s = computeStandings(['a', 'b'], [{ a: 'a', b: 'b', vpA: 80, vpB: 60 }]);
  assert.deepEqual(pairNextRound(s), [{ a: 'a', b: 'b' }]);
});

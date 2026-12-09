import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeScore, resultFor } from './scoring.ts';

test('caps primary at 15 per round and 45 total', () => {
  const s = computeScore({
    rounds: [1, 2, 3, 4, 5].map((round) => ({ round, primary: 20 })),
    secondaries: [],
    secondaryMode: 'tactical',
    battleReady: false,
  });
  assert.deepEqual(s.rounds.map((r) => r.primary), [15, 15, 15, 0, 0]);
  assert.equal(s.primary, 45);
});

test('caps secondary per round and per fixed card', () => {
  const s = computeScore({
    rounds: [],
    secondaries: [
      { round: 1, card: 'Assassination', vp: 10 },
      { round: 1, card: 'Bring It Down', vp: 10 },
      { round: 2, card: 'Assassination', vp: 15 },
    ],
    secondaryMode: 'fixed',
    battleReady: false,
  });
  // Ronda 1: 20 -> 15. Ronda 2: Assassination ya lleva 10, solo caben 10 más.
  assert.deepEqual(s.rounds.map((r) => r.secondary), [15, 10]);
  assert.equal(s.secondary, 25);
});

test('battle ready adds 10 and total never exceeds 100', () => {
  const s = computeScore({
    rounds: [1, 2, 3, 4, 5].map((round) => ({ round, primary: 15 })),
    secondaries: [1, 2, 3, 4, 5].map((round) => ({ round, card: 'Cleanse', vp: 15 })),
    secondaryMode: 'tactical',
    battleReady: true,
  });
  assert.equal(s.total, 100);
});

test('negative inputs are ignored', () => {
  const s = computeScore({
    rounds: [{ round: 1, primary: -5 }],
    secondaries: [{ round: 1, card: 'Plunder', vp: -3 }],
    secondaryMode: 'tactical',
    battleReady: false,
  });
  assert.equal(s.total, 0);
});

test('resultFor', () => {
  assert.equal(resultFor(80, 70), 'win');
  assert.equal(resultFor(60, 70), 'loss');
  assert.equal(resultFor(70, 70), 'draw');
});

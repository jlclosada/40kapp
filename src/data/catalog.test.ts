import { test } from 'node:test';
import assert from 'node:assert/strict';
import { availableDispositions, detachmentPointBudget, detachmentsFor, FACTIONS } from './factions.ts';
import { DISPOSITIONS, primaryFor } from './missions.ts';

test('28 factions, every detachment has DP and at least one disposition', () => {
  assert.equal(FACTIONS.length, 28);
  for (const f of FACTIONS) {
    assert.ok(f.detachments.length > 0, f.name);
    for (const d of f.detachments) {
      assert.ok(d.dp >= 1 && d.dp <= 3, d.name);
      assert.ok(d.dispositions.length >= 1, d.name);
    }
  }
});

test('primary matrix covers all 25 pairings with unique missions', () => {
  const all = DISPOSITIONS.flatMap((a) => DISPOSITIONS.map((b) => primaryFor(a.id, b.id)));
  assert.equal(new Set(all).size, 25);
  assert.equal(primaryFor('purge-the-foe', 'purge-the-foe'), 'Meatgrinder');
  assert.equal(primaryFor('take-and-hold', 'purge-the-foe'), 'Immovable Object');
  assert.equal(primaryFor('purge-the-foe', 'take-and-hold'), 'Unstoppable Force');
});

test('chapters inherit Space Marines detachments', () => {
  const ba = detachmentsFor('blood-angels').map((d) => d.name);
  assert.ok(ba.includes('Angelic Inheritors'));
  assert.ok(ba.includes('Gladius Task Force'));
});

test('dispositions come from chosen detachments', () => {
  assert.deepEqual(availableDispositions('orks', ['War Horde']).sort(), ['purge-the-foe', 'take-and-hold']);
  assert.equal(detachmentPointBudget(2000), 3);
  assert.equal(detachmentPointBudget(1000), 2);
});


test('todas las primarias de la matriz y todas las secundarias tienen ficha', async () => {
  const { DISPOSITIONS, SECONDARIES, FIXED_ELIGIBLE } = await import('./missions.ts');
  const { PRIMARY_CARDS, SECONDARY_CARDS } = await import('./mission-cards.ts');
  const primaries = new Set(DISPOSITIONS.flatMap((d) => Object.values(d.primaryVs)));
  assert.equal(primaries.size, 25);
  for (const name of primaries) assert.ok(PRIMARY_CARDS[name]?.scoring.length, `falta ${name}`);
  for (const name of SECONDARIES) assert.ok(SECONDARY_CARDS[name]?.scoring.length, `falta ${name}`);
  for (const name of FIXED_ELIGIBLE) assert.equal(SECONDARY_CARDS[name].fixed, true);
  assert.equal(Object.keys(SECONDARY_CARDS).length, SECONDARIES.length);
});

test('los PV se suman solos a partir de las condiciones marcadas', async () => {
  const { PRIMARY_CARDS, SECONDARY_CARDS, vpFromDetail, allowedMax, rulesFor } = await import('./mission-cards.ts');
  const bd = PRIMARY_CARDS['Battlefield Dominance'];
  // En R1 solo vale la primera condición
  assert.deepEqual(rulesFor(bd, 1).map((x) => x.index), [0]);
  assert.equal(vpFromDetail(bd, { 0: 1, 1: 3 }, 1), 2);
  assert.equal(vpFromDetail(bd, { 1: 3, 2: 2 }, 3), 13);
  // Fin de la batalla solo en R5
  const id = PRIMARY_CARDS['Inescapable Dominion'];
  assert.equal(vpFromDetail(id, { 3: 1 }, 4), 0);
  assert.equal(vpFromDetail(id, { 3: 1 }, 5), 5);
  // Alternativas: solo una por turno
  assert.equal(allowedMax(id, '2', { 1: 1 }), 0);
  const rs = PRIMARY_CARDS['Reconnaissance Sweep'];
  // Final de cualquier turno: se marca por separado en tu turno y en el del rival
  assert.equal(allowedMax(rs, '1', { 0: 1 }), 0);
  assert.equal(allowedMax(rs, '1b', { 0: 1 }), 1);
  assert.equal(vpFromDetail(rs, { 0: 1, '1b': 1 }, 1), 9);
  const meat = PRIMARY_CARDS.Meatgrinder;
  assert.equal(vpFromDetail(meat, { 0: 1, '0b': 1, 1: 1 }, 2), 10);
  // Secundarias: modo y máximo de la carta
  const bid = SECONDARY_CARDS['Bring It Down'];
  assert.equal(vpFromDetail(bid, { 0: 2 }, 2, 'fixed'), 5);
  assert.equal(vpFromDetail(bid, { 0: 2 }, 2, 'tactical'), 0);
  assert.equal(vpFromDetail(bid, { 1: 1 }, 2, 'tactical'), 5);
  assert.equal(vpFromDetail(SECONDARY_CARDS['Defend Stronghold'], { 0: 1, 1: 1 }, 1, 'tactical'), 0);
});

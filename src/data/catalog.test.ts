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


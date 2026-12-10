import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseArmyList } from './army-list.ts';

test('lee una lista exportada de la app de Warhammer 40,000', () => {
  const text = `Ángeles de Sangre (1,995 Points)

Space Marines
Blood Angels
Strike Force (2,000 Points)
Angelic Inheritors

CHARACTERS

Captain (80 Points)
  • 1x Bolt pistol
`;
  const r = parseArmyList(text);
  assert.equal(r.name, 'Ángeles de Sangre');
  assert.equal(r.points, 2000);
  assert.equal(r.faction, 'blood-angels');
  assert.deepEqual(r.detachments, ['Angelic Inheritors']);
});

test('sin tamaño de batalla usa los puntos de la cabecera; facción desconocida → null', () => {
  const r = parseArmyList('Mi lista (1000 pts)\nNo Faction Here\n');
  assert.equal(r.points, 1000);
  assert.equal(r.faction, null);
  assert.deepEqual(r.detachments, []);
});

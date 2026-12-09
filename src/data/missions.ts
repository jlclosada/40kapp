// Mazo de misiones de juego equilibrado, 11ª edición: Chapter Approved 2026-27.
// Fuente: https://wahapedia.ru/wh40k11ed/the-rules/mission-deck-2026-27/

export type ForceDisposition =
  | 'take-and-hold'
  | 'disruption'
  | 'purge-the-foe'
  | 'reconnaissance'
  | 'priority-assets';

export interface DispositionInfo {
  id: ForceDisposition;
  name: string;
  /** Las 5 misiones principales de la carta de esta disposición. */
  primaries: string[];
}

// La misión principal sale del cruce de las dos disposiciones: es la que aparece
// en tu carta bajo el símbolo de la disposición rival. Como la app no reproduce
// las cartas, cada jugador elige su principal entre las 5 de su disposición.
export const DISPOSITIONS: DispositionInfo[] = [
  {
    id: 'take-and-hold',
    name: 'Take and Hold',
    primaries: ['Battlefield Dominance', 'Immovable Object', 'Determined Acquisition', 'Purge and Secure', 'Inescapable Dominion'],
  },
  {
    id: 'disruption',
    name: 'Disruption',
    primaries: ['Death Trap', 'Delaying Action', 'Outmanoeuvre', 'Smoke and Mirrors', 'Locate and Deny'],
  },
  {
    id: 'purge-the-foe',
    name: 'Purge the Foe',
    primaries: ['Unstoppable Force', 'Meatgrinder', 'Punishment', 'Consecrate', "Destroyer's Wrath"],
  },
  {
    id: 'reconnaissance',
    name: 'Reconnaissance',
    primaries: ['Reconnaissance Sweep', 'Triangulation', 'Surveil the Foe', 'Gather Intel', 'Search and Scour'],
  },
  {
    id: 'priority-assets',
    name: 'Priority Assets',
    primaries: ['Secure Asset', 'Vital Link', 'Extract Relic', 'Vanguard Operation', 'Sabotage'],
  },
];

export const DEPLOYMENTS = [
  'Tipping Point',
  'Sweeping Engagement',
  'Search and Destroy',
  'Hammer and Anvil',
  'Dawn of War',
  'Crucible of Battle',
] as const;

export const TWISTS = [
  'Nowhere to Hide',
  'Mirrored World',
  'Scrambled Communications',
  'Martial Pride',
  'Ruinscape',
  'Night Fighting',
] as const;

export const SECONDARIES = [
  'Assassination',
  'Behind Enemy Lines',
  'Beacon',
  'Bring It Down',
  'Burden of Trust',
  'Centre Ground',
  'Cleanse',
  'Defend Stronghold',
  'Display of Might',
  'Engage on All Fronts',
  'Forward Position',
  'A Grievous Blow',
  'No Prisoners',
  'Outflank',
  'Overwhelming Force',
  'Plunder',
  'Secure No Man\'s Land',
  'A Tempting Target',
] as const;

/** Secundarias que se pueden elegir como fijas (se eligen 2). */
export const FIXED_ELIGIBLE = ['Assassination', 'Bring It Down', 'A Grievous Blow', 'Engage on All Fronts'] as const;

export const BATTLE_ROUNDS = 5;

export function getDisposition(id: string | null | undefined): DispositionInfo | undefined {
  return DISPOSITIONS.find((d) => d.id === id);
}

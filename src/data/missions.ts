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
  /** Color de la app para identificar la disposición (no es el color oficial de las cartas). */
  color: string;
  /** Misión principal según la disposición rival (la que aparece en tu carta bajo su símbolo). */
  primaryVs: Record<ForceDisposition, string>;
}

// Matriz del mazo Chapter Approved 2026-27 (filas: tu disposición; columnas: la del rival).
// Fuente: https://gdmissions.app/11th/matrix
export const DISPOSITIONS: DispositionInfo[] = [
  {
    id: 'take-and-hold',
    name: 'Take and Hold',
    color: '#3b82f6',
    primaryVs: {
      'take-and-hold': 'Battlefield Dominance',
      'purge-the-foe': 'Immovable Object',
      disruption: 'Determined Acquisition',
      reconnaissance: 'Purge and Secure',
      'priority-assets': 'Inescapable Dominion',
    },
  },
  {
    id: 'purge-the-foe',
    name: 'Purge the Foe',
    color: '#dc2626',
    primaryVs: {
      'take-and-hold': 'Unstoppable Force',
      'purge-the-foe': 'Meatgrinder',
      disruption: 'Punishment',
      reconnaissance: 'Consecrate',
      'priority-assets': "Destroyer's Wrath",
    },
  },
  {
    id: 'disruption',
    name: 'Disruption',
    color: '#9333ea',
    primaryVs: {
      'take-and-hold': 'Death Trap',
      'purge-the-foe': 'Delaying Action',
      disruption: 'Outmanoeuvre',
      reconnaissance: 'Smoke and Mirrors',
      'priority-assets': 'Locate and Deny',
    },
  },
  {
    id: 'reconnaissance',
    name: 'Reconnaissance',
    color: '#16a34a',
    primaryVs: {
      'take-and-hold': 'Reconnaissance Sweep',
      'purge-the-foe': 'Triangulation',
      disruption: 'Surveil the Foe',
      reconnaissance: 'Gather Intel',
      'priority-assets': 'Search and Scour',
    },
  },
  {
    id: 'priority-assets',
    name: 'Priority Assets',
    color: '#eab308',
    primaryVs: {
      'take-and-hold': 'Secure Asset',
      'purge-the-foe': 'Vital Link',
      disruption: 'Extract Relic',
      reconnaissance: 'Vanguard Operation',
      'priority-assets': 'Sabotage',
    },
  },
];

/** Misión principal de un jugador según su disposición y la del rival. */
export function primaryFor(mine: ForceDisposition, theirs: ForceDisposition): string {
  return DISPOSITIONS.find((d) => d.id === mine)!.primaryVs[theirs];
}

/**
 * Layouts de escenografía recomendados para cada cruce de dispositions (de Battlemaster).
 * Los planos se consultan en gdmissions.app; la app guarda cuál se eligió.
 */
export const LAYOUT_OPTIONS = ['1', '2', '3'] as const;

export function layoutUrl(mine: ForceDisposition, theirs: ForceDisposition): string {
  return `https://gdmissions.app/11th/layouts/${mine}/${theirs}`;
}

export function layoutLabel(a: ForceDisposition, b: ForceDisposition, option: string): string {
  return `${getDisposition(a)!.name} vs ${getDisposition(b)!.name} · Layout ${option}`;
}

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

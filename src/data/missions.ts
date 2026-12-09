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
 * Layouts de escenografía del Event Companion de 11ª: 3 (A, B, C) por cada cruce de dispositions.
 * Los planos con medidas se muestran desde rapidingress.com (no se copian a la app).
 */
export const LAYOUT_OPTIONS = ['A', 'B', 'C'] as const;
export type LayoutOption = (typeof LAYOUT_OPTIONS)[number];

const CODE: Record<ForceDisposition, string> = {
  'take-and-hold': 'th',
  'purge-the-foe': 'pf',
  disruption: 'di',
  reconnaissance: 're',
  'priority-assets': 'pa',
};

// Orden de los códigos en las direcciones de rapidingress (uno por cruce, sin importar quién es quién).
const PAIR_SLUGS = ['thth', 'pfth', 'dith', 'reth', 'path', 'pfpf', 'dipf', 'pfre', 'papf', 'didi', 'dire', 'dipa', 'rere', 'pare', 'papa'];

export function layoutSlug(a: ForceDisposition, b: ForceDisposition): string {
  const want = [CODE[a], CODE[b]].sort().join();
  return PAIR_SLUGS.find((s) => [s.slice(0, 2), s.slice(2)].sort().join() === want)!;
}

export function layoutUrl(a: ForceDisposition, b: ForceDisposition, option: LayoutOption = 'A'): string {
  return `https://rapidingress.com/40k-layout-reference/${layoutSlug(a, b)}${option.toLowerCase()}`;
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

import Svg, { Circle, Path, Text as SvgText } from 'react-native-svg';
import { colors } from '@/components/ui';
import { getFaction, type Allegiance } from '@/data/factions';

/** Iconos de interfaz propios (trazo de 24×24), dibujados con SVG: no dependen de ninguna librería externa. */
const PATHS = {
  home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  swords: 'M14.5 4H20v5.5L9 20.5 3.5 15zM4 20l3-3M14 14l6 6M17 17l-3 3',
  trophy: 'M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 14v4M8 21h8M9 18h6',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  users: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M16 3.5a4 4 0 0 1 0 7.5M18 14a7 7 0 0 1 4 7',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  list: 'M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01',
  plus: 'M12 5v14M5 12h14',
  chevron: 'M9 6l6 6-6 6',
  check: 'M5 13l4 4L19 7',
  info: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 16v-4M12 8h.01',
  dice: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8.5 8.5h.01M15.5 15.5h.01M12 12h.01',
  upload: 'M12 16V4M7 9l5-5 5 5M4 20h16',
  edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-5-5',
  map: 'M9 4L3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 22, color = colors.text }: { name: IconName; size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d={PATHS[name]} stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Colores propios por facción (tonos apagados, a juego con la paleta). */
const FACTION_COLOR: Record<string, string> = {
  'space-marines': '#6f93c9',
  'black-templars': '#9aa3ad',
  'blood-angels': '#c97b7b',
  'dark-angels': '#6fa585',
  deathwatch: '#8792a3',
  'space-wolves': '#93a9bf',
  'grey-knights': '#b4bcc6',
  'astra-militarum': '#9aa679',
  'adepta-sororitas': '#c9a0a8',
  'adeptus-mechanicus': '#c98f78',
  'imperial-knights': '#c9b27b',
  'adeptus-custodes': '#d9bf94',
  'imperial-agents': '#a39b8f',
  'chaos-space-marines': '#b98a8a',
  'world-eaters': '#c77272',
  'emperors-children': '#c69bc4',
  'death-guard': '#a3ae86',
  'thousand-sons': '#7fa3c9',
  'chaos-knights': '#9f8c99',
  'chaos-daemons': '#b78bb5',
  orks: '#8fb37a',
  aeldari: '#86b9b0',
  drukhari: '#8b8fb8',
  tyranids: '#b48fbf',
  'genestealer-cults': '#a99bc9',
  necrons: '#86c2a0',
  'leagues-of-votann': '#c9a27b',
  'tau-empire': '#d1b183',
};

const ALLEGIANCE_RING: Record<Allegiance, string> = {
  imperium: '#d9bf94',
  chaos: '#d99a9a',
  xenos: '#8fcfb4',
};

export function factionColor(id: string | null | undefined): string {
  return (id && FACTION_COLOR[id]) || colors.muted;
}

/** Iniciales de la facción: "Space Marines" → "SM", "Orks" → "OR". */
function monogram(name: string): string {
  const words = name.replace(/[^A-Za-z ]/g, '').split(' ').filter((w) => w && w !== 'of' && w !== 'the');
  return (words.length > 1 ? words[0][0] + words[1][0] : name.slice(0, 2)).toUpperCase();
}

/**
 * Emblema propio de una facción: medallón con el color de la facción, anillo del bando
 * (Imperium, Caos o Xenos) e iniciales. No reproduce ningún emblema oficial.
 */
export function FactionIcon({ id, size = 40 }: { id: string | null | undefined; size?: number }) {
  const f = getFaction(id);
  const fill = factionColor(id);
  const ring = f ? ALLEGIANCE_RING[f.allegiance] : colors.border;
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Circle cx={20} cy={20} r={19} fill={colors.cardAlt} stroke={ring} strokeWidth={1.5} />
      <Circle cx={20} cy={20} r={15} fill={fill} opacity={0.9} />
      <SvgText x={20} y={24.5} fontSize={12.5} fontWeight="800" fill={colors.onAccent} textAnchor="middle">
        {f ? monogram(f.name) : '?'}
      </SvgText>
    </Svg>
  );
}

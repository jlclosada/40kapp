import { Image, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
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
  qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2M14 18h2M18 18h2v2M16 16h2v2',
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

/** Emblemas de facción (PNG blancos con fondo transparente, aportados por Jose). */
const FACTION_EMBLEM: Record<string, number> = {
  'space-marines': require('../../assets/factions/space-marines.png'),
  'black-templars': require('../../assets/factions/black-templars.png'),
  'blood-angels': require('../../assets/factions/blood-angels.png'),
  'dark-angels': require('../../assets/factions/dark-angels.png'),
  'deathwatch': require('../../assets/factions/deathwatch.png'),
  'space-wolves': require('../../assets/factions/space-wolves.png'),
  'grey-knights': require('../../assets/factions/grey-knights.png'),
  'astra-militarum': require('../../assets/factions/astra-militarum.png'),
  'adepta-sororitas': require('../../assets/factions/adepta-sororitas.png'),
  'adeptus-mechanicus': require('../../assets/factions/adeptus-mechanicus.png'),
  'imperial-knights': require('../../assets/factions/imperial-knights.png'),
  'adeptus-custodes': require('../../assets/factions/adeptus-custodes.png'),
  'imperial-agents': require('../../assets/factions/imperial-agents.png'),
  'chaos-space-marines': require('../../assets/factions/chaos-space-marines.png'),
  'world-eaters': require('../../assets/factions/world-eaters.png'),
  'emperors-children': require('../../assets/factions/emperors-children.png'),
  'death-guard': require('../../assets/factions/death-guard.png'),
  'thousand-sons': require('../../assets/factions/thousand-sons.png'),
  'chaos-knights': require('../../assets/factions/chaos-knights.png'),
  'chaos-daemons': require('../../assets/factions/chaos-daemons.png'),
  'orks': require('../../assets/factions/orks.png'),
  'aeldari': require('../../assets/factions/aeldari.png'),
  'drukhari': require('../../assets/factions/drukhari.png'),
  'tyranids': require('../../assets/factions/tyranids.png'),
  'genestealer-cults': require('../../assets/factions/genestealer-cults.png'),
  'necrons': require('../../assets/factions/necrons.png'),
  'leagues-of-votann': require('../../assets/factions/leagues-of-votann.png'),
  'tau-empire': require('../../assets/factions/tau-empire.png'),
};

/** Emblema de una facción sobre un medallón con su color y el anillo de su bando. */
export function FactionIcon({ id, size = 40 }: { id: string | null | undefined; size?: number }) {
  const f = getFaction(id);
  const emblem = id ? FACTION_EMBLEM[id] : undefined;
  const ring = f ? ALLEGIANCE_RING[f.allegiance] : colors.border;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: 1.5,
        borderColor: ring,
        backgroundColor: colors.cardAlt,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <View
        style={{
          width: size * 0.8,
          height: size * 0.8,
          borderRadius: size * 0.4,
          backgroundColor: factionColor(id),
          opacity: 0.35,
          position: 'absolute',
        }}
      />
      {emblem ? (
        <Image source={emblem} style={{ width: size * 0.74, height: size * 0.74 }} resizeMode="contain" />
      ) : (
        <Text style={{ color: colors.text, fontWeight: '800', fontSize: size * 0.32 }}>?</Text>
      )}
    </View>
  );
}

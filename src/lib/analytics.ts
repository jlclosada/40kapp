// Analíticas de partidas: funciones puras (sin Supabase) para poder probarlas.
import { computeScore, type ScoreBreakdown } from './scoring.ts';
import type { MatchPlayer, RoundScore, SecondaryScore } from './types.ts';

export const ROUNDS = [1, 2, 3, 4, 5] as const;

/** Una partida terminada vista desde un jugador ("me") contra su rival ("opp"). */
export interface Game {
  matchId: string;
  playedAt: string;
  me: MatchPlayer;
  opp: MatchPlayer;
  rounds: RoundScore[];
  secondaries: SecondaryScore[];
}

export type Side = 'me' | 'opp';

const playerOf = (g: Game, side: Side) => (side === 'me' ? g.me : g.opp);

export function scoreOf(g: Game, side: Side): ScoreBreakdown {
  const p = playerOf(g, side);
  return computeScore({
    rounds: g.rounds.filter((r) => r.match_player_id === p.id).map((r) => ({ round: r.round, primary: r.primary_vp })),
    secondaries: g.secondaries
      .filter((s) => s.match_player_id === p.id && s.outcome === 'scored')
      .map((s) => ({ round: s.round, card: s.card, vp: s.vp })),
    secondaryMode: p.secondary_mode,
    battleReady: p.battle_ready,
  });
}

/** Puntos acumulados al final de cada ronda (sin el bonus de pintado, que no es de ninguna ronda). */
export function timeline(g: Game, side: Side): number[] {
  const sc = scoreOf(g, side);
  let acc = 0;
  return ROUNDS.map((n) => {
    const r = sc.rounds.find((x) => x.round === n);
    acc += r ? r.primary + r.secondary : 0;
    return acc;
  });
}

/**
 * Momento clave: la última ronda en que cambió quién iba por delante.
 * Devuelve null si el ganador fue por delante (o empatado) desde la ronda 1.
 */
export function turningPoint(me: number[], opp: number[]): number | null {
  const lead = me.map((v, i) => Math.sign(v - opp[i]));
  let last: number | null = null;
  for (let i = 1; i < lead.length; i++) {
    if (lead[i] !== 0 && lead[i] !== lead[i - 1]) last = i + 1;
  }
  return last;
}

export interface Rate {
  done: number;
  total: number;
}
export const pct = (r: Rate) => (r.total ? Math.round((1000 * r.done) / r.total) / 10 : 0);

export interface CardRate {
  card: string;
  overall: Rate;
  byRound: Record<number, Rate>;
  vp: number;
}

/**
 * Cuántas veces se completó cada secundaria.
 * - Tácticas: de las cartas robadas (sin contar las cambiadas), cuántas se completaron.
 *   Por ronda: de las veces que la carta estaba en la mano esa ronda, cuántas se completó en ella.
 *   Una carta que sigue en la mano al terminar la partida cuenta como no completada.
 * - Fijas: cada ronda es un intento; cuenta como completada si puntuó algo esa ronda.
 */
export function secondaryRates(games: Game[], side: Side): CardRate[] {
  const map = new Map<string, CardRate>();
  const get = (card: string) => {
    let r = map.get(card);
    if (!r) {
      r = { card, overall: { done: 0, total: 0 }, byRound: {}, vp: 0 };
      for (const n of ROUNDS) r.byRound[n] = { done: 0, total: 0 };
      map.set(card, r);
    }
    return r;
  };
  for (const g of games) {
    const p = playerOf(g, side);
    const mine = g.secondaries.filter((s) => s.match_player_id === p.id);
    if (p.secondary_mode === 'fixed') {
      for (const card of p.fixed_secondaries ?? []) {
        const r = get(card);
        for (const n of ROUNDS) {
          const vp = mine.filter((s) => s.card === card && s.round === n && s.outcome === 'scored').reduce((a, s) => a + s.vp, 0);
          r.byRound[n].total++;
          r.overall.total++;
          if (vp > 0) {
            r.byRound[n].done++;
            r.overall.done++;
            r.vp += vp;
          }
        }
      }
      continue;
    }
    for (const s of mine) {
      if (s.discard_reason === 'swap' || s.discard_reason === 'cp_swap') continue;
      const r = get(s.card);
      const scored = s.outcome === 'scored' && s.vp > 0;
      const from = s.drawn_round ?? s.round;
      const to = s.outcome === 'active' ? 5 : s.round;
      r.overall.total++;
      if (scored) {
        r.overall.done++;
        r.vp += s.vp;
      }
      for (let n = from; n <= Math.min(to, 5); n++) {
        r.byRound[n].total++;
        if (scored && n === s.round) r.byRound[n].done++;
      }
    }
  }
  return [...map.values()].sort((a, b) => b.overall.total - a.overall.total || pct(b.overall) - pct(a.overall));
}

export interface PrimaryRate {
  mission: string;
  games: number;
  avgVp: number;
  /** % de rondas en que puntuó algo, y PV medios por ronda. */
  byRound: Record<number, Rate & { vp: number }>;
}

export function primaryRates(games: Game[], side: Side): PrimaryRate[] {
  const map = new Map<string, PrimaryRate>();
  for (const g of games) {
    const p = playerOf(g, side);
    if (!p.primary_mission) continue;
    let r = map.get(p.primary_mission);
    if (!r) {
      r = { mission: p.primary_mission, games: 0, avgVp: 0, byRound: {} };
      for (const n of ROUNDS) r.byRound[n] = { done: 0, total: 0, vp: 0 };
      map.set(p.primary_mission, r);
    }
    const sc = scoreOf(g, side);
    r.avgVp = (r.avgVp * r.games + sc.primary) / (r.games + 1);
    r.games++;
    for (const n of ROUNDS) {
      const vp = sc.rounds.find((x) => x.round === n)?.primary ?? 0;
      r.byRound[n].total++;
      r.byRound[n].vp += vp;
      if (vp > 0) r.byRound[n].done++;
    }
  }
  return [...map.values()].sort((a, b) => b.games - a.games);
}

export interface Record3 {
  games: number;
  wins: number;
  losses: number;
  draws: number;
}

export function record(games: Game[]): Record3 {
  return {
    games: games.length,
    wins: games.filter((g) => g.me.result === 'win').length,
    losses: games.filter((g) => g.me.result === 'loss').length,
    draws: games.filter((g) => g.me.result === 'draw').length,
  };
}

/**
 * Probabilidad estimada de ganar contra una facción: tus resultados contra ella
 * (empate = media victoria), suavizados hacia tu % general para que 1-2 partidas no den 0% o 100%.
 */
export function winChance(all: Game[], oppFaction: string, myFaction?: string | null): { pct: number; games: number } {
  const pool = myFaction ? all.filter((g) => g.me.faction === myFaction) : all;
  const score = (gs: Game[]) => gs.reduce((a, g) => a + (g.me.result === 'win' ? 1 : g.me.result === 'draw' ? 0.5 : 0), 0);
  const prior = pool.length ? score(pool) / pool.length : 0.5;
  const vs = pool.filter((g) => g.opp.faction === oppFaction);
  const k = 3;
  const p = (score(vs) + k * prior) / (vs.length + k);
  return { pct: Math.round(p * 1000) / 10, games: vs.length };
}

/** Puntos medios acumulados por ronda (tú y rival) sobre varias partidas. */
export function averageTimeline(games: Game[]): { me: number[]; opp: number[] } {
  const me = [0, 0, 0, 0, 0];
  const opp = [0, 0, 0, 0, 0];
  for (const g of games) {
    timeline(g, 'me').forEach((v, i) => (me[i] += v));
    timeline(g, 'opp').forEach((v, i) => (opp[i] += v));
  }
  const n = Math.max(games.length, 1);
  return { me: me.map((v) => Math.round((10 * v) / n) / 10), opp: opp.map((v) => Math.round((10 * v) / n) / 10) };
}

// ───────────────────────── Análisis competitivo (facciones, destacamentos, cruces) ─────────────────────────

export type Dimension = 'faction' | 'detachment' | 'disposition' | 'primary';

/** Valores de una dimensión para un jugador. Un jugador con 2 destacamentos cuenta para los dos. */
export function keysOf(p: MatchPlayer, dim: Dimension): string[] {
  switch (dim) {
    case 'faction':
      return [p.faction];
    case 'detachment': {
      const list = p.detachments?.length ? p.detachments : p.detachment ? [p.detachment] : [];
      return list.map((d) => `${p.faction}::${d}`);
    }
    case 'disposition':
      return p.force_disposition ? [p.force_disposition] : [];
    case 'primary':
      return p.primary_mission ? [p.primary_mission] : [];
  }
}

export interface GroupStat {
  key: string;
  games: number;
  wins: number;
  draws: number;
  losses: number;
  /** % de victorias (empate = media victoria). */
  winRate: number;
  /** Límite inferior de Wilson al 90%: ordena sin premiar muestras pequeñas. */
  lower: number;
  avgVp: number;
  avgOppVp: number;
  avgPrimary: number;
  avgSecondary: number;
}

/** Intervalo de Wilson (z=1.645 → 90%) para una proporción. */
export function wilson(successes: number, n: number, z = 1.645): { low: number; high: number } {
  if (!n) return { low: 0, high: 0 };
  const p = successes / n;
  const d = 1 + (z * z) / n;
  const c = p + (z * z) / (2 * n);
  const m = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
  return { low: Math.max(0, (c - m) / d), high: Math.min(1, (c + m) / d) };
}

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Agrupa partidas por la clave que devuelve `keyFn` (una partida puede caer en varias claves). */
export function groupStats(games: Game[], keyFn: (g: Game) => string[]): GroupStat[] {
  const acc = new Map<string, { g: number; w: number; d: number; l: number; vp: number; ovp: number; pr: number; se: number }>();
  for (const g of games) {
    const me = scoreOf(g, 'me');
    const opp = scoreOf(g, 'opp');
    for (const key of new Set(keyFn(g))) {
      const a = acc.get(key) ?? { g: 0, w: 0, d: 0, l: 0, vp: 0, ovp: 0, pr: 0, se: 0 };
      a.g++;
      if (g.me.result === 'win') a.w++;
      else if (g.me.result === 'draw') a.d++;
      else if (g.me.result === 'loss') a.l++;
      a.vp += me.total;
      a.ovp += opp.total;
      a.pr += me.primary;
      a.se += me.secondary;
      acc.set(key, a);
    }
  }
  return [...acc.entries()]
    .map(([key, a]) => {
      const score = a.w + a.d / 2;
      return {
        key,
        games: a.g,
        wins: a.w,
        draws: a.d,
        losses: a.l,
        winRate: r1((100 * score) / a.g),
        lower: r1(100 * wilson(score, a.g).low),
        avgVp: r1(a.vp / a.g),
        avgOppVp: r1(a.ovp / a.g),
        avgPrimary: r1(a.pr / a.g),
        avgSecondary: r1(a.se / a.g),
      };
    })
    .sort((x, y) => y.lower - x.lower || y.games - x.games);
}

/**
 * Convierte partidas en "vistas" desde cada lado: una partida A–B da A vs B y B vs A.
 * Así cualquier jugador, facción o destacamento puede analizarse como "me".
 */
export function bothSides(games: Game[]): Game[] {
  const out: Game[] = [];
  const seen = new Set<string>();
  for (const g of games) {
    if (seen.has(g.matchId)) continue;
    seen.add(g.matchId);
    out.push(g, { ...g, me: g.opp, opp: g.me });
  }
  return out;
}

/** Vistas cuyo jugador "me" encaja en la dimensión y valor dados. */
export function filterBy(games: Game[], dim: Dimension, value: string | null, side: Side = 'me'): Game[] {
  if (!value) return games;
  return games.filter((g) => keysOf(side === 'me' ? g.me : g.opp, dim).includes(value));
}

/** Efecto de empezar primero: % de victorias jugando primero y segundo. */
export function firstTurnSplit(games: Game[]): { first: GroupStat | undefined; second: GroupStat | undefined } {
  const s = groupStats(
    games.filter((g) => g.me.first_turn || g.opp.first_turn),
    (g) => [g.me.first_turn ? 'first' : 'second'],
  );
  return { first: s.find((x) => x.key === 'first'), second: s.find((x) => x.key === 'second') };
}

/** Etiqueta legible de una clave de destacamento ("faccion::Nombre"). */
export function detachmentName(key: string): { faction: string; name: string } {
  const [faction, ...rest] = key.split('::');
  return { faction, name: rest.join('::') };
}

export interface CardGroupStat {
  key: string;
  rate: Rate;
  /** PV totales con esa carta. */
  vp: number;
  /** PV medios por cada vez que se roba (o por ronda, en fijas): mide lo que rinde la carta. */
  perDraw: number;
  /** PV medios cuando se completa. */
  whenDone: number;
}

export const cardPoints = (r: { overall: Rate; vp: number }) => ({
  perDraw: r.overall.total ? r1(r.vp / r.overall.total) : 0,
  whenDone: r.overall.done ? r1(r.vp / r.overall.done) : 0,
});

/** Rendimiento de una secundaria según el grupo del jugador (facción, destacamento…). */
export function cardByGroup(games: Game[], card: string, keyFn: (g: Game) => string[]): CardGroupStat[] {
  const groups = new Map<string, Game[]>();
  for (const g of games) for (const k of new Set(keyFn(g))) groups.set(k, [...(groups.get(k) ?? []), g]);
  const out: CardGroupStat[] = [];
  for (const [key, gs] of groups) {
    const r = secondaryRates(gs, 'me').find((x) => x.card === card);
    if (!r || r.overall.total === 0) continue;
    out.push({ key, rate: r.overall, vp: r.vp, ...cardPoints(r) });
  }
  return out.sort((a, b) => b.perDraw - a.perDraw || b.rate.total - a.rate.total);
}

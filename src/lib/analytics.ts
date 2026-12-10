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

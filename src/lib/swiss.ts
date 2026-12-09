// Emparejamientos suizos y clasificación, válidos para jugadores y para equipos.
// Puntuación: victoria 3, empate 1, derrota 0. Desempate: diferencia de PV,
// después PV a favor y después fuerza de calendario (SoS: puntos de los rivales).
// Un bye cuenta como victoria sin PV.

export interface GameRecord {
  a: string;
  b: string | null; // null = bye
  vpA: number | null;
  vpB: number | null;
}

export interface Standing {
  id: string;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  points: number;
  vpFor: number;
  vpAgainst: number;
  vpDiff: number;
  sos: number;
  hadBye: boolean;
  opponents: string[];
}

export const POINTS = { win: 3, draw: 1, loss: 0 } as const;

export function isReported(g: GameRecord): boolean {
  return g.b === null || (g.vpA !== null && g.vpB !== null);
}

export function computeStandings(ids: string[], games: GameRecord[]): Standing[] {
  const table = new Map<string, Standing>(
    ids.map((id) => [
      id,
      { id, played: 0, wins: 0, draws: 0, losses: 0, points: 0, vpFor: 0, vpAgainst: 0, vpDiff: 0, sos: 0, hadBye: false, opponents: [] },
    ]),
  );

  for (const g of games) {
    const a = table.get(g.a);
    if (!a) continue;
    if (g.b === null) {
      a.played++;
      a.wins++;
      a.hadBye = true;
      continue;
    }
    const b = table.get(g.b);
    if (!b) continue;
    a.opponents.push(b.id);
    b.opponents.push(a.id);
    if (g.vpA === null || g.vpB === null) continue;
    a.played++;
    b.played++;
    a.vpFor += g.vpA;
    a.vpAgainst += g.vpB;
    b.vpFor += g.vpB;
    b.vpAgainst += g.vpA;
    if (g.vpA > g.vpB) {
      a.wins++;
      b.losses++;
    } else if (g.vpA < g.vpB) {
      b.wins++;
      a.losses++;
    } else {
      a.draws++;
      b.draws++;
    }
  }

  for (const s of table.values()) {
    s.points = s.wins * POINTS.win + s.draws * POINTS.draw;
    s.vpDiff = s.vpFor - s.vpAgainst;
  }
  for (const s of table.values()) {
    s.sos = s.opponents.reduce((sum, o) => sum + (table.get(o)?.points ?? 0), 0);
  }

  return [...table.values()].sort(compareStandings);
}

export function compareStandings(x: Standing, y: Standing): number {
  return (
    y.points - x.points ||
    y.vpDiff - x.vpDiff ||
    y.vpFor - x.vpFor ||
    y.sos - x.sos ||
    x.id.localeCompare(y.id)
  );
}

export interface Pair {
  a: string;
  b: string | null; // null = bye
}

/**
 * Empareja la siguiente ronda. `standings` debe venir ordenada (computeStandings).
 * Evita repetir rival y da el bye al peor clasificado que aún no lo haya tenido.
 * Si no hay forma de evitar todas las repeticiones, las permite.
 */
export function pairNextRound(standings: Standing[], shuffle?: (ids: string[]) => string[]): Pair[] {
  let order = standings.map((s) => s.id);
  const firstRound = standings.every((s) => s.played === 0 && !s.hadBye);
  if (firstRound && shuffle) order = shuffle(order);

  const byId = new Map(standings.map((s) => [s.id, s]));
  const pairs: Pair[] = [];

  if (order.length % 2 === 1) {
    const byeId = [...order].reverse().find((id) => !byId.get(id)?.hadBye) ?? order[order.length - 1];
    order = order.filter((id) => id !== byeId);
    pairs.push({ a: byeId, b: null });
  }

  const played = (x: string, y: string) => byId.get(x)?.opponents.includes(y) ?? false;
  const strict = backtrack(order, played);
  const result = strict ?? backtrack(order, () => false)!;
  return [...result, ...pairs];
}

function backtrack(pool: string[], played: (x: string, y: string) => boolean): Pair[] | null {
  if (pool.length === 0) return [];
  const [first, ...rest] = pool;
  for (let i = 0; i < rest.length; i++) {
    const opp = rest[i];
    if (played(first, opp)) continue;
    const remaining = [...rest.slice(0, i), ...rest.slice(i + 1)];
    const sub = backtrack(remaining, played);
    if (sub) return [{ a: first, b: opp }, ...sub];
  }
  return null;
}

export function fisherYates<T>(items: T[], random: () => number = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

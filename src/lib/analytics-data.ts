import type { Game } from './analytics';
import { supabase } from './supabase';
import type { MatchPlayer, RoundScore, SecondaryScore } from './types';

type Player = MatchPlayer & { match: { played_at: string } | null };

/** Consulta `.in()` en trozos para no pasarse del tamaño de URL. */
async function inChunks<T>(table: string, column: string, ids: string[], select = '*'): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; i < ids.length; i += 150) {
    const { data } = await supabase.from(table).select(select).in(column, ids.slice(i, i + 150));
    out.push(...((data ?? []) as T[]));
  }
  return out;
}

/** Monta las partidas (vistas desde `viewer` si se da; si no, desde el asiento 1). */
async function buildGames(matchIds: string[], viewer?: string): Promise<Game[]> {
  if (matchIds.length === 0) return [];
  const players = await inChunks<Player>(
    'match_players',
    'match_id',
    matchIds,
    '*, profile:profiles(username, display_name), match:matches(played_at)',
  );
  const ids = players.map((p) => p.id);
  const [rounds, secs] = await Promise.all([
    inChunks<RoundScore>('round_scores', 'match_player_id', ids),
    inChunks<SecondaryScore>('secondary_scores', 'match_player_id', ids),
  ]);
  const games: Game[] = [];
  for (const id of matchIds) {
    const pair = players.filter((p) => p.match_id === id).sort((a, b) => a.seat - b.seat);
    const me = viewer ? pair.find((p) => p.user_id === viewer) : pair[0];
    const opp = pair.find((p) => p !== me);
    if (!me || !opp) continue;
    const pids = new Set([me.id, opp.id]);
    games.push({
      matchId: id,
      playedAt: me.match?.played_at ?? '',
      me,
      opp,
      rounds: rounds.filter((r) => pids.has(r.match_player_id)),
      secondaries: secs.filter((s) => pids.has(s.match_player_id)),
    });
  }
  return games.sort((a, b) => b.playedAt.localeCompare(a.playedAt));
}

/** Todas las partidas terminadas de un usuario, cada una vista desde su lado. */
export async function loadGames(userId: string): Promise<Game[]> {
  const { data } = await supabase
    .from('match_players')
    .select('match_id, match:matches!inner(status)')
    .eq('user_id', userId)
    .eq('match.status', 'finished');
  return buildGames([...new Set((data ?? []).map((r) => r.match_id as string))], userId);
}

/** Todas las partidas terminadas de la comunidad (las más recientes primero). */
export async function loadAllGames(limit = 2000): Promise<Game[]> {
  const { data } = await supabase
    .from('matches')
    .select('id')
    .eq('status', 'finished')
    .order('played_at', { ascending: false })
    .limit(limit);
  return buildGames((data ?? []).map((m) => m.id as string));
}

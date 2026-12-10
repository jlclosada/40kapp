import type { Game } from './analytics';
import { supabase } from './supabase';
import type { MatchPlayer, RoundScore, SecondaryScore } from './types';

/** Carga todas las partidas terminadas de un usuario, cada una vista desde su lado. */
export async function loadGames(userId: string): Promise<Game[]> {
  const { data: mine } = await supabase
    .from('match_players')
    .select('match_id, match:matches!inner(status, played_at)')
    .eq('user_id', userId)
    .eq('match.status', 'finished');
  const matchIds = [...new Set((mine ?? []).map((r) => r.match_id as string))];
  if (matchIds.length === 0) return [];
  const { data: ps } = await supabase
    .from('match_players')
    .select('*, profile:profiles(username, display_name), match:matches(played_at)')
    .in('match_id', matchIds);
  const players = (ps ?? []) as (MatchPlayer & { match: { played_at: string } | null })[];
  const ids = players.map((p) => p.id);
  const [{ data: rs }, { data: ss }] = await Promise.all([
    supabase.from('round_scores').select('*').in('match_player_id', ids),
    supabase.from('secondary_scores').select('*').in('match_player_id', ids),
  ]);
  const rounds = (rs ?? []) as RoundScore[];
  const secs = (ss ?? []) as SecondaryScore[];
  const games: Game[] = [];
  for (const id of matchIds) {
    const pair = players.filter((p) => p.match_id === id);
    const me = pair.find((p) => p.user_id === userId);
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

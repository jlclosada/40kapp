import { computeStandings, type GameRecord, type Standing } from './swiss';
import { supabase } from './supabase';
import type { Profile } from './types';

export type TournamentFormat = 'individual' | 'team';
export type TournamentStatus = 'registration' | 'in_progress' | 'finished';

export interface Tournament {
  id: string;
  organizer_id: string;
  name: string;
  format: TournamentFormat;
  team_size: number | null;
  points_limit: number;
  rounds: number;
  status: TournamentStatus;
  starts_on: string | null;
  location: string | null;
}

export interface Team {
  id: string;
  tournament_id: string;
  name: string;
  captain_id: string | null;
  /** Equipo permanente del que viene (Mi equipo). */
  club_team_id: string | null;
}

export interface Entry {
  id: string;
  tournament_id: string;
  /** null si es un jugador sin cuenta inscrito por su capitán. */
  user_id: string | null;
  guest_name: string | null;
  team_id: string | null;
  faction: string | null;
  detachment: string | null;
  detachments: string[];
  army_list: string | null;
  army_list_id: string | null;
  dropped: boolean;
  profile?: Pick<Profile, 'username' | 'display_name'> | null;
}

export interface TRound {
  id: string;
  tournament_id: string;
  number: number;
  deployment: string | null;
  status: 'pending' | 'paired' | 'finished';
}

export interface Pairing {
  id: string;
  round_id: string;
  table_number: number | null;
  entry_a: string | null;
  entry_b: string | null;
  team_a: string | null;
  team_b: string | null;
  parent_pairing_id: string | null;
  vp_a: number | null;
  vp_b: number | null;
}

export interface TournamentData {
  tournament: Tournament;
  teams: Team[];
  entries: Entry[];
  rounds: TRound[];
  pairings: Pairing[];
  /** Partida de la app jugada en cada emparejamiento (pairing_id → match id). */
  matchByPairing: Record<string, string>;
}

export async function loadTournament(id: string): Promise<TournamentData | null> {
  const { data: tournament } = await supabase.from('tournaments').select('*').eq('id', id).single();
  if (!tournament) return null;
  const [teams, entries, rounds] = await Promise.all([
    supabase.from('tournament_teams').select('*').eq('tournament_id', id).order('name'),
    supabase
      .from('tournament_entries')
      .select('*, profile:profiles(username, display_name)')
      .eq('tournament_id', id),
    supabase.from('tournament_rounds').select('*').eq('tournament_id', id).order('number'),
  ]);
  const roundIds = (rounds.data ?? []).map((r) => r.id);
  const pairings = roundIds.length
    ? await supabase.from('pairings').select('*').in('round_id', roundIds).order('table_number')
    : { data: [] };
  const pairingIds = ((pairings.data as Pairing[]) ?? []).map((p) => p.id);
  const matches = pairingIds.length
    ? await supabase.from('matches').select('id, pairing_id, played_at').in('pairing_id', pairingIds).order('played_at')
    : { data: [] };
  const matchByPairing: Record<string, string> = {};
  for (const m of (matches.data as { id: string; pairing_id: string }[]) ?? []) matchByPairing[m.pairing_id] ??= m.id;
  return {
    tournament: tournament as Tournament,
    teams: (teams.data as Team[]) ?? [],
    entries: (entries.data as Entry[]) ?? [],
    rounds: (rounds.data as TRound[]) ?? [],
    pairings: (pairings.data as Pairing[]) ?? [],
    matchByPairing,
  };
}

export const entryName = (e: Entry | undefined) =>
  e?.profile?.display_name || e?.profile?.username || e?.guest_name || 'Jugador';

/** Resultado de un emparejamiento de equipos: suma de PV de sus mesas (null si falta alguna). */
export function teamPairingVp(p: Pairing, boards: Pairing[]): { a: number | null; b: number | null } {
  const mine = boards.filter((x) => x.parent_pairing_id === p.id);
  if (mine.length === 0 || mine.some((x) => x.vp_a === null || x.vp_b === null)) return { a: null, b: null };
  return {
    a: mine.reduce((s, x) => s + (x.vp_a ?? 0), 0),
    b: mine.reduce((s, x) => s + (x.vp_b ?? 0), 0),
  };
}

/** Partidas de primer nivel (jugador vs jugador, o equipo vs equipo) en formato GameRecord. */
export function gameRecords(data: TournamentData): GameRecord[] {
  const top = data.pairings.filter((p) => !p.parent_pairing_id);
  if (data.tournament.format === 'individual') {
    return top
      .filter((p) => p.entry_a)
      .map((p) => ({ a: p.entry_a!, b: p.entry_b, vpA: p.vp_a, vpB: p.vp_b }));
  }
  const boards = data.pairings.filter((p) => p.parent_pairing_id);
  return top
    .filter((p) => p.team_a)
    .map((p) => {
      const vp = teamPairingVp(p, boards);
      return { a: p.team_a!, b: p.team_b, vpA: p.team_b ? vp.a : null, vpB: p.team_b ? vp.b : null };
    });
}

export function competitorIds(data: TournamentData): string[] {
  return data.tournament.format === 'individual'
    ? data.entries.filter((e) => !e.dropped).map((e) => e.id)
    : data.teams.map((t) => t.id);
}

export function standingsFor(data: TournamentData): Standing[] {
  return computeStandings(competitorIds(data), gameRecords(data));
}

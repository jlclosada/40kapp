import type { MatchResult, SecondaryMode } from './scoring';

export interface Profile {
  id: string;
  username: string;
  display_name: string | null;
  favourite_faction: string | null;
}

export type MatchStatus = 'setup' | 'in_progress' | 'finished' | 'abandoned';

export interface Match {
  id: string;
  created_by: string;
  status: MatchStatus;
  points_limit: number;
  deployment: string | null;
  twist: string | null;
  terrain_layout: string | null;
  current_round: number;
  pairing_id: string | null;
  played_at: string;
  finished_at: string | null;
  notes: string | null;
}

export interface MatchPlayer {
  id: string;
  match_id: string;
  seat: 1 | 2;
  user_id: string | null;
  guest_name: string | null;
  faction: string;
  detachment: string | null;
  detachments: string[];
  army_list: string | null;
  force_disposition: string | null;
  primary_mission: string | null;
  role: 'attacker' | 'defender' | null;
  secondary_mode: SecondaryMode | null;
  fixed_secondaries: string[];
  battle_ready: boolean;
  first_turn: boolean;
  deploys_first: boolean;
  total_vp: number | null;
  result: MatchResult | null;
  profile?: Pick<Profile, 'username' | 'display_name'> | null;
}

export interface RoundScore {
  id: string;
  match_player_id: string;
  round: number;
  primary_vp: number;
  cp_spent: number;
  /** Condiciones de la primaria marcadas en la ronda. */
  primary_detail?: Record<string, number> | null;
}

export interface SecondaryScore {
  id: string;
  match_player_id: string;
  round: number;
  card: string;
  vp: number;
  outcome: 'active' | 'scored' | 'discarded';
  /** Ronda en que se robó (tácticas). */
  drawn_round?: number | null;
  /** Motivo del descarte: normal, cambio gratuito o cambio por 1 PM. */
  discard_reason?: 'normal' | 'swap' | 'cp_swap' | null;
  /** Condiciones de la carta marcadas. */
  detail?: Record<string, number> | null;
}

export function playerName(p: Pick<MatchPlayer, 'guest_name' | 'profile'>): string {
  return p.profile?.display_name || p.profile?.username || p.guest_name || 'Jugador';
}

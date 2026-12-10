import { supabase } from '@/lib/supabase';

export interface ClubTeam {
  id: string;
  name: string;
  captain_id: string;
  created_at: string;
}

export interface TeamMember {
  team_id: string;
  user_id: string;
  status: 'invited' | 'active';
  profile?: { username: string; display_name: string | null } | null;
}

export const memberName = (m: TeamMember) => m.profile?.display_name || m.profile?.username || 'Jugador';

/** Miembros activos e invitados de un equipo. */
export async function membersOf(teamId: string): Promise<TeamMember[]> {
  const { data } = await supabase
    .from('team_members')
    .select('*, profile:profiles(username, display_name)')
    .eq('team_id', teamId)
    .order('created_at');
  return (data as TeamMember[]) ?? [];
}

/** Equipo activo del usuario (solo puede tener uno) e invitaciones pendientes. */
export async function myTeamState(userId: string) {
  const { data } = await supabase
    .from('team_members')
    .select('status, team:teams(*)')
    .eq('user_id', userId);
  const rows = (data as unknown as { status: TeamMember['status']; team: ClubTeam }[]) ?? [];
  return {
    team: rows.find((r) => r.status === 'active')?.team ?? null,
    invites: rows.filter((r) => r.status === 'invited').map((r) => r.team),
  };
}

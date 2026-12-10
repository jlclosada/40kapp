import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, Text } from 'react-native';
import { Button, Card, Label, Muted, Screen, StatRow, styles } from '@/components/ui';
import { getFaction } from '@/data/factions';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import type { Profile } from '@/lib/types';

interface PlayerStats {
  games: number;
  wins: number;
  losses: number;
  draws: number;
  win_rate: number | null;
  avg_vp: number | null;
}
interface FactionRow {
  faction: string;
  games: number;
  wins: number;
  win_rate: number | null;
}

export default function ProfileScreen() {
  const { session } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [stats, setStats] = useState<PlayerStats | null>(null);
  const [factions, setFactions] = useState<FactionRow[]>([]);

  useFocusEffect(
    useCallback(() => {
      if (!session) return;
      const uid = session.user.id;
      supabase.from('profiles').select('*').eq('id', uid).single().then(({ data }) => setProfile(data as Profile));
      supabase.from('player_stats').select('*').eq('user_id', uid).maybeSingle().then(({ data }) => setStats(data as PlayerStats | null));
      supabase
        .from('player_faction_stats')
        .select('*')
        .eq('user_id', uid)
        .order('games', { ascending: false })
        .then(({ data }) => setFactions((data as FactionRow[]) ?? []));
    }, [session]),
  );

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ padding: 16 }}>
        <Card>
          <Text style={styles.title}>{profile?.display_name ?? profile?.username ?? '…'}</Text>
          <Muted>@{profile?.username}</Muted>
        </Card>
        <Card>
          <Label>Resumen</Label>
          {stats ? (
            <>
              <StatRow label="Partidas" value={stats.games} />
              <StatRow label="Victorias / Derrotas / Empates" value={`${stats.wins} / ${stats.losses} / ${stats.draws}`} />
              <StatRow label="% de victorias" value={`${stats.win_rate ?? 0}%`} />
              <StatRow label="PV medios" value={stats.avg_vp ?? 0} />
            </>
          ) : (
            <Muted>Aún no has terminado ninguna partida.</Muted>
          )}
        </Card>
        {factions.length > 0 && (
          <Card>
            <Label>Por facción</Label>
            {factions.map((f) => (
              <StatRow
                key={f.faction}
                label={`${getFaction(f.faction)?.name ?? f.faction} (${f.games})`}
                value={`${f.win_rate ?? 0}%`}
              />
            ))}
          </Card>
        )}
        <Button title="Ver mis estadísticas" onPress={() => router.push('/analytics')} />
        <Button variant="secondary" title="Cerrar sesión" onPress={() => supabase.auth.signOut()} />
      </ScrollView>
    </Screen>
  );
}

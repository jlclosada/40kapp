import { Link, router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, Text } from 'react-native';
import { Button, Card, colors, Muted, Screen, styles } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import type { Tournament } from '@/lib/tournaments';

const STATUS: Record<Tournament['status'], string> = {
  registration: 'Inscripción abierta',
  in_progress: 'En juego',
  finished: 'Terminado',
};

export default function Tournaments() {
  const [rows, setRows] = useState<Tournament[]>([]);
  const [loading, setLoading] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase.from('tournaments').select('*').order('created_at', { ascending: false }).limit(100);
    setRows((data as Tournament[]) ?? []);
    const { data: admin } = await supabase.rpc('is_app_admin');
    setIsAdmin(admin === true);
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return (
    <Screen>
      <FlatList
        contentContainerStyle={{ padding: 16 }}
        data={rows}
        keyExtractor={(t) => t.id}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.accent} />}
        ListHeaderComponent={
          isAdmin ? <Button title="Crear torneo" onPress={() => router.push('/tournament/new')} /> : undefined
        }
        ListEmptyComponent={!loading ? <Muted>No hay torneos todavía.</Muted> : undefined}
        renderItem={({ item }) => (
          <Link href={{ pathname: '/tournament/[id]', params: { id: item.id } }} asChild>
            <Pressable>
              <Card>
                <Text style={[styles.text, { fontWeight: '700' }]}>{item.name}</Text>
                <Muted>
                  {item.format === 'team' ? `Por equipos de ${item.team_size}` : 'Individual'} · {item.points_limit} pts ·{' '}
                  {item.rounds} rondas
                </Muted>
                <Muted>
                  {STATUS[item.status]}
                  {item.starts_on ? ` · ${item.starts_on}` : ''}
                  {item.location ? ` · ${item.location}` : ''}
                </Muted>
              </Card>
            </Pressable>
          </Link>
        )}
      />
    </Screen>
  );
}

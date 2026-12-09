import { Link, router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import { Button, Card, colors, Muted, Screen, styles } from '@/components/ui';
import { getFaction } from '@/data/factions';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { playerName, type Match, type MatchPlayer } from '@/lib/types';

type Row = Match & { match_players: MatchPlayer[] };

export default function Matches() {
  const { session } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    // Partidas en las que juego o que he creado.
    const { data: mine } = await supabase.from('match_players').select('match_id').eq('user_id', session.user.id);
    const ids = (mine ?? []).map((m) => m.match_id);
    const filter = ids.length
      ? `created_by.eq.${session.user.id},id.in.(${ids.join(',')})`
      : `created_by.eq.${session.user.id}`;
    const { data } = await supabase
      .from('matches')
      .select('*, match_players(*, profile:profiles(username, display_name))')
      .or(filter)
      .order('played_at', { ascending: false })
      .limit(100);
    setRows((data as Row[]) ?? []);
    setLoading(false);
  }, [session]);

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
        keyExtractor={(m) => m.id}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.accent} />}
        ListHeaderComponent={
          <View style={{ marginBottom: 8 }}>
            <Button title="Nueva partida 1 vs 1" onPress={() => router.push('/match/new')} />
            <Button variant="secondary" title="Torneos" onPress={() => router.push('/tournaments')} />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Button variant="secondary" title="Mi perfil" onPress={() => router.push('/profile')} />
              </View>
              <View style={{ flex: 1 }}>
                <Button variant="secondary" title="Metagame" onPress={() => router.push('/stats')} />
              </View>
            </View>
          </View>
        }
        ListEmptyComponent={!loading ? <Muted>Todavía no hay partidas. ¡Crea la primera!</Muted> : undefined}
        renderItem={({ item }) => {
          const [a, b] = [...item.match_players].sort((x, y) => x.seat - y.seat);
          return (
            <Link href={{ pathname: '/match/[id]', params: { id: item.id } }} asChild>
              <Pressable>
                <Card>
                  <Text style={[styles.text, { fontWeight: '700' }]}>
                    {a ? playerName(a) : '?'} vs {b ? playerName(b) : '?'}
                  </Text>
                  <Muted>
                    {getFaction(a?.faction)?.name ?? a?.faction} vs {getFaction(b?.faction)?.name ?? b?.faction}
                  </Muted>
                  <Muted>
                    {item.deployment ?? 'Sin despliegue'} ·{' '}
                    {item.status === 'finished'
                      ? `Final ${a?.total_vp ?? 0} – ${b?.total_vp ?? 0}`
                      : `En curso, ronda ${item.current_round}`}
                  </Muted>
                </Card>
              </Pressable>
            </Link>
          );
        }}
      />
    </Screen>
  );
}

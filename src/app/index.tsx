import { Link, router, Stack, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import { FactionIcon, Icon, type IconName } from '@/components/icons';
import { colors, Muted, radius, Screen, styles } from '@/components/ui';
import { getFaction } from '@/data/factions';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { playerName, type Match, type MatchPlayer } from '@/lib/types';

type Row = Match & { match_players: MatchPlayer[] };

function Tile({ icon, title, subtitle, onPress, primary }: { icon: IconName; title: string; subtitle: string; onPress: () => void; primary?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        minHeight: 112,
        borderRadius: radius.lg,
        padding: 14,
        justifyContent: 'space-between',
        backgroundColor: primary ? colors.accent : colors.card,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <View
        style={{
          width: 38,
          height: 38,
          borderRadius: 19,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: primary ? 'rgba(15,23,34,0.12)' : colors.accentSoft,
        }}
      >
        <Icon name={icon} color={primary ? colors.onAccent : colors.accent} />
      </View>
      <View>
        <Text style={{ color: primary ? colors.onAccent : colors.text, fontSize: 16, fontWeight: '700' }}>{title}</Text>
        <Text style={{ color: primary ? 'rgba(15,23,34,0.7)' : colors.muted, fontSize: 12, marginTop: 2 }}>{subtitle}</Text>
      </View>
    </Pressable>
  );
}

function SmallLink({ icon, title, onPress }: { icon: IconName; title: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        padding: 12,
        borderRadius: radius.md,
        backgroundColor: colors.card,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <Icon name={icon} size={18} color={colors.muted} />
      <Text style={{ color: colors.text, fontSize: 14 }}>{title}</Text>
    </Pressable>
  );
}

export default function Home() {
  const { session } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState('');

  const load = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    const { data: me } = await supabase.from('profiles').select('username, display_name').eq('id', session.user.id).maybeSingle();
    setName(me?.display_name || me?.username || '');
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
      .neq('status', 'setup')
      .order('played_at', { ascending: false })
      .limit(50);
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
      <Stack.Screen options={{ title: '', headerShadowVisible: false }} />
      <FlatList
        contentContainerStyle={{ padding: 16, paddingTop: 4 }}
        data={rows}
        keyExtractor={(m) => m.id}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.accent} />}
        ListHeaderComponent={
          <View style={{ marginBottom: 8 }}>
            <Text style={{ color: colors.muted, fontSize: 15 }}>Hola{name ? `, ${name}` : ''}</Text>
            <Text style={[styles.title, { fontSize: 28, marginBottom: 16 }]}>¿Qué jugamos hoy?</Text>
            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 10 }}>
              <Tile primary icon="swords" title="Nueva partida" subtitle="1 contra 1" onPress={() => router.push('/match/new')} />
              <Tile icon="trophy" title="Torneos" subtitle="Inscríbete y juega" onPress={() => router.push('/tournaments')} />
            </View>
            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 10 }}>
              <SmallLink icon="qr" title="Unirme a una partida (QR o código)" onPress={() => router.push('/join')} />
            </View>
            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 10 }}>
              <Tile icon="list" title="Mis listas" subtitle="Guarda tus ejércitos" onPress={() => router.push('/lists')} />
              <Tile icon="users" title="Mi equipo" subtitle="Tu equipo de torneos" onPress={() => router.push('/team')} />
            </View>
            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 22 }}>
              <SmallLink icon="user" title="Mi perfil" onPress={() => router.push('/profile')} />
              <SmallLink icon="chart" title="Estadísticas" onPress={() => router.push('/analytics')} />
              <SmallLink icon="chart" title="Análisis" onPress={() => router.push('/stats')} />
            </View>
            <Text style={{ color: colors.text, fontSize: 18, fontWeight: '700', marginBottom: 10 }}>Tus partidas</Text>
          </View>
        }
        ListEmptyComponent={
          !loading ? (
            <View style={[styles.card, { alignItems: 'center', paddingVertical: 28 }]}>
              <Icon name="dice" size={30} color={colors.muted} />
              <Muted>Todavía no hay partidas. ¡Crea la primera!</Muted>
            </View>
          ) : undefined
        }
        renderItem={({ item }) => {
          const [a, b] = [...item.match_players].sort((x, y) => x.seat - y.seat);
          const finished = item.status === 'finished';
          return (
            <Link href={{ pathname: '/match/[id]', params: { id: item.id } }} asChild>
              <Pressable>
                <View style={[styles.card, { flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
                  <View style={{ flexDirection: 'row' }}>
                    <FactionIcon id={a?.faction} size={36} />
                    <View style={{ marginLeft: -8 }}>
                      <FactionIcon id={b?.faction} size={36} />
                    </View>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.text, { fontWeight: '600' }]} numberOfLines={1}>
                      {a ? playerName(a) : '?'} vs {b ? playerName(b) : '?'}
                    </Text>
                    <Text style={[styles.muted, { fontSize: 13 }]} numberOfLines={1}>
                      {getFaction(a?.faction)?.name ?? '—'} vs {getFaction(b?.faction)?.name ?? '—'}
                    </Text>
                  </View>
                  <View
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                      borderRadius: 12,
                      backgroundColor: finished ? colors.cardAlt : colors.accentSoft,
                    }}
                  >
                    <Text style={{ color: finished ? colors.text : colors.accent, fontWeight: '700', fontSize: 13 }}>
                      {finished ? `${a?.total_vp ?? 0} – ${b?.total_vp ?? 0}` : `Ronda ${item.current_round}`}
                    </Text>
                  </View>
                </View>
              </Pressable>
            </Link>
          );
        }}
      />
    </Screen>
  );
}

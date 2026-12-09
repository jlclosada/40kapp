import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { Button, Card, Chip, colors, Label, Muted, Picker, Screen, Stepper, styles } from '@/components/ui';
import { getFaction } from '@/data/factions';
import { DispositionBadge } from '@/components/army';
import { LayoutViewer } from '@/components/layout-viewer';
import { BATTLE_ROUNDS, SECONDARIES, type ForceDisposition, type LayoutOption } from '@/data/missions';
import { CAPS, computeScore, resultFor, type ScoreBreakdown } from '@/lib/scoring';
import { supabase } from '@/lib/supabase';
import { playerName, type Match, type MatchPlayer, type RoundScore, type SecondaryScore } from '@/lib/types';

export default function MatchScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [match, setMatch] = useState<Match | null>(null);
  const [players, setPlayers] = useState<MatchPlayer[]>([]);
  const [rounds, setRounds] = useState<RoundScore[]>([]);
  const [secondaries, setSecondaries] = useState<SecondaryScore[]>([]);
  const [round, setRound] = useState(1);
  const [showLists, setShowLists] = useState(false);
  const [showLayout, setShowLayout] = useState(false);

  const load = useCallback(async () => {
    const { data: m } = await supabase.from('matches').select('*').eq('id', id).single();
    const { data: ps } = await supabase
      .from('match_players')
      .select('*, profile:profiles(username, display_name)')
      .eq('match_id', id)
      .order('seat');
    const playerIds = (ps ?? []).map((p) => p.id);
    const [{ data: rs }, { data: ss }] = await Promise.all([
      supabase.from('round_scores').select('*').in('match_player_id', playerIds),
      supabase.from('secondary_scores').select('*').in('match_player_id', playerIds),
    ]);
    setMatch(m as Match);
    setPlayers((ps as MatchPlayer[]) ?? []);
    setRounds((rs as RoundScore[]) ?? []);
    setSecondaries((ss as SecondaryScore[]) ?? []);
    if (m) setRound(m.current_round);
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const scores = useMemo(() => {
    const out: Record<string, ScoreBreakdown> = {};
    for (const p of players) {
      out[p.id] = computeScore({
        rounds: rounds.filter((r) => r.match_player_id === p.id).map((r) => ({ round: r.round, primary: r.primary_vp })),
        secondaries: secondaries
          .filter((s) => s.match_player_id === p.id && s.outcome === 'scored')
          .map((s) => ({ round: s.round, card: s.card, vp: s.vp })),
        secondaryMode: p.secondary_mode,
        battleReady: p.battle_ready,
      });
    }
    return out;
  }, [players, rounds, secondaries]);

  if (!match) {
    return (
      <Screen>
        <ActivityIndicator color={colors.accent} style={{ marginTop: 40 }} />
      </Screen>
    );
  }

  const finished = match.status === 'finished';

  async function setPrimary(p: MatchPlayer, vp: number) {
    const existing = rounds.find((r) => r.match_player_id === p.id && r.round === round);
    const optimistic: RoundScore = existing
      ? { ...existing, primary_vp: vp }
      : { id: `tmp-${p.id}-${round}`, match_player_id: p.id, round, primary_vp: vp, cp_spent: 0 };
    setRounds((rs) => [...rs.filter((r) => r !== existing), optimistic]);
    const { data, error } = await supabase
      .from('round_scores')
      .upsert({ match_player_id: p.id, round, primary_vp: vp }, { onConflict: 'match_player_id,round' })
      .select()
      .single();
    if (error) Alert.alert('Error', error.message);
    else setRounds((rs) => [...rs.filter((r) => !(r.match_player_id === p.id && r.round === round)), data as RoundScore]);
  }

  async function addSecondary(p: MatchPlayer, card: string, outcome: 'scored' | 'discarded') {
    const { data, error } = await supabase
      .from('secondary_scores')
      .insert({ match_player_id: p.id, round, card, vp: 0, outcome })
      .select()
      .single();
    if (error) return Alert.alert('Error', error.message);
    setSecondaries((ss) => [...ss, data as SecondaryScore]);
  }

  async function setSecondaryVp(s: SecondaryScore, vp: number) {
    setSecondaries((ss) => ss.map((x) => (x.id === s.id ? { ...x, vp } : x)));
    const { error } = await supabase.from('secondary_scores').update({ vp }).eq('id', s.id);
    if (error) Alert.alert('Error', error.message);
  }

  async function removeSecondary(s: SecondaryScore) {
    setSecondaries((ss) => ss.filter((x) => x.id !== s.id));
    await supabase.from('secondary_scores').delete().eq('id', s.id);
  }

  async function goToRound(n: number) {
    setRound(n);
    if (!finished && n > match!.current_round) {
      await supabase.from('matches').update({ current_round: n }).eq('id', match!.id);
      setMatch({ ...match!, current_round: n });
    }
  }

  async function finish() {
    const [a, b] = players;
    const ta = scores[a.id].total;
    const tb = scores[b.id].total;
    await Promise.all([
      supabase.from('match_players').update({ total_vp: ta, result: resultFor(ta, tb) }).eq('id', a.id),
      supabase.from('match_players').update({ total_vp: tb, result: resultFor(tb, ta) }).eq('id', b.id),
    ]);
    const { error } = await supabase
      .from('matches')
      .update({ status: 'finished', finished_at: new Date().toISOString() })
      .eq('id', match!.id);
    if (error) return Alert.alert('Error', error.message);
    // Si es una partida de torneo, vuelca el resultado en el emparejamiento.
    if (match!.pairing_id) {
      const { data: pr } = await supabase
        .from('pairings')
        .select('entry_a, a:tournament_entries!pairings_entry_a_fkey(user_id)')
        .eq('id', match!.pairing_id)
        .single();
      const aRel = pr?.a as unknown as { user_id: string } | { user_id: string }[] | null;
      const aUser = Array.isArray(aRel) ? aRel[0]?.user_id : aRel?.user_id;
      const [pa, pb] = a.user_id === aUser ? [a, b] : [b, a];
      await supabase
        .from('pairings')
        .update({ vp_a: scores[pa.id].total, vp_b: scores[pb.id].total })
        .eq('id', match!.pairing_id);
    }
    await load();
  }

  function confirmFinish() {
    const [a, b] = players;
    Alert.alert(
      'Terminar partida',
      `${playerName(a)} ${scores[a.id].total} – ${scores[b.id].total} ${playerName(b)}`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Terminar', onPress: finish },
      ],
    );
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: match.deployment ?? 'Partida' }} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 48 }}>
        {/* Marcador */}
        <Card>
          <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
            {players.map((p) => (
              <View key={p.id} style={{ alignItems: 'center', flex: 1 }}>
                <Text style={[styles.text, { fontWeight: '700' }]} numberOfLines={1}>
                  {playerName(p)}
                </Text>
                <Muted>{getFaction(p.faction)?.name ?? p.faction}</Muted>
                <Text style={{ color: colors.accent, fontSize: 40, fontWeight: '800' }}>{scores[p.id]?.total ?? 0}</Text>
                <Muted>
                  P {scores[p.id]?.primary}/{CAPS.primaryTotal} · S {scores[p.id]?.secondary}/{CAPS.secondaryTotal}
                  {p.battle_ready ? ` · BR ${CAPS.battleReady}` : ''}
                </Muted>
                {p.result && (
                  <Text style={{ color: p.result === 'win' ? colors.win : p.result === 'loss' ? colors.danger : colors.muted, fontWeight: '700' }}>
                    {p.result === 'win' ? 'Victoria' : p.result === 'loss' ? 'Derrota' : 'Empate'}
                  </Text>
                )}
              </View>
            ))}
          </View>
        </Card>

        {/* Detalles de la misión */}
        <Card>
          <Label>Misión</Label>
          <Muted>
            {match.points_limit} pts · {match.deployment ?? 'Sin despliegue'}
            {match.twist ? ` · Twist: ${match.twist}` : ''}
            {match.terrain_layout ? ` · ${match.terrain_layout}` : ''}
          </Muted>
          {players[0]?.force_disposition && players[1]?.force_disposition && (
            <>
              <Pressable onPress={() => setShowLayout((v) => !v)}>
                <Text style={{ color: colors.accent, marginTop: 8 }}>{showLayout ? 'Ocultar layout' : 'Ver layout'}</Text>
              </Pressable>
              {showLayout && (
                <View style={{ marginTop: 8 }}>
                  <LayoutViewer
                    a={players[0].force_disposition as ForceDisposition}
                    b={players[1].force_disposition as ForceDisposition}
                    option={(match.terrain_layout?.match(/Layout ([ABC])$/)?.[1] ?? 'A') as LayoutOption}
                  />
                </View>
              )}
            </>
          )}
          {players.map((p) => (
            <View key={p.id} style={{ marginTop: 8 }}>
              <Text style={styles.text}>
                {playerName(p)}
                {p.role ? ` (${p.role === 'attacker' ? 'Atacante' : 'Defensor'})` : ''}
                {p.first_turn ? ' · 1er turno' : ''}
              </Text>
              <Muted>{p.detachments?.length ? p.detachments.join(', ') : (p.detachment ?? 'Sin destacamento')}</Muted>
              <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', marginTop: 4 }}>
                {p.force_disposition && <DispositionBadge id={p.force_disposition as ForceDisposition} selected />}
                <Text style={styles.text}>{p.primary_mission ?? 'Principal sin elegir'}</Text>
              </View>
              <Muted>
                Secundarias: {p.secondary_mode === 'fixed' ? `Fijas (${p.fixed_secondaries.join(', ')})` : p.secondary_mode === 'tactical' ? 'Tácticas' : '—'}
              </Muted>
            </View>
          ))}
          <Pressable onPress={() => setShowLists((v) => !v)} style={{ marginTop: 10 }}>
            <Text style={{ color: colors.accent }}>{showLists ? 'Ocultar listas' : 'Ver listas'}</Text>
          </Pressable>
          {showLists &&
            players.map((p) => (
              <View key={p.id} style={{ marginTop: 8 }}>
                <Label>{playerName(p)}</Label>
                <Text style={[styles.muted, { fontFamily: 'Courier' }]}>{p.army_list ?? 'Sin lista'}</Text>
              </View>
            ))}
        </Card>

        {/* Selector de ronda */}
        <View style={[styles.chipRow, { justifyContent: 'center' }]}>
          {Array.from({ length: BATTLE_ROUNDS }, (_, i) => i + 1).map((n) => (
            <Chip key={n} label={`Ronda ${n}`} selected={round === n} onPress={() => goToRound(n)} />
          ))}
        </View>

        {players.map((p) => {
          const primary = rounds.find((r) => r.match_player_id === p.id && r.round === round)?.primary_vp ?? 0;
          const mySecs = secondaries.filter((s) => s.match_player_id === p.id && s.round === round);
          const cardOptions = (p.secondary_mode === 'fixed' ? p.fixed_secondaries : [...SECONDARIES]).map((c) => ({
            value: c,
            label: c,
          }));
          const roundScore = scores[p.id]?.rounds.find((r) => r.round === round);
          return (
            <Card key={p.id}>
              <Text style={[styles.text, { fontWeight: '700', marginBottom: 8 }]}>
                {playerName(p)} · ronda {round}: {(roundScore?.primary ?? 0) + (roundScore?.secondary ?? 0)} PV
              </Text>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <Text style={styles.text}>Principal</Text>
                {finished ? (
                  <Text style={styles.text}>{primary}</Text>
                ) : (
                  <Stepper value={primary} max={CAPS.primaryPerRound} onChange={(v) => setPrimary(p, v)} />
                )}
              </View>

              <Label>Secundarias</Label>
              {mySecs.map((s) => (
                <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                  <Pressable onLongPress={() => !finished && removeSecondary(s)} style={{ flex: 1 }}>
                    <Text style={[styles.text, s.outcome === 'discarded' && { color: colors.muted, textDecorationLine: 'line-through' }]}>
                      {s.card}
                    </Text>
                  </Pressable>
                  {s.outcome === 'scored' &&
                    (finished ? (
                      <Text style={styles.text}>{s.vp}</Text>
                    ) : (
                      <Stepper value={s.vp} onChange={(v) => setSecondaryVp(s, v)} />
                    ))}
                </View>
              ))}
              {!finished && (
                <>
                  <Picker
                    label="Puntuar secundaria"
                    placeholder="Añadir carta puntuada…"
                    value={null}
                    options={cardOptions}
                    onChange={(c) => addSecondary(p, c, 'scored')}
                  />
                  {p.secondary_mode === 'tactical' && (
                    <Picker
                      label="Descartar táctica"
                      placeholder="Registrar descarte…"
                      value={null}
                      options={cardOptions}
                      onChange={(c) => addSecondary(p, c, 'discarded')}
                    />
                  )}
                  <Muted>Mantén pulsada una carta para quitarla.</Muted>
                </>
              )}
            </Card>
          );
        })}

        {!finished && (
          <>
            {round < BATTLE_ROUNDS && <Button title={`Pasar a la ronda ${round + 1}`} onPress={() => goToRound(round + 1)} />}
            <Button variant="danger" title="Terminar partida" onPress={confirmFinish} />
          </>
        )}
        {finished && <Button variant="secondary" title="Volver" onPress={() => router.back()} />}
      </ScrollView>
    </Screen>
  );
}

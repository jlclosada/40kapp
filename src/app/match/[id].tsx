import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { Button, Card, Chip, colors, Label, Muted, Screen, Stepper, styles } from '@/components/ui';
import { getFaction } from '@/data/factions';
import { DispositionBadge } from '@/components/army';
import { LayoutViewer } from '@/components/layout-viewer';
import { FactionIcon } from '@/components/icons';
import { MissionInfoButton, RuleChecklist } from '@/components/mission-info';
import { primaryCard, secondaryCard, vpFromDetail, type RuleDetail } from '@/data/mission-cards';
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

  async function setPrimary(p: MatchPlayer, vp: number, detail?: RuleDetail) {
    vp = Math.min(vp, CAPS.primaryPerRound);
    const primary_detail = detail ?? null;
    const existing = rounds.find((r) => r.match_player_id === p.id && r.round === round);
    const optimistic: RoundScore = existing
      ? { ...existing, primary_vp: vp, primary_detail }
      : { id: `tmp-${p.id}-${round}`, match_player_id: p.id, round, primary_vp: vp, cp_spent: 0, primary_detail };
    setRounds((rs) => [...rs.filter((r) => r !== existing), optimistic]);
    const { data, error } = await supabase
      .from('round_scores')
      .upsert({ match_player_id: p.id, round, primary_vp: vp, primary_detail }, { onConflict: 'match_player_id,round' })
      .select()
      .single();
    if (error) Alert.alert('Error', error.message);
    else setRounds((rs) => [...rs.filter((r) => !(r.match_player_id === p.id && r.round === round)), data as RoundScore]);
  }


  const hand = (p: MatchPlayer) => secondaries.filter((s) => s.match_player_id === p.id && s.outcome === 'active');

  /** Roba cartas tácticas al azar hasta tener 2 en la mano (sin repetir cartas ya robadas). */
  async function drawCards(p: MatchPlayer) {
    const used = new Set(secondaries.filter((s) => s.match_player_id === p.id).map((s) => s.card));
    const deck = SECONDARIES.filter((c) => !used.has(c));
    const n = Math.min(2 - hand(p).length, deck.length);
    if (n <= 0) return Alert.alert('Mazo vacío', 'No quedan cartas secundarias por robar.');
    const picks = [...deck].sort(() => Math.random() - 0.5).slice(0, n);
    const { data, error } = await supabase
      .from('secondary_scores')
      .insert(picks.map((card) => ({ match_player_id: p.id, round, card, vp: 0, outcome: 'active' })))
      .select();
    if (error) return Alert.alert('Error', error.message);
    setSecondaries((ss) => [...ss, ...((data as SecondaryScore[]) ?? [])]);
  }

  async function resolveCard(s: SecondaryScore, outcome: 'scored' | 'discarded') {
    const patch = { outcome, round, vp: outcome === 'scored' ? s.vp : 0 };
    setSecondaries((ss) => ss.map((x) => (x.id === s.id ? { ...x, ...patch } : x)));
    const { error } = await supabase.from('secondary_scores').update(patch).eq('id', s.id);
    if (error) Alert.alert('Error', error.message);
  }

  async function reopenCard(s: SecondaryScore) {
    const patch = { outcome: 'active' as const, vp: 0 };
    setSecondaries((ss) => ss.map((x) => (x.id === s.id ? { ...x, ...patch } : x)));
    await supabase.from('secondary_scores').update(patch).eq('id', s.id);
  }

  async function setSecondaryVp(s: SecondaryScore, vp: number, detail?: RuleDetail) {
    const patch = detail ? { vp, detail } : { vp };
    setSecondaries((ss) => ss.map((x) => (x.id === s.id ? { ...x, ...patch } : x)));
    const { error } = await supabase.from('secondary_scores').update(patch).eq('id', s.id);
    if (error) Alert.alert('Error', error.message);
  }

  /** Marca condiciones de una carta en mano: los PV se calculan solos. */
  function setCardDetail(s: SecondaryScore, detail: RuleDetail, mode: 'fixed' | 'tactical') {
    const card = secondaryCard(s.card);
    if (!card) return;
    setSecondaryVp(s, vpFromDetail(card, detail, round, mode), detail);
  }

  /** Secundarias fijas: una fila por carta y ronda, creada al marcar la primera condición. */
  async function setFixedDetail(p: MatchPlayer, cardName: string, detail: RuleDetail) {
    const card = secondaryCard(cardName);
    if (!card) return;
    const vp = vpFromDetail(card, detail, round, 'fixed');
    const existing = secondaries.find((s) => s.match_player_id === p.id && s.round === round && s.card === cardName);
    if (existing) return setSecondaryVp(existing, vp, detail);
    const { data, error } = await supabase
      .from('secondary_scores')
      .insert({ match_player_id: p.id, round, card: cardName, vp, outcome: 'scored', detail })
      .select()
      .single();
    if (error) return Alert.alert('Error', error.message);
    setSecondaries((ss) => [...ss, data as SecondaryScore]);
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
      <Stack.Screen options={{ title: 'Partida' }} />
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
            {match.points_limit} pts{match.terrain_layout ? ` · ${match.terrain_layout}` : ''}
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
            <View key={p.id} style={{ marginTop: 10, flexDirection: 'row', gap: 10 }}>
              <FactionIcon id={p.faction} size={40} />
              <View style={{ flex: 1 }}>
              <Text style={styles.text}>
                {playerName(p)}
                {p.deploys_first ? ' · despliega primero' : ''}
                {p.first_turn ? ' · 1er turno' : ''}
              </Text>
              <Muted>{p.detachments?.length ? p.detachments.join(', ') : (p.detachment ?? 'Sin destacamento')}</Muted>
              <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', marginTop: 4 }}>
                {p.force_disposition && <DispositionBadge id={p.force_disposition as ForceDisposition} selected />}
                <Text style={styles.text}>{p.primary_mission ?? 'Principal sin elegir'}</Text>
                <MissionInfoButton name={p.primary_mission} kind="primary" />
              </View>
              </View>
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
          const primaryRow = rounds.find((r) => r.match_player_id === p.id && r.round === round);
          const primary = primaryRow?.primary_vp ?? 0;
          const pCard = primaryCard(p.primary_mission);
          const useChecklist = !!pCard;
          // Rondas antiguas con PV puestos a mano antes de existir las casillas.
          const manualPrimary = !!pCard && !primaryRow?.primary_detail && primary > 0;
          const mySecs = secondaries.filter((s) => s.match_player_id === p.id && s.round === round);
          const roundScore = scores[p.id]?.rounds.find((r) => r.round === round);
          return (
            <Card key={p.id}>
              <Text style={[styles.text, { fontWeight: '700', marginBottom: 8 }]}>
                {playerName(p)} · ronda {round}: {(roundScore?.primary ?? 0) + (roundScore?.secondary ?? 0)} PV
              </Text>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                  <Text style={[styles.text, { flexShrink: 1 }]} numberOfLines={1}>
                    Principal{p.primary_mission ? ` · ${p.primary_mission}` : ''}
                  </Text>
                  <MissionInfoButton name={p.primary_mission} kind="primary" />
                </View>
                {finished || useChecklist ? (
                  <Text style={[styles.text, { color: colors.accent, fontWeight: '700' }]}>{primary} PV</Text>
                ) : (
                  <Stepper value={primary} max={CAPS.primaryPerRound} onChange={(v) => setPrimary(p, v)} />
                )}
              </View>
              {useChecklist && pCard && (
                <View style={{ marginBottom: 12 }}>
                  {manualPrimary && (
                    <Muted>Esta ronda tenía {primary} PV puestos a mano. Al marcar las casillas se recalculan.</Muted>
                  )}
                  <RuleChecklist
                    card={pCard}
                    round={round}
                    byTurn
                    detail={primaryRow?.primary_detail ?? {}}
                    disabled={finished}
                    onChange={(d) => setPrimary(p, vpFromDetail(pCard, d, round), d)}
                  />
                  {vpFromDetail(pCard, primaryRow?.primary_detail, round) > CAPS.primaryPerRound && (
                    <Muted>Tope de {CAPS.primaryPerRound} PV de primaria por ronda.</Muted>
                  )}
                </View>
              )}

              <Label>Secundarias</Label>
              {p.secondary_mode === 'fixed' ? (
                <>
                  {p.fixed_secondaries.map((cardName) => {
                    const card = secondaryCard(cardName);
                    const s = mySecs.find((x) => x.card === cardName);
                    return (
                      <View key={cardName} style={[styles.card, { padding: 10, marginBottom: 8 }]}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                            <Text style={[styles.text, { fontWeight: '700', flexShrink: 1 }]}>{cardName}</Text>
                            <MissionInfoButton name={cardName} kind="secondary" />
                          </View>
                          <Text style={[styles.text, { color: colors.accent, fontWeight: '700' }]}>{s?.vp ?? 0} PV</Text>
                        </View>
                        {card && (
                          <RuleChecklist
                            card={card}
                            round={round}
                            mode="fixed"
                            detail={s?.detail ?? {}}
                            disabled={finished}
                            onChange={(d) => setFixedDetail(p, cardName, d)}
                          />
                        )}
                      </View>
                    );
                  })}
                </>
              ) : (
                <>
                  {/* Mano: cartas tácticas robadas y aún sin resolver */}
                  {hand(p).map((s) => (
                    <View key={s.id} style={[styles.card, { padding: 10, marginBottom: 8 }]}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                          <Text style={[styles.text, { fontWeight: '700', flexShrink: 1 }]}>{s.card}</Text>
                          <MissionInfoButton name={s.card} kind="secondary" />
                        </View>
                        <Text style={[styles.text, { color: colors.accent, fontWeight: '700' }]}>{s.vp} PV</Text>
                      </View>
                      {secondaryCard(s.card) ? (
                        <View style={{ marginTop: 6 }}>
                          <RuleChecklist
                            card={secondaryCard(s.card)!}
                            round={round}
                            mode="tactical"
                            detail={s.detail ?? {}}
                            disabled={finished}
                            onChange={(d) => setCardDetail(s, d, 'tactical')}
                          />
                        </View>
                      ) : (
                        !finished && <Stepper value={s.vp} onChange={(v) => setSecondaryVp(s, v)} />
                      )}
                      {!finished && (
                        <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                          <View style={{ flex: 1 }}>
                            <Button title={`Conseguida (+${s.vp})`} onPress={() => resolveCard(s, 'scored')} disabled={s.vp === 0} />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Button variant="secondary" title="Descartar" onPress={() => resolveCard(s, 'discarded')} />
                          </View>
                        </View>
                      )}
                    </View>
                  ))}
                  {!finished && hand(p).length > 0 && (
                    <Muted>Si no consigues una carta, déjala en la mano: se mantiene para la siguiente ronda.</Muted>
                  )}
                  {!finished && hand(p).length < 2 && (
                    <Button variant="secondary" title={`Robar ${2 - hand(p).length} carta${hand(p).length === 1 ? '' : 's'}`} onPress={() => drawCards(p)} />
                  )}
                  {mySecs.filter((s) => s.outcome !== 'active').map((s) => (
                    <Pressable
                      key={s.id}
                      onLongPress={() => !finished && reopenCard(s)}
                      style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 }}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                        <Text style={[styles.text, s.outcome === 'discarded' && { color: colors.muted, textDecorationLine: 'line-through' }]}>
                          {s.card}
                        </Text>
                        <MissionInfoButton name={s.card} kind="secondary" />
                      </View>
                      <Text style={[styles.text, { color: s.outcome === 'scored' ? colors.accent : colors.muted }]}>
                        {s.outcome === 'scored' ? `+${s.vp}` : 'descartada'}
                      </Text>
                    </Pressable>
                  ))}
                  {!finished && mySecs.some((s) => s.outcome !== 'active') && (
                    <Muted>Mantén pulsada una carta resuelta para devolverla a la mano.</Muted>
                  )}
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

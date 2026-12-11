import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { type ComponentRef, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { Button, Card, colors, Label, Muted, radius, Screen, Stepper, styles } from '@/components/ui';
import { DispositionBadge } from '@/components/army';
import { LayoutViewer } from '@/components/layout-viewer';
import { FactionIcon } from '@/components/icons';
import { RoundsChart, SERIES } from '@/components/charts';
import { turningPoint } from '@/lib/analytics';
import { MissionInfoButton, RuleChecklist } from '@/components/mission-info';
import { primaryCard, secondaryCard, vpFromDetail, type RuleDetail } from '@/data/mission-cards';
import { BATTLE_ROUNDS, SECONDARIES, type ForceDisposition, type LayoutOption } from '@/data/missions';
import { CAPS, computeScore, resultFor, type ScoreBreakdown } from '@/lib/scoring';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { ensureJoinCode, joinUrl } from '@/lib/join';
import QRCode from 'react-native-qrcode-svg';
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
  const [showMission, setShowMission] = useState(false);
  const [invite, setInvite] = useState<string | null>(null);
  const { session } = useAuth();
  const myUid = session?.user.id;
  const [showSummary, setShowSummary] = useState(false);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  // Al cambiar de pestaña, la pantalla vuelve arriba.
  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [round, showSummary]);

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
    // Cartas tácticas marcadas antes de que marcar = puntuar: se dan por conseguidas.
    let secs = (ss as SecondaryScore[]) ?? [];
    const pending = secs.filter((s) => s.outcome === 'active' && s.vp > 0 && s.round <= (m?.current_round ?? 0));
    if (pending.length && m?.status !== 'finished') {
      await supabase.from('secondary_scores').update({ outcome: 'scored' }).in('id', pending.map((s) => s.id));
      secs = secs.map((s) => (pending.includes(s) ? { ...s, outcome: 'scored' as const } : s));
    }
    setSecondaries(secs);
    if (m) {
      setRound(m.current_round);
      if (m.status === 'finished') setShowSummary(true);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  // En vivo: cualquier cambio de la partida (puntos, cartas, jugadores) recarga la pantalla en los dos móviles.
  const playerKey = players.map((p) => p.id).join(',');
  useEffect(() => {
    if (!id) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(load, 300);
    };
    const channel = supabase
      .channel(`match-${id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'matches', filter: `id=eq.${id}` }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'match_players', filter: `match_id=eq.${id}` }, refresh);
    if (playerKey) {
      const filter = `match_player_id=in.(${playerKey})`;
      channel
        .on('postgres_changes', { event: '*', schema: 'public', table: 'round_scores', filter }, refresh)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'secondary_scores', filter }, refresh);
    }
    channel.subscribe();
    return () => {
      clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [id, playerKey, load]);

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
  // Con los dos jugadores en la app, cada uno apunta solo sus puntos y ve los del rival.
  const iPlay = players.some((p) => p.user_id === myUid);
  const bothLinked = players.length === 2 && players.every((p) => p.user_id);
  const lockedFor = (p: MatchPlayer) => bothLinked && iPlay && p.user_id !== myUid;
  const canInvite = !finished && players.some((p) => !p.user_id) && (iPlay || match.created_by === myUid);

  async function showInvite() {
    try {
      setInvite(await ensureJoinCode(match!.id));
    } catch (e) {
      Alert.alert('Error', (e as Error).message);
    }
  }

  // La mano de cartas tácticas solo se juega en la ronda en curso.
  const isCurrent = !finished && round === match.current_round;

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

  const drewThisRound = (p: MatchPlayer) =>
    secondaries.some((s) => s.match_player_id === p.id && s.drawn_round === round);
  /** Cartas a mostrar en la ronda vista: la mano (si es la ronda en curso) y las completadas en esa ronda, en orden estable. */
  const roundCards = (p: MatchPlayer) =>
    secondaries
      .filter(
        (s) =>
          s.match_player_id === p.id &&
          ((s.outcome === 'active' && !finished && round === match?.current_round) ||
            (s.outcome === 'scored' && s.round === round)),
      )
      .sort((x, y) => (x.drawn_round ?? x.round) - (y.drawn_round ?? y.round) || x.card.localeCompare(y.card));
  const cpSwapUsed = (p: MatchPlayer) =>
    secondaries.some((s) => s.match_player_id === p.id && s.discard_reason === 'cp_swap');

  /**
   * Roba cartas tácticas al azar. Las cartas cambiadas gratis vuelven al mazo;
   * las puntuadas o descartadas no se vuelven a robar.
   */
  async function insertDraws(p: MatchPlayer, n: number, exclude: string[] = []) {
    const used = new Set(
      secondaries
        .filter((s) => s.match_player_id === p.id && s.discard_reason !== 'swap')
        .map((s) => s.card)
        .concat(exclude),
    );
    const deck = SECONDARIES.filter((c) => !used.has(c));
    n = Math.min(n, deck.length);
    if (n <= 0) {
      Alert.alert('Mazo vacío', 'No quedan cartas secundarias por robar.');
      return [];
    }
    const picks = [...deck].sort(() => Math.random() - 0.5).slice(0, n);
    const { data, error } = await supabase
      .from('secondary_scores')
      .insert(picks.map((card) => ({ match_player_id: p.id, round, drawn_round: round, card, vp: 0, outcome: 'active' })))
      .select();
    if (error) {
      Alert.alert('Error', error.message);
      return [];
    }
    return (data as SecondaryScore[]) ?? [];
  }

  /** Al empezar tu fase de mando: robas 2 cartas nuevas (las que no conseguiste siguen en la mano). */
  async function drawCards(p: MatchPlayer) {
    if (drewThisRound(p)) return;
    const rows = await insertDraws(p, 2);
    setSecondaries((ss) => [...ss, ...rows]);
  }

  /** Por qué se puede cambiar gratis una carta recién robada (o null si no se puede). */
  function freeSwapReason(p: MatchPlayer, s: SecondaryScore): string | null {
    if (s.drawn_round !== round) return null;
    if (round === 1 && ['Defend Stronghold', 'Forward Position', 'Behind Enemy Lines'].includes(s.card))
      return 'Robada en la ronda 1: puedes cambiarla.';
    const other = s.card === 'Plunder' ? 'Cleanse' : s.card === 'Cleanse' ? 'Plunder' : null;
    if (other && hand(p).some((x) => x.card === other)) return `Ya tienes ${other} activa: puedes cambiarla.`;
    if (['Bring It Down', 'A Grievous Blow'].includes(s.card))
      return 'Si el rival no tiene objetivos válidos para esta carta, puedes cambiarla.';
    return null;
  }

  /** Descarta una carta y roba otra en su lugar (cambio gratis o por 1 PM). */
  async function swapCard(p: MatchPlayer, s: SecondaryScore, reason: 'swap' | 'cp_swap') {
    const patch = { outcome: 'discarded' as const, round, vp: 0, discard_reason: reason };
    const { error } = await supabase.from('secondary_scores').update(patch).eq('id', s.id);
    if (error) return Alert.alert('Error', error.message);
    const rows = await insertDraws(p, 1, [s.card]);
    setSecondaries((ss) => [...ss.map((x) => (x.id === s.id ? { ...x, ...patch } : x)), ...rows]);
  }

  function confirmCpSwap(p: MatchPlayer, s: SecondaryScore) {
    Alert.alert(
      'Cambiar por 1 PM',
      `Pagas 1 PM al final de tu fase de mando para descartar ${s.card} y robar otra. Solo una vez por partida.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Cambiar', onPress: () => swapCard(p, s, 'cp_swap') },
      ],
    );
  }

  async function resolveCard(s: SecondaryScore, outcome: 'scored' | 'discarded') {
    const patch = {
      outcome,
      round,
      vp: outcome === 'scored' ? s.vp : 0,
      discard_reason: outcome === 'discarded' ? ('normal' as const) : null,
    };
    setSecondaries((ss) => ss.map((x) => (x.id === s.id ? { ...x, ...patch } : x)));
    const { error } = await supabase.from('secondary_scores').update(patch).eq('id', s.id);
    if (error) Alert.alert('Error', error.message);
  }

  async function reopenCard(s: SecondaryScore) {
    if (s.discard_reason === 'swap' || s.discard_reason === 'cp_swap')
      return Alert.alert('Carta cambiada', 'Esta carta se cambió por otra y no se puede devolver a la mano.');
    const patch = { outcome: 'active' as const, vp: 0, discard_reason: null };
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
    const vp = vpFromDetail(card, detail, round, mode);
    if (mode === 'fixed') return setSecondaryVp(s, vp, detail);
    // Táctica: al marcarla puntúa al momento y se cierra; si se desmarca todo, vuelve a la mano.
    updateCard(s, vp > 0
      ? { vp, detail, outcome: 'scored', round, discard_reason: null }
      : { vp: 0, detail, outcome: 'active', discard_reason: null });
  }

  async function updateCard(s: SecondaryScore, patch: Partial<SecondaryScore>) {
    setSecondaries((ss) => ss.map((x) => (x.id === s.id ? { ...x, ...patch } : x)));
    const { error } = await supabase.from('secondary_scores').update(patch).eq('id', s.id);
    if (error) Alert.alert('Error', error.message);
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
    setShowSummary(false);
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

  // Borrador: el rival se ha unido por QR mientras el creador termina de preparar la partida.
  if (match.status === 'setup') {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Partida' }} />
        <View style={{ flex: 1, justifyContent: 'center', padding: 24, gap: 12, alignItems: 'center' }}>
          <ActivityIndicator color={colors.accent} />
          <Text style={[styles.text, { fontWeight: '700', textAlign: 'center' }]}>Te has unido a la partida</Text>
          <Muted>Tu rival está terminando de prepararla (ejércitos, misiones y layout). Se abrirá sola en cuanto empiece.</Muted>
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Partida' }} />
      <ScrollView ref={scrollRef} stickyHeaderIndices={[0]} contentContainerStyle={{ padding: 16, paddingBottom: 48 }}>
        {/* Pestañas: una por ronda y el resumen (fijas arriba al desplazar) */}
        <View style={{ backgroundColor: colors.bg, paddingBottom: 8 }}>
          {/* Marcador actual, siempre visible */}
          {players.length === 2 && (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: colors.card,
                borderRadius: radius.md,
                padding: 10,
                marginBottom: 8,
              }}
            >
              {players.map((p, i) => [
                i === 1 ? (
                  <Text key="sep" style={{ color: colors.muted, fontSize: 22, fontWeight: '700', marginHorizontal: 6 }}>
                    –
                  </Text>
                ) : null,
                <View key={p.id} style={{ flex: 1, flexDirection: i === 0 ? 'row' : 'row-reverse', alignItems: 'center', gap: 8 }}>
                  <FactionIcon id={p.faction} size={30} />
                  <View style={{ flex: 1, alignItems: i === 0 ? 'flex-start' : 'flex-end' }}>
                    <Text style={[styles.text, { fontWeight: '700' }]} numberOfLines={1}>
                      {playerName(p)}
                    </Text>
                    <Text style={[styles.muted, { fontSize: 11 }]} numberOfLines={1}>
                      P{scores[p.id]?.primary} · S{scores[p.id]?.secondary}
                    </Text>
                  </View>
                  <Text style={{ color: colors.accent, fontSize: 26, fontWeight: '800', minWidth: 34, textAlign: 'center' }}>
                    {scores[p.id]?.total ?? 0}
                  </Text>
                </View>,
              ])}
            </View>
          )}
          <View style={{ flexDirection: 'row', backgroundColor: colors.card, borderRadius: radius.md, padding: 4 }}>
            {Array.from({ length: BATTLE_ROUNDS }, (_, i) => i + 1).map((n) => {
              const selected = !showSummary && round === n;
              const locked = !finished && n > match.current_round + 1;
              return (
                <Pressable
                  key={n}
                  disabled={locked}
                  onPress={() => goToRound(n)}
                  style={{
                    flex: 1,
                    alignItems: 'center',
                    paddingVertical: 8,
                    borderRadius: radius.sm,
                    backgroundColor: selected ? colors.accent : 'transparent',
                  }}
                >
                  <Text style={{ color: selected ? colors.onAccent : locked ? colors.border : colors.text, fontWeight: '700' }}>
                    R{n}
                  </Text>
                </Pressable>
              );
            })}
            <Pressable
              onPress={() => setShowSummary(true)}
              style={{
                flex: 1.6,
                alignItems: 'center',
                paddingVertical: 8,
                borderRadius: radius.sm,
                backgroundColor: showSummary ? colors.accent : 'transparent',
              }}
            >
              <Text style={{ color: showSummary ? colors.onAccent : colors.text, fontWeight: '700' }}>Resumen</Text>
            </Pressable>
          </View>
        </View>

        {showSummary ? (
          <>
            <Summary players={players} scores={scores} secondaries={secondaries} finished={finished} />
                    <Card>
          <Pressable onPress={() => setShowMission((v) => !v)}>
            <Text style={[styles.text, { fontWeight: '700' }]}>
              {showMission ? '▾' : '▸'} Misión, layout y listas
            </Text>
          </Pressable>
          {showMission && (
          <>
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
          </>
          )}
        </Card>
            {!finished && <Button variant="danger" title="Terminar partida" onPress={confirmFinish} />}
            {finished && <Button variant="secondary" title="Volver" onPress={() => router.back()} />}
          </>
        ) : (
        <>
        {canInvite && (
          <Card>
            {invite ? (
              <View style={{ alignItems: 'center', gap: 10 }}>
                <Text style={[styles.text, { fontWeight: '700' }]}>Que tu rival escanee este QR</Text>
                <View style={{ padding: 12, backgroundColor: '#fff', borderRadius: 12 }}>
                  <QRCode value={joinUrl(invite)} size={200} />
                </View>
                <Text style={{ color: colors.text, fontSize: 26, fontWeight: '800', letterSpacing: 6 }}>{invite}</Text>
                <Muted>
                  Con la cámara del móvil o en la app, en «Unirme a una partida». También puede escribir el código. Vale 24 horas.
                </Muted>
                <Pressable onPress={() => setInvite(null)}>
                  <Text style={{ color: colors.accent }}>Ocultar</Text>
                </Pressable>
              </View>
            ) : (
              <Pressable onPress={showInvite} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.text, { fontWeight: '700' }]}>¿Tu rival tiene la app?</Text>
                  <Muted>Invítale con un QR y cada uno apuntará sus puntos en su móvil, en vivo.</Muted>
                </View>
                <Text style={{ color: colors.accent, fontWeight: '700', marginLeft: 8 }}>Mostrar QR</Text>
              </Pressable>
            )}
          </Card>
        )}
        {(iPlay ? [...players].sort((x, y) => Number(y.user_id === myUid) - Number(x.user_id === myUid)) : players).map((p) => {
          const primaryRow = rounds.find((r) => r.match_player_id === p.id && r.round === round);
          const primary = primaryRow?.primary_vp ?? 0;
          const pCard = primaryCard(p.primary_mission);
          const useChecklist = !!pCard;
          // Rondas antiguas con PV puestos a mano antes de existir las casillas.
          const manualPrimary = !!pCard && !primaryRow?.primary_detail && primary > 0 && !lockedFor(p) && !finished;
          const mySecs = secondaries.filter((s) => s.match_player_id === p.id && s.round === round);
          const roundScore = scores[p.id]?.rounds.find((r) => r.round === round);
          const secRound = roundScore?.secondary ?? 0;
          const secTotal = scores[p.id]?.secondary ?? 0;
          // PV de secundaria que aún caben esta ronda (tope por ronda y por partida).
          const secRoom = Math.max(0, Math.min(CAPS.secondaryPerRound - secRound, CAPS.secondaryTotal - secTotal));
          const primTotal = scores[p.id]?.primary ?? 0;
          const locked = lockedFor(p);
          const ro = finished || locked;
          return (
            <Card key={p.id} style={locked ? { opacity: 0.8 } : undefined}>
              {locked && <Muted>Lo apunta tu rival desde su móvil. Se actualiza en vivo.</Muted>}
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
                {ro || useChecklist ? (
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
                    turnLabels={locked ? [`Turno de ${playerName(p)}`, 'Tu turno'] : undefined}
                    detail={primaryRow?.primary_detail ?? {}}
                    disabled={ro}
                    onChange={(d) => setPrimary(p, vpFromDetail(pCard, d, round), d)}
                  />
                  {vpFromDetail(pCard, primaryRow?.primary_detail, round) > CAPS.primaryPerRound && (
                    <Muted>Tope de {CAPS.primaryPerRound} PV de primaria por ronda.</Muted>
                  )}
                  <Muted>
                    Primaria en la partida: {primTotal}/{CAPS.primaryTotal} PV
                    {primTotal >= CAPS.primaryTotal ? ' (tope alcanzado, ya no suma más)' : ''}
                  </Muted>
                </View>
              )}

              <Label>Secundarias</Label>
              <Muted>
                Esta ronda {secRound}/{CAPS.secondaryPerRound} · partida {secTotal}/{CAPS.secondaryTotal} PV
                {p.secondary_mode === 'fixed' ? ` · máx. ${CAPS.fixedCardTotal} por carta` : ''}
              </Muted>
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
                            disabled={ro}
                            onChange={(d) => setFixedDetail(p, cardName, d)}
                          />
                        )}
                      </View>
                    );
                  })}
                </>
              ) : (
                <>
                  {/* Cartas de esta ronda: la mano y las ya completadas, en su sitio */}
                  {roundCards(p).map((s) => {
                    const done = s.outcome === 'scored';
                    const editable = isCurrent && !locked;
                    return (
                    <View
                      key={s.id}
                      style={[
                        styles.card,
                        { padding: 10, marginBottom: 8 },
                        done && { borderWidth: 1.5, borderColor: colors.win },
                      ]}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                          <Text style={[styles.text, { fontWeight: '700', flexShrink: 1 }]}>{s.card}</Text>
                          <MissionInfoButton name={s.card} kind="secondary" />
                        </View>
                        <Text style={[styles.text, { color: done ? colors.win : colors.accent, fontWeight: '700' }]}>
                          {done ? `✓ Completada +${s.vp}` : `${s.vp} PV`}
                        </Text>
                      </View>
                      {!done && s.drawn_round && s.drawn_round < round ? <Muted>En la mano desde la ronda {s.drawn_round}</Muted> : null}
                      {secondaryCard(s.card)?.max ? <Muted>Máximo {secondaryCard(s.card)!.max} PV por turno</Muted> : null}
                      {secondaryCard(s.card) ? (
                        <View style={{ marginTop: 6 }}>
                          <RuleChecklist
                            card={secondaryCard(s.card)!}
                            round={round}
                            mode="tactical"
                            detail={s.detail ?? {}}
                            disabled={!editable}
                            onChange={(d) => setCardDetail(s, d, 'tactical')}
                          />
                        </View>
                      ) : (
                        editable && <Stepper value={s.vp} onChange={(v) => setSecondaryVp(s, v)} />
                      )}
                      {editable && done && <Muted>Desmarca las casillas si te has equivocado y vuelve a la mano.</Muted>}
                      {editable && !done && s.vp > secRoom && (
                        <Muted>
                          {secRoom === 0
                            ? 'Ya has llegado al tope de secundarias: esta carta no sumaría PV.'
                            : `Por el tope de secundarias solo contarán ${secRoom} PV.`}
                        </Muted>
                      )}
                      {editable && !done && (
                        <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                          <View style={{ flex: 1 }}>
                            <Button variant="secondary" title="Descartar sin puntuar" onPress={() => resolveCard(s, 'discarded')} />
                          </View>
                        </View>
                      )}
                      {editable && !done && freeSwapReason(p, s) && (
                        <View style={{ marginTop: 6 }}>
                          <Muted>{freeSwapReason(p, s)}</Muted>
                          <Button variant="secondary" title="Cambiar gratis" onPress={() => swapCard(p, s, 'swap')} />
                        </View>
                      )}
                      {editable && !done && !freeSwapReason(p, s) && !cpSwapUsed(p) && (
                        <Pressable onPress={() => confirmCpSwap(p, s)} style={{ marginTop: 8 }}>
                          <Text style={{ color: colors.accent }}>Cambiar por 1 PM (una vez por partida)</Text>
                        </Pressable>
                      )}
                    </View>
                    );
                  })}
                  {isCurrent && !locked && hand(p).length > 0 && (
                    <Muted>
                      Al final de tu turno, las cartas conseguidas puntúan y se descartan. Las que no consigas se quedan en la mano
                      para las siguientes rondas, o puedes descartar las que quieras (ganas 1 PM en total).
                    </Muted>
                  )}
                  {isCurrent && !locked && !drewThisRound(p) && (
                    <Button title={`Robar 2 cartas (ronda ${round})`} onPress={() => drawCards(p)} />
                  )}
                  {mySecs.filter((s) => s.outcome === 'discarded').map((s) => (
                    <Pressable
                      key={s.id}
                      onLongPress={() => isCurrent && !locked && reopenCard(s)}
                      style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4 }}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                        <Text style={[styles.text, { color: colors.muted, textDecorationLine: 'line-through', flexShrink: 1 }]}>{s.card}</Text>
                        <MissionInfoButton name={s.card} kind="secondary" />
                      </View>
                      <Text style={[styles.text, { color: colors.muted }]}>
                        {s.discard_reason === 'swap' ? 'cambiada' : s.discard_reason === 'cp_swap' ? 'cambiada (1 PM)' : 'descartada'}
                      </Text>
                    </Pressable>
                  ))}
                </>
              )}
            </Card>
          );
        })}

        {isCurrent && round < BATTLE_ROUNDS && (
          <Button title={`Pasar a la ronda ${round + 1}`} onPress={() => goToRound(round + 1)} />
        )}
        {(finished || round === BATTLE_ROUNDS) && <Button title="Ver resumen" onPress={() => setShowSummary(true)} />}
        <Card>
          <Pressable onPress={() => setShowMission((v) => !v)}>
            <Text style={[styles.text, { fontWeight: '700' }]}>
              {showMission ? '▾' : '▸'} Misión, layout y listas
            </Text>
          </Pressable>
          {showMission && (
          <>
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
          </>
          )}
        </Card>
        </>
        )}
      </ScrollView>
    </Screen>
  );
}

/** Resumen de la partida: puntos por ronda y secundarias puntuadas de cada jugador. */
function Summary({
  players,
  scores,
  secondaries,
  finished,
}: {
  players: MatchPlayer[];
  scores: Record<string, ScoreBreakdown>;
  secondaries: SecondaryScore[];
  finished: boolean;
}) {
  const [a, b] = players;
  if (!a || !b) return null;
  const sa = scores[a.id];
  const sb = scores[b.id];
  const roundOf = (sc: ScoreBreakdown | undefined, n: number) => sc?.rounds.find((r) => r.round === n);
  const cell = { flex: 1, textAlign: 'center' as const };
  const cumulative = (sc: ScoreBreakdown | undefined) => {
    let acc = 0;
    return Array.from({ length: BATTLE_ROUNDS }, (_, i) => {
      const r = roundOf(sc, i + 1);
      acc += r ? r.primary + r.secondary : 0;
      return acc;
    });
  };
  const cumA = cumulative(sa);
  const cumB = cumulative(sb);
  const turn = turningPoint(cumA, cumB);
  const leader = (i: number) => (cumA[i] > cumB[i] ? playerName(a) : playerName(b));
  const gaps = cumA.map((v, i) => Math.abs(v - cumB[i]));
  const bigSwing = gaps.reduce((best, _, i) => {
    if (i === 0) return best;
    const swing = Math.abs(cumA[i] - cumB[i] - (cumA[i - 1] - cumB[i - 1]));
    return swing > best.swing ? { round: i + 1, swing } : best;
  }, { round: 1, swing: Math.abs(cumA[0] - cumB[0]) });
  const momentText =
    turn != null
      ? `Momento clave: en la ronda ${turn} ${leader(turn - 1)} se puso por delante${finished ? ' y ya no soltó la ventaja' : ''}.`
      : cumA[4] === cumB[4] && cumA[4] === 0
        ? 'Aún no hay puntos.'
        : `${leader(4)} ${finished ? 'fue' : 'va'} por delante desde el principio. La mayor diferencia en una ronda fue en la ${bigSwing.round} (${bigSwing.swing} PV).`;
  return (
    <>
      <Card>
        <Label>{finished ? 'Resultado final' : 'Resumen hasta ahora'}</Label>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8 }}>
          {[a, b].map((p, i) => (
            <View key={p.id} style={{ flex: 1, alignItems: 'center' }}>
              <FactionIcon id={p.faction} size={44} />
              <Text style={[styles.text, { fontWeight: '700', marginTop: 6 }]} numberOfLines={1}>
                {playerName(p)}
              </Text>
              <Text style={{ color: colors.accent, fontSize: 36, fontWeight: '800' }}>{(i === 0 ? sa : sb)?.total ?? 0}</Text>
              {p.result && (
                <Text style={{ color: p.result === 'win' ? colors.win : p.result === 'loss' ? colors.danger : colors.muted, fontWeight: '700' }}>
                  {p.result === 'win' ? 'Victoria' : p.result === 'loss' ? 'Derrota' : 'Empate'}
                </Text>
              )}
            </View>
          ))}
        </View>
      </Card>

      <Card>
        <Label>Puntos acumulados por ronda</Label>
        <RoundsChart
          series={[
            { label: playerName(a), color: SERIES.me, values: cumA },
            { label: playerName(b), color: SERIES.opp, values: cumB, dashed: true },
          ]}
          highlight={turn}
        />
        <Muted>{momentText}</Muted>
        {(a.battle_ready || b.battle_ready) && <Muted>La gráfica no incluye los 10 PV de ejército pintado, que se suman al final.</Muted>}
      </Card>

      <Card>
        <Label>Puntos por ronda</Label>
        <View style={{ flexDirection: 'row', marginTop: 6, marginBottom: 4 }}>
          <Text style={[styles.muted, { width: 56 }]} />
          <Text style={[styles.muted, cell]} numberOfLines={1}>{playerName(a)}</Text>
          <Text style={[styles.muted, cell]} numberOfLines={1}>{playerName(b)}</Text>
        </View>
        {Array.from({ length: BATTLE_ROUNDS }, (_, i) => i + 1).map((n) => {
          const ra = roundOf(sa, n);
          const rb = roundOf(sb, n);
          const fmt = (r?: { primary: number; secondary: number }) =>
            r ? `${r.primary + r.secondary}  (P${r.primary} · S${r.secondary})` : '–';
          return (
            <View key={n} style={{ flexDirection: 'row', paddingVertical: 6, borderTopWidth: 1, borderTopColor: colors.border }}>
              <Text style={[styles.text, { width: 56, fontWeight: '700' }]}>R{n}</Text>
              <Text style={[styles.text, cell]}>{fmt(ra)}</Text>
              <Text style={[styles.text, cell]}>{fmt(rb)}</Text>
            </View>
          );
        })}
        {[
          ['Primaria', sa?.primary, sb?.primary, `/${CAPS.primaryTotal}`],
          ['Secund.', sa?.secondary, sb?.secondary, `/${CAPS.secondaryTotal}`],
          ['Pintado', sa?.battleReady, sb?.battleReady, ''],
        ].map(([label, va, vb, cap]) => (
          <View key={label as string} style={{ flexDirection: 'row', paddingVertical: 6, borderTopWidth: 1, borderTopColor: colors.border }}>
            <Text style={[styles.muted, { width: 56 }]}>{label}</Text>
            <Text style={[styles.text, cell]}>{`${va ?? 0}${cap}`}</Text>
            <Text style={[styles.text, cell]}>{`${vb ?? 0}${cap}`}</Text>
          </View>
        ))}
      </Card>

      <Card>
        <Label>Secundarias conseguidas</Label>
        {[a, b].map((p) => {
          const scored = secondaries
            .filter((s) => s.match_player_id === p.id && s.outcome === 'scored' && s.vp > 0)
            .sort((x, y) => x.round - y.round);
          return (
            <View key={p.id} style={{ marginTop: 8 }}>
              <Text style={[styles.text, { fontWeight: '700' }]}>{playerName(p)}</Text>
              {scored.length === 0 && <Muted>Ninguna</Muted>}
              {scored.map((s) => (
                <View key={s.id} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 2 }}>
                  <Text style={styles.text}>
                    R{s.round} · {s.card}
                  </Text>
                  <Text style={[styles.text, { color: colors.accent }]}>+{s.vp}</Text>
                </View>
              ))}
            </View>
          );
        })}
      </Card>
    </>
  );
}

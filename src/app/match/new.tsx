import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Switch,
  Text,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DetachmentSelector, DispositionBadge } from '@/components/army';
import { LayoutPicker } from '@/components/layout-viewer';
import { FactionIcon } from '@/components/icons';
import { Button, Card, Chip, ChipGroup, colors, Input, Label, Muted, Picker, Screen, styles } from '@/components/ui';
import { listsOf, type ArmyList } from '@/lib/lists';
import { winChance, type Game } from '@/lib/analytics';
import { loadGames } from '@/lib/analytics-data';
import { ensureJoinCode, joinUrl } from '@/lib/join';
import QRCode from 'react-native-qrcode-svg';
import { ALLEGIANCE_LABEL, availableDispositions, FACTIONS, getFaction } from '@/data/factions';
import { getDisposition, layoutLabel, primaryFor, type ForceDisposition, type LayoutOption } from '@/data/missions';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

interface PlayerForm {
  userId: string | null;
  username: string;
  displayName?: string | null;
  faction: string | null;
  detachments: string[];
  armyList: string;
  disposition: ForceDisposition | null;
  battleReady: boolean;
}

const emptyPlayer = (): PlayerForm => ({
  userId: null,
  username: '',
  faction: null,
  detachments: [],
  armyList: '',
  disposition: null,
  battleReady: true,
});

const STEPS = ['Tu ejército', 'Ejército rival', 'Misiones', 'Layout', 'Inicio'] as const;
const POINT_PRESETS = ['1000', '2000', '3000'] as const;
const d6 = () => 1 + Math.floor(Math.random() * 6);

function StepTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={styles.title}>{title}</Text>
      {subtitle && <Muted>{subtitle}</Muted>}
    </View>
  );
}

/** Al cambiar destacamentos, si solo queda una disposition posible se elige sola. */
function withDetachments(p: PlayerForm, detachments: string[]): PlayerForm {
  const avail = availableDispositions(p.faction, detachments);
  const disposition =
    avail.length === 1 ? avail[0] : p.disposition && avail.includes(p.disposition) ? p.disposition : null;
  return { ...p, detachments, disposition };
}

const factionOptions = FACTIONS.map((f) => ({ value: f.id, label: f.name, group: ALLEGIANCE_LABEL[f.allegiance] }));

function ArmyPicker({
  p,
  set,
  points,
  lists,
}: {
  p: PlayerForm;
  set: (p: PlayerForm) => void;
  points: number;
  lists: ArmyList[];
}) {
  const f = getFaction(p.faction);
  return (
    <>
      {lists.length > 0 && (
        <Picker
          label="Usar una lista guardada"
          placeholder="Elegir de mis listas…"
          value={null}
          options={lists.map((l) => ({
            value: l.id,
            label: `${l.name} · ${getFaction(l.faction)?.name ?? l.faction}${l.points ? ` · ${l.points} pts` : ''}`,
          }))}
          onChange={(id) => {
            const l = lists.find((x) => x.id === id);
            if (l) set(withDetachments({ ...p, faction: l.faction, armyList: l.raw, disposition: null }, l.detachments));
          }}
        />
      )}
      {f && (
        <View style={[styles.card, { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.accentSoft }]}>
          <FactionIcon id={p.faction} size={44} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.text, { fontWeight: '700', fontSize: 17 }]}>{f.name}</Text>
            <Muted>{p.detachments.length ? p.detachments.join(' + ') : 'Elige destacamento'}</Muted>
          </View>
        </View>
      )}
      <Picker
        label="Facción"
        placeholder="Elegir facción…"
        value={p.faction}
        options={factionOptions}
        onChange={(v) => set({ ...p, faction: v, detachments: [], disposition: null })}
      />
      <DetachmentSelector
        factionId={p.faction}
        pointsLimit={points}
        value={p.detachments}
        onChange={(ds) => set(withDetachments(p, ds))}
      />
      {p.faction && (
        <>
          <Label>Lista de ejército (opcional)</Label>
          <Input
            placeholder="Pega la lista exportada de la app de Warhammer 40,000"
            multiline
            style={{ minHeight: 80, textAlignVertical: 'top' }}
            value={p.armyList}
            onChangeText={(t) => set({ ...p, armyList: t })}
          />
        </>
      )}
    </>
  );
}

function RollOff({
  names,
  label,
  winner,
  onWinner,
}: {
  names: [string, string];
  label: string;
  winner: 1 | 2 | null;
  onWinner: (w: 1 | 2) => void;
}) {
  const [roll, setRoll] = useState<[number, number] | null>(null);
  function rollDice() {
    let r: [number, number] = [d6(), d6()];
    while (r[0] === r[1]) r = [d6(), d6()]; // empate: se repite la tirada
    setRoll(r);
    onWinner(r[0] > r[1] ? 1 : 2);
  }
  return (
    <Card>
      <Label>{label}</Label>
      <View style={styles.chipRow}>
        {names.map((name, i) => (
          <Chip key={name} label={name} selected={winner === i + 1} onPress={() => onWinner((i + 1) as 1 | 2)} />
        ))}
      </View>
      <Button variant="secondary" title="🎲 Tirar dados" onPress={rollDice} />
      {roll && (
        <Muted>
          {names[0]} {roll[0]} · {names[1]} {roll[1]}
        </Muted>
      )}
    </Card>
  );
}

export default function NewMatch() {
  const { session } = useAuth();
  const insets = useSafeAreaInsets();
  const { pairingId } = useLocalSearchParams<{ pairingId?: string }>();
  const scroll = useRef<ScrollViewInstance>(null);
  const [step, setStep] = useState(0);
  const [me, setMe] = useState<PlayerForm>(emptyPlayer());
  const [opp, setOpp] = useState<PlayerForm>(emptyPlayer());
  const [pointsLimit, setPointsLimit] = useState<(typeof POINT_PRESETS)[number]>('2000');
  const [layout, setLayout] = useState<LayoutOption | null>(null);
  const [deploysFirst, setDeploysFirst] = useState<1 | 2 | null>(null);
  const [firstTurn, setFirstTurn] = useState<1 | 2 | null>(null);
  const [lookup, setLookup] = useState<'idle' | 'found' | 'guest'>('idle');
  const [saving, setSaving] = useState(false);
  const [myLists, setMyLists] = useState<ArmyList[]>([]);
  const [oppLists, setOppLists] = useState<ArmyList[]>([]);
  const points = Number(pointsLimit);
  const [history, setHistory] = useState<Game[]>([]);
  // Invitación por QR: se guarda la partida como borrador para que el rival pueda unirse ya.
  const [draftId, setDraftId] = useState<string | null>(null);
  const [inviteCode, setInviteCode] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);
  const started = useRef(false);
  const draftRef = useRef<string | null>(null);

  // Si se sale del asistente sin empezar la partida, se borra el borrador.
  useEffect(
    () => () => {
      if (draftRef.current && !started.current) supabase.from('matches').delete().eq('id', draftRef.current).then(() => {});
    },
    [],
  );

  // Cuando el rival escanea el QR y se une, aparece aquí en vivo con su usuario.
  useEffect(() => {
    if (!draftId) return;
    const channel = supabase
      .channel(`draft-${draftId}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'match_players', filter: `match_id=eq.${draftId}` }, async (payload) => {
        const row = payload.new as { seat: number; user_id: string | null };
        if (row.seat !== 2 || !row.user_id) return;
        const { data } = await supabase.from('profiles').select('username, display_name').eq('id', row.user_id).maybeSingle();
        setOpp((o) => ({ ...o, userId: row.user_id, username: data?.username ?? o.username, displayName: data?.display_name ?? null }));
        setLookup('found');
        setInviteCode(null);
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [draftId]);

  async function inviteWithQr() {
    if (!session || !me.faction) return;
    setInviting(true);
    try {
      let id = draftId;
      if (!id) {
        const { data: m, error } = await supabase
          .from('matches')
          .insert({ created_by: session.user.id, points_limit: points, status: 'setup' })
          .select()
          .single();
        if (error || !m) throw error ?? new Error('No se pudo crear la partida');
        id = m.id as string;
        const { error: pErr } = await supabase.from('match_players').insert([
          { match_id: id, seat: 1, user_id: session.user.id, faction: me.faction, detachments: me.detachments },
          { match_id: id, seat: 2, user_id: null, guest_name: 'Rival', faction: opp.faction ?? me.faction, detachments: [] },
        ]);
        if (pErr) throw pErr;
        draftRef.current = id;
        setDraftId(id);
      }
      setInviteCode(await ensureJoinCode(id));
    } catch (e) {
      Alert.alert('Error', (e as Error).message);
    } finally {
      setInviting(false);
    }
  }
  const myId = pairingId ? me.userId : session?.user.id;

  // Historial del jugador para estimar sus opciones contra la facción rival.
  useEffect(() => {
    if (myId) loadGames(myId).then(setHistory);
  }, [myId]);
  const chance = opp.faction && history.length ? winChance(history, opp.faction, me.faction) : null;

  // Listas guardadas de cada jugador registrado.
  useEffect(() => {
    listsOf(pairingId ? me.userId : session?.user.id).then(setMyLists);
  }, [pairingId, me.userId, session]);
  useEffect(() => {
    listsOf(opp.userId).then(setOppLists);
  }, [opp.userId]);

  // Partida de torneo: rellena rival, facciones y listas desde las inscripciones.
  useEffect(() => {
    if (!pairingId || !session) return;
    (async () => {
      const { data: p } = await supabase
        .from('pairings')
        .select('*, round:tournament_rounds(tournament:tournaments(points_limit))')
        .eq('id', pairingId)
        .single();
      if (!p) return;
      const { data: es } = await supabase
        .from('tournament_entries')
        .select('*, profile:profiles(username)')
        .in('id', [p.entry_a, p.entry_b]);
      // Jugador 1 = el primero del emparejamiento, jugador 2 = el segundo (aunque cree la partida un admin).
      const a = es?.find((e) => e.id === p.entry_a);
      const b = es?.find((e) => e.id === p.entry_b);
      const fromEntry = (e: typeof a): PlayerForm | null =>
        e
          ? withDetachments(
              {
                ...emptyPlayer(),
                userId: e.user_id,
                username: e.profile?.username ?? e.guest_name ?? '',
                faction: e.faction,
                armyList: e.army_list ?? '',
              },
              e.detachments?.length ? e.detachments : e.detachment ? [e.detachment] : [],
            )
          : null;
      const m = fromEntry(a);
      if (m) setMe(m);
      const t = fromEntry(b);
      if (t) {
        setOpp(t);
        setLookup(t.userId ? 'found' : 'guest');
      }
      // Ejércitos ya rellenos desde la inscripción: se empieza en las misiones.
      if (m?.faction && m.detachments.length && t?.faction && t.detachments.length) setStep(2);
      const pl = String(p.round?.tournament?.points_limit ?? '');
      if ((POINT_PRESETS as readonly string[]).includes(pl)) setPointsLimit(pl as (typeof POINT_PRESETS)[number]);
    })();
  }, [pairingId, session]);

  async function findUser() {
    const name = opp.username.trim();
    if (!name) return;
    const { data } = await supabase.from('profiles').select('id, username').ilike('username', name).maybeSingle();
    if (data && data.id !== session?.user.id) {
      setOpp((o) => ({ ...o, userId: data.id, username: data.username }));
      setLookup('found');
    } else {
      setOpp((o) => ({ ...o, userId: null }));
      setLookup('guest');
    }
  }

  const oppName = opp.username.trim() || 'Rival';
  // En partidas de torneo los dos jugadores vienen de la inscripción (puede crearla un admin).
  const names: [string, string] = [pairingId && me.username.trim() ? me.username.trim() : 'Tú', oppName];
  const players: [PlayerForm, (p: PlayerForm) => void, string][] = [
    [me, setMe, names[0]],
    [opp, setOpp, names[1]],
  ];

  const armyValid = (p: PlayerForm) => !!p.faction && p.detachments.length > 0;
  const valid = [
    armyValid(me),
    armyValid(opp) && opp.username.trim().length > 0,
    !!me.disposition && !!opp.disposition,
    !!layout,
    !!deploysFirst && !!firstTurn,
  ];

  const primaryMe = me.disposition && opp.disposition ? primaryFor(me.disposition, opp.disposition) : null;
  const primaryOpp = me.disposition && opp.disposition ? primaryFor(opp.disposition, me.disposition) : null;

  function go(to: number) {
    setStep(to);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }

  async function create() {
    if (!session || !me.disposition || !opp.disposition) return;
    setSaving(true);
    const fields = {
      points_limit: points,
      terrain_layout: layout ? layoutLabel(me.disposition, opp.disposition, layout) : null,
      pairing_id: pairingId ?? null,
    };
    const { data: match, error } = draftId
      ? await supabase.from('matches').update({ ...fields, status: 'in_progress' }).eq('id', draftId).select().single()
      : await supabase
          .from('matches')
          .insert({ created_by: session.user.id, ...fields })
          .select()
          .single();
    if (error || !match) {
      setSaving(false);
      return Alert.alert('Error', error?.message ?? 'No se pudo crear la partida');
    }
    const row = (p: PlayerForm, seat: 1 | 2, userId: string | null, primary: string | null) => ({
      match_id: match.id,
      seat,
      user_id: userId,
      guest_name: userId ? null : p.username.trim(),
      faction: p.faction!,
      detachment: p.detachments[0] ?? null,
      detachments: p.detachments,
      army_list: p.armyList.trim() || null,
      force_disposition: p.disposition,
      primary_mission: primary,
      secondary_mode: 'tactical',
      battle_ready: p.battleReady,
      deploys_first: deploysFirst === seat,
      first_turn: firstTurn === seat,
    });
    const rows = [row(me, 1, pairingId ? me.userId : session.user.id, primaryMe), row(opp, 2, opp.userId, primaryOpp)];
    const { error: pErr } = draftId
      ? await supabase.from('match_players').upsert(rows, { onConflict: 'match_id,seat' })
      : await supabase.from('match_players').insert(rows);
    setSaving(false);
    if (pErr) return Alert.alert('Error', pErr.message);
    started.current = true;
    if (draftId) await supabase.from('match_join_codes').delete().eq('match_id', draftId);
    router.replace({ pathname: '/match/[id]', params: { id: match.id } });
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Nueva partida' }} />
      <View style={{ paddingHorizontal: 16, paddingTop: 8 }}>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {STEPS.map((s, i) => (
            <View
              key={s}
              style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i <= step ? colors.accent : colors.border }}
            />
          ))}
        </View>
        <Text style={[styles.muted, { marginTop: 6, fontSize: 12 }]}>
          Paso {step + 1} de {STEPS.length} · {STEPS[step]}
        </Text>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView ref={scroll} contentContainerStyle={{ padding: 16, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
          {step === 0 && (
            <>
              <StepTitle title="Tu ejército" subtitle="Tamaño de la partida, facción y destacamentos." />
              <ChipGroup
                options={POINT_PRESETS}
                labels={{ '1000': 'Incursion · 1000', '2000': 'Strike Force · 2000', '3000': 'Onslaught · 3000' }}
                value={pointsLimit}
                onChange={(v) => v && setPointsLimit(v)}
              />
              <ArmyPicker p={me} set={setMe} points={points} lists={myLists} />
            </>
          )}

          {step === 1 && (
            <>
              <StepTitle title="Ejército rival" subtitle="Quién es tu rival, su facción y sus destacamentos." />
              {!pairingId && !(draftId && opp.userId) && (
                <Card>
                  {inviteCode ? (
                    <View style={{ alignItems: 'center', gap: 10 }}>
                      <Text style={[styles.text, { fontWeight: '700' }]}>Que tu rival escanee este QR</Text>
                      <View style={{ padding: 12, backgroundColor: '#fff', borderRadius: 12 }}>
                        <QRCode value={joinUrl(inviteCode)} size={190} />
                      </View>
                      <Text style={{ color: colors.text, fontSize: 26, fontWeight: '800', letterSpacing: 6 }}>{inviteCode}</Text>
                      <Muted>Al unirse aparecerá aquí su usuario. Mientras, puedes ir eligiendo su ejército.</Muted>
                      <ActivityIndicator color={colors.accent} />
                    </View>
                  ) : (
                    <Pressable onPress={inviteWithQr} disabled={inviting} style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.text, { fontWeight: '700' }]}>¿Tu rival tiene la app?</Text>
                        <Muted>Genera un QR: lo escanea y se une a la partida con su cuenta.</Muted>
                      </View>
                      <Text style={{ color: colors.accent, fontWeight: '700', marginLeft: 8 }}>{inviting ? '…' : 'Generar QR'}</Text>
                    </Pressable>
                  )}
                </Card>
              )}
              {draftId && opp.userId && (
                <Card>
                  <Text style={{ color: colors.win, fontWeight: '700' }}>{`✓ ${opp.displayName || opp.username} se ha unido a la partida`}</Text>
                  <Muted>Elige su facción y destacamentos (o una de sus listas guardadas).</Muted>
                </Card>
              )}
              <Input
                placeholder="Usuario registrado o nombre de invitado"
                autoCapitalize="none"
                value={opp.username}
                onChangeText={(t) => {
                  setOpp({ ...opp, username: t, userId: null });
                  setLookup('idle');
                }}
                onBlur={findUser}
              />
              {lookup === 'found' && <Text style={{ color: colors.win, marginTop: -6, marginBottom: 8 }}>Usuario registrado ✓</Text>}
              {lookup === 'guest' && <Muted>No existe ese usuario: jugará como invitado.</Muted>}
              <ArmyPicker p={opp} set={setOpp} points={points} lists={oppLists} />
              {chance && (
                <Card>
                  <Text style={[styles.text, { fontWeight: '700' }]}>
                    {`Contra ${getFaction(opp.faction)?.name ?? opp.faction} tienes un ${chance.pct.toLocaleString('es-ES')}% de probabilidades de ganar`}
                  </Text>
                  <Muted>
                    {chance.games === 0
                      ? 'Nunca has jugado contra ellos: es tu % general.'
                      : `Según tus ${chance.games} partida${chance.games === 1 ? '' : 's'} contra ellos${me.faction ? ` con ${getFaction(me.faction)?.name}` : ''}.`}
                  </Muted>
                </Card>
              )}
            </>
          )}

          {step === 2 && (
            <>
              <StepTitle
                title="Misiones principales"
                subtitle="Salen del color (Force Disposition) de los destacamentos de cada jugador."
              />
              {players.map(([p, set, name], i) => {
                const avail = availableDispositions(p.faction, p.detachments);
                const primary = i === 0 ? primaryMe : primaryOpp;
                return (
                  <Card key={name}>
                    <Text style={[styles.text, { fontWeight: '700', fontSize: 17 }]}>{name}</Text>
                    <Muted>
                      {getFaction(p.faction)?.name} · {p.detachments.join(', ')}
                    </Muted>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 }}>
                      {avail.map((d) => (
                        <DispositionBadge
                          key={d}
                          id={d}
                          selected={p.disposition === d}
                          onPress={avail.length > 1 ? () => set({ ...p, disposition: d }) : undefined}
                        />
                      ))}
                    </View>
                    {avail.length > 1 && !p.disposition && <Muted>Sus destacamentos dan varios colores: elige uno.</Muted>}
                    {primary && (
                      <Text style={[styles.text, { marginTop: 6 }]}>
                        Misión principal: <Text style={{ fontWeight: '700', color: colors.accent }}>{primary}</Text>
                      </Text>
                    )}
                  </Card>
                );
              })}
            </>
          )}

          {step === 3 && me.disposition && opp.disposition && (
            <>
              <StepTitle
                title="Layout"
                subtitle={`${getDisposition(me.disposition)?.name} vs ${getDisposition(opp.disposition)?.name}. Toca un plano para elegirlo; vuelve a tocarlo para verlo en grande con las medidas.`}
              />
              <LayoutPicker a={me.disposition} b={opp.disposition} value={layout} onSelect={setLayout} onConfirm={() => go(4)} />
            </>
          )}

          {step === 4 && (
            <>
              <StepTitle title="Inicio" subtitle="Se decide con tiradas de dados. Puedes tirar aquí o marcar el resultado de la mesa." />
              <RollOff names={names} label="¿Quién despliega primero?" winner={deploysFirst} onWinner={setDeploysFirst} />
              <RollOff names={names} label="¿Quién tiene el primer turno?" winner={firstTurn} onWinner={setFirstTurn} />
              <Card>
                <Label>Battle Ready (+10 PV)</Label>
                {players.map(([p, set, name]) => (
                  <View key={name} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                    <Text style={styles.text}>{name}</Text>
                    <Switch value={p.battleReady} onValueChange={(v) => set({ ...p, battleReady: v })} />
                  </View>
                ))}
              </Card>
            </>
          )}
        </ScrollView>

        <View
          style={{
            flexDirection: 'row',
            gap: 8,
            paddingHorizontal: 16,
            paddingTop: 8,
            paddingBottom: Math.max(insets.bottom, 12),
            borderTopWidth: 1,
            borderTopColor: colors.border,
            backgroundColor: colors.bg,
          }}
        >
          {step > 0 && (
            <View style={{ flex: 1 }}>
              <Button variant="secondary" title="Atrás" onPress={() => go(step - 1)} />
            </View>
          )}
          <View style={{ flex: 2 }}>
            {step < STEPS.length - 1 ? (
              <Button title="Siguiente" onPress={() => go(step + 1)} disabled={!valid[step]} />
            ) : (
              <Button title={saving ? 'Creando…' : 'Empezar partida'} onPress={create} disabled={!valid[step] || saving} />
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

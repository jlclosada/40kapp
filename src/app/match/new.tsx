import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, Switch, Text, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DetachmentSelector, DispositionBadge } from '@/components/army';
import { LayoutViewer } from '@/components/layout-viewer';
import { Button, Card, Chip, ChipGroup, colors, Input, Label, Muted, Screen, styles } from '@/components/ui';
import { ALLEGIANCE_LABEL, availableDispositions, FACTIONS, getFaction, type Allegiance } from '@/data/factions';
import {
  DEPLOYMENTS,
  FIXED_ELIGIBLE,
  getDisposition,
  LAYOUT_OPTIONS,
  layoutLabel,
  primaryFor,
  TWISTS,
  type ForceDisposition,
  type LayoutOption,
} from '@/data/missions';
import { useAuth } from '@/lib/auth';
import type { SecondaryMode } from '@/lib/scoring';
import { supabase } from '@/lib/supabase';

interface PlayerForm {
  userId: string | null;
  username: string;
  faction: string | null;
  detachments: string[];
  armyList: string;
  disposition: ForceDisposition | null;
  secondaryMode: SecondaryMode | null;
  fixed: string[];
  battleReady: boolean;
}

const emptyPlayer = (): PlayerForm => ({
  userId: null,
  username: '',
  faction: null,
  detachments: [],
  armyList: '',
  disposition: null,
  secondaryMode: null,
  fixed: [],
  battleReady: true,
});

const STEPS = [
  'Partida',
  'Tu ejército',
  'Ejército rival',
  'Disposiciones',
  'Layout',
  'Despliegue',
  'Preparación',
  'Resumen',
] as const;
const POINT_PRESETS = ['1000', '2000', '3000'] as const;
const ALLEGIANCES: Allegiance[] = ['imperium', 'chaos', 'xenos'];

function StepTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={styles.title}>{title}</Text>
      {subtitle && <Muted>{subtitle}</Muted>}
    </View>
  );
}

function FactionGrid({ value, onChange }: { value: string | null; onChange: (id: string) => void }) {
  return (
    <>
      {ALLEGIANCES.map((a) => (
        <View key={a}>
          <Label>{ALLEGIANCE_LABEL[a]}</Label>
          <View style={styles.chipRow}>
            {FACTIONS.filter((f) => f.allegiance === a).map((f) => (
              <Chip key={f.id} label={f.name} selected={value === f.id} onPress={() => onChange(f.id)} />
            ))}
          </View>
        </View>
      ))}
    </>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5, gap: 12 }}>
      <Text style={styles.muted}>{label}</Text>
      <Text style={[styles.text, { flexShrink: 1, textAlign: 'right' }]}>{value}</Text>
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

function ArmyStep({
  p,
  set,
  title,
  points,
}: {
  p: PlayerForm;
  set: (p: PlayerForm) => void;
  title: string;
  points: number;
}) {
  const f = getFaction(p.faction);
  return (
    <>
      <StepTitle title={title} subtitle="Elige la facción y los destacamentos del ejército." />
      {!f ? (
        <FactionGrid value={p.faction} onChange={(v) => set({ ...p, faction: v, detachments: [], disposition: null })} />
      ) : (
        <>
          <Card style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={[styles.text, { fontWeight: '700', fontSize: 18 }]}>{f.name}</Text>
            <Chip label="Cambiar" onPress={() => set({ ...p, faction: null, detachments: [], disposition: null })} />
          </Card>
          <DetachmentSelector
            factionId={p.faction}
            pointsLimit={points}
            value={p.detachments}
            onChange={(ds) => set(withDetachments(p, ds))}
          />
          <Label>Lista de ejército (opcional)</Label>
          <Input
            placeholder="Pega la lista exportada (app de GW, New Recruit…)"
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

export default function NewMatch() {
  const { session } = useAuth();
  const insets = useSafeAreaInsets();
  const { pairingId } = useLocalSearchParams<{ pairingId?: string }>();
  const scroll = useRef<ScrollViewInstance>(null);
  const [step, setStep] = useState(0);
  const [me, setMe] = useState<PlayerForm>(emptyPlayer());
  const [opp, setOpp] = useState<PlayerForm>(emptyPlayer());
  const [pointsLimit, setPointsLimit] = useState('2000');
  const [layout, setLayout] = useState<LayoutOption | null>('A');
  const [deployment, setDeployment] = useState<string | null>(null);
  const [twist, setTwist] = useState<string | null>(null);
  const [attacker, setAttacker] = useState<1 | 2 | null>(null);
  const [firstTurn, setFirstTurn] = useState<1 | 2 | null>(null);
  const [lookup, setLookup] = useState<'idle' | 'found' | 'guest'>('idle');
  const [saving, setSaving] = useState(false);
  const points = Number(pointsLimit) || 2000;

  // Partida de torneo: rellena rival, facciones y listas desde las inscripciones.
  useEffect(() => {
    if (!pairingId || !session) return;
    (async () => {
      const { data: p } = await supabase
        .from('pairings')
        .select('*, round:tournament_rounds(deployment, tournament:tournaments(points_limit))')
        .eq('id', pairingId)
        .single();
      if (!p) return;
      const { data: es } = await supabase
        .from('tournament_entries')
        .select('*, profile:profiles(username)')
        .in('id', [p.entry_a, p.entry_b]);
      const mine = es?.find((e) => e.user_id === session.user.id);
      const theirs = es?.find((e) => e.user_id !== session.user.id);
      const fromEntry = (e: typeof mine): Partial<PlayerForm> =>
        e
          ? {
              faction: e.faction,
              detachments: e.detachments?.length ? e.detachments : e.detachment ? [e.detachment] : [],
              armyList: e.army_list ?? '',
            }
          : {};
      setMe((m) => ({ ...m, ...fromEntry(mine) }));
      if (theirs) {
        setOpp((o) => ({ ...o, ...fromEntry(theirs), userId: theirs.user_id, username: theirs.profile?.username ?? '' }));
        setLookup('found');
      }
      if (p.round?.deployment) setDeployment(p.round.deployment);
      if (p.round?.tournament?.points_limit) setPointsLimit(String(p.round.tournament.points_limit));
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
  const players: [PlayerForm, (p: PlayerForm) => void, string][] = [
    [me, setMe, 'Tú'],
    [opp, setOpp, oppName],
  ];

  const armyValid = (p: PlayerForm) => !!p.faction && p.detachments.length > 0;
  const valid = [
    opp.username.trim().length > 0 && points > 0,
    armyValid(me),
    armyValid(opp),
    !!me.disposition && !!opp.disposition,
    !!layout,
    !!deployment,
    !!attacker &&
      !!firstTurn &&
      players.every(([p]) => p.secondaryMode && (p.secondaryMode === 'tactical' || p.fixed.length === 2)),
    true,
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
    const { data: match, error } = await supabase
      .from('matches')
      .insert({
        created_by: session.user.id,
        points_limit: points,
        deployment,
        twist,
        terrain_layout: layout ? layoutLabel(me.disposition, opp.disposition, layout) : null,
        pairing_id: pairingId ?? null,
      })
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
      role: attacker === seat ? 'attacker' : 'defender',
      secondary_mode: p.secondaryMode,
      fixed_secondaries: p.fixed,
      battle_ready: p.battleReady,
      first_turn: firstTurn === seat,
    });
    const { error: pErr } = await supabase
      .from('match_players')
      .insert([row(me, 1, session.user.id, primaryMe), row(opp, 2, opp.userId, primaryOpp)]);
    setSaving(false);
    if (pErr) return Alert.alert('Error', pErr.message);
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
        <ScrollView
          ref={scroll}
          contentContainerStyle={{ padding: 16, paddingBottom: 24 }}
          keyboardShouldPersistTaps="handled"
        >
          {step === 0 && (
            <>
              <StepTitle title="Partida" subtitle="Tamaño de la partida y contra quién juegas." />
              <Label>Tamaño</Label>
              <ChipGroup
                options={POINT_PRESETS}
                labels={{ '1000': 'Incursion · 1000', '2000': 'Strike Force · 2000', '3000': 'Onslaught · 3000' }}
                value={
                  (POINT_PRESETS as readonly string[]).includes(pointsLimit)
                    ? (pointsLimit as (typeof POINT_PRESETS)[number])
                    : null
                }
                onChange={(v) => v && setPointsLimit(v)}
              />
              <Label>Rival</Label>
              <Input
                placeholder="Nombre de usuario o nombre de invitado"
                autoCapitalize="none"
                value={opp.username}
                onChangeText={(t) => {
                  setOpp({ ...opp, username: t, userId: null });
                  setLookup('idle');
                }}
                onBlur={findUser}
              />
              {lookup === 'found' && <Text style={{ color: colors.win, marginTop: -6 }}>Usuario registrado ✓</Text>}
              {lookup === 'guest' && <Muted>No existe ese usuario: jugará como invitado.</Muted>}
            </>
          )}

          {step === 1 && <ArmyStep p={me} set={setMe} title="Tu ejército" points={points} />}
          {step === 2 && <ArmyStep p={opp} set={setOpp} title={`Ejército de ${oppName}`} points={points} />}

          {step === 3 && (
            <>
              <StepTitle
                title="Disposiciones"
                subtitle="Cada jugador elige, a la vista, una de las dispositions que le dan sus destacamentos."
              />
              {players.map(([p, set, name]) => {
                const avail = availableDispositions(p.faction, p.detachments);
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
                          onPress={() => set({ ...p, disposition: d })}
                        />
                      ))}
                    </View>
                    {avail.length === 1 && <Muted>Sus destacamentos solo conceden esta disposición.</Muted>}
                  </Card>
                );
              })}
              {primaryMe && primaryOpp && (
                <Card style={{ borderColor: colors.accent }}>
                  <Label>Misiones principales</Label>
                  {players.map(([p, , name], i) => (
                    <View key={name} style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', marginTop: 4 }}>
                      <DispositionBadge id={p.disposition!} selected />
                      <Text style={[styles.text, { flex: 1 }]}>
                        {name}: <Text style={{ fontWeight: '700' }}>{i === 0 ? primaryMe : primaryOpp}</Text>
                      </Text>
                    </View>
                  ))}
                </Card>
              )}
            </>
          )}

          {step === 4 && me.disposition && opp.disposition && (
            <>
              <StepTitle
                title="Layout"
                subtitle={`${getDisposition(me.disposition)?.name} vs ${getDisposition(opp.disposition)?.name}: elige uno de los 3 layouts recomendados.`}
              />
              <View style={[styles.chipRow, { justifyContent: 'center' }]}>
                {LAYOUT_OPTIONS.map((o) => (
                  <Chip key={o} label={`Layout ${o}`} selected={layout === o} onPress={() => setLayout(o)} />
                ))}
              </View>
              {layout && <LayoutViewer a={me.disposition} b={opp.disposition} option={layout} />}
            </>
          )}

          {step === 5 && (
            <>
              <StepTitle title="Despliegue" subtitle="Roba una carta de despliegue o elígela." />
              <Button
                title="Robar carta de despliegue al azar"
                onPress={() => setDeployment(DEPLOYMENTS[Math.floor(Math.random() * DEPLOYMENTS.length)])}
              />
              <View style={{ height: 8 }} />
              <ChipGroup options={DEPLOYMENTS} value={deployment} onChange={setDeployment} />
              <Label>Twist (opcional, si los dos jugadores están de acuerdo)</Label>
              <ChipGroup options={TWISTS} value={twist} onChange={setTwist} />
            </>
          )}

          {step === 6 && (
            <>
              <StepTitle title="Preparación" subtitle="Atacante, primer turno y secundarias." />
              <Card>
                <Label>Atacante</Label>
                <View style={styles.chipRow}>
                  {players.map(([, , name], i) => (
                    <Chip
                      key={name}
                      label={name}
                      selected={attacker === i + 1}
                      onPress={() => setAttacker((i + 1) as 1 | 2)}
                    />
                  ))}
                </View>
                <Label>Primer turno</Label>
                <View style={styles.chipRow}>
                  {players.map(([, , name], i) => (
                    <Chip
                      key={name}
                      label={name}
                      selected={firstTurn === i + 1}
                      onPress={() => setFirstTurn((i + 1) as 1 | 2)}
                    />
                  ))}
                </View>
              </Card>
              {players.map(([p, set, name]) => (
                <Card key={name}>
                  <Text style={[styles.text, { fontWeight: '700', fontSize: 17, marginBottom: 8 }]}>{name}</Text>
                  <Label>Secundarias</Label>
                  <ChipGroup
                    options={['tactical', 'fixed'] as const}
                    labels={{ tactical: 'Tácticas', fixed: 'Fijas' }}
                    value={p.secondaryMode}
                    onChange={(v) => set({ ...p, secondaryMode: v, fixed: [] })}
                  />
                  {p.secondaryMode === 'fixed' && (
                    <>
                      <Muted>Elige 2:</Muted>
                      <View style={styles.chipRow}>
                        {FIXED_ELIGIBLE.map((s) => {
                          const on = p.fixed.includes(s);
                          return (
                            <Chip
                              key={s}
                              label={s}
                              selected={on}
                              onPress={() =>
                                set({ ...p, fixed: on ? p.fixed.filter((x) => x !== s) : [...p.fixed, s].slice(-2) })
                              }
                            />
                          );
                        })}
                      </View>
                    </>
                  )}
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Text style={styles.text}>Ejército Battle Ready (+10 PV)</Text>
                    <Switch value={p.battleReady} onValueChange={(v) => set({ ...p, battleReady: v })} />
                  </View>
                </Card>
              ))}
            </>
          )}

          {step === 7 && me.disposition && opp.disposition && (
            <>
              <StepTitle title="Resumen" subtitle="Revisa todo antes de empezar." />
              <Card>
                <SummaryRow label="Tamaño" value={`${points} pts`} />
                <SummaryRow label="Despliegue" value={deployment ?? '—'} />
                <SummaryRow label="Layout" value={layout ? layoutLabel(me.disposition, opp.disposition, layout) : '—'} />
                {twist && <SummaryRow label="Twist" value={twist} />}
              </Card>
              {players.map(([p, , name], i) => (
                <Card key={name}>
                  <Text style={[styles.text, { fontWeight: '700', fontSize: 17 }]}>
                    {name}
                    {attacker === i + 1 ? ' · Atacante' : ' · Defensor'}
                    {firstTurn === i + 1 ? ' · 1er turno' : ''}
                  </Text>
                  <SummaryRow label="Facción" value={getFaction(p.faction)?.name ?? '—'} />
                  <SummaryRow label="Destacamentos" value={p.detachments.join(', ')} />
                  <SummaryRow label="Disposition" value={getDisposition(p.disposition)?.name ?? '—'} />
                  <SummaryRow label="Principal" value={(i === 0 ? primaryMe : primaryOpp) ?? '—'} />
                  <SummaryRow
                    label="Secundarias"
                    value={p.secondaryMode === 'fixed' ? `Fijas: ${p.fixed.join(', ')}` : 'Tácticas'}
                  />
                </Card>
              ))}
            </>
          )}
        </ScrollView>

        {/* Navegación fija abajo */}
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
              <Button title={saving ? 'Creando…' : 'Empezar partida'} onPress={create} disabled={saving} />
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

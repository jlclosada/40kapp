import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Linking, ScrollView, Switch, Text, View } from 'react-native';
import { DetachmentSelector, DispositionBadge } from '@/components/army';
import { Button, Card, Chip, ChipGroup, colors, Input, Label, Muted, Picker, Screen, styles } from '@/components/ui';
import { ALLEGIANCE_LABEL, availableDispositions, FACTIONS, getFaction } from '@/data/factions';
import {
  DEPLOYMENTS,
  FIXED_ELIGIBLE,
  getDisposition,
  LAYOUT_OPTIONS,
  layoutLabel,
  layoutUrl,
  primaryFor,
  TWISTS,
  type ForceDisposition,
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

const STEPS = ['Jugadores', 'Ejércitos', 'Disposición', 'Misión y layout', 'Preparación'] as const;
const factionOptions = FACTIONS.map((f) => ({ value: f.id, label: f.name, group: ALLEGIANCE_LABEL[f.allegiance] }));
const POINT_PRESETS = ['1000', '2000', '3000'] as const;

export default function NewMatch() {
  const { session } = useAuth();
  const { pairingId } = useLocalSearchParams<{ pairingId?: string }>();
  const [step, setStep] = useState(0);
  const [me, setMe] = useState<PlayerForm>(emptyPlayer());
  const [opp, setOpp] = useState<PlayerForm>(emptyPlayer());
  const [pointsLimit, setPointsLimit] = useState('2000');
  const [layout, setLayout] = useState<'1' | '2' | '3' | null>(null);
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

  const players: [PlayerForm, (p: PlayerForm) => void, string][] = [
    [me, setMe, 'Tú'],
    [opp, setOpp, opp.username.trim() || 'Rival'],
  ];

  /** Al cambiar destacamentos, si solo queda una disposition posible se elige sola. */
  const withDetachments = (p: PlayerForm, detachments: string[]): PlayerForm => {
    const avail = availableDispositions(p.faction, detachments);
    const disposition =
      avail.length === 1 ? avail[0] : p.disposition && avail.includes(p.disposition) ? p.disposition : null;
    return { ...p, detachments, disposition };
  };

  const valid = [
    opp.username.trim().length > 0 && points > 0,
    players.every(([p]) => p.faction && p.detachments.length > 0),
    players.every(([p]) => p.disposition),
    !!layout && !!deployment,
    !!attacker &&
      !!firstTurn &&
      players.every(([p]) => p.secondaryMode && (p.secondaryMode === 'tactical' || p.fixed.length === 2)),
  ];

  const primaryMe = me.disposition && opp.disposition ? primaryFor(me.disposition, opp.disposition) : null;
  const primaryOpp = me.disposition && opp.disposition ? primaryFor(opp.disposition, me.disposition) : null;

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
      <Stack.Screen options={{ title: `${step + 1}/${STEPS.length} · ${STEPS[step]}` }} />
      <View style={{ flexDirection: 'row', gap: 4, paddingHorizontal: 16, paddingTop: 8 }}>
        {STEPS.map((s, i) => (
          <View
            key={s}
            style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i <= step ? colors.accent : colors.border }}
          />
        ))}
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        {step === 0 && (
          <Card>
            <Label>Tamaño de partida</Label>
            <ChipGroup
              options={POINT_PRESETS}
              labels={{ '1000': 'Incursion 1000', '2000': 'Strike Force 2000', '3000': 'Onslaught 3000' }}
              value={
                (POINT_PRESETS as readonly string[]).includes(pointsLimit)
                  ? (pointsLimit as (typeof POINT_PRESETS)[number])
                  : null
              }
              onChange={(v) => v && setPointsLimit(v)}
            />
            <Input keyboardType="number-pad" value={pointsLimit} onChangeText={setPointsLimit} />
            <Label>Rival (usuario registrado o nombre de invitado)</Label>
            <Input
              placeholder="Nombre de usuario"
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
          </Card>
        )}

        {step === 1 &&
          players.map(([p, set, name]) => (
            <Card key={name}>
              <Text style={[styles.title, { fontSize: 18 }]}>{name}</Text>
              <Picker
                label="Facción"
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
              <Label>Lista de ejército (opcional)</Label>
              <Input
                placeholder="Pega la lista exportada (app de GW, New Recruit…)"
                multiline
                style={{ minHeight: 80, textAlignVertical: 'top' }}
                value={p.armyList}
                onChangeText={(t) => set({ ...p, armyList: t })}
              />
            </Card>
          ))}

        {step === 2 && (
          <>
            {players.map(([p, set, name]) => {
              const avail = availableDispositions(p.faction, p.detachments);
              return (
                <Card key={name}>
                  <Text style={[styles.title, { fontSize: 18 }]}>{name}</Text>
                  <Muted>
                    {getFaction(p.faction)?.name} · {p.detachments.join(', ')}
                  </Muted>
                  <View style={{ height: 10 }} />
                  <Label>Force Disposition</Label>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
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
              <Card>
                <Label>Misiones principales</Label>
                <Text style={styles.text}>
                  {players[0][2]}: <Text style={{ fontWeight: '700' }}>{primaryMe}</Text>
                </Text>
                <Text style={styles.text}>
                  {players[1][2]}: <Text style={{ fontWeight: '700' }}>{primaryOpp}</Text>
                </Text>
              </Card>
            )}
          </>
        )}

        {step === 3 && me.disposition && opp.disposition && (
          <>
            <Card>
              <Label>Misiones principales</Label>
              {players.map(([p, , name], i) => (
                <View key={name} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8, flexWrap: 'wrap' }}>
                  <DispositionBadge id={p.disposition!} selected />
                  <Text style={[styles.text, { flex: 1 }]}>
                    {name}: <Text style={{ fontWeight: '700' }}>{i === 0 ? primaryMe : primaryOpp}</Text>
                  </Text>
                </View>
              ))}
            </Card>
            <Card>
              <Label>
                Layout recomendado · {getDisposition(me.disposition)?.name} vs {getDisposition(opp.disposition)?.name}
              </Label>
              <ChipGroup
                options={LAYOUT_OPTIONS}
                labels={{ '1': 'Layout 1', '2': 'Layout 2', '3': 'Layout 3' }}
                value={layout}
                onChange={setLayout}
              />
              <Button
                variant="secondary"
                title="Ver los planos de este cruce"
                onPress={() => Linking.openURL(layoutUrl(me.disposition!, opp.disposition!))}
              />
              <Muted>Abre gdmissions.app con los layouts recomendados para estas dos dispositions.</Muted>
            </Card>
            <Card>
              <Label>Despliegue</Label>
              <ChipGroup options={DEPLOYMENTS} value={deployment} onChange={setDeployment} />
              <Button
                variant="secondary"
                title="Robar carta de despliegue al azar"
                onPress={() => setDeployment(DEPLOYMENTS[Math.floor(Math.random() * DEPLOYMENTS.length)])}
              />
              <Label>Twist (opcional, si los dos jugadores están de acuerdo)</Label>
              <ChipGroup options={TWISTS} value={twist} onChange={setTwist} />
            </Card>
          </>
        )}

        {step === 4 && (
          <>
            <Card>
              <Label>Atacante</Label>
              <View style={styles.chipRow}>
                {players.map(([, , name], i) => (
                  <Chip key={name} label={name} selected={attacker === i + 1} onPress={() => setAttacker((i + 1) as 1 | 2)} />
                ))}
              </View>
              <Label>Primer turno</Label>
              <View style={styles.chipRow}>
                {players.map(([, , name], i) => (
                  <Chip key={name} label={name} selected={firstTurn === i + 1} onPress={() => setFirstTurn((i + 1) as 1 | 2)} />
                ))}
              </View>
            </Card>
            {players.map(([p, set, name]) => (
              <Card key={name}>
                <Text style={[styles.title, { fontSize: 18 }]}>{name}</Text>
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

        <View style={{ flexDirection: 'row', gap: 8 }}>
          {step > 0 && (
            <View style={{ flex: 1 }}>
              <Button variant="secondary" title="Atrás" onPress={() => setStep(step - 1)} />
            </View>
          )}
          <View style={{ flex: 2 }}>
            {step < STEPS.length - 1 ? (
              <Button title="Siguiente" onPress={() => setStep(step + 1)} disabled={!valid[step]} />
            ) : (
              <Button title={saving ? 'Creando…' : 'Empezar partida'} onPress={create} disabled={!valid[step] || saving} />
            )}
          </View>
        </View>
      </ScrollView>
    </Screen>
  );
}

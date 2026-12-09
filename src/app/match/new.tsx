import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, ScrollView, Switch, Text, View } from 'react-native';
import { Button, Card, Chip, ChipGroup, colors, Input, Label, Muted, Picker, Screen, styles } from '@/components/ui';
import { ALLEGIANCE_LABEL, FACTIONS, getFaction } from '@/data/factions';
import { DEPLOYMENTS, DISPOSITIONS, FIXED_ELIGIBLE, getDisposition, TWISTS } from '@/data/missions';
import { useAuth } from '@/lib/auth';
import type { SecondaryMode } from '@/lib/scoring';
import { supabase } from '@/lib/supabase';

interface PlayerForm {
  userId: string | null;
  username: string; // registrado (búsqueda) o nombre de invitado
  faction: string | null;
  detachment: string | null;
  armyList: string;
  disposition: string | null;
  primary: string | null;
  role: 'attacker' | 'defender' | null;
  secondaryMode: SecondaryMode | null;
  fixed: string[];
  battleReady: boolean;
}

const emptyPlayer = (): PlayerForm => ({
  userId: null,
  username: '',
  faction: null,
  detachment: null,
  armyList: '',
  disposition: null,
  primary: null,
  role: null,
  secondaryMode: null,
  fixed: [],
  battleReady: true,
});

const factionOptions = FACTIONS.map((f) => ({ value: f.id, label: f.name, group: ALLEGIANCE_LABEL[f.allegiance] }));

function PlayerSection({
  title,
  value,
  onChange,
  isMe,
}: {
  title: string;
  value: PlayerForm;
  onChange: (p: PlayerForm) => void;
  isMe: boolean;
}) {
  const set = (patch: Partial<PlayerForm>) => onChange({ ...value, ...patch });
  const faction = getFaction(value.faction);
  const disposition = getDisposition(value.disposition);
  const [lookup, setLookup] = useState<'idle' | 'found' | 'guest'>('idle');

  async function findUser() {
    const name = value.username.trim();
    if (!name) return;
    const { data } = await supabase.from('profiles').select('id, username').ilike('username', name).maybeSingle();
    if (data) {
      set({ userId: data.id, username: data.username });
      setLookup('found');
    } else {
      set({ userId: null });
      setLookup('guest');
    }
  }

  return (
    <Card>
      <Text style={[styles.title, { fontSize: 18 }]}>{title}</Text>

      {!isMe && (
        <>
          <Label>Rival (usuario registrado o nombre de invitado)</Label>
          <Input
            placeholder="Nombre de usuario"
            autoCapitalize="none"
            value={value.username}
            onChangeText={(t) => {
              set({ username: t, userId: null });
              setLookup('idle');
            }}
            onBlur={findUser}
          />
          {lookup === 'found' && <Text style={{ color: colors.win, marginTop: -6, marginBottom: 10 }}>Usuario registrado ✓</Text>}
          {lookup === 'guest' && <Muted>No existe ese usuario: se guardará como invitado.</Muted>}
        </>
      )}

      <Picker
        label="Facción"
        value={value.faction}
        options={factionOptions}
        onChange={(v) => set({ faction: v, detachment: null })}
      />
      {faction && (
        <Picker
          label="Destacamento"
          value={value.detachment}
          options={faction.detachments.map((d) => ({ value: d, label: d }))}
          onChange={(v) => set({ detachment: v })}
        />
      )}

      <Label>Lista de ejército</Label>
      <Input
        placeholder="Pega aquí la lista exportada (app de GW, New Recruit…)"
        multiline
        style={{ minHeight: 90, textAlignVertical: 'top' }}
        value={value.armyList}
        onChangeText={(t) => set({ armyList: t })}
      />

      <Label>Force Disposition</Label>
      <ChipGroup
        options={DISPOSITIONS.map((d) => d.id)}
        labels={Object.fromEntries(DISPOSITIONS.map((d) => [d.id, d.name]))}
        value={value.disposition}
        onChange={(v) => set({ disposition: v, primary: null })}
      />
      {disposition && (
        <>
          <Label>Misión principal (según la disposición rival)</Label>
          <ChipGroup options={disposition.primaries} value={value.primary} onChange={(v) => set({ primary: v })} />
        </>
      )}

      <Label>Rol</Label>
      <ChipGroup
        options={['attacker', 'defender'] as const}
        labels={{ attacker: 'Atacante', defender: 'Defensor' }}
        value={value.role}
        onChange={(v) => set({ role: v })}
      />

      <Label>Secundarias</Label>
      <ChipGroup
        options={['tactical', 'fixed'] as const}
        labels={{ tactical: 'Tácticas', fixed: 'Fijas' }}
        value={value.secondaryMode}
        onChange={(v) => set({ secondaryMode: v, fixed: [] })}
      />
      {value.secondaryMode === 'fixed' && (
        <>
          <Muted>Elige 2:</Muted>
          <View style={styles.chipRow}>
            {FIXED_ELIGIBLE.map((s) => {
              const on = value.fixed.includes(s);
              return (
                <Chip
                  key={s}
                  label={s}
                  selected={on}
                  onPress={() =>
                    set({ fixed: on ? value.fixed.filter((x) => x !== s) : [...value.fixed, s].slice(-2) })
                  }
                />
              );
            })}
          </View>
        </>
      )}

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={styles.text}>Ejército Battle Ready (+10 PV)</Text>
        <Switch value={value.battleReady} onValueChange={(v) => set({ battleReady: v })} />
      </View>
    </Card>
  );
}

export default function NewMatch() {
  const { session } = useAuth();
  const { pairingId } = useLocalSearchParams<{ pairingId?: string }>();
  const [me, setMe] = useState<PlayerForm>(emptyPlayer());
  const [opp, setOpp] = useState<PlayerForm>(emptyPlayer());
  const [pointsLimit, setPointsLimit] = useState('2000');
  const [deployment, setDeployment] = useState<string | null>(null);
  const [twist, setTwist] = useState<string | null>(null);
  const [layout, setLayout] = useState('');
  const [firstTurn, setFirstTurn] = useState<1 | 2 | null>(null);
  const [saving, setSaving] = useState(false);

  // Partida de torneo: rellena jugadores, facciones y listas desde las inscripciones.
  useEffect(() => {
    if (!pairingId || !session) return;
    (async () => {
      const { data: p } = await supabase.from('pairings').select('*, round:tournament_rounds(deployment, tournament:tournaments(points_limit))').eq('id', pairingId).single();
      if (!p) return;
      const { data: es } = await supabase
        .from('tournament_entries')
        .select('*, profile:profiles(username)')
        .in('id', [p.entry_a, p.entry_b]);
      const mine = es?.find((e) => e.user_id === session.user.id);
      const theirs = es?.find((e) => e.user_id !== session.user.id);
      const fromEntry = (e: typeof mine): Partial<PlayerForm> =>
        e ? { faction: e.faction, detachment: e.detachment, armyList: e.army_list ?? '' } : {};
      setMe((m) => ({ ...m, ...fromEntry(mine) }));
      if (theirs) setOpp((o) => ({ ...o, ...fromEntry(theirs), userId: theirs.user_id, username: theirs.profile?.username ?? '' }));
      if (p.round?.deployment) setDeployment(p.round.deployment);
      if (p.round?.tournament?.points_limit) setPointsLimit(String(p.round.tournament.points_limit));
    })();
  }, [pairingId, session]);

  const valid = !!me.faction && !!opp.faction && opp.username.trim().length > 0;

  async function create() {
    if (!session) return;
    setSaving(true);
    const { data: match, error } = await supabase
      .from('matches')
      .insert({
        created_by: session.user.id,
        points_limit: Number(pointsLimit) || 2000,
        deployment,
        twist,
        terrain_layout: layout.trim() || null,
        pairing_id: pairingId ?? null,
      })
      .select()
      .single();
    if (error || !match) {
      setSaving(false);
      return Alert.alert('Error', error?.message ?? 'No se pudo crear la partida');
    }
    const toRow = (p: PlayerForm, seat: 1 | 2, userId: string | null) => ({
      match_id: match.id,
      seat,
      user_id: userId,
      guest_name: userId ? null : p.username.trim(),
      faction: p.faction!,
      detachment: p.detachment,
      army_list: p.armyList.trim() || null,
      force_disposition: p.disposition,
      primary_mission: p.primary,
      role: p.role,
      secondary_mode: p.secondaryMode,
      fixed_secondaries: p.fixed,
      battle_ready: p.battleReady,
      first_turn: firstTurn === seat,
    });
    const { error: pErr } = await supabase
      .from('match_players')
      .insert([toRow(me, 1, session.user.id), toRow(opp, 2, opp.userId)]);
    setSaving(false);
    if (pErr) return Alert.alert('Error', pErr.message);
    router.replace({ pathname: '/match/[id]', params: { id: match.id } });
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <Card>
          <Text style={[styles.title, { fontSize: 18 }]}>Misión</Text>
          <Label>Puntos</Label>
          <Input keyboardType="number-pad" value={pointsLimit} onChangeText={setPointsLimit} />
          <Label>Despliegue</Label>
          <ChipGroup options={DEPLOYMENTS} value={deployment} onChange={setDeployment} />
          <Label>Twist (opcional, ambos de acuerdo)</Label>
          <ChipGroup options={TWISTS} value={twist} onChange={setTwist} />
          <Label>Layout de escenografía</Label>
          <Input placeholder="Ej. Layout 3 de la app de GW, o propio" value={layout} onChangeText={setLayout} />
          <Label>Primer turno</Label>
          <ChipGroup
            options={['1', '2'] as const}
            labels={{ '1': 'Yo', '2': 'Rival' }}
            value={firstTurn ? (String(firstTurn) as '1' | '2') : null}
            onChange={(v) => setFirstTurn(v ? (Number(v) as 1 | 2) : null)}
          />
        </Card>

        <PlayerSection title="Tú" value={me} onChange={setMe} isMe />
        <PlayerSection title="Rival" value={opp} onChange={setOpp} isMe={false} />

        <Button title={saving ? 'Creando…' : 'Empezar partida'} onPress={create} disabled={!valid || saving} />
        {!valid && <Muted>Elige las dos facciones y el nombre del rival para empezar.</Muted>}
      </ScrollView>
    </Screen>
  );
}

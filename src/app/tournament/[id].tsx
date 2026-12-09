import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Button,
  Card,
  Chip,
  ChipGroup,
  colors,
  Input,
  Label,
  Muted,
  Picker,
  Screen,
  StatRow,
  styles,
} from '@/components/ui';
import { DetachmentSelector } from '@/components/army';
import { ALLEGIANCE_LABEL, FACTIONS, getFaction } from '@/data/factions';
import { DEPLOYMENTS } from '@/data/missions';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { fisherYates, isReported, pairNextRound } from '@/lib/swiss';
import {
  entryName,
  gameRecords,
  loadTournament,
  standingsFor,
  teamPairingVp,
  type Entry,
  type Pairing,
  type TournamentData,
} from '@/lib/tournaments';

type Tab = 'entries' | 'rounds' | 'standings';
const factionOptions = FACTIONS.map((f) => ({ value: f.id, label: f.name, group: ALLEGIANCE_LABEL[f.allegiance] }));

export default function TournamentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const uid = session?.user.id;
  const [data, setData] = useState<TournamentData | null>(null);
  const [tab, setTab] = useState<Tab>('entries');
  const [roundNo, setRoundNo] = useState<number | null>(null);
  const [reporting, setReporting] = useState<Pairing | null>(null);

  const load = useCallback(async () => {
    const d = await loadTournament(id);
    setData(d);
    if (d && d.rounds.length) setRoundNo((n) => n ?? d.rounds[d.rounds.length - 1].number);
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const standings = useMemo(() => (data ? standingsFor(data) : []), [data]);

  if (!data) {
    return (
      <Screen>
        <ActivityIndicator color={colors.accent} style={{ marginTop: 40 }} />
      </Screen>
    );
  }

  const { tournament: t, teams, entries, rounds, pairings } = data;
  const isOrganizer = t.organizer_id === uid;
  const isTeam = t.format === 'team';
  const myEntry = entries.find((e) => e.user_id === uid);
  const entryById = new Map(entries.map((e) => [e.id, e]));
  const teamById = new Map(teams.map((x) => [x.id, x]));
  const competitorName = (cid: string | null) =>
    cid === null ? 'BYE' : isTeam ? (teamById.get(cid)?.name ?? 'Equipo') : entryName(entryById.get(cid));

  const lastRound = rounds[rounds.length - 1];
  const currentGames = gameRecords(data);
  const allReported = currentGames.every(isReported);
  const canPairNext = isOrganizer && t.status !== 'finished' && rounds.length < t.rounds && allReported;

  async function pairNext() {
    const comp = standings;
    if (comp.length < 2) return Alert.alert('Faltan participantes', 'Se necesitan al menos 2.');
    const pairs = pairNextRound(comp, (ids) => fisherYates(ids));
    const number = rounds.length + 1;
    const { data: round, error } = await supabase
      .from('tournament_rounds')
      .insert({
        tournament_id: t.id,
        number,
        status: 'paired',
        deployment: DEPLOYMENTS[Math.floor(Math.random() * DEPLOYMENTS.length)],
      })
      .select()
      .single();
    if (error || !round) return Alert.alert('Error', error?.message ?? '');
    const rows = pairs.map((p, i) => ({
      round_id: round.id,
      table_number: i + 1,
      ...(isTeam ? { team_a: p.a, team_b: p.b } : { entry_a: p.a, entry_b: p.b }),
    }));
    const { error: pErr } = await supabase.from('pairings').insert(rows);
    if (pErr) return Alert.alert('Error', pErr.message);
    if (t.status === 'registration') await supabase.from('tournaments').update({ status: 'in_progress' }).eq('id', t.id);
    setRoundNo(number);
    setTab('rounds');
    load();
  }

  async function finishTournament() {
    await supabase.from('tournaments').update({ status: 'finished' }).eq('id', t.id);
    setTab('standings');
    load();
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: t.name }} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <Card>
          <Text style={[styles.text, { fontWeight: '700' }]}>{t.name}</Text>
          <Muted>
            {isTeam ? `Por equipos de ${t.team_size}` : 'Individual'} · {t.points_limit} pts · {t.rounds} rondas
            {t.location ? ` · ${t.location}` : ''}
          </Muted>
          <Muted>
            {t.status === 'registration'
              ? 'Inscripción abierta'
              : t.status === 'in_progress'
                ? `En juego · ronda ${lastRound?.number ?? 0} de ${t.rounds}`
                : 'Terminado'}
            {isOrganizer ? ' · Eres el organizador' : ''}
          </Muted>
        </Card>

        {isOrganizer && t.status !== 'finished' && (
          <>
            {canPairNext && (
              <Button
                title={rounds.length === 0 ? 'Cerrar inscripción y emparejar ronda 1' : `Emparejar ronda ${rounds.length + 1}`}
                onPress={pairNext}
              />
            )}
            {!allReported && <Muted>Faltan resultados de la ronda {lastRound?.number} para emparejar la siguiente.</Muted>}
            {rounds.length === t.rounds && allReported && (
              <Button variant="danger" title="Cerrar torneo" onPress={finishTournament} />
            )}
          </>
        )}

        <ChipGroup
          options={['entries', 'rounds', 'standings'] as const}
          labels={{ entries: isTeam ? 'Equipos' : 'Inscritos', rounds: 'Rondas', standings: 'Clasificación' }}
          value={tab}
          onChange={(v) => v && setTab(v)}
        />

        {tab === 'entries' && (
          <EntriesTab data={data} uid={uid} myEntry={myEntry} reload={load} />
        )}

        {tab === 'rounds' && (
          <>
            <View style={styles.chipRow}>
              {rounds.map((r) => (
                <Chip key={r.id} label={`Ronda ${r.number}`} selected={roundNo === r.number} onPress={() => setRoundNo(r.number)} />
              ))}
            </View>
            {rounds.length === 0 && <Muted>Aún no hay rondas emparejadas.</Muted>}
            {rounds
              .filter((r) => r.number === roundNo)
              .map((r) => {
                const top = pairings.filter((p) => p.round_id === r.id && !p.parent_pairing_id);
                const boards = pairings.filter((p) => p.round_id === r.id && p.parent_pairing_id);
                return (
                  <View key={r.id}>
                    {r.deployment && <Muted>Despliegue: {r.deployment}</Muted>}
                    {top.map((p) =>
                      isTeam ? (
                        <TeamPairingCard
                          key={p.id}
                          pairing={p}
                          boards={boards.filter((b) => b.parent_pairing_id === p.id)}
                          data={data}
                          uid={uid}
                          isOrganizer={isOrganizer}
                          onReport={setReporting}
                          reload={load}
                        />
                      ) : (
                        <PairingRow
                          key={p.id}
                          pairing={p}
                          nameA={competitorName(p.entry_a)}
                          nameB={competitorName(p.entry_b)}
                          canReport={
                            isOrganizer ||
                            [entryById.get(p.entry_a ?? '')?.user_id, entryById.get(p.entry_b ?? '')?.user_id].includes(uid)
                          }
                          canPlay={
                            !!p.entry_b &&
                            [entryById.get(p.entry_a ?? '')?.user_id, entryById.get(p.entry_b ?? '')?.user_id].includes(uid)
                          }
                          onReport={setReporting}
                        />
                      ),
                    )}
                  </View>
                );
              })}
          </>
        )}

        {tab === 'standings' && (
          <Card>
            <Label>Clasificación (V-E-D · puntos · dif. PV)</Label>
            {standings.length === 0 && <Muted>Sin participantes.</Muted>}
            {standings.map((s, i) => (
              <StatRow
                key={s.id}
                label={`${i + 1}. ${competitorName(s.id)}  ${s.wins}-${s.draws}-${s.losses}`}
                value={`${s.points} · ${s.vpDiff >= 0 ? '+' : ''}${s.vpDiff}`}
              />
            ))}
            <Muted>Victoria 3, empate 1. Desempates: diferencia de PV, PV a favor y fuerza de calendario.</Muted>
          </Card>
        )}
      </ScrollView>

      <ReportModal pairing={reporting} onClose={() => setReporting(null)} onSaved={load} />
    </Screen>
  );
}

function PairingRow({
  pairing: p,
  nameA,
  nameB,
  canReport,
  canPlay,
  onReport,
}: {
  pairing: Pairing;
  nameA: string;
  nameB: string;
  canReport: boolean;
  canPlay: boolean;
  onReport: (p: Pairing) => void;
}) {
  const reported = p.vp_a !== null && p.vp_b !== null;
  return (
    <Card>
      <Muted>Mesa {p.table_number}</Muted>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={[styles.text, { flex: 1 }]}>{nameA}</Text>
        <Text style={[styles.text, { color: colors.accent, fontWeight: '700', marginHorizontal: 8 }]}>
          {p.entry_b === null && p.team_b === null ? 'BYE' : reported ? `${p.vp_a} – ${p.vp_b}` : 'vs'}
        </Text>
        <Text style={[styles.text, { flex: 1, textAlign: 'right' }]}>{p.entry_b === null && p.team_b === null ? '' : nameB}</Text>
      </View>
      {(p.entry_b !== null || p.team_b !== null) && (
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
          {canPlay && !reported && (
            <View style={{ flex: 1 }}>
              <Button
                title="Jugar en la app"
                onPress={() => router.push({ pathname: '/match/new', params: { pairingId: p.id } })}
              />
            </View>
          )}
          {canReport && (
            <View style={{ flex: 1 }}>
              <Button variant="secondary" title={reported ? 'Corregir' : 'Reportar'} onPress={() => onReport(p)} />
            </View>
          )}
        </View>
      )}
    </Card>
  );
}

function TeamPairingCard({
  pairing: p,
  boards,
  data,
  uid,
  isOrganizer,
  onReport,
  reload,
}: {
  pairing: Pairing;
  boards: Pairing[];
  data: TournamentData;
  uid: string | undefined;
  isOrganizer: boolean;
  onReport: (p: Pairing) => void;
  reload: () => void;
}) {
  const teamA = data.teams.find((x) => x.id === p.team_a);
  const teamB = data.teams.find((x) => x.id === p.team_b);
  const [pickA, setPickA] = useState<string | null>(null);
  const [pickB, setPickB] = useState<string | null>(null);
  const entryById = new Map(data.entries.map((e) => [e.id, e]));

  if (!teamB) {
    return (
      <Card>
        <Text style={styles.text}>{teamA?.name} · BYE</Text>
      </Card>
    );
  }

  const vp = teamPairingVp(p, boards);
  const canManage = isOrganizer || teamA?.captain_id === uid || teamB.captain_id === uid;
  const used = new Set(boards.flatMap((b) => [b.entry_a, b.entry_b]));
  const freeA = data.entries.filter((e) => e.team_id === teamA?.id && !used.has(e.id));
  const freeB = data.entries.filter((e) => e.team_id === teamB.id && !used.has(e.id));

  async function addBoard() {
    if (!pickA || !pickB) return;
    const { error } = await supabase.from('pairings').insert({
      round_id: p.round_id,
      parent_pairing_id: p.id,
      table_number: boards.length + 1,
      entry_a: pickA,
      entry_b: pickB,
    });
    if (error) return Alert.alert('Error', error.message);
    setPickA(null);
    setPickB(null);
    reload();
  }

  return (
    <Card>
      <Muted>Mesa {p.table_number}</Muted>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
        <Text style={[styles.text, { fontWeight: '700', flex: 1 }]}>{teamA?.name}</Text>
        <Text style={[styles.text, { color: colors.accent, fontWeight: '700' }]}>
          {vp.a !== null ? `${vp.a} – ${vp.b}` : 'vs'}
        </Text>
        <Text style={[styles.text, { fontWeight: '700', flex: 1, textAlign: 'right' }]}>{teamB.name}</Text>
      </View>
      {boards.map((b) => {
        const ea = entryById.get(b.entry_a ?? '');
        const eb = entryById.get(b.entry_b ?? '');
        const mine = [ea?.user_id, eb?.user_id].includes(uid);
        return (
          <Pressable key={b.id} onPress={() => (mine || canManage) && onReport(b)} style={styles.row}>
            <Text style={styles.text}>
              {entryName(ea)} {b.vp_a !== null ? `${b.vp_a} – ${b.vp_b}` : 'vs'} {entryName(eb)}
            </Text>
            <Muted>
              {getFaction(ea?.faction)?.name ?? '—'} vs {getFaction(eb?.faction)?.name ?? '—'}
              {mine || canManage ? ' · toca para reportar' : ''}
            </Muted>
          </Pressable>
        );
      })}
      {canManage && freeA.length > 0 && freeB.length > 0 && (
        <View style={{ marginTop: 10 }}>
          <Label>Añadir enfrentamiento</Label>
          <View style={styles.chipRow}>
            {freeA.map((e) => (
              <Chip key={e.id} label={entryName(e)} selected={pickA === e.id} onPress={() => setPickA(e.id)} />
            ))}
          </View>
          <View style={styles.chipRow}>
            {freeB.map((e) => (
              <Chip key={e.id} label={entryName(e)} selected={pickB === e.id} onPress={() => setPickB(e.id)} />
            ))}
          </View>
          <Button variant="secondary" title="Emparejar" onPress={addBoard} disabled={!pickA || !pickB} />
        </View>
      )}
    </Card>
  );
}

function ReportModal({
  pairing,
  onClose,
  onSaved,
}: {
  pairing: Pairing | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [prevId, setPrevId] = useState<string | null>(null);
  if (pairing && pairing.id !== prevId) {
    setPrevId(pairing.id);
    setA(pairing.vp_a?.toString() ?? '');
    setB(pairing.vp_b?.toString() ?? '');
  }
  const valid = (v: string) => /^\d+$/.test(v) && Number(v) <= 100;

  async function save() {
    if (!pairing) return;
    const { error } = await supabase
      .from('pairings')
      .update({ vp_a: Number(a), vp_b: Number(b) })
      .eq('id', pairing.id);
    if (error) return Alert.alert('Error', error.message);
    onClose();
    onSaved();
  }

  return (
    <Modal visible={!!pairing} animationType="slide" transparent onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: '#0008' }}>
        <View style={[styles.card, { margin: 16 }]}>
          <Text style={[styles.title, { fontSize: 18 }]}>Resultado (PV)</Text>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Label>Jugador A</Label>
              <Input keyboardType="number-pad" value={a} onChangeText={setA} />
            </View>
            <View style={{ flex: 1 }}>
              <Label>Jugador B</Label>
              <Input keyboardType="number-pad" value={b} onChangeText={setB} />
            </View>
          </View>
          <Button title="Guardar" onPress={save} disabled={!valid(a) || !valid(b)} />
          <Button variant="secondary" title="Cancelar" onPress={onClose} />
        </View>
      </SafeAreaView>
    </Modal>
  );
}

function EntriesTab({
  data,
  uid,
  myEntry,
  reload,
}: {
  data: TournamentData;
  uid: string | undefined;
  myEntry: Entry | undefined;
  reload: () => void;
}) {
  const { tournament: t, teams, entries } = data;
  const isTeam = t.format === 'team';
  const open = t.status === 'registration';
  const [faction, setFaction] = useState<string | null>(myEntry?.faction ?? null);
  const [detachments, setDetachments] = useState<string[]>(
    myEntry?.detachments?.length ? myEntry.detachments : myEntry?.detachment ? [myEntry.detachment] : [],
  );
  const [list, setList] = useState(myEntry?.army_list ?? '');
  const [teamId, setTeamId] = useState<string | null>(myEntry?.team_id ?? null);
  const [newTeam, setNewTeam] = useState('');
  const teamCount = (id: string) => entries.filter((e) => e.team_id === id).length;

  async function register() {
    if (!uid || !faction) return;
    let team = teamId;
    if (isTeam && !team && newTeam.trim()) {
      const { data: created, error } = await supabase
        .from('tournament_teams')
        .insert({ tournament_id: t.id, name: newTeam.trim(), captain_id: uid })
        .select()
        .single();
      if (error || !created) return Alert.alert('Error', error?.message ?? '');
      team = created.id;
    }
    if (isTeam && !team) return Alert.alert('Equipo', 'Elige un equipo o crea uno.');
    const row = {
      tournament_id: t.id,
      user_id: uid,
      team_id: team,
      faction,
      detachment: detachments[0] ?? null,
      detachments,
      army_list: list.trim() || null,
    };
    const { error } = myEntry
      ? await supabase.from('tournament_entries').update(row).eq('id', myEntry.id)
      : await supabase.from('tournament_entries').insert(row);
    if (error) return Alert.alert('Error', error.message);
    reload();
  }

  async function leave() {
    if (!myEntry) return;
    await supabase.from('tournament_entries').delete().eq('id', myEntry.id);
    reload();
  }

  const row = (e: Entry) => (
    <View key={e.id} style={styles.row}>
      <Text style={styles.text}>{entryName(e)}</Text>
      <Muted>
        {getFaction(e.faction)?.name ?? 'Sin facción'}
        {e.detachments?.length ? ` · ${e.detachments.join(', ')}` : e.detachment ? ` · ${e.detachment}` : ''}
      </Muted>
    </View>
  );

  return (
    <>
      {open && uid && (
        <Card>
          <Text style={[styles.title, { fontSize: 18 }]}>{myEntry ? 'Tu inscripción' : 'Inscribirme'}</Text>
          {isTeam && (
            <>
              <Label>Equipo</Label>
              <View style={styles.chipRow}>
                {teams.map((x) => (
                  <Chip
                    key={x.id}
                    label={`${x.name} (${teamCount(x.id)}/${t.team_size})`}
                    selected={teamId === x.id}
                    onPress={() => setTeamId(teamId === x.id ? null : x.id)}
                  />
                ))}
              </View>
              {!teamId && <Input placeholder="…o crea un equipo nuevo" value={newTeam} onChangeText={setNewTeam} />}
            </>
          )}
          <Picker
            label="Facción"
            value={faction}
            options={factionOptions}
            onChange={(v) => {
              setFaction(v);
              setDetachments([]);
            }}
          />
          <DetachmentSelector factionId={faction} pointsLimit={t.points_limit} value={detachments} onChange={setDetachments} />
          <Label>Lista</Label>
          <Input multiline style={{ minHeight: 80, textAlignVertical: 'top' }} value={list} onChangeText={setList} />
          <Button title={myEntry ? 'Guardar cambios' : 'Inscribirme'} onPress={register} disabled={!faction || detachments.length === 0} />
          {myEntry && <Button variant="secondary" title="Retirar inscripción" onPress={leave} />}
        </Card>
      )}

      <Card>
        <Label>{entries.length} inscritos</Label>
        {isTeam
          ? teams.map((x) => (
              <View key={x.id} style={{ marginBottom: 8 }}>
                <Text style={[styles.text, { fontWeight: '700', marginTop: 6 }]}>
                  {x.name} ({teamCount(x.id)}/{t.team_size})
                </Text>
                {entries.filter((e) => e.team_id === x.id).map(row)}
              </View>
            ))
          : entries.map(row)}
        {entries.length === 0 && <Muted>Nadie inscrito todavía.</Muted>}
      </Card>
    </>
  );
}

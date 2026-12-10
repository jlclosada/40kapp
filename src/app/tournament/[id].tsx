import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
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
import { FactionIcon, Icon } from '@/components/icons';
import { PlayerSlotCard, type PlayerSlotValue } from '@/components/roster';
import { listsOf, listsOfMany, type ArmyList } from '@/lib/lists';
import { memberName, membersOf, myTeamState, type ClubTeam } from '@/lib/teams';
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
  const [isAdmin, setIsAdmin] = useState(false);

  const load = useCallback(async () => {
    const [d, admin] = await Promise.all([loadTournament(id), supabase.rpc('is_app_admin')]);
    setIsAdmin(admin.data === true);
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
  // Los administradores de la app pueden hacer todo lo que hace el organizador.
  const isOrganizer = t.organizer_id === uid || isAdmin;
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
            {t.organizer_id === uid ? ' · Eres el organizador' : isAdmin ? ' · Administrador' : ''}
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
          <EntriesTab data={data} uid={uid} myEntry={myEntry} reload={load} isAdmin={isAdmin} />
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
                            (isOrganizer ||
                              [entryById.get(p.entry_a ?? '')?.user_id, entryById.get(p.entry_b ?? '')?.user_id].includes(uid))
                          }
                          matchId={data.matchByPairing[p.id]}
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
  matchId,
  onReport,
}: {
  pairing: Pairing;
  nameA: string;
  nameB: string;
  canReport: boolean;
  canPlay: boolean;
  matchId?: string;
  onReport: (p: Pairing) => void;
}) {
  const reported = p.vp_a !== null && p.vp_b !== null;
  const bye = p.entry_b === null && p.team_b === null;
  const open = () => openPairingMatch(p.id, matchId, canPlay);
  return (
    <Pressable onPress={bye ? undefined : open} disabled={bye || (!matchId && !canPlay)}>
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
          {(matchId || canPlay) && (
            <View style={{ flex: 1 }}>
              <Button title={matchId ? 'Abrir partida' : 'Empezar partida'} onPress={open} />
            </View>
          )}
          {canReport && (
            <View style={{ flex: 1 }}>
              <Button variant="secondary" title={reported ? 'Corregir a mano' : 'Resultado a mano'} onPress={() => onReport(p)} />
            </View>
          )}
        </View>
      )}
    </Card>
    </Pressable>
  );
}

/** Abre la partida de un emparejamiento, o la crea (con los datos de las inscripciones) si aún no existe. */
function openPairingMatch(pairingId: string, matchId: string | undefined, canPlay: boolean) {
  if (matchId) return router.push({ pathname: '/match/[id]', params: { id: matchId } });
  if (canPlay) router.push({ pathname: '/match/new', params: { pairingId } });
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
        const matchId = data.matchByPairing[b.id];
        const canPlay = mine || canManage;
        return (
          <Pressable
            key={b.id}
            onPress={() => openPairingMatch(b.id, matchId, canPlay)}
            onLongPress={() => canPlay && onReport(b)}
            style={[styles.row, { flexDirection: 'row', alignItems: 'center' }]}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.text}>
                {entryName(ea)} {b.vp_a !== null ? `${b.vp_a} – ${b.vp_b}` : 'vs'} {entryName(eb)}
              </Text>
              <Muted>
                {getFaction(ea?.faction)?.name ?? '—'} vs {getFaction(eb?.faction)?.name ?? '—'}
              </Muted>
            </View>
            {(matchId || canPlay) && (
              <Text style={{ color: colors.accent, marginLeft: 8 }}>{matchId ? 'Abrir ›' : 'Empezar ›'}</Text>
            )}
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
  isAdmin,
}: {
  data: TournamentData;
  uid: string | undefined;
  myEntry: Entry | undefined;
  reload: () => void;
  isAdmin: boolean;
}) {
  const { tournament: t, teams, entries } = data;
  const isTeam = t.format === 'team';
  const open = t.status === 'registration';
  const [faction, setFaction] = useState<string | null>(myEntry?.faction ?? null);
  const [detachments, setDetachments] = useState<string[]>(
    myEntry?.detachments?.length ? myEntry.detachments : myEntry?.detachment ? [myEntry.detachment] : [],
  );
  const [list, setList] = useState(myEntry?.army_list ?? '');
  const teamId = myEntry?.team_id ?? null;
  const teamCount = (id: string) => entries.filter((e) => e.team_id === id).length;
  const [myClub, setMyClub] = useState<ClubTeam | null>(null);
  const [clubs, setClubs] = useState<ClubTeam[]>([]);
  const [adminClubId, setAdminClubId] = useState<string | null>(null);
  const [myLists, setMyLists] = useState<ArmyList[]>([]);
  const [myListId, setMyListId] = useState<string | null>(myEntry?.army_list_id ?? null);

  useEffect(() => {
    if (!uid) return;
    listsOf(uid).then(setMyLists);
    if (!isTeam) return;
    myTeamState(uid).then((st) => setMyClub(st.team));
    supabase
      .from('teams')
      .select('*')
      .order('name')
      .then(({ data }) => setClubs((data as ClubTeam[]) ?? []));
  }, [uid, isTeam, teams]);
  // Edición de administrador (o del capitán sobre su equipo): 'new' para alta nueva.
  const [editTeam, setEditTeam] = useState<string | 'new' | null>(null);
  const [editEntry, setEditEntry] = useState<string | 'new' | null>(null);
  const doneEditing = () => {
    setEditTeam(null);
    setEditEntry(null);
    reload();
  };
  // En un equipo no se repite facción: quita las que ya llevan tus compañeros.
  const takenInTeam = new Set(
    entries.filter((e) => teamId && e.team_id === teamId && e.id !== myEntry?.id && e.faction).map((e) => e.faction as string),
  );
  const myFactionOptions = factionOptions.filter((o) => !takenInTeam.has(o.value));

  async function register() {
    if (!uid || !faction) return;
    const team = teamId;
    if (isTeam && !team) return Alert.alert('Equipo', 'Elige un equipo o crea uno.');
    if (isTeam && team && !myEntry && t.team_size && teamCount(team) >= t.team_size)
      return Alert.alert('Equipo completo', `Ese equipo ya tiene ${t.team_size} jugadores.`);
    const row = {
      tournament_id: t.id,
      user_id: uid,
      team_id: team,
      faction,
      detachment: detachments[0] ?? null,
      detachments,
      army_list: list.trim() || null,
      army_list_id: myListId,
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

  const row = (e: Entry) =>
    editEntry === e.id && uid ? (
      <EntryEditor key={e.id} tournament={t} entry={e} entries={entries} onDone={doneEditing} onCancel={() => setEditEntry(null)} />
    ) : (
      <View key={e.id} style={[styles.row, { flexDirection: 'row', alignItems: 'center', gap: 10 }]}>
        <FactionIcon id={e.faction} size={34} />
        <View style={{ flex: 1 }}>
          <Text style={styles.text}>{entryName(e)}</Text>
          <Muted>
            {getFaction(e.faction)?.name ?? 'Sin facción'}
            {e.detachments?.length ? ` · ${e.detachments.join(', ')}` : e.detachment ? ` · ${e.detachment}` : ''}
          </Muted>
        </View>
        {isAdmin && !isTeam && (
          <Pressable onPress={() => setEditEntry(e.id)} hitSlop={8}>
            <Text style={{ color: colors.accent }}>Editar</Text>
          </Pressable>
        )}
      </View>
    );

  const clubById = new Map(clubs.map((c) => [c.id, c]));
  const registeredClubs = new Set(teams.map((x) => x.club_team_id).filter(Boolean));
  const myClubRegistered = myClub ? teams.find((x) => x.club_team_id === myClub.id) : undefined;
  const iCaptainMyClub = !!myClub && myClub.captain_id === uid;
  const adminClub = adminClubId ? clubById.get(adminClubId) : undefined;

  // Editor de un equipo inscrito: los que vienen de "Mi equipo" usan el editor de equipo permanente.
  const teamEditor = (x: TournamentData['teams'][number]) => {
    const club = x.club_team_id ? clubById.get(x.club_team_id) : undefined;
    return club ? (
      <ClubRosterEditor
        allTeams={teams}
        key={x.id}
        tournament={t}
        club={club}
        tTeam={x}
        entries={entries}
        onSaved={doneEditing}
        onCancel={() => setEditTeam(null)}
        onDeleted={doneEditing}
      />
    ) : (
      <TeamRosterEditor
        key={x.id}
        tournament={t}
        team={x}
        entries={entries}
        uid={uid!}
        asAdmin={isAdmin}
        onSaved={doneEditing}
        onCancel={() => setEditTeam(null)}
        onDeleted={doneEditing}
      />
    );
  };

  return (
    <>
      {/* ── Equipos: se inscribe un equipo ya formado en "Mi equipo" ── */}
      {isTeam && uid && open && editTeam === 'new' && myClub && (
        <ClubRosterEditor allTeams={teams} tournament={t} club={myClub} entries={entries} onSaved={doneEditing} onCancel={() => setEditTeam(null)} />
      )}
      {isTeam && uid && editTeam === 'admin-new' && (
        <Card>
          <Text style={[styles.title, { fontSize: 18 }]}>Inscribir un equipo</Text>
          <Picker
            label="Buscar equipo"
            placeholder="Elegir equipo…"
            value={adminClubId}
            options={clubs.filter((c) => !registeredClubs.has(c.id)).map((c) => ({ value: c.id, label: c.name }))}
            onChange={setAdminClubId}
          />
          {!adminClub && <Button variant="secondary" title="Cancelar" onPress={() => setEditTeam(null)} />}
        </Card>
      )}
      {isTeam && uid && editTeam === 'admin-new' && adminClub && (
        <ClubRosterEditor
        allTeams={teams}
          key={adminClub.id}
          tournament={t}
          club={adminClub}
          entries={entries}
          onSaved={() => {
            setAdminClubId(null);
            doneEditing();
          }}
          onCancel={() => {
            setAdminClubId(null);
            setEditTeam(null);
          }}
        />
      )}
      {isTeam && uid && open && editTeam === null && (
        <Card>
          {!myClubRegistered && myEntry ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Icon name="check" color={colors.win} />
              <Text style={[styles.text, { flex: 1 }]}>
                Ya estás inscrito con <Text style={{ fontWeight: '700' }}>{teams.find((x) => x.id === myEntry.team_id)?.name ?? 'tu equipo'}</Text>.
              </Text>
            </View>
          ) : myClubRegistered ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Icon name="check" color={colors.win} />
              <Text style={[styles.text, { flex: 1 }]}>
                <Text style={{ fontWeight: '700' }}>{myClub!.name}</Text> ya está inscrito.
              </Text>
              {(iCaptainMyClub || isAdmin) && (
                <Pressable onPress={() => setEditTeam(myClubRegistered.id)} hitSlop={8}>
                  <Text style={{ color: colors.accent }}>Editar</Text>
                </Pressable>
              )}
            </View>
          ) : myClub && iCaptainMyClub ? (
            <>
              <Text style={[styles.text, { fontWeight: '700', fontSize: 17 }]}>Inscribe a {myClub.name}</Text>
              <Muted>Elige quién juega y con qué lista.</Muted>
              <Button title="Inscribir mi equipo" onPress={() => setEditTeam('new')} />
            </>
          ) : myClub ? (
            <Muted>Tu capitán es quien inscribe a {myClub.name} en el torneo.</Muted>
          ) : (
            <>
              <Text style={[styles.text, { fontWeight: '700', fontSize: 17 }]}>¿Aún no tienes equipo?</Text>
              <Muted>Crea tu equipo e invita a tus compañeros. Después lo inscribes aquí.</Muted>
              <Button title="Ir a Mi equipo" onPress={() => router.push('/team')} />
            </>
          )}
          {isAdmin && (
            <Button variant="secondary" title="Inscribir otro equipo (admin)" onPress={() => setEditTeam('admin-new')} />
          )}
        </Card>
      )}

      {/* ── Individual ── */}
      {!isTeam && isAdmin && uid && editEntry === 'new' && (
        <EntryEditor tournament={t} entries={entries} onDone={doneEditing} onCancel={() => setEditEntry(null)} />
      )}
      {!isTeam && isAdmin && uid && editEntry !== 'new' && (
        <Button variant="secondary" title="Añadir jugador (admin)" onPress={() => setEditEntry('new')} />
      )}
      {open && uid && (!isTeam || myEntry) && (
        <Card>
          <Text style={[styles.title, { fontSize: 18 }]}>{myEntry ? (isTeam ? 'Tu lista' : 'Tu inscripción') : 'Inscribirme'}</Text>
          {myLists.length > 0 && (
            <Picker
              label="Usar una lista guardada"
              placeholder="Elegir de mis listas…"
              value={myListId}
              options={myLists
                .filter((l) => !takenInTeam.has(l.faction))
                .map((l) => ({ value: l.id, label: `${l.name} · ${getFaction(l.faction)?.name ?? l.faction}` }))}
              onChange={(id) => {
                const l = myLists.find((x) => x.id === id);
                if (!l) return;
                setMyListId(l.id);
                setFaction(l.faction);
                setDetachments(l.detachments);
                setList(l.raw);
              }}
            />
          )}
          <Picker
            label="Facción"
            value={faction}
            options={myFactionOptions}
            onChange={(v) => {
              setFaction(v);
              setDetachments([]);
              setMyListId(null);
            }}
          />
          <DetachmentSelector factionId={faction} pointsLimit={t.points_limit} value={detachments} onChange={setDetachments} />
          <Label>Lista</Label>
          <Input multiline style={{ minHeight: 80, textAlignVertical: 'top' }} value={list} onChangeText={setList} />
          <Button title={myEntry ? 'Guardar cambios' : 'Inscribirme'} onPress={register} disabled={!faction || detachments.length === 0} />
          {myEntry && !isTeam && <Button variant="secondary" title="Retirar inscripción" onPress={leave} />}
        </Card>
      )}

      <Card>
        <Label>{isTeam ? `${teams.length} equipos inscritos` : `${entries.length} inscritos`}</Label>
        {isTeam
          ? teams.map((x) =>
              editTeam === x.id && uid ? (
                teamEditor(x)
              ) : (
                <View key={x.id} style={{ marginBottom: 8 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6 }}>
                    <Text style={[styles.text, { fontWeight: '700', flex: 1 }]}>
                      {x.name} ({teamCount(x.id)}/{t.team_size})
                    </Text>
                    {(isAdmin || x.captain_id === uid) && (
                      <Pressable onPress={() => setEditTeam(x.id)} hitSlop={8}>
                        <Text style={{ color: colors.accent }}>Editar</Text>
                      </Pressable>
                    )}
                  </View>
                  {entries.filter((e) => e.team_id === x.id).map(row)}
                </View>
              ),
            )
          : entries.map(row)}
        {entries.length === 0 && <Muted>Nadie inscrito todavía.</Muted>}
      </Card>
    </>
  );
}

interface RosterSlot {
  entryId?: string;
  userId: string | null;
  name: string;
  faction: string | null;
  detachments: string[];
}

/** El capitán apunta a todos los jugadores de su equipo, cada uno con una facción distinta. */
function TeamRosterEditor({
  tournament: t,
  team,
  entries,
  uid,
  onSaved,
  onCancel,
  onDeleted,
  asAdmin,
}: {
  tournament: TournamentData['tournament'];
  team: TournamentData['teams'][number] | undefined;
  entries: Entry[];
  uid: string;
  onSaved: () => void;
  onCancel?: () => void;
  onDeleted?: () => void;
  /** Un administrador registra o edita el equipo de otros: no se añade a sí mismo. */
  asAdmin?: boolean;
}) {
  const size = t.team_size ?? 5;
  const [teamName, setTeamName] = useState(team?.name ?? '');
  const [saving, setSaving] = useState(false);
  // Si el equipo se creó pero falló algo después, se reutiliza al reintentar (no se duplica).
  const [createdTeamId, setCreatedTeamId] = useState<string | undefined>();
  const [slots, setSlots] = useState<RosterSlot[]>(() => {
    const members = team ? entries.filter((e) => e.team_id === team.id) : [];
    members.sort((a, b) => (a.user_id === uid ? -1 : b.user_id === uid ? 1 : 0));
    const out: RosterSlot[] = members.map((e) => ({
      entryId: e.id,
      userId: e.user_id,
      name: e.user_id ? entryName(e) : (e.guest_name ?? ''),
      faction: e.faction,
      detachments: e.detachments?.length ? e.detachments : e.detachment ? [e.detachment] : [],
    }));
    if (!asAdmin && !out.some((x) => x.userId === uid)) out.unshift({ userId: uid, name: 'Tú (capitán)', faction: null, detachments: [] });
    while (out.length < size) out.push({ userId: null, name: '', faction: null, detachments: [] });
    return out;
  });

  const update = (i: number, patch: Partial<RosterSlot>) => setSlots((ss) => ss.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const isFilled = (x: RosterSlot) => !!x.userId || x.name.trim().length > 0;
  const filled = slots.filter(isFilled);
  const isComplete = (x: RosterSlot) => isFilled(x) && !!x.faction && x.detachments.length > 0;
  const ready = slots.filter(isComplete).length;
  const [openSlot, setOpenSlot] = useState<number | null>(() => {
    const first = slots.findIndex((x) => !isComplete(x));
    return first >= 0 ? first : null;
  });

  async function save() {
    if (!team && teamName.trim().length < 2) return Alert.alert('Equipo', 'Ponle nombre al equipo.');
    const missing = filled.find((x) => !x.faction);
    if (missing) return Alert.alert('Facción', `Falta la facción de ${missing.name.trim() || 'un jugador'}.`);
    const noDet = filled.find((x) => x.detachments.length === 0);
    if (noDet) return Alert.alert('Destacamento', `Falta el destacamento de ${noDet.userId === uid ? 'tu ejército' : noDet.name.trim()}.`);
    const factions = filled.map((x) => x.faction);
    if (new Set(factions).size !== factions.length) return Alert.alert('Facción', 'En un equipo no se puede repetir facción.');
    setSaving(true);
    try {
      let teamId = team?.id ?? createdTeamId;
      if (!teamId) {
        const { data, error } = await supabase
          .from('tournament_teams')
          .insert({ tournament_id: t.id, name: teamName.trim(), captain_id: asAdmin ? null : uid })
          .select()
          .single();
        if (error || !data) throw error ?? new Error('No se pudo crear el equipo');
        teamId = data.id as string;
        setCreatedTeamId(teamId);
      } else if (teamName.trim() && teamName.trim() !== team?.name) {
        await supabase.from('tournament_teams').update({ name: teamName.trim() }).eq('id', teamId);
      }
      const before = new Map(entries.map((e) => [e.id, e]));
      // Jugadores sin cuenta que se han vaciado: fuera del equipo.
      for (const x of slots) {
        if (x.entryId && !isFilled(x)) {
          const { error } = await supabase.from('tournament_entries').delete().eq('id', x.entryId);
          if (error) throw error;
        }
      }
      // Primero se liberan las facciones que cambian, para poder intercambiarlas sin chocar.
      const changed = filled.filter((x) => x.entryId && before.get(x.entryId)?.faction !== x.faction);
      const det = (x: RosterSlot) => ({ detachments: x.detachments, detachment: x.detachments[0] ?? null });
      for (const x of changed) {
        const { error } = await supabase.from('tournament_entries').update({ faction: null }).eq('id', x.entryId!);
        if (error) throw error;
      }
      for (const x of filled) {
        const guest_name = x.userId ? null : x.name.trim();
        if (x.entryId) {
          const { error } = await supabase
            .from('tournament_entries')
            .update({ faction: x.faction, guest_name, ...det(x) })
            .eq('id', x.entryId);
          if (error) throw error;
        } else {
          const { error } = await supabase
            .from('tournament_entries')
            .insert({ tournament_id: t.id, team_id: teamId, user_id: x.userId, guest_name, faction: x.faction, ...det(x) });
          if (error) throw error;
        }
      }
      onSaved();
    } catch (e) {
      const msg = String((e as { message?: string })?.message ?? e);
      if (msg.includes('tournament_teams_unique_name')) return Alert.alert('Equipo', 'Ya hay un equipo con ese nombre en el torneo.');
      Alert.alert('Error', e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <Text style={[styles.title, { fontSize: 18 }]}>{team ? 'Tu equipo' : 'Nuevo equipo'}</Text>
      <Label>Nombre del equipo</Label>
      <Input value={teamName} onChangeText={setTeamName} placeholder="Nombre del equipo" />
      <View style={{ marginTop: 4 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
          <Text style={[styles.text, { fontWeight: '700' }]}>Jugadores</Text>
          <Text style={{ color: ready === size ? colors.win : colors.muted }}>
            {ready}/{size} listos
          </Text>
        </View>
        <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.border, overflow: 'hidden' }}>
          <View style={{ height: 6, width: `${(ready / size) * 100}%`, backgroundColor: ready === size ? colors.win : colors.accent }} />
        </View>
        <Muted>Cada jugador lleva una facción distinta y su destacamento.</Muted>
      </View>
      {slots.map((x, i) => {
        const taken = new Set(slots.filter((y, j) => j !== i && isFilled(y) && y.faction).map((y) => y.faction as string));
        return (
          <PlayerSlotCard
            key={x.entryId ?? `slot-${i}`}
            index={i}
            value={x}
            fixedName={x.userId ? (x.userId === uid ? 'Tú (capitán)' : x.name) : undefined}
            expanded={openSlot === i}
            onToggle={() => setOpenSlot(openSlot === i ? null : i)}
            taken={taken}
            pointsLimit={t.points_limit}
            onChange={(patch) => {
              const next = { ...x, ...patch };
              update(i, patch);
              // Al completar un jugador, se pliega y se abre el siguiente que falte.
              if (patch.detachments?.length && next.faction && (next.userId || next.name.trim())) {
                const after = slots.findIndex((y, j) => j > i && !isComplete(y));
                setOpenSlot(after >= 0 ? after : null);
              }
            }}
          />
        );
      })}
      <View style={{ height: 12 }} />
      <Button title={saving ? 'Guardando…' : team ? 'Guardar equipo' : 'Inscribir equipo'} onPress={save} disabled={saving} />
      {onCancel && <Button variant="secondary" title="Cancelar" onPress={onCancel} />}
      {team && onDeleted && (
        <Button
          variant="danger"
          title="Borrar equipo"
          onPress={() =>
            Alert.alert('Borrar equipo', `¿Borrar "${team.name}" y sus inscripciones?`, [
              { text: 'Cancelar', style: 'cancel' },
              {
                text: 'Borrar',
                style: 'destructive',
                onPress: async () => {
                  const del = await supabase.from('tournament_entries').delete().eq('team_id', team.id);
                  const { error } = del.error ? del : await supabase.from('tournament_teams').delete().eq('id', team.id);
                  if (error) return Alert.alert('Error', error.message);
                  onDeleted();
                },
              },
            ])
          }
        />
      )}
    </Card>
  );
}

/** Administrador: alta o edición de cualquier jugador de un torneo individual. */
function EntryEditor({
  tournament: t,
  entry,
  entries,
  onDone,
  onCancel,
}: {
  tournament: TournamentData['tournament'];
  entry?: Entry;
  entries: Entry[];
  onDone: () => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(entry?.guest_name ?? '');
  const [username, setUsername] = useState('');
  const [faction, setFaction] = useState<string | null>(entry?.faction ?? null);
  const [detachments, setDetachments] = useState<string[]>(
    entry?.detachments?.length ? entry.detachments : entry?.detachment ? [entry.detachment] : [],
  );
  const [list, setList] = useState(entry?.army_list ?? '');
  const [saving, setSaving] = useState(false);
  const hasAccount = !!entry?.user_id;

  async function save() {
    if (!faction || detachments.length === 0) return Alert.alert('Faltan datos', 'Elige facción y destacamento.');
    setSaving(true);
    let user_id: string | null = entry?.user_id ?? null;
    let guest_name: string | null = hasAccount ? null : name.trim() || null;
    if (!entry && username.trim()) {
      const { data: prof } = await supabase.from('profiles').select('id').ilike('username', username.trim()).maybeSingle();
      if (!prof) {
        setSaving(false);
        return Alert.alert('Usuario', `No existe el usuario "${username.trim()}".`);
      }
      if (entries.some((e) => e.user_id === prof.id)) {
        setSaving(false);
        return Alert.alert('Usuario', 'Ese usuario ya está inscrito.');
      }
      user_id = prof.id;
      guest_name = null;
    }
    if (!user_id && !guest_name) {
      setSaving(false);
      return Alert.alert('Jugador', 'Pon el nombre del jugador o su usuario.');
    }
    const row = {
      tournament_id: t.id,
      user_id,
      guest_name,
      faction,
      detachments,
      detachment: detachments[0] ?? null,
      army_list: list.trim() || null,
    };
    const { error } = entry
      ? await supabase.from('tournament_entries').update(row).eq('id', entry.id)
      : await supabase.from('tournament_entries').insert(row);
    setSaving(false);
    if (error) return Alert.alert('Error', error.message);
    onDone();
  }

  async function remove() {
    if (!entry) return;
    const { error } = await supabase.from('tournament_entries').delete().eq('id', entry.id);
    if (error) return Alert.alert('Error', error.message);
    onDone();
  }

  return (
    <View style={[styles.card, { padding: 12, marginTop: 8 }]}>
      <Text style={[styles.text, { fontWeight: '700', marginBottom: 6 }]}>{entry ? `Editar ${entryName(entry)}` : 'Nuevo jugador'}</Text>
      {hasAccount ? null : entry ? (
        <Input placeholder="Nombre del jugador" value={name} onChangeText={setName} />
      ) : (
        <>
          <Input placeholder="Usuario de la app (si tiene cuenta)" value={username} onChangeText={setUsername} autoCapitalize="none" />
          <Input placeholder="…o solo su nombre" value={name} onChangeText={setName} />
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
      <Input multiline style={{ minHeight: 60, textAlignVertical: 'top' }} value={list} onChangeText={setList} />
      <Button title={saving ? 'Guardando…' : 'Guardar'} onPress={save} disabled={saving} />
      <Button variant="secondary" title="Cancelar" onPress={onCancel} />
      {entry && (
        <Button
          variant="danger"
          title="Quitar del torneo"
          onPress={() =>
            Alert.alert('Quitar jugador', `¿Quitar a ${entryName(entry)} del torneo?`, [
              { text: 'Cancelar', style: 'cancel' },
              { text: 'Quitar', style: 'destructive', onPress: remove },
            ])
          }
        />
      )}
    </View>
  );
}

interface ClubSlot extends PlayerSlotValue {
  userId: string;
  entryId?: string;
  playing: boolean;
  /** Ya inscrito en este torneo con otro equipo: no puede jugar con este. */
  elsewhere?: string;
}

/**
 * Inscribe (o edita) en un torneo un equipo ya formado en "Mi equipo".
 * Cada miembro juega o queda de reserva, y elige una de sus listas guardadas o facción y destacamento.
 */
function ClubRosterEditor({
  tournament: t,
  club,
  tTeam,
  allTeams,
  entries,
  onSaved,
  onCancel,
  onDeleted,
}: {
  tournament: TournamentData['tournament'];
  club: ClubTeam;
  tTeam?: TournamentData['teams'][number];
  allTeams: TournamentData['teams'];
  entries: Entry[];
  onSaved: () => void;
  onCancel?: () => void;
  onDeleted?: () => void;
}) {
  const size = t.team_size ?? 5;
  const [slots, setSlots] = useState<ClubSlot[] | null>(null);
  const [lists, setLists] = useState<ArmyList[]>([]);
  const [openSlot, setOpenSlot] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      const ms = (await membersOf(club.id)).filter((m) => m.status === 'active');
      setLists(await listsOfMany(ms.map((m) => m.user_id)));
      const mine = tTeam ? entries.filter((e) => e.team_id === tTeam.id) : [];
      const teamName = (id: string | null) => allTeams.find((x) => x.id === id)?.name ?? 'otro equipo';
      let free = 0;
      const out: ClubSlot[] = ms.map((m) => {
        const e = mine.find((x) => x.user_id === m.user_id);
        const other = entries.find((x) => x.user_id === m.user_id && x.team_id !== tTeam?.id);
        const playing = !other && (tTeam ? !!e : free++ < size);
        return {
          userId: m.user_id,
          name: memberName(m),
          entryId: e?.id,
          elsewhere: other ? teamName(other.team_id) : undefined,
          playing,
          faction: e?.faction ?? null,
          detachments: e?.detachments?.length ? e.detachments : e?.detachment ? [e.detachment] : [],
          armyListId: e?.army_list_id ?? null,
          armyRaw: e?.army_list ?? null,
        };
      });
      setSlots(out);
      const first = out.findIndex((x) => x.playing && !(x.faction && x.detachments.length));
      setOpenSlot(first >= 0 ? first : null);
    })();
  }, [club.id, tTeam, entries, size, allTeams]);

  if (!slots) {
    return (
      <Card>
        <ActivityIndicator color={colors.accent} />
      </Card>
    );
  }

  const playing = slots.filter((x) => x.playing);
  const ready = playing.filter((x) => x.faction && x.detachments.length).length;
  const update = (i: number, patch: Partial<ClubSlot>) => setSlots((ss) => ss!.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  async function save() {
    if (playing.length === 0) return Alert.alert('Equipo', 'Marca qué jugadores juegan.');
    if (playing.length > size) return Alert.alert('Equipo', `Solo juegan ${size}. Deja ${playing.length - size} de reserva.`);
    const incomplete = playing.find((x) => !x.faction || x.detachments.length === 0);
    if (incomplete) return Alert.alert('Faltan datos', `Falta la facción o el destacamento de ${incomplete.name}.`);
    const factions = playing.map((x) => x.faction);
    if (new Set(factions).size !== factions.length) return Alert.alert('Facción', 'En un equipo no se puede repetir facción.');
    setSaving(true);
    try {
      let teamId = tTeam?.id;
      if (!teamId) {
        const { data, error } = await supabase
          .from('tournament_teams')
          .insert({ tournament_id: t.id, name: club.name, captain_id: club.captain_id, club_team_id: club.id })
          .select()
          .single();
        if (error || !data) throw error ?? new Error('No se pudo inscribir el equipo');
        teamId = data.id as string;
      }
      const before = new Map(entries.map((e) => [e.id, e]));
      for (const x of slots!) {
        if (x.entryId && !x.playing) {
          const { error } = await supabase.from('tournament_entries').delete().eq('id', x.entryId);
          if (error) throw error;
        }
      }
      for (const x of playing) {
        if (x.entryId && before.get(x.entryId)?.faction !== x.faction) {
          const { error } = await supabase.from('tournament_entries').update({ faction: null }).eq('id', x.entryId);
          if (error) throw error;
        }
      }
      for (const x of playing) {
        const row = {
          faction: x.faction,
          detachments: x.detachments,
          detachment: x.detachments[0] ?? null,
          army_list: x.armyRaw ?? null,
          army_list_id: x.armyListId ?? null,
        };
        const { error } = x.entryId
          ? await supabase.from('tournament_entries').update(row).eq('id', x.entryId)
          : await supabase.from('tournament_entries').insert({ ...row, tournament_id: t.id, team_id: teamId, user_id: x.userId });
        if (error) throw error;
      }
      onSaved();
    } catch (e) {
      const msg = String((e as { message?: string })?.message ?? e);
      if (msg.includes('tournament_teams_one_club')) return Alert.alert('Equipo', 'Ese equipo ya está inscrito en el torneo.');
      if (msg.includes('tournament_entries_tournament_id_user_id_key'))
        return Alert.alert('Jugador', 'Alguno de los jugadores ya está inscrito en este torneo.');
      Alert.alert('Error', msg);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 }}>
        <Icon name="users" color={colors.accent} />
        <Text style={[styles.title, { fontSize: 20, marginBottom: 0, flex: 1 }]}>{club.name}</Text>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
        <Text style={styles.muted}>
          Juegan {playing.length}/{size}
        </Text>
        <Text style={{ color: ready === size ? colors.win : colors.muted }}>
          {ready} {ready === 1 ? 'listo' : 'listos'}
        </Text>
      </View>
      <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.border, overflow: 'hidden' }}>
        <View
          style={{ height: 6, width: `${Math.min(1, ready / size) * 100}%`, backgroundColor: ready === size ? colors.win : colors.accent }}
        />
      </View>
      {slots.length < size && (
        <Muted>
          Tu equipo tiene {slots.length} jugadores y el torneo es de {size}. Invita a más desde Mi equipo.
        </Muted>
      )}
      {slots.map((x, i) => {
        const taken = new Set(slots.filter((y, j) => j !== i && y.playing && y.faction).map((y) => y.faction as string));
        return (
          <PlayerSlotCard
            key={x.userId}
            index={i}
            value={x}
            fixedName={x.elsewhere ? `${x.name} · ya inscrito con ${x.elsewhere}` : x.name}
            expanded={openSlot === i}
            onToggle={() => setOpenSlot(openSlot === i ? null : i)}
            taken={taken}
            pointsLimit={t.points_limit}
            lists={lists.filter((l) => l.user_id === x.userId)}
            playing={x.playing}
            onPlayingChange={(v) =>
              x.elsewhere
                ? Alert.alert('Ya inscrito', `${x.name} ya juega este torneo con ${x.elsewhere}.`)
                : update(i, { playing: v })
            }
            onChange={(patch) => {
              const next = { ...x, ...patch };
              update(i, patch);
              if (patch.detachments?.length && next.faction) {
                const after = slots.findIndex((y, j) => j > i && y.playing && !(y.faction && y.detachments.length));
                setOpenSlot(after >= 0 ? after : null);
              }
            }}
          />
        );
      })}
      <View style={{ height: 12 }} />
      <Button title={saving ? 'Guardando…' : tTeam ? 'Guardar cambios' : 'Inscribir equipo'} onPress={save} disabled={saving} />
      {onCancel && <Button variant="secondary" title="Cancelar" onPress={onCancel} />}
      {tTeam && onDeleted && (
        <Button
          variant="danger"
          title="Retirar equipo del torneo"
          onPress={() =>
            Alert.alert('Retirar equipo', `¿Retirar "${tTeam.name}" del torneo?`, [
              { text: 'Cancelar', style: 'cancel' },
              {
                text: 'Retirar',
                style: 'destructive',
                onPress: async () => {
                  const del = await supabase.from('tournament_entries').delete().eq('team_id', tTeam.id);
                  const { error } = del.error ? del : await supabase.from('tournament_teams').delete().eq('id', tTeam.id);
                  if (error) return Alert.alert('Error', error.message);
                  onDeleted();
                },
              },
            ])
          }
        />
      )}
    </Card>
  );
}

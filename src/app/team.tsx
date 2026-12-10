import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { FactionIcon, Icon } from '@/components/icons';
import { Button, Card, colors, Input, Label, Muted, radius, Screen, styles } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { listsOfMany, type ArmyList } from '@/lib/lists';
import { supabase } from '@/lib/supabase';
import { memberName, membersOf, myTeamState, type ClubTeam, type TeamMember } from '@/lib/teams';

const isUniqueViolation = (msg: string, index: string) => msg.includes(index) || msg.includes('duplicate key');

export default function TeamScreen() {
  const { session } = useAuth();
  const uid = session?.user.id;
  const [team, setTeam] = useState<ClubTeam | null>(null);
  const [invites, setInvites] = useState<ClubTeam[]>([]);
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [lists, setLists] = useState<ArmyList[]>([]);
  const [newName, setNewName] = useState('');
  const [invite, setInvite] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [username, setUsername] = useState('');

  const load = useCallback(async () => {
    if (!uid) return;
    const { data: me } = await supabase.from('profiles').select('username').eq('id', uid).maybeSingle();
    setUsername(me?.username ?? '');
    const state = await myTeamState(uid);
    setTeam(state.team);
    setInvites(state.invites);
    if (state.team) {
      const ms = await membersOf(state.team.id);
      setMembers(ms);
      setLists(await listsOfMany(ms.filter((m) => m.status === 'active').map((m) => m.user_id)));
    } else {
      setMembers([]);
      setLists([]);
    }
    setLoaded(true);
  }, [uid]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const isCaptain = !!team && team.captain_id === uid;

  async function createTeam() {
    if (!uid || newName.trim().length < 2) return Alert.alert('Equipo', 'Ponle un nombre al equipo.');
    const { error } = await supabase.from('teams').insert({ name: newName.trim(), captain_id: uid });
    if (error) {
      if (isUniqueViolation(error.message, 'teams_unique_name')) return Alert.alert('Equipo', 'Ya existe un equipo con ese nombre.');
      if (isUniqueViolation(error.message, 'team_members_one_team')) return Alert.alert('Equipo', 'Ya estás en un equipo.');
      return Alert.alert('Error', error.message);
    }
    setNewName('');
    load();
  }

  async function sendInvite() {
    if (!team) return;
    const name = invite.trim();
    if (!name) return;
    const { data: prof } = await supabase.from('profiles').select('id, username').ilike('username', name).maybeSingle();
    if (!prof) return Alert.alert('Invitar', `No hay ningún usuario "${name}". El jugador necesita una cuenta en la app.`);
    if (members.some((m) => m.user_id === prof.id)) return Alert.alert('Invitar', 'Ese jugador ya está en la lista.');
    const { error } = await supabase.from('team_members').insert({ team_id: team.id, user_id: prof.id, status: 'invited' });
    if (error) return Alert.alert('Error', error.message);
    setInvite('');
    load();
  }

  async function accept(t: ClubTeam) {
    if (!uid) return;
    const { error } = await supabase.from('team_members').update({ status: 'active' }).eq('team_id', t.id).eq('user_id', uid);
    if (error) {
      if (isUniqueViolation(error.message, 'team_members_one_team'))
        return Alert.alert('Equipo', 'Ya estás en un equipo. Sal de él antes de unirte a otro.');
      return Alert.alert('Error', error.message);
    }
    load();
  }

  async function removeMember(m: TeamMember, self = false) {
    const { error } = await supabase.from('team_members').delete().eq('team_id', m.team_id).eq('user_id', m.user_id);
    if (error) return Alert.alert('Error', error.message);
    if (self) setTeam(null);
    load();
  }

  async function deleteTeam() {
    if (!team) return;
    const { error } = await supabase.from('teams').delete().eq('id', team.id);
    if (error) return Alert.alert('Error', error.message);
    load();
  }

  if (!loaded) return <Screen>{null}</Screen>;

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
        {invites.length > 0 && (
          <Card style={{ backgroundColor: colors.accentSoft }}>
            <Text style={[styles.text, { fontWeight: '700', marginBottom: 6 }]}>Te han invitado</Text>
            {invites.map((t) => (
              <View key={t.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 }}>
                <Icon name="users" color={colors.accent} />
                <Text style={[styles.text, { flex: 1 }]}>{t.name}</Text>
                <Pressable onPress={() => accept(t)} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.sm, backgroundColor: colors.accent }}>
                  <Text style={{ color: colors.onAccent, fontWeight: '700' }}>Unirme</Text>
                </Pressable>
                <Pressable
                  onPress={() => uid && removeMember({ team_id: t.id, user_id: uid, status: 'invited' })}
                  style={{ paddingHorizontal: 10, paddingVertical: 8 }}
                >
                  <Text style={{ color: colors.muted }}>Rechazar</Text>
                </Pressable>
              </View>
            ))}
          </Card>
        )}

        {!team ? (
          <>
          <Card>
            <Text style={[styles.text, { fontWeight: '700', fontSize: 18, marginBottom: 4 }]}>Crea tu equipo</Text>
            <Muted>
              Forma tu equipo una vez y úsalo en todos los torneos por equipos. Cada jugador solo puede estar en un equipo, y
              para unirse necesita una cuenta en la app.
            </Muted>
            <View style={{ height: 12 }} />
            <Input placeholder="Nombre del equipo" value={newName} onChangeText={setNewName} />
            <Button title="Crear equipo" onPress={createTeam} />
          </Card>
          <Card>
            <Text style={[styles.text, { fontWeight: '700', fontSize: 17, marginBottom: 4 }]}>¿Quieres unirte a un equipo?</Text>
            <Muted>
              Pide al capitán que te invite con tu usuario{username ? `: ${username}` : ''}. La invitación aparecerá aquí arriba y
              entrarás al aceptarla.
            </Muted>
          </Card>
          </>
        ) : (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 }}>
              <View
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: 26,
                  backgroundColor: colors.accentSoft,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Icon name="users" size={26} color={colors.accent} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.title, { marginBottom: 0 }]}>{team.name}</Text>
                <Muted>
                  {members.filter((m) => m.status === 'active').length} jugadores{isCaptain ? ' · eres el capitán' : ''}
                </Muted>
              </View>
            </View>

            <Card>
              <Label>Jugadores</Label>
              {members.map((m) => {
                const theirLists = lists.filter((l) => l.user_id === m.user_id);
                return (
                  <View
                    key={m.user_id}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border }}
                  >
                    {theirLists[0] ? <FactionIcon id={theirLists[0].faction} size={34} /> : <Icon name="user" size={26} color={colors.muted} />}
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.text, { fontWeight: '600' }]}>
                        {memberName(m)}
                        {m.user_id === team.captain_id ? '  · capitán' : ''}
                      </Text>
                      <Muted>
                        {m.status === 'invited'
                          ? 'Invitación pendiente'
                          : theirLists.length
                            ? `${theirLists.length} lista${theirLists.length > 1 ? 's' : ''} guardada${theirLists.length > 1 ? 's' : ''}`
                            : 'Sin listas guardadas'}
                      </Muted>
                    </View>
                    {isCaptain && m.user_id !== uid && (
                      <Pressable
                        hitSlop={8}
                        onPress={() =>
                          Alert.alert('Quitar jugador', `¿Quitar a ${memberName(m)} del equipo?`, [
                            { text: 'Cancelar', style: 'cancel' },
                            { text: 'Quitar', style: 'destructive', onPress: () => removeMember(m) },
                          ])
                        }
                      >
                        <Icon name="trash" size={20} color={colors.muted} />
                      </Pressable>
                    )}
                  </View>
                );
              })}
            </Card>

            {isCaptain && (
              <Card>
                <Label>Invitar a un jugador</Label>
                <Muted>Escribe su usuario de la app. Le llegará la invitación y entrará al aceptarla.</Muted>
                <View style={{ height: 10 }} />
                <Input placeholder="Usuario" autoCapitalize="none" value={invite} onChangeText={setInvite} onSubmitEditing={sendInvite} />
                <Button title="Enviar invitación" onPress={sendInvite} disabled={!invite.trim()} />
              </Card>
            )}

            {isCaptain ? (
              <Button
                variant="danger"
                title="Borrar equipo"
                onPress={() =>
                  Alert.alert('Borrar equipo', `¿Borrar "${team.name}"? Los jugadores quedarán libres.`, [
                    { text: 'Cancelar', style: 'cancel' },
                    { text: 'Borrar', style: 'destructive', onPress: deleteTeam },
                  ])
                }
              />
            ) : (
              <Button
                variant="danger"
                title="Salir del equipo"
                onPress={() => {
                  const me = members.find((m) => m.user_id === uid);
                  if (me) removeMember(me, true);
                }}
              />
            )}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

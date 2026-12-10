import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DetachmentSelector } from '@/components/army';
import { FactionIcon, Icon } from '@/components/icons';
import { Button, colors, Input, Label, Muted, Picker, radius, Screen, styles } from '@/components/ui';
import { ALLEGIANCE_LABEL, FACTIONS, getFaction } from '@/data/factions';
import { parseArmyList } from '@/lib/army-list';
import { useAuth } from '@/lib/auth';
import { listsOf, type ArmyList } from '@/lib/lists';
import { supabase } from '@/lib/supabase';

const factionOptions = FACTIONS.map((f) => ({ value: f.id, label: f.name, group: ALLEGIANCE_LABEL[f.allegiance] }));

export default function Lists() {
  const { session } = useAuth();
  const [rows, setRows] = useState<ArmyList[]>([]);
  const [editing, setEditing] = useState<ArmyList | 'new' | null>(null);

  const load = useCallback(async () => {
    setRows(await listsOf(session?.user.id));
  }, [session]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return (
    <Screen>
      <FlatList
        contentContainerStyle={{ padding: 16 }}
        data={rows}
        keyExtractor={(l) => l.id}
        ListHeaderComponent={
          <View style={{ marginBottom: 8 }}>
            <Muted>
              Pega aquí la lista que exportas desde la app oficial de Warhammer 40,000 (Compartir → Copiar texto). La guardas
              una vez y la eliges al crear partidas o inscribirte en torneos.
            </Muted>
            <Button title="Añadir lista" onPress={() => setEditing('new')} />
          </View>
        }
        ListEmptyComponent={
          <View style={[styles.card, { alignItems: 'center', paddingVertical: 28, gap: 8 }]}>
            <Icon name="list" size={30} color={colors.muted} />
            <Muted>Aún no tienes listas guardadas.</Muted>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable onPress={() => setEditing(item)}>
            <View style={[styles.card, { flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
              <FactionIcon id={item.faction} size={42} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.text, { fontWeight: '600' }]} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={[styles.muted, { fontSize: 13 }]} numberOfLines={1}>
                  {getFaction(item.faction)?.name}
                  {item.detachments.length ? ` · ${item.detachments.join(' + ')}` : ''}
                </Text>
              </View>
              {item.points ? <Text style={{ color: colors.sand, fontWeight: '700' }}>{item.points}</Text> : null}
            </View>
          </Pressable>
        )}
      />
      {editing && session && (
        <ListEditor
          userId={session.user.id}
          list={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            load();
          }}
        />
      )}
    </Screen>
  );
}

function ListEditor({
  userId,
  list,
  onClose,
  onSaved,
}: {
  userId: string;
  list?: ArmyList;
  onClose: () => void;
  onSaved: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [raw, setRaw] = useState(list?.raw ?? '');
  const [name, setName] = useState(list?.name ?? '');
  const [faction, setFaction] = useState<string | null>(list?.faction ?? null);
  const [detachments, setDetachments] = useState<string[]>(list?.detachments ?? []);
  const [points, setPoints] = useState<number | null>(list?.points ?? null);
  const [saving, setSaving] = useState(false);

  // Al pegar el texto, se rellena todo lo que se reconoce; lo demás se ajusta a mano.
  function onPaste(text: string) {
    setRaw(text);
    const p = parseArmyList(text);
    if (p.name && (!name || name === parseArmyList(raw).name)) setName(p.name);
    if (p.points) setPoints(p.points);
    if (p.faction) {
      setFaction(p.faction);
      setDetachments(p.detachments);
    }
  }

  async function save() {
    if (!raw.trim()) return Alert.alert('Lista', 'Pega el texto de la lista.');
    if (!faction) return Alert.alert('Facción', 'No he reconocido la facción: elígela.');
    setSaving(true);
    const row = {
      user_id: userId,
      name: name.trim() || 'Mi lista',
      faction,
      detachments,
      points,
      raw,
      updated_at: new Date().toISOString(),
    };
    const { error } = list
      ? await supabase.from('army_lists').update(row).eq('id', list.id)
      : await supabase.from('army_lists').insert(row);
    setSaving(false);
    if (error) return Alert.alert('Error', error.message);
    onSaved();
  }

  async function remove() {
    if (!list) return;
    const { error } = await supabase.from('army_lists').delete().eq('id', list.id);
    if (error) return Alert.alert('Error', error.message);
    onSaved();
  }

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={{ flex: 1, backgroundColor: colors.bg }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={{ padding: 16, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24 }}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.title}>{list ? 'Editar lista' : 'Nueva lista'}</Text>
          <Label>Texto de la lista</Label>
          <Input
            multiline
            placeholder="Pega aquí la lista exportada de la app de Warhammer 40,000"
            value={raw}
            onChangeText={onPaste}
            style={{ minHeight: 140, maxHeight: 260, textAlignVertical: 'top', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', fontSize: 12 }}
          />
          {faction && (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                padding: 12,
                borderRadius: radius.md,
                backgroundColor: colors.accentSoft,
                marginBottom: 12,
              }}
            >
              <FactionIcon id={faction} size={40} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.text, { fontWeight: '700' }]}>{getFaction(faction)?.name}</Text>
                <Muted>
                  {detachments.length ? detachments.join(' + ') : 'Sin destacamento reconocido'}
                  {points ? ` · ${points} pts` : ''}
                </Muted>
              </View>
              <Icon name="check" color={colors.win} />
            </View>
          )}
          <Label>Nombre</Label>
          <Input value={name} onChangeText={setName} placeholder="Nombre de la lista" />
          <Picker
            label="Facción"
            placeholder="Elegir facción…"
            value={faction}
            options={factionOptions}
            onChange={(v) => {
              setFaction(v);
              setDetachments([]);
            }}
          />
          <DetachmentSelector factionId={faction} pointsLimit={points ?? 2000} value={detachments} onChange={setDetachments} />
          <Button title={saving ? 'Guardando…' : 'Guardar lista'} onPress={save} disabled={saving || !raw.trim() || !faction} />
          <Button variant="secondary" title="Cancelar" onPress={onClose} />
          {list && (
            <Button
              variant="danger"
              title="Borrar lista"
              onPress={() =>
                Alert.alert('Borrar lista', `¿Borrar "${list.name}"?`, [
                  { text: 'Cancelar', style: 'cancel' },
                  { text: 'Borrar', style: 'destructive', onPress: remove },
                ])
              }
            />
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

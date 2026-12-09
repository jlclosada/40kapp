import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { colors, Label, Muted, styles } from '@/components/ui';
import { detachmentPointBudget, detachmentsFor, getDetachment } from '@/data/factions';
import { getDisposition, type ForceDisposition } from '@/data/missions';

export function DispositionBadge({ id, selected, onPress }: { id: ForceDisposition; selected?: boolean; onPress?: () => void }) {
  const d = getDisposition(id);
  if (!d) return null;
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 16,
        borderWidth: 2,
        borderColor: d.color,
        backgroundColor: selected ? d.color : 'transparent',
        paddingHorizontal: 10,
        paddingVertical: 5,
        marginRight: 6,
        marginBottom: 6,
      }}
    >
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: selected ? '#fff' : d.color, marginRight: 6 }} />
      <Text style={{ color: selected ? '#fff' : colors.text, fontSize: 13, fontWeight: selected ? '700' : '400' }}>{d.name}</Text>
    </Pressable>
  );
}

export function DispositionDots({ ids }: { ids: ForceDisposition[] }) {
  return (
    <View style={{ flexDirection: 'row', gap: 4 }}>
      {ids.map((id) => (
        <View key={id} style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: getDisposition(id)?.color }} />
      ))}
    </View>
  );
}

/** Selección múltiple de destacamentos con límite de Detachment Points. */
export function DetachmentSelector({
  factionId,
  pointsLimit,
  value,
  onChange,
}: {
  factionId: string | null;
  pointsLimit: number;
  value: string[];
  onChange: (names: string[]) => void;
}) {
  const all = detachmentsFor(factionId);
  const budget = detachmentPointBudget(pointsLimit);
  const used = value.reduce((s, n) => s + (getDetachment(factionId, n)?.dp ?? 0), 0);
  // Una vez elegido, la lista se pliega para no ocupar pantalla; se despliega al tocar el resumen.
  const [open, setOpen] = useState(false);
  const expanded = open || value.length === 0;

  function toggle(name: string, dp: number) {
    if (value.includes(name)) return onChange(value.filter((x) => x !== name));
    if (used + dp > budget) {
      return Alert.alert('Detachment Points', `Este destacamento cuesta ${dp} DP y solo te quedan ${budget - used} de ${budget}.`);
    }
    onChange([...value, name]);
    setOpen(false);
  }

  if (!factionId) return null;
  if (!expanded) {
    return (
      <View style={{ marginBottom: 12 }}>
        <Label>
          Destacamentos · {used}/{budget} DP
        </Label>
        <Pressable
          onPress={() => setOpen(true)}
          style={[styles.row, { flexDirection: 'row', alignItems: 'center', backgroundColor: '#2a2410', borderRadius: 8, paddingHorizontal: 12 }]}
          accessibilityLabel="Cambiar destacamentos"
        >
          <View style={{ flex: 1 }}>
            {value.map((n) => (
              <View key={n} style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text style={{ color: colors.accent, fontSize: 15, flex: 1 }}>✓ {n}</Text>
                <DispositionDots ids={getDetachment(factionId, n)?.dispositions ?? []} />
              </View>
            ))}
          </View>
          <Text style={{ color: colors.accent, marginLeft: 10 }}>{used < budget ? 'Añadir / cambiar' : 'Cambiar'}</Text>
        </Pressable>
      </View>
    );
  }
  return (
    <View style={{ marginBottom: 12 }}>
      <Label>
        Destacamentos · {used}/{budget} DP
      </Label>
      {all.map((det) => {
        const on = value.includes(det.name);
        return (
          <Pressable
            key={det.name}
            onPress={() => toggle(det.name, det.dp)}
            style={[
              styles.row,
              { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
              on && { backgroundColor: '#2a2410' },
            ]}
          >
            <Text style={{ color: on ? colors.accent : colors.text, fontSize: 15, flex: 1 }}>
              {on ? '✓ ' : ''}
              {det.name}
            </Text>
            <DispositionDots ids={det.dispositions} />
            <Text style={{ color: colors.muted, width: 44, textAlign: 'right' }}>{det.dp} DP</Text>
          </Pressable>
        );
      })}
      <Muted>Los puntos de color indican las Force Dispositions que concede cada destacamento.</Muted>
      {value.length > 0 && (
        <Pressable onPress={() => setOpen(false)} style={{ paddingVertical: 8 }}>
          <Text style={{ color: colors.accent }}>Listo</Text>
        </Pressable>
      )}
    </View>
  );
}

import { Pressable, Text, View } from 'react-native';
import { colors, Picker } from '@/components/ui';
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
/**
 * Destacamentos en desplegables: uno obligatorio y, si quedan Detachment Points,
 * otro desplegable para añadir más. Cada opción muestra su coste en DP.
 */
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
  if (!factionId) return null;
  const all = detachmentsFor(factionId);
  const budget = detachmentPointBudget(pointsLimit);
  const dpOf = (n: string) => getDetachment(factionId, n)?.dp ?? 0;
  const used = value.reduce((s, n) => s + dpOf(n), 0);
  const label = (d: { name: string; dp: number; dispositions: ForceDisposition[] }) =>
    `${d.name} · ${d.dp} DP · ${d.dispositions.map((x) => getDisposition(x)?.name ?? x).join(' / ')}`;
  /** Opciones para el hueco i: las que caben en el presupuesto sin contar lo que ya hay en ese hueco. */
  const optionsFor = (i: number) => {
    const others = value.filter((_, j) => j !== i);
    const left = budget - others.reduce((s, n) => s + dpOf(n), 0);
    return all.filter((d) => !others.includes(d.name) && d.dp <= left).map((d) => ({ value: d.name, label: label(d) }));
  };
  const addOptions = optionsFor(value.length);

  return (
    <View>
      {value.map((name, i) => (
        <View key={`${name}-${i}`}>
          <Picker
            label={i === 0 ? `Destacamento · ${used}/${budget} DP` : `Destacamento ${i + 1}`}
            value={name}
            options={optionsFor(i)}
            onChange={(v) => onChange(value.map((x, j) => (j === i ? v : x)))}
          />
          {i > 0 && (
            <Pressable onPress={() => onChange(value.filter((_, j) => j !== i))} style={{ marginTop: -8, marginBottom: 10 }}>
              <Text style={{ color: colors.danger, fontSize: 13 }}>Quitar este destacamento</Text>
            </Pressable>
          )}
        </View>
      ))}
      {value.length === 0 ? (
        <Picker
          label={`Destacamento · 0/${budget} DP`}
          placeholder="Elegir destacamento…"
          value={null}
          options={addOptions}
          onChange={(v) => onChange([v])}
        />
      ) : (
        addOptions.length > 0 && (
          <Picker
            label={`Otro destacamento (opcional, quedan ${budget - used} DP)`}
            placeholder="Añadir destacamento…"
            value={null}
            options={addOptions}
            onChange={(v) => onChange([...value, v])}
          />
        )
      )}
    </View>
  );
}

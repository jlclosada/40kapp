import { useState, type ReactNode } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * Paleta "pizarra y bruma": fondos azul pizarra, acento azul acero suave y
 * un tono arena cálido para destacar. Colores de estado apagados (salvia, coral).
 */
export const colors = {
  bg: '#12161d',
  card: '#1a2029',
  cardAlt: '#222a35',
  border: '#2b3441',
  text: '#e8ecf1',
  muted: '#8b96a6',
  accent: '#86b3d9',
  accentSoft: '#1f2c3b',
  onAccent: '#0f1722',
  sand: '#d9bf94',
  danger: '#e08585',
  win: '#86c9a5',
};

export const radius = { sm: 8, md: 12, lg: 18 };

export function Screen({ children }: { children: ReactNode }) {
  return <View style={{ flex: 1, backgroundColor: colors.bg }}>{children}</View>;
}

export function Card({ children, style }: { children: ReactNode; style?: object }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Title({ children }: { children: ReactNode }) {
  return <Text style={styles.title}>{children}</Text>;
}

export function Label({ children }: { children: ReactNode }) {
  return <Text style={styles.label}>{children}</Text>;
}

export function Muted({ children }: { children: ReactNode }) {
  return <Text style={styles.muted}>{children}</Text>;
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
}) {
  const bg = variant === 'primary' ? colors.accent : variant === 'danger' ? 'transparent' : colors.cardAlt;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.75 : 1 },
        variant === 'danger' && { borderWidth: 1, borderColor: colors.danger },
      ]}
    >
      <Text
        style={[
          styles.buttonText,
          variant === 'primary' && { color: colors.onAccent },
          variant === 'danger' && { color: colors.danger },
        ]}
      >
        {title}
      </Text>
    </Pressable>
  );
}

export function Input(props: TextInputProps) {
  return <TextInput placeholderTextColor={colors.muted} {...props} style={[styles.input, props.style]} />;
}

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, selected && { backgroundColor: colors.accent, borderColor: colors.accent }]}
    >
      <Text style={{ color: selected ? colors.onAccent : colors.text, fontSize: 14, fontWeight: selected ? '600' : '400' }}>
        {label}
      </Text>
    </Pressable>
  );
}

export function ChipGroup<T extends string>({
  options,
  value,
  onChange,
  labels,
}: {
  options: readonly T[];
  value: T | null;
  onChange: (v: T | null) => void;
  labels?: Partial<Record<T, string>>;
}) {
  return (
    <View style={styles.chipRow}>
      {options.map((o) => (
        <Chip key={o} label={labels?.[o] ?? o} selected={value === o} onPress={() => onChange(value === o ? null : o)} />
      ))}
    </View>
  );
}

/** Selector con lista en modal, para listas largas (facciones, destacamentos…). */
export function Picker({
  label,
  value,
  options,
  onChange,
  placeholder = 'Seleccionar…',
}: {
  label: string;
  value: string | null;
  options: { value: string; label: string; group?: string }[];
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const insets = useSafeAreaInsets();
  const current = options.find((o) => o.value === value);
  const filtered = options.filter((o) => o.label.toLowerCase().includes(query.toLowerCase()));

  return (
    <View style={{ marginBottom: 12 }}>
      <Label>{label}</Label>
      <Pressable style={styles.input} onPress={() => setOpen(true)}>
        <Text style={{ color: current ? colors.text : colors.muted }}>{current?.label ?? placeholder}</Text>
      </Pressable>
      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1, backgroundColor: colors.bg, padding: 16, paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }}>
          <Title>{label}</Title>
          <Input placeholder="Buscar" value={query} onChangeText={setQuery} autoFocus />
          <FlatList
            data={filtered}
            keyExtractor={(o) => o.value}
            renderItem={({ item, index }) => (
              <View>
                {item.group && item.group !== filtered[index - 1]?.group && (
                  <Text style={[styles.label, { marginTop: 12 }]}>{item.group}</Text>
                )}
                <Pressable
                  style={styles.row}
                  onPress={() => {
                    onChange(item.value);
                    setQuery('');
                    setOpen(false);
                  }}
                >
                  <Text style={{ color: item.value === value ? colors.accent : colors.text, fontSize: 16 }}>
                    {item.label}
                  </Text>
                </Pressable>
              </View>
            )}
          />
          <Button title="Cerrar" variant="secondary" onPress={() => setOpen(false)} />
        </View>
      </Modal>
    </View>
  );
}

export function Stepper({ value, onChange, max }: { value: number; onChange: (v: number) => void; max?: number }) {
  return (
    <View style={styles.stepper}>
      <Pressable style={styles.stepBtn} onPress={() => onChange(Math.max(0, value - 1))}>
        <Text style={styles.stepText}>−</Text>
      </Pressable>
      <Text style={[styles.stepText, { minWidth: 36, textAlign: 'center' }]}>{value}</Text>
      <Pressable style={styles.stepBtn} onPress={() => onChange(max == null ? value + 1 : Math.min(max, value + 1))}>
        <Text style={styles.stepText}>+</Text>
      </Pressable>
    </View>
  );
}

export function StatRow({ label, value }: { label: string; value: string | number }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 }}>
      <Text style={styles.text}>{label}</Text>
      <Text style={[styles.text, { color: colors.accent, fontWeight: '700' }]}>{value}</Text>
    </View>
  );
}

export const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: 16,
    marginBottom: 12,
  },
  title: { color: colors.text, fontSize: 24, fontWeight: '700', marginBottom: 12, letterSpacing: -0.3 },
  label: { color: colors.muted, fontSize: 13, fontWeight: '600', marginBottom: 6 },
  muted: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  text: { color: colors.text, fontSize: 15 },
  button: { borderRadius: radius.md, paddingVertical: 14, alignItems: 'center', marginVertical: 6 },
  buttonText: { color: colors.text, fontWeight: '600', fontSize: 16 },
  input: {
    backgroundColor: colors.cardAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    color: colors.text,
    paddingHorizontal: 12,
    paddingVertical: 11,
    marginBottom: 12,
    fontSize: 15,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
  chip: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardAlt,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  row: { paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  stepper: { flexDirection: 'row', alignItems: 'center' },
  stepBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.cardAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: { color: colors.text, fontSize: 20, fontWeight: '700' },
});

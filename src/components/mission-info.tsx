import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, colors, Stepper, styles } from '@/components/ui';
import {
  allowedMax,
  primaryCard,
  ruleMax,
  rulesFor,
  secondaryCard,
  type MissionCard,
  type RuleDetail,
} from '@/data/mission-cards';

/** Botón "ⓘ" que abre la ficha de una misión principal o secundaria. */
export function MissionInfoButton({ name, kind }: { name: string | null | undefined; kind: 'primary' | 'secondary' }) {
  const [open, setOpen] = useState(false);
  const card = kind === 'primary' ? primaryCard(name) : secondaryCard(name);
  if (!card) return null;
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        hitSlop={10}
        accessibilityLabel={`Ver cómo se puntúa ${card.name}`}
        style={{ paddingHorizontal: 8, paddingVertical: 2 }}
      >
        <Text style={{ color: colors.accent, fontSize: 18 }}>ⓘ</Text>
      </Pressable>
      <MissionSheet card={card} kind={kind} visible={open} onClose={() => setOpen(false)} />
    </>
  );
}

function MissionSheet({
  card,
  kind,
  visible,
  onClose,
}: {
  card: MissionCard;
  kind: 'primary' | 'secondary';
  visible: boolean;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12 }}>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
          <Text style={[styles.muted, { textTransform: 'uppercase', letterSpacing: 1 }]}>
            {kind === 'primary' ? 'Misión principal' : card.fixed ? 'Secundaria · fija o táctica' : 'Secundaria · táctica'}
          </Text>
          <Text style={{ color: colors.text, fontSize: 24, fontWeight: '700' }}>{card.name}</Text>
          <Text style={[styles.text, { fontSize: 16 }]}>{card.summary}</Text>

          <Section title="Cómo se puntúa">
            {card.scoring.map((rule, i) => (
              <Bullet key={i} text={rule.text} />
            ))}
          </Section>

          {card.action && (
            <Section title={`Acción: ${card.action.name}`}>
              <Text style={styles.text}>{card.action.text}</Text>
            </Section>
          )}

          {card.notes && card.notes.length > 0 && (
            <Section title="A tener en cuenta">
              {card.notes.map((line, i) => (
                <Bullet key={i} text={line} />
              ))}
            </Section>
          )}

          {kind === 'primary' && (
            <Text style={styles.muted}>Máximo 15 PV de primaria por ronda y 45 en total.</Text>
          )}
          <Text style={styles.muted}>Resumen propio de la carta. Ante cualquier duda, manda la carta oficial.</Text>
        </ScrollView>
        <View style={{ paddingHorizontal: 16 }}>
          <Button title="Cerrar" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={[styles.card, { padding: 12, gap: 8 }]}>
      <Text style={{ color: colors.accent, fontWeight: '700' }}>{title}</Text>
      {children}
    </View>
  );
}

function Bullet({ text }: { text: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      <Text style={styles.text}>•</Text>
      <Text style={[styles.text, { flex: 1 }]}>{text}</Text>
    </View>
  );
}

/**
 * Condiciones de una misión en la ronda actual, para marcar lo conseguido.
 * Una casilla si solo se cumple una vez; un contador si se cuenta por objetivos/unidades o en ambos turnos.
 */
export function RuleChecklist({
  card,
  round,
  mode,
  detail,
  onChange,
  disabled,
}: {
  card: MissionCard;
  round: number;
  mode?: 'fixed' | 'tactical';
  detail: RuleDetail;
  onChange: (detail: RuleDetail) => void;
  disabled?: boolean;
}) {
  const rules = rulesFor(card, round, mode);
  if (rules.length === 0) return <Text style={styles.muted}>Esta misión no puntúa en la ronda {round}.</Text>;
  const set = (index: number, n: number) => {
    const next: RuleDetail = { ...detail, [index]: n };
    if (!n) delete next[index];
    onChange(next);
  };
  return (
    <View style={{ gap: 6 }}>
      {rules.map(({ index, rule }) => {
        const n = detail[index] ?? 0;
        const max = allowedMax(card, index, detail);
        const counter = ruleMax(rule) > 1;
        return (
          <View key={index} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {counter ? null : (
              <Pressable
                disabled={disabled || (!n && max === 0)}
                onPress={() => set(index, n ? 0 : 1)}
                hitSlop={6}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: !!n }}
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: 6,
                  borderWidth: 2,
                  borderColor: n ? colors.accent : max === 0 ? colors.border : colors.muted,
                  backgroundColor: n ? colors.accent : 'transparent',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {n ? <Text style={{ color: colors.bg, fontWeight: '900' }}>✓</Text> : null}
              </Pressable>
            )}
            <Pressable
              style={{ flex: 1 }}
              disabled={disabled || counter || (!n && max === 0)}
              onPress={() => set(index, n ? 0 : 1)}
            >
              <Text style={[styles.text, { fontSize: 13 }, !n && max === 0 && { color: colors.muted }]}>{rule.text}</Text>
              {counter && (
                <Text style={[styles.muted, { fontSize: 12 }]}>
                  {rule.per ? `${rule.vp} PV por ${rule.per}` : `${rule.vp} PV cada vez (tu turno y el del rival)`}
                </Text>
              )}
            </Pressable>
            {counter &&
              (disabled ? (
                <Text style={styles.text}>×{n}</Text>
              ) : (
                <Stepper value={n} max={Math.max(n, max)} onChange={(v) => set(index, Math.min(v, Math.max(n, max)))} />
              ))}
            <Text style={{ color: n ? colors.accent : colors.muted, width: 34, textAlign: 'right', fontWeight: '700' }}>
              {n ? `+${n * rule.vp}` : ''}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, colors, styles } from '@/components/ui';
import { primaryCard, secondaryCard, type MissionCard } from '@/data/mission-cards';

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
            {card.scoring.map((line, i) => (
              <Bullet key={i} text={line} />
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

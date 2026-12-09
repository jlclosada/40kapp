import { Pressable, Text, TextInput, View } from 'react-native';
import { DetachmentSelector } from '@/components/army';
import { colors, Label } from '@/components/ui';
import { ALLEGIANCE_LABEL, FACTIONS, getFaction, type Allegiance } from '@/data/factions';

const ALLEGIANCES: Allegiance[] = ['imperium', 'chaos', 'xenos'];

/** Color de cada bando para distinguir de un vistazo a los jugadores. */
export const ALLEGIANCE_COLOR: Record<Allegiance, string> = {
  imperium: '#c9a227',
  chaos: '#c2413b',
  xenos: '#3fae8a',
};

/** Facciones agrupadas por bando; las que ya lleva otro jugador del equipo salen bloqueadas. */
export function FactionGrid({
  value,
  onChange,
  taken,
}: {
  value: string | null;
  onChange: (id: string) => void;
  taken?: Set<string>;
}) {
  return (
    <View style={{ gap: 10 }}>
      {ALLEGIANCES.map((a) => (
        <View key={a}>
          <Text style={{ color: ALLEGIANCE_COLOR[a], fontSize: 12, fontWeight: '700', letterSpacing: 1, marginBottom: 6 }}>
            {ALLEGIANCE_LABEL[a].toUpperCase()}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {FACTIONS.filter((f) => f.allegiance === a).map((f) => {
              const selected = value === f.id;
              const blocked = !selected && !!taken?.has(f.id);
              return (
                <Pressable
                  key={f.id}
                  disabled={blocked}
                  onPress={() => onChange(f.id)}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 7,
                    borderRadius: 16,
                    borderWidth: 1,
                    borderColor: selected ? ALLEGIANCE_COLOR[a] : colors.border,
                    backgroundColor: selected ? ALLEGIANCE_COLOR[a] : blocked ? 'transparent' : '#23262c',
                    opacity: blocked ? 0.35 : 1,
                  }}
                >
                  <Text style={{ color: selected ? '#111' : colors.text, fontSize: 13 }}>
                    {f.name}
                    {blocked ? ' · en uso' : ''}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
    </View>
  );
}

export interface PlayerSlotValue {
  name: string;
  faction: string | null;
  detachments: string[];
}

/**
 * Tarjeta de un jugador del equipo: plegada muestra un resumen (nombre, facción, destacamento);
 * desplegada permite editar nombre, facción y destacamento.
 */
export function PlayerSlotCard({
  index,
  value,
  fixedName,
  expanded,
  onToggle,
  onChange,
  taken,
  pointsLimit,
}: {
  index: number;
  value: PlayerSlotValue;
  /** Jugador con cuenta: el nombre no se edita. */
  fixedName?: string;
  expanded: boolean;
  onToggle: () => void;
  onChange: (patch: Partial<PlayerSlotValue>) => void;
  taken: Set<string>;
  pointsLimit: number;
}) {
  const faction = getFaction(value.faction);
  const accent = faction ? ALLEGIANCE_COLOR[faction.allegiance] : colors.border;
  const name = fixedName ?? value.name.trim();
  const complete = !!name && !!faction && value.detachments.length > 0;
  const empty = !name && !faction;
  const pending = !empty && !complete;

  return (
    <View
      style={{
        backgroundColor: colors.card,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: expanded ? accent : colors.border,
        borderLeftWidth: 4,
        borderLeftColor: accent,
        marginTop: 10,
        overflow: 'hidden',
      }}
    >
      <Pressable onPress={onToggle} style={{ flexDirection: 'row', alignItems: 'center', padding: 12, gap: 12 }}>
        <View
          style={{
            width: 34,
            height: 34,
            borderRadius: 17,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: complete ? accent : 'transparent',
            borderWidth: 2,
            borderColor: complete ? accent : colors.border,
          }}
        >
          <Text style={{ color: complete ? '#111' : colors.muted, fontWeight: '800' }}>{complete ? '✓' : index + 1}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: name ? colors.text : colors.muted, fontSize: 16, fontWeight: '700' }} numberOfLines={1}>
            {name || `Jugador ${index + 1}`}
          </Text>
          {faction ? (
            <Text style={{ color: accent, fontSize: 13, marginTop: 2 }} numberOfLines={1}>
              {faction.name}
              {value.detachments.length ? (
                <Text style={{ color: colors.muted }}> · {value.detachments.join(' + ')}</Text>
              ) : (
                <Text style={{ color: colors.danger }}> · falta destacamento</Text>
              )}
            </Text>
          ) : (
            <Text style={{ color: pending ? colors.danger : colors.muted, fontSize: 13, marginTop: 2 }}>
              {pending ? 'Falta la facción' : 'Toca para rellenar'}
            </Text>
          )}
        </View>
        <Text style={{ color: colors.muted, fontSize: 16 }}>{expanded ? '▴' : '▾'}</Text>
      </Pressable>

      {expanded && (
        <View style={{ paddingHorizontal: 12, paddingBottom: 14, gap: 12, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 12 }}>
          {!fixedName && (
            <View>
              <Label>Nombre</Label>
              <TextInput
                value={value.name}
                onChangeText={(v) => onChange({ name: v })}
                placeholder="Nombre del jugador"
                placeholderTextColor={colors.muted}
                style={{
                  color: colors.text,
                  backgroundColor: '#23262c',
                  borderRadius: 8,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  fontSize: 16,
                }}
              />
            </View>
          )}

          <View>
            <Label>Facción</Label>
            {faction ? (
              <Pressable
                onPress={() => onChange({ faction: null, detachments: [] })}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: 12,
                  borderRadius: 10,
                  backgroundColor: '#23262c',
                  borderWidth: 1,
                  borderColor: accent,
                }}
              >
                <View>
                  <Text style={{ color: colors.muted, fontSize: 11 }}>{ALLEGIANCE_LABEL[faction.allegiance].toUpperCase()}</Text>
                  <Text style={{ color: colors.text, fontSize: 17, fontWeight: '700' }}>{faction.name}</Text>
                </View>
                <Text style={{ color: colors.accent }}>Cambiar</Text>
              </Pressable>
            ) : (
              <FactionGrid value={value.faction} taken={taken} onChange={(id) => onChange({ faction: id, detachments: [] })} />
            )}
          </View>

          {faction && (
            <DetachmentSelector
              factionId={value.faction}
              pointsLimit={pointsLimit}
              value={value.detachments}
              onChange={(d) => onChange({ detachments: d })}
            />
          )}
        </View>
      )}
    </View>
  );
}

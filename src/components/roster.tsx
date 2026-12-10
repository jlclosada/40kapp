import { Pressable, Text, TextInput, View } from 'react-native';
import { DetachmentSelector } from '@/components/army';
import { FactionIcon } from '@/components/icons';
import { colors, Label, Picker } from '@/components/ui';
import { ALLEGIANCE_LABEL, FACTIONS, getFaction, type Allegiance } from '@/data/factions';
import type { ArmyList } from '@/lib/lists';

const ALLEGIANCES: Allegiance[] = ['imperium', 'chaos', 'xenos'];

/** Color de cada bando para distinguir de un vistazo a los jugadores. */
export const ALLEGIANCE_COLOR: Record<Allegiance, string> = {
  imperium: '#d9bf94',
  chaos: '#d99a9a',
  xenos: '#8fcfb4',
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
                    backgroundColor: selected ? ALLEGIANCE_COLOR[a] : blocked ? 'transparent' : colors.cardAlt,
                    opacity: blocked ? 0.35 : 1,
                  }}
                >
                  <Text style={{ color: selected ? colors.onAccent : colors.text, fontSize: 13 }}>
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
  /** Lista guardada elegida (y su texto). */
  armyListId?: string | null;
  armyRaw?: string | null;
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
  lists,
  playing,
  onPlayingChange,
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
  /** Listas guardadas del jugador: elegir una rellena facción y destacamentos. */
  lists?: ArmyList[];
  /** Equipos permanentes: si el jugador juega este torneo o queda de reserva. */
  playing?: boolean;
  onPlayingChange?: (v: boolean) => void;
}) {
  const bench = playing === false;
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
        opacity: bench ? 0.55 : 1,
      }}
    >
      <Pressable onPress={bench ? undefined : onToggle} style={{ flexDirection: 'row', alignItems: 'center', padding: 12, gap: 12 }}>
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
          <Text style={{ color: complete ? colors.onAccent : colors.muted, fontWeight: '800' }}>{complete ? '✓' : index + 1}</Text>
        </View>
        {faction && <FactionIcon id={value.faction} size={34} />}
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
        {onPlayingChange && (
          <Pressable
            onPress={() => onPlayingChange(bench)}
            hitSlop={6}
            style={{
              paddingHorizontal: 10,
              paddingVertical: 5,
              borderRadius: 12,
              backgroundColor: bench ? colors.cardAlt : colors.accentSoft,
            }}
          >
            <Text style={{ color: bench ? colors.muted : colors.accent, fontSize: 12, fontWeight: '700' }}>
              {bench ? 'Reserva' : 'Juega'}
            </Text>
          </Pressable>
        )}
        {!bench && <Text style={{ color: colors.muted, fontSize: 16 }}>{expanded ? '▴' : '▾'}</Text>}
      </Pressable>

      {expanded && !bench && (
        <View style={{ paddingHorizontal: 12, paddingBottom: 14, gap: 4, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 12 }}>
          {!fixedName && (
            <View style={{ marginBottom: 12 }}>
              <Label>Nombre</Label>
              <TextInput
                value={value.name}
                onChangeText={(v) => onChange({ name: v })}
                placeholder="Nombre del jugador"
                placeholderTextColor={colors.muted}
                style={{
                  color: colors.text,
                  backgroundColor: colors.cardAlt,
                  borderRadius: 8,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  fontSize: 16,
                }}
              />
            </View>
          )}

          {lists && lists.length > 0 && (
            <Picker
              label="Lista guardada"
              placeholder="Elegir una de sus listas…"
              value={value.armyListId ?? null}
              options={lists
                .filter((l) => l.faction === value.faction || !taken.has(l.faction))
                .map((l) => ({
                  value: l.id,
                  label: `${l.name} · ${getFaction(l.faction)?.name ?? l.faction}${l.points ? ` · ${l.points} pts` : ''}`,
                }))}
              onChange={(id) => {
                const l = lists.find((x) => x.id === id);
                if (l) onChange({ armyListId: l.id, armyRaw: l.raw, faction: l.faction, detachments: l.detachments });
              }}
            />
          )}
          <Picker
            label="Facción"
            placeholder="Elegir facción…"
            value={value.faction}
            options={FACTIONS.filter((f) => f.id === value.faction || !taken.has(f.id)).map((f) => ({
              value: f.id,
              label: f.name,
              group: ALLEGIANCE_LABEL[f.allegiance],
            }))}
            onChange={(id) => onChange({ faction: id, detachments: [], armyListId: null, armyRaw: null })}
          />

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

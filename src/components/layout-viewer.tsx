import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BoardMap } from '@/components/board-map';
import { Button, colors, Muted, styles } from '@/components/ui';
import { findLayout, type LayoutData } from '@/data/layouts';
import { LAYOUT_OPTIONS, type ForceDisposition, type LayoutOption } from '@/data/missions';

function MissingLayout({ height }: { height: number }) {
  return (
    <View style={{ height, alignItems: 'center', justifyContent: 'center', padding: 16, backgroundColor: colors.card }}>
      <Muted>Plano pendiente de cargar en la app.</Muted>
    </View>
  );
}

/** Plano a pantalla completa, girado en vertical y con zoom para consultar las medidas. */
export function LayoutFullscreen({
  layout,
  title,
  visible,
  onClose,
  onChoose,
}: {
  layout: LayoutData | undefined;
  title: string;
  visible: boolean;
  onClose: () => void;
  onChoose?: () => void;
}) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top, paddingBottom: insets.bottom }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 12 }}>
          <Text style={[styles.text, { fontWeight: '700', fontSize: 17, flex: 1 }]}>{title}</Text>
          <Pressable onPress={onClose} hitSlop={12}>
            <Text style={{ color: colors.accent, fontSize: 16 }}>Cerrar</Text>
          </Pressable>
        </View>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ alignItems: 'center', padding: 8 }}
          maximumZoomScale={4}
          minimumZoomScale={1}
          pinchGestureEnabled
        >
          {layout ? <BoardMap layout={layout} width={width - 16} rotated /> : <MissingLayout height={300} />}
        </ScrollView>
        <View style={{ padding: 12 }}>
          <Muted>
            Medidas en pulgadas. Rojo: atacante · Azul: defensor · Ruinas oscuras: densas, claras: ligeras. Pellizca para hacer zoom.
          </Muted>
          {onChoose && <Button title="Elegir este layout" onPress={onChoose} />}
        </View>
      </View>
    </Modal>
  );
}

function LayoutThumb({
  layout,
  label,
  selected,
  onPress,
  onExpand,
}: {
  layout: LayoutData | undefined;
  label: string;
  selected: boolean;
  onPress: () => void;
  onExpand: () => void;
}) {
  // Ancho real disponible dentro de la tarjeta (depende de dónde se use).
  const [mapWidth, setMapWidth] = useState(0);
  return (
    <View
      onLayout={(e) => setMapWidth(e.nativeEvent.layout.width - (selected ? 6 : 2))}
      style={{
        borderRadius: 12,
        borderWidth: selected ? 3 : 1,
        borderColor: selected ? colors.accent : colors.border,
        overflow: 'hidden',
        marginBottom: 14,
        backgroundColor: colors.card,
      }}
    >
      <Pressable onPress={onPress} accessibilityLabel={`Elegir ${label}`}>
        {mapWidth > 0 &&
          (layout ? (
            <BoardMap layout={layout} width={mapWidth} showMeasures={false} />
          ) : (
            <MissingLayout height={(mapWidth * 44) / 60} />
          ))}
      </Pressable>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 10 }}>
        <Text style={[styles.text, { fontWeight: '700', color: selected ? colors.accent : colors.text }]}>
          {selected ? '✓ ' : ''}
          {label}
        </Text>
        <Pressable onPress={onExpand} hitSlop={10}>
          <Text style={{ color: colors.accent }}>⤢ Ver medidas</Text>
        </Pressable>
      </View>
    </View>
  );
}

/** Los 3 layouts (A, B, C) de un cruce de dispositions para elegir uno. */
export function LayoutPicker({
  a,
  b,
  value,
  onSelect,
  onConfirm,
}: {
  a: ForceDisposition;
  b: ForceDisposition;
  value: LayoutOption | null;
  onSelect: (o: LayoutOption) => void;
  /** Se llama al elegir desde la pantalla completa (para pasar al siguiente paso). */
  onConfirm: (o: LayoutOption) => void;
}) {
  const [expanded, setExpanded] = useState<LayoutOption | null>(null);
  return (
    <>
      {LAYOUT_OPTIONS.map((o) => (
        <LayoutThumb
          key={o}
          layout={findLayout(a, b, o)}
          label={`Layout ${o}`}
          selected={value === o}
          onPress={() => (value === o ? setExpanded(o) : onSelect(o))}
          onExpand={() => setExpanded(o)}
        />
      ))}
      {expanded && (
        <LayoutFullscreen
          visible
          layout={findLayout(a, b, expanded)}
          title={`Layout ${expanded}`}
          onClose={() => setExpanded(null)}
          onChoose={() => {
            const o = expanded;
            setExpanded(null);
            onSelect(o);
            onConfirm(o);
          }}
        />
      )}
    </>
  );
}

/** Plano de un layout ya elegido, con acceso a pantalla completa (pantalla de partida). */
export function LayoutViewer({ a, b, option }: { a: ForceDisposition; b: ForceDisposition; option: LayoutOption }) {
  const [full, setFull] = useState(false);
  const layout = findLayout(a, b, option);
  return (
    <View>
      <LayoutThumb
        layout={layout}
        label={`Layout ${option}`}
        selected={false}
        onPress={() => setFull(true)}
        onExpand={() => setFull(true)}
      />
      <LayoutFullscreen visible={full} layout={layout} title={`Layout ${option}`} onClose={() => setFull(false)} />
    </View>
  );
}

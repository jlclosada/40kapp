import { useState } from 'react';
import { ActivityIndicator, Linking, Modal, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { Button, colors, Muted, styles } from '@/components/ui';
import { layoutUrl, LAYOUT_OPTIONS, type ForceDisposition, type LayoutOption } from '@/data/missions';

// Deja en la página solo el plano (.reference-page-board). En pantalla completa lo gira 90º
// para aprovechar el alto del móvil (el tablero es apaisado, 60" x 44") y permite hacer zoom.
// La web puede pintar el contenido tras cargar, así que se reintenta unos segundos.
const isolateBoard = (rotate: boolean) => `
  (function () {
    var tries = 0;
    function isolate() {
      var svg = document.querySelector('.reference-page-board svg');
      if (!svg) {
        if (tries++ < 80) setTimeout(isolate, 100);
        return;
      }
      // Solo el plano: fuera la cabecera, la tabla de distancias a objetivos y el resto de la página.
      var wrap = document.createElement('div');
      wrap.className = 'reference-page-board';
      wrap.appendChild(svg.cloneNode(true));
      document.body.innerHTML = '';
      document.body.appendChild(wrap);
      document.documentElement.style.visibility = 'visible';
      var meta = document.querySelector('meta[name=viewport]') || document.createElement('meta');
      meta.name = 'viewport';
      meta.content = 'width=device-width, initial-scale=1, maximum-scale=5, user-scalable=yes';
      document.head.appendChild(meta);
      var css =
        'html, body { margin: 0 !important; padding: 0 !important; background: #fff !important; }' +
        '.reference-page-board { margin: 0 !important; padding: 8px !important; }' +
        '.reference-page-board svg { width: 100% !important; height: auto !important; display: block; }';
      if (${rotate}) {
        css +=
          '.reference-page-board { padding: 0 !important; background: transparent !important; border: 0 !important;' +
          ' border-radius: 0 !important; overflow: visible !important; }' +
          '.reference-page-board svg { width: min(96vh, 130vw) !important; transform-origin: top left;' +
          ' transform: translateX(min(70vh, 96vw)) rotate(90deg); margin: 8px; }';
      }
      var style = document.createElement('style');
      style.innerHTML = css;
      document.head.appendChild(style);
    }
    isolate();
  })();
  true;
`;

// Oculta la página mientras carga para que no se vea la web completa antes de recortarla.
const HIDE_UNTIL_READY = `document.documentElement.style.visibility = 'hidden'; true;`;

function BoardWebView({ url, rotate = false }: { url: string; rotate?: boolean }) {
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card, padding: 16 }}>
        <Muted>No se pudo cargar el plano. Comprueba la conexión.</Muted>
      </View>
    );
  }
  return (
    <View style={{ flex: 1 }}>
      <WebView
        key={url + rotate}
        source={{ uri: url }}
        injectedJavaScriptBeforeContentLoaded={HIDE_UNTIL_READY}
        injectedJavaScript={isolateBoard(rotate)}
        onLoadStart={() => setLoading(true)}
        onLoadEnd={() => setLoading(false)}
        onError={() => setFailed(true)}
        setSupportMultipleWindows={false}
        scalesPageToFit
        style={{ flex: 1 }}
      />
      {loading && (
        <View
          style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' }}
        >
          <ActivityIndicator color={colors.accent} />
        </View>
      )}
    </View>
  );
}

/** Plano en pantalla completa, girado y con zoom, para consultar las medidas. */
export function LayoutFullscreen({
  url,
  title,
  visible,
  onClose,
  onChoose,
}: {
  url: string;
  title: string;
  visible: boolean;
  onClose: () => void;
  onChoose?: () => void;
}) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 12 }}>
          <Text style={[styles.text, { fontWeight: '700', fontSize: 17, flex: 1 }]}>{title}</Text>
          <Pressable onPress={onClose} hitSlop={12}>
            <Text style={{ color: colors.accent, fontSize: 16 }}>Cerrar</Text>
          </Pressable>
        </View>
        <View style={{ flex: 1, backgroundColor: '#fff' }}>
          {visible && <BoardWebView url={url} rotate />}
        </View>
        <View style={{ padding: 12 }}>
          <Muted>Pellizca para hacer zoom. Plano: rapidingress.com (Event Companion 11ª).</Muted>
          {onChoose && <Button title="Elegir este layout" onPress={onChoose} />}
          <Pressable onPress={() => Linking.openURL(url)}>
            <Text style={{ color: colors.muted, fontSize: 12, textAlign: 'center', marginTop: 4 }}>Abrir en el navegador</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

/** Vista previa de un layout. Tocar la tarjeta llama a onPress (la WebView no recibe toques). */
function LayoutThumb({
  url,
  label,
  selected,
  onPress,
  onExpand,
}: {
  url: string;
  label: string;
  selected: boolean;
  onPress: () => void;
  onExpand: () => void;
}) {
  return (
    <View
      style={{
        borderRadius: 12,
        borderWidth: selected ? 3 : 1,
        borderColor: selected ? colors.accent : colors.border,
        overflow: 'hidden',
        marginBottom: 14,
        backgroundColor: colors.card,
      }}
    >
      <View style={{ height: 290, backgroundColor: '#fff' }}>
        <BoardWebView url={url} />
        <Pressable onPress={onPress} style={{ position: 'absolute', inset: 0 }} accessibilityLabel={`Elegir ${label}`} />
      </View>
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
          url={layoutUrl(a, b, o)}
          label={`Layout ${o}`}
          selected={value === o}
          onPress={() => (value === o ? setExpanded(o) : onSelect(o))}
          onExpand={() => setExpanded(o)}
        />
      ))}
      {expanded && (
        <LayoutFullscreen
          visible
          url={layoutUrl(a, b, expanded)}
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
  const url = layoutUrl(a, b, option);
  return (
    <View>
      <LayoutThumb url={url} label={`Layout ${option}`} selected={false} onPress={() => setFull(true)} onExpand={() => setFull(true)} />
      <LayoutFullscreen visible={full} url={url} title={`Layout ${option}`} onClose={() => setFull(false)} />
    </View>
  );
}

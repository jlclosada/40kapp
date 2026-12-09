import { useState } from 'react';
import { ActivityIndicator, Linking, Pressable, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { colors, Muted } from '@/components/ui';
import { layoutUrl, type ForceDisposition, type LayoutOption } from '@/data/missions';

// Oculta cabecera, pie y navegación de la página para dejar solo el plano.
const CLEANUP = `
  (function () {
    var css = 'header, footer, nav { display: none !important; } body { background: #101114 !important; }';
    var style = document.createElement('style');
    style.innerHTML = css;
    document.head.appendChild(style);
  })();
  true;
`;

/** Muestra el plano (con medidas) de un layout del Event Companion, servido por rapidingress.com. */
export function LayoutViewer({
  a,
  b,
  option,
  height = 480,
}: {
  a: ForceDisposition;
  b: ForceDisposition;
  option: LayoutOption;
  height?: number;
}) {
  const url = layoutUrl(a, b, option);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  return (
    <View>
      <View
        style={{
          height,
          borderRadius: 12,
          overflow: 'hidden',
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: '#fff',
        }}
      >
        {failed ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card, padding: 16 }}>
            <Muted>No se pudo cargar el plano. Comprueba la conexión.</Muted>
          </View>
        ) : (
          <WebView
            key={url}
            source={{ uri: url }}
            injectedJavaScript={CLEANUP}
            onLoadStart={() => {
              setLoading(true);
              setFailed(false);
            }}
            onLoadEnd={() => setLoading(false)}
            onError={() => setFailed(true)}
            setSupportMultipleWindows={false}
            style={{ flex: 1 }}
          />
        )}
        {loading && !failed && (
          <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>
            <ActivityIndicator color={colors.accent} />
          </View>
        )}
      </View>
      <Pressable onPress={() => Linking.openURL(url)} style={{ marginTop: 6 }}>
        <Text style={{ color: colors.muted, fontSize: 12 }}>
          Plano: rapidingress.com (Event Companion 11ª). <Text style={{ color: colors.accent }}>Abrir en el navegador</Text>
        </Text>
      </Pressable>
    </View>
  );
}

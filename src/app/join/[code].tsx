import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { Button, colors, Screen, styles } from '@/components/ui';
import { joinMatch, parseJoinCode } from '@/lib/join';

/** Se abre al escanear el QR de una partida: une al usuario y abre la partida. */
export default function JoinByCode() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const parsed = parseJoinCode(code ?? '');
  const [joinError, setError] = useState<string | null>(null);
  const error = parsed ? joinError : 'Código no válido.';

  useEffect(() => {
    if (!parsed) return;
    joinMatch(parsed)
      .then((id) => router.replace(`/match/${id}`))
      .catch((e: Error) => setError(e.message));
  }, [parsed]);

  return (
    <Screen>
      <View style={{ flex: 1, justifyContent: 'center', padding: 24, gap: 16 }}>
        {error ? (
          <>
            <Text style={[styles.text, { fontSize: 18, fontWeight: '700' }]}>No se pudo unir a la partida</Text>
            <Text style={styles.muted}>{error}</Text>
            <Button title="Volver al inicio" onPress={() => router.replace('/')} />
          </>
        ) : (
          <>
            <ActivityIndicator color={colors.accent} />
            <Text style={[styles.muted, { textAlign: 'center' }]}>Uniéndote a la partida…</Text>
          </>
        )}
      </View>
    </Screen>
  );
}

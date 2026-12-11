import { CameraView, useCameraPermissions } from 'expo-camera';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { Button, Card, colors, Input, Label, Muted, radius, Screen } from '@/components/ui';
import { joinMatch, parseJoinCode } from '@/lib/join';

/** Unirse a una partida: escanear el QR del rival o escribir su código. */
export default function JoinScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [active, setActive] = useState(true);
  const handled = useRef(false);

  // La cámara solo está encendida mientras esta pantalla se ve.
  useFocusEffect(
    useCallback(() => {
      handled.current = false;
      setActive(true);
      return () => setActive(false);
    }, []),
  );

  async function join(raw: string) {
    const c = parseJoinCode(raw);
    if (!c) return Alert.alert('Código no válido', 'El código tiene 6 letras o números.');
    setBusy(true);
    try {
      const id = await joinMatch(c);
      router.replace(`/match/${id}`);
    } catch (e) {
      handled.current = false;
      Alert.alert('No se pudo unir', (e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <View style={{ padding: 16, flex: 1 }}>
        <Card>
          <Label>Escanea el QR del rival</Label>
          {!permission ? null : permission.granted ? (
            <View style={{ height: 280, borderRadius: radius.md, overflow: 'hidden', marginTop: 8 }}>
              {active && (
                <CameraView
                  style={{ flex: 1 }}
                  barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                  onBarcodeScanned={({ data }) => {
                    if (handled.current || busy) return;
                    handled.current = true;
                    join(data);
                  }}
                />
              )}
            </View>
          ) : (
            <>
              <Muted>Necesitamos la cámara para leer el QR.</Muted>
              <Button title="Permitir cámara" onPress={requestPermission} />
            </>
          )}
          <Muted>También puedes escanearlo con la cámara del móvil: se abrirá la app en la partida.</Muted>
        </Card>
        <Card>
          <Label>O escribe el código</Label>
          <Input
            placeholder="ABC123"
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={6}
            value={code}
            onChangeText={(t) => setCode(t.toUpperCase())}
            style={{ fontSize: 22, letterSpacing: 6, textAlign: 'center', color: colors.text }}
          />
          <Button title={busy ? 'Uniéndote…' : 'Unirme'} disabled={busy || code.length !== 6} onPress={() => join(code)} />
        </Card>
        <Text style={{ color: colors.muted, textAlign: 'center' }}>Ocuparás el asiento del rival y veréis la partida en vivo.</Text>
      </View>
    </Screen>
  );
}

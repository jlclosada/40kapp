import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Text, View } from 'react-native';
import { Button, colors, Input, Muted, Screen } from '@/components/ui';
import { supabase } from '@/lib/supabase';

export default function Login() {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    const { error } =
      mode === 'signin'
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password, options: { data: { username: username.trim() } } });
    setBusy(false);
    if (error) Alert.alert('Error', error.message);
    else if (mode === 'signup') Alert.alert('Cuenta creada', 'Revisa tu correo si tienes activada la confirmación.');
  }

  return (
    <Screen>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1, justifyContent: 'center', padding: 24 }}
      >
        <Text style={{ color: colors.accent, fontSize: 34, fontWeight: '800', marginBottom: 4 }}>40k Tracker</Text>
        <View style={{ marginBottom: 24 }}>
          <Muted>Partidas, listas, torneos y estadísticas de Warhammer 40,000 (11ª edición)</Muted>
        </View>
        {mode === 'signup' && (
          <Input placeholder="Nombre de usuario" autoCapitalize="none" value={username} onChangeText={setUsername} />
        )}
        <Input placeholder="Email" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
        <Input placeholder="Contraseña" secureTextEntry value={password} onChangeText={setPassword} />
        <Button
          title={mode === 'signin' ? 'Entrar' : 'Crear cuenta'}
          onPress={submit}
          disabled={busy || !email || !password || (mode === 'signup' && username.trim().length < 3)}
        />
        <Button
          variant="secondary"
          title={mode === 'signin' ? '¿No tienes cuenta? Regístrate' : 'Ya tengo cuenta'}
          onPress={() => setMode(mode === 'signin' ? 'signup' : 'signin')}
        />
      </KeyboardAvoidingView>
    </Screen>
  );
}

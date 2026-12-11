import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, Text, View } from 'react-native';
import { colors } from '@/components/ui';
import { AuthProvider, useAuth } from '@/lib/auth';
import { isSupabaseConfigured } from '@/lib/supabase';

function RootStack() {
  const { session, loading } = useAuth();

  if (!isSupabaseConfigured) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center', padding: 24 }}>
        <Text style={{ color: colors.accent, fontSize: 24, fontWeight: '800', marginBottom: 12 }}>Falta configurar Supabase</Text>
        <Text style={{ color: colors.text, fontSize: 15, lineHeight: 22 }}>
          Copia .env.example a .env, pon EXPO_PUBLIC_SUPABASE_URL y EXPO_PUBLIC_SUPABASE_ANON_KEY y reinicia con
          npx expo start --clear.
        </Text>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center' }}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.text,
        headerShadowVisible: false,
        headerBackButtonDisplayMode: 'minimal',
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <Stack.Protected guard={!!session}>
        <Stack.Screen name="index" options={{ title: '' }} />
        <Stack.Screen name="lists" options={{ title: 'Mis listas' }} />
        <Stack.Screen name="team" options={{ title: 'Mi equipo' }} />
        <Stack.Screen name="profile" options={{ title: 'Mi perfil' }} />
        <Stack.Screen name="stats" options={{ title: 'Análisis competitivo' }} />
        <Stack.Screen name="analytics" options={{ title: 'Mis estadísticas' }} />
        <Stack.Screen name="match/new" options={{ title: 'Nueva partida' }} />
        <Stack.Screen name="match/[id]" options={{ title: 'Partida' }} />
        <Stack.Screen name="join/index" options={{ title: 'Unirme a una partida' }} />
        <Stack.Screen name="join/[code]" options={{ title: 'Unirme' }} />
        <Stack.Screen name="tournaments" options={{ title: 'Torneos' }} />
        <Stack.Screen name="tournament/new" options={{ title: 'Nuevo torneo' }} />
        <Stack.Screen name="tournament/[id]" options={{ title: 'Torneo' }} />
      </Stack.Protected>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="login" options={{ headerShown: false }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <StatusBar style="light" />
      <RootStack />
    </AuthProvider>
  );
}

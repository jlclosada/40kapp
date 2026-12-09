import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, ScrollView } from 'react-native';
import { Button, Card, ChipGroup, Input, Label, Muted, Screen } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import type { TournamentFormat } from '@/lib/tournaments';

export default function NewTournament() {
  const { session } = useAuth();
  const [name, setName] = useState('');
  const [format, setFormat] = useState<TournamentFormat | null>('individual');
  const [teamSize, setTeamSize] = useState<'3' | '4' | '5' | '6' | '8' | null>('5');
  const [rounds, setRounds] = useState('3');
  const [points, setPoints] = useState('2000');
  const [date, setDate] = useState('');
  const [location, setLocation] = useState('');
  const [saving, setSaving] = useState(false);
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);

  useEffect(() => {
    supabase.rpc('is_app_admin').then(({ data }) => setIsAdmin(data === true));
  }, []);

  async function create() {
    if (!session || !format) return;
    setSaving(true);
    const { data, error } = await supabase
      .from('tournaments')
      .insert({
        organizer_id: session.user.id,
        name: name.trim(),
        format,
        team_size: format === 'team' ? Number(teamSize) : null,
        rounds: Math.max(1, Math.min(10, Number(rounds) || 3)),
        points_limit: Number(points) || 2000,
        starts_on: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null,
        location: location.trim() || null,
      })
      .select()
      .single();
    setSaving(false);
    if (error || !data) return Alert.alert('Error', error?.message ?? 'No se pudo crear');
    router.replace({ pathname: '/tournament/[id]', params: { id: data.id } });
  }

  if (isAdmin === false) {
    return (
      <Screen>
        <Card style={{ margin: 16 }}>
          <Muted>Solo un administrador de la app puede crear torneos.</Muted>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
        <Card>
          <Label>Nombre</Label>
          <Input value={name} onChangeText={setName} placeholder="Ej. Torneo de Navidad" />
          <Label>Formato</Label>
          <ChipGroup
            options={['individual', 'team'] as const}
            labels={{ individual: 'Individual', team: 'Por equipos' }}
            value={format}
            onChange={setFormat}
          />
          {format === 'team' && (
            <>
              <Label>Jugadores por equipo</Label>
              <ChipGroup options={['3', '4', '5', '6', '8'] as const} value={teamSize} onChange={setTeamSize} />
            </>
          )}
          <Label>Rondas</Label>
          <Input keyboardType="number-pad" value={rounds} onChangeText={setRounds} />
          <Label>Puntos</Label>
          <Input keyboardType="number-pad" value={points} onChangeText={setPoints} />
          <Label>Fecha (AAAA-MM-DD, opcional)</Label>
          <Input value={date} onChangeText={setDate} placeholder="2027-01-15" />
          <Label>Lugar (opcional)</Label>
          <Input value={location} onChangeText={setLocation} />
        </Card>
        <Button
          title={saving ? 'Creando…' : 'Crear torneo'}
          onPress={create}
          disabled={saving || name.trim().length < 3 || !format || (format === 'team' && !teamSize)}
        />
      </ScrollView>
    </Screen>
  );
}

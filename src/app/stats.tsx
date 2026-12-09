import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView } from 'react-native';
import { Card, ChipGroup, Label, Muted, Screen, StatRow } from '@/components/ui';
import { getFaction } from '@/data/factions';
import { supabase } from '@/lib/supabase';

type Tab = 'factions' | 'detachments' | 'primaries' | 'secondaries';
type AnyRow = Record<string, string | number | null>;

const VIEWS: Record<Tab, { view: string; order: string }> = {
  factions: { view: 'faction_stats', order: 'win_rate' },
  detachments: { view: 'detachment_stats', order: 'win_rate' },
  primaries: { view: 'primary_stats', order: 'avg_primary_vp' },
  secondaries: { view: 'secondary_stats', order: 'avg_vp' },
};

export default function Stats() {
  const [tab, setTab] = useState<Tab>('factions');
  const [rows, setRows] = useState<AnyRow[]>([]);

  useFocusEffect(
    useCallback(() => {
      const { view, order } = VIEWS[tab];
      supabase
        .from(view)
        .select('*')
        .order(order, { ascending: false, nullsFirst: false })
        .limit(50)
        .then(({ data }) => setRows((data as AnyRow[]) ?? []));
    }, [tab]),
  );

  const line = (r: AnyRow) => {
    switch (tab) {
      case 'factions':
        return { label: `${getFaction(String(r.faction))?.name ?? r.faction} (${r.games})`, value: `${r.win_rate ?? 0}% · ${r.avg_vp ?? 0} PV` };
      case 'detachments':
        return { label: `${r.detachment} (${r.games})`, value: `${r.win_rate ?? 0}%` };
      case 'primaries':
        return { label: `${r.primary_mission} (${r.games})`, value: `${r.avg_primary_vp ?? 0} PV` };
      case 'secondaries':
        return { label: `${r.card} (${r.times_scored}×)`, value: `${r.avg_vp ?? 0} PV` };
    }
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ padding: 16 }}>
        <ChipGroup
          options={['factions', 'detachments', 'primaries', 'secondaries'] as const}
          labels={{ factions: 'Facciones', detachments: 'Destacamentos', primaries: 'Principales', secondaries: 'Secundarias' }}
          value={tab}
          onChange={(v) => v && setTab(v)}
        />
        <Card>
          <Label>
            {tab === 'factions' && '% victorias y PV medios'}
            {tab === 'detachments' && '% victorias'}
            {tab === 'primaries' && 'PV medios de principal por partida'}
            {tab === 'secondaries' && 'PV medios cada vez que se puntúa'}
          </Label>
          {rows.length === 0 && <Muted>Sin datos todavía.</Muted>}
          {rows.map((r, i) => {
            const { label, value } = line(r);
            return <StatRow key={i} label={label} value={value} />;
          })}
        </Card>
      </ScrollView>
    </Screen>
  );
}

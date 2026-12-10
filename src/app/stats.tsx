import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { RateBar, RoundsChart, SERIES } from '@/components/charts';
import { FactionIcon } from '@/components/icons';
import { Button, Card, ChipGroup, colors, Label, Muted, styles, Screen, StatRow } from '@/components/ui';
import { getFaction } from '@/data/factions';
import { getDisposition } from '@/data/missions';
import {
  averageTimeline,
  bothSides,
  detachmentName,
  filterBy,
  firstTurnSplit,
  groupStats,
  keysOf,
  pct,
  primaryRates,
  secondaryRates,
  wilson,
  type Dimension,
  type Game,
  type GroupStat,
} from '@/lib/analytics';
import { loadAllGames, loadGames } from '@/lib/analytics-data';
import { useAuth } from '@/lib/auth';

type Scope = 'all' | 'mine';
type Dim = 'faction' | 'detachment';
const MIN_OPTIONS = ['1', '3', '5', '10'] as const;
const fmt = (v: number) => v.toLocaleString('es-ES');

function label(dim: Dimension, key: string): string {
  if (dim === 'faction') return getFaction(key)?.name ?? key;
  if (dim === 'detachment') return detachmentName(key).name;
  if (dim === 'disposition') return getDisposition(key as never)?.name ?? key;
  return key;
}
const factionOf = (dim: Dimension, key: string) =>
  dim === 'faction' ? key : dim === 'detachment' ? detachmentName(key).faction : null;

/** Fila de ranking o de enfrentamiento: icono, nombre, % de victorias y muestra. */
function StatLine({ dim, s, min, onPress }: { dim: Dimension; s: GroupStat; min: number; onPress?: () => void }) {
  const faction = factionOf(dim, s.key);
  const low = s.games < min;
  const diff = Math.round((s.avgVp - s.avgOppVp) * 10) / 10;
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, opacity: low ? 0.45 : 1 }}>
      {faction && <FactionIcon id={faction} size={30} />}
      <View style={{ flex: 1 }}>
        <RateBar
          label={label(dim, s.key)}
          value={s.winRate}
          detail={`(${s.games})`}
        />
        <Text style={{ color: colors.muted, fontSize: 11, marginTop: -2, marginBottom: 4 }}>
          {`${dim === 'detachment' ? `${getFaction(faction)?.name ?? ''} · ` : ''}${s.wins}V ${s.losses}D ${s.draws}E · ${fmt(s.avgVp)}–${fmt(s.avgOppVp)} PV (${diff >= 0 ? '+' : ''}${fmt(diff)})`}
        </Text>
      </View>
    </Pressable>
  );
}

export default function Stats() {
  const { session } = useAuth();
  const [scope, setScope] = useState<Scope>('all');
  const [dim, setDim] = useState<Dim>('faction');
  const [vsDim, setVsDim] = useState<Dim>('faction');
  const [min, setMin] = useState<(typeof MIN_OPTIONS)[number]>('3');
  const [focus, setFocus] = useState<string | null>(null);
  const [all, setAll] = useState<Game[] | null>(null);
  const [mine, setMine] = useState<Game[] | null>(null);

  useFocusEffect(
    useCallback(() => {
      loadAllGames().then(setAll);
      if (session) loadGames(session.user.id).then(setMine);
    }, [session]),
  );

  // Comunidad: cada partida cuenta desde los dos lados. Mías: solo desde mi lado.
  const views = useMemo(() => (scope === 'all' ? bothSides(all ?? []) : (mine ?? [])), [scope, all, mine]);
  const minGames = Number(min);
  const ranking = useMemo(() => groupStats(views, (g) => keysOf(g.me, dim)), [views, dim]);

  if (!all || !mine) {
    return (
      <Screen>
        <ActivityIndicator color={colors.accent} style={{ marginTop: 40 }} />
      </Screen>
    );
  }

  const header = (
    <Card>
      <ChipGroup
        options={['all', 'mine'] as const}
        labels={{ all: 'Toda la comunidad', mine: 'Solo mis partidas' }}
        value={scope}
        onChange={(v) => {
          if (!v) return;
          setScope(v);
          setFocus(null);
        }}
      />
      <ChipGroup
        options={['faction', 'detachment'] as const}
        labels={{ faction: 'Facciones', detachment: 'Destacamentos' }}
        value={dim}
        onChange={(v) => {
          if (!v) return;
          setDim(v);
          setFocus(null);
        }}
      />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <Muted>Mínimo de partidas:</Muted>
        <ChipGroup options={MIN_OPTIONS} value={min} onChange={(v) => v && setMin(v)} />
      </View>
      <Muted>
        {scope === 'all'
          ? `${all.length} partidas terminadas de todos los jugadores.`
          : `${mine.length} partidas terminadas tuyas.`}{' '}
        Lo que tiene menos partidas que el mínimo sale atenuado.
      </Muted>
    </Card>
  );

  // ─── Ranking ───
  if (!focus) {
    const shown = ranking.filter((s) => s.games >= minGames);
    const hidden = ranking.length - shown.length;
    return (
      <Screen>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 48 }}>
          {header}
          <Card>
            <Label>{dim === 'faction' ? 'Ranking de facciones' : 'Ranking de destacamentos'}</Label>
            <Muted>
              {`% de victorias (empate = media). Ordenado con prudencia: ${dim === 'faction' ? 'una facción' : 'un destacamento'} con 2 de 2 no supera a ${dim === 'faction' ? 'otra' : 'otro'} con 30 de 40. Toca para ver el análisis completo.`}
            </Muted>
            {shown.length === 0 && <Muted>Aún no hay datos con este mínimo de partidas.</Muted>}
            <View style={{ marginTop: 8 }}>
              {shown.map((s) => (
                <StatLine key={s.key} dim={dim} s={s} min={minGames} onPress={() => setFocus(s.key)} />
              ))}
            </View>
            {hidden > 0 && <Muted>{`${hidden} más con menos de ${minGames} partidas. Baja el mínimo para verlas.`}</Muted>}
          </Card>
        </ScrollView>
      </Screen>
    );
  }

  // ─── Análisis de una facción o destacamento ───
  const subject = filterBy(views, dim, focus);
  const self = groupStats(subject, () => ['x'])[0];
  const ci = self ? wilson(self.wins + self.draws / 2, self.games) : { low: 0, high: 0 };
  const turn = firstTurnSplit(subject);
  const avg = averageTimeline(subject);
  const matchups = groupStats(subject, (g) => keysOf(g.opp, vsDim)).sort((a, b) => b.winRate - a.winRate || b.games - a.games);
  const solid = matchups.filter((m) => m.games >= minGames);
  const best = solid.filter((m) => m.winRate > 50).slice(0, 3);
  const worst = [...solid].reverse().filter((m) => m.winRate < 50).slice(0, 3);
  const subDetachments = dim === 'faction' ? groupStats(subject, (g) => keysOf(g.me, 'detachment')) : [];
  const dispositions = groupStats(subject, (g) => keysOf(g.me, 'disposition'));
  const prims = primaryRates(subject, 'me');
  const secs = secondaryRates(subject, 'me').filter((r) => r.overall.total >= 1).slice(0, 10);
  const against = secondaryRates(subject, 'opp').slice(0, 8);
  const name = label(dim, focus);
  const faction = factionOf(dim, focus);

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 48 }}>
        <Button variant="secondary" title="← Volver al ranking" onPress={() => setFocus(null)} />
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            {faction && <FactionIcon id={faction} size={48} />}
            <View style={{ flex: 1 }}>
              <Text style={[styles.text, { fontSize: 20, fontWeight: '800' }]}>{name}</Text>
              {dim === 'detachment' && <Muted>{getFaction(faction)?.name}</Muted>}
            </View>
          </View>
          {self && (
            <>
              <Text style={{ color: colors.accent, fontSize: 34, fontWeight: '800', marginTop: 8 }}>{`${fmt(self.winRate)}%`}</Text>
              <Muted>
                {`de victorias en ${self.games} partida${self.games === 1 ? '' : 's'} (${self.wins}V ${self.losses}D ${self.draws}E). Con estos datos, su % real está probablemente entre ${fmt(Math.round(ci.low * 1000) / 10)}% y ${fmt(Math.round(ci.high * 1000) / 10)}%.`}
              </Muted>
              <StatRow label="PV medios a favor / en contra" value={`${fmt(self.avgVp)} / ${fmt(self.avgOppVp)}`} />
              <StatRow label="Primaria / secundarias de media" value={`${fmt(self.avgPrimary)} / ${fmt(self.avgSecondary)}`} />
              {turn.first && <StatRow label={`Empezando primero (${turn.first.games})`} value={`${fmt(turn.first.winRate)}%`} />}
              {turn.second && <StatRow label={`Empezando segundo (${turn.second.games})`} value={`${fmt(turn.second.winRate)}%`} />}
            </>
          )}
        </Card>

        <Card>
          <Label>Puntos medios acumulados por ronda</Label>
          <RoundsChart
            series={[
              { label: name, color: SERIES.me, values: avg.me },
              { label: 'Rivales', color: SERIES.opp, values: avg.opp, dashed: true },
            ]}
          />
          <Muted>Sin los PV de pintado. Muestra en qué rondas suele ganar o perder la ventaja.</Muted>
        </Card>

        <Card>
          <Label>Enfrentamientos</Label>
          <ChipGroup
            options={['faction', 'detachment'] as const}
            labels={{ faction: 'Contra facciones', detachment: 'Contra destacamentos' }}
            value={vsDim}
            onChange={(v) => v && setVsDim(v)}
          />
          {(best.length > 0 || worst.length > 0) && (
            <View style={{ marginBottom: 8 }}>
              {best.length > 0 && <Text style={[styles.text, { fontWeight: '700' }]}>
                {`Mejor contra: ${best.map((m) => `${label(vsDim, m.key)} (${fmt(m.winRate)}%)`).join(', ')}`}
              </Text>}
              {worst.length > 0 && (
                <Text style={[styles.text, { fontWeight: '700', marginTop: 4 }]}>
                  {`Peor contra: ${worst.map((m) => `${label(vsDim, m.key)} (${fmt(m.winRate)}%)`).join(', ')}`}
                </Text>
              )}
            </View>
          )}
          {matchups.map((m) => (
            <StatLine key={m.key} dim={vsDim} s={m} min={minGames} />
          ))}
        </Card>

        {subDetachments.length > 0 && (
          <Card>
            <Label>Sus destacamentos</Label>
            {subDetachments.map((s) => (
              <StatLine key={s.key} dim="detachment" s={s} min={minGames} />
            ))}
          </Card>
        )}

        {dispositions.length > 0 && (
          <Card>
            <Label>Por Force Disposition</Label>
            {dispositions.map((s) => (
              <StatLine key={s.key} dim="disposition" s={s} min={minGames} />
            ))}
          </Card>
        )}

        {prims.length > 0 && (
          <Card>
            <Label>Primarias</Label>
            {prims.map((p) => (
              <StatRow key={p.mission} label={`${p.mission} (${p.games})`} value={`${fmt(Math.round(p.avgVp * 10) / 10)} PV de media`} />
            ))}
          </Card>
        )}

        {secs.length > 0 && (
          <Card>
            <Label>Secundarias que más completa</Label>
            <Muted>% de las veces que la roba y la completa.</Muted>
            {secs.map((r) => (
              <RateBar key={r.card} label={r.card} value={pct(r.overall)} detail={`${r.overall.done}/${r.overall.total}`} />
            ))}
          </Card>
        )}

        {against.length > 0 && (
          <Card>
            <Label>Lo que le completan sus rivales</Label>
            {against.map((r) => (
              <RateBar
                key={r.card}
                label={r.card}
                value={pct(r.overall)}
                detail={`${r.overall.done}/${r.overall.total}`}
                color={SERIES.opp}
              />
            ))}
          </Card>
        )}
      </ScrollView>
    </Screen>
  );
}

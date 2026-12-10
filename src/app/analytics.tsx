import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { RateBar, RoundsChart, SERIES } from '@/components/charts';
import { FactionIcon } from '@/components/icons';
import { Card, colors, Label, Muted, Picker, Screen, StatRow, styles } from '@/components/ui';
import { getFaction } from '@/data/factions';
import {
  averageTimeline,
  detachmentName,
  keysOf,
  pct,
  primaryRates,
  record,
  ROUNDS,
  scoreOf,
  secondaryRates,
  winChance,
  type CardRate,
  type Game,
} from '@/lib/analytics';
import { loadGames } from '@/lib/analytics-data';
import { useAuth } from '@/lib/auth';
import { playerName } from '@/lib/types';

const ALL = '__all';
const fname = (id: string) => getFaction(id)?.name ?? id;
const fmt = (v: number) => v.toLocaleString('es-ES');

export default function Analytics() {
  const { session } = useAuth();
  const [games, setGames] = useState<Game[] | null>(null);
  const [myFaction, setMyFaction] = useState(ALL);
  const [oppFaction, setOppFaction] = useState(ALL);
  const [myDet, setMyDet] = useState(ALL);
  const [oppDet, setOppDet] = useState(ALL);
  const [open, setOpen] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (session) loadGames(session.user.id).then(setGames);
    }, [session]),
  );

  const filtered = useMemo(
    () =>
      (games ?? []).filter(
        (g) =>
          (myFaction === ALL || g.me.faction === myFaction) &&
          (oppFaction === ALL || g.opp.faction === oppFaction) &&
          (myDet === ALL || keysOf(g.me, 'detachment').includes(myDet)) &&
          (oppDet === ALL || keysOf(g.opp, 'detachment').includes(oppDet)),
      ),
    [games, myFaction, oppFaction, myDet, oppDet],
  );

  if (!games) {
    return (
      <Screen>
        <ActivityIndicator color={colors.accent} style={{ marginTop: 40 }} />
      </Screen>
    );
  }

  const myOptions = [...new Set(games.map((g) => g.me.faction))];
  const detOptions = (side: 'me' | 'opp', faction: string) =>
    [...new Set(games.filter((g) => faction === ALL || g[side].faction === faction).flatMap((g) => keysOf(g[side], 'detachment')))].map(
      (k) => ({ value: k, label: `${detachmentName(k).name} · ${fname(detachmentName(k).faction)}` }),
    );
  const oppOptions = [...new Set(games.map((g) => g.opp.faction))];
  const rec = record(filtered);
  const avg = averageTimeline(filtered);
  const secs = secondaryRates(filtered, 'me');
  const oppSecs = secondaryRates(filtered, 'opp');
  const prims = primaryRates(filtered, 'me');
  const chance = oppFaction !== ALL ? winChance(games, oppFaction, myFaction === ALL ? null : myFaction) : null;
  const oppLabel = oppFaction === ALL ? 'tus rivales' : fname(oppFaction);

  const cardList = (rates: CardRate[], color: string, key: string) =>
    rates.map((r) => {
      const id = `${key}:${r.card}`;
      return (
        <Pressable key={id} onPress={() => setOpen(open === id ? null : id)}>
          <RateBar label={r.card} value={pct(r.overall)} detail={`${r.overall.done}/${r.overall.total}`} color={color} />
          {open === id && (
            <View style={{ paddingLeft: 12, marginBottom: 6 }}>
              {ROUNDS.filter((n) => r.byRound[n].total > 0).map((n) => (
                <RateBar
                  key={n}
                  label={`Ronda ${n}`}
                  value={pct(r.byRound[n])}
                  detail={`${r.byRound[n].done}/${r.byRound[n].total}`}
                  color={color}
                />
              ))}
              <Muted>Por ronda: de las veces que la tenías en la mano en esa ronda, cuántas la completaste.</Muted>
              <Muted>{`PV medios cuando la completas: ${r.overall.done ? fmt(Math.round((10 * r.vp) / r.overall.done) / 10) : 0}`}</Muted>
            </View>
          )}
        </Pressable>
      );
    });

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 48 }}>
        <Card>
          <Picker
            label="Mi ejército"
            value={myFaction}
            options={[{ value: ALL, label: 'Todos' }, ...myOptions.map((f) => ({ value: f, label: fname(f) }))]}
            onChange={(v) => {
              setMyFaction(v);
              setMyDet(ALL);
            }}
          />
          <Picker
            label="Mi destacamento"
            value={myDet}
            options={[{ value: ALL, label: 'Todos' }, ...detOptions('me', myFaction)]}
            onChange={setMyDet}
          />
          <Picker
            label="Contra"
            value={oppFaction}
            options={[{ value: ALL, label: 'Todos los rivales' }, ...oppOptions.map((f) => ({ value: f, label: fname(f) }))]}
            onChange={(v) => {
              setOppFaction(v);
              setOppDet(ALL);
            }}
          />
          <Picker
            label="Contra destacamento"
            value={oppDet}
            options={[{ value: ALL, label: 'Todos' }, ...detOptions('opp', oppFaction)]}
            onChange={setOppDet}
          />
          <Muted>Solo cuentan partidas terminadas. Entre paréntesis, en cuántas se basa cada dato.</Muted>
        </Card>

        {filtered.length === 0 ? (
          <Card>
            <Muted>Todavía no hay partidas terminadas con estos filtros.</Muted>
          </Card>
        ) : (
          <>
            <Card>
              <Label>Resultados</Label>
              <StatRow label="Partidas" value={rec.games} />
              <StatRow label="Victorias / Derrotas / Empates" value={`${rec.wins} / ${rec.losses} / ${rec.draws}`} />
              <StatRow label="% de victorias" value={`${fmt(pct({ done: rec.wins, total: rec.games }))}%`} />
              {chance && (
                <View style={{ marginTop: 8, padding: 12, borderRadius: 12, backgroundColor: colors.accentSoft }}>
                  <Text style={[styles.text, { fontWeight: '700' }]}>
                    {`Contra ${fname(oppFaction)} tienes un ${fmt(chance.pct)}% de probabilidades de ganar`}
                  </Text>
                  <Muted>
                    {chance.games === 0
                      ? 'Aún no has jugado contra ellos: es tu % general.'
                      : `Basado en ${chance.games} partida${chance.games === 1 ? '' : 's'} contra ellos, ajustado con tu % general.`}
                  </Muted>
                </View>
              )}
            </Card>

            <Card>
              <Label>Puntos medios acumulados por ronda</Label>
              <RoundsChart
                series={[
                  { label: 'Tú', color: SERIES.me, values: avg.me },
                  { label: oppFaction === ALL ? 'Rivales' : fname(oppFaction), color: SERIES.opp, values: avg.opp, dashed: true },
                ]}
              />
              <Muted>{`Sin los PV de pintado. Media de ${filtered.length} partida${filtered.length === 1 ? '' : 's'}. Toca una ronda para ver los puntos.`}</Muted>
            </Card>

            <Card>
              <Label>Tus secundarias completadas</Label>
              <Muted>% de las veces que la robas y la completas. Toca una para verla por ronda.</Muted>
              {secs.length === 0 ? <Muted>Sin datos.</Muted> : cardList(secs, SERIES.me, 'me')}
            </Card>

            <Card>
              <Label>Tus primarias</Label>
              {prims.length === 0 && <Muted>Sin datos.</Muted>}
              {prims.map((p) => {
                const id = `prim:${p.mission}`;
                return (
                  <Pressable key={id} onPress={() => setOpen(open === id ? null : id)}>
                    <StatRow label={`${p.mission} (${p.games})`} value={`${fmt(Math.round(p.avgVp * 10) / 10)} PV de media`} />
                    {open === id && (
                      <View style={{ paddingLeft: 12, marginBottom: 6 }}>
                        {ROUNDS.map((n) => (
                          <RateBar
                            key={n}
                            label={`Ronda ${n} · ${fmt(Math.round((10 * p.byRound[n].vp) / Math.max(p.byRound[n].total, 1)) / 10)} PV de media`}
                            value={pct(p.byRound[n])}
                            detail={`${p.byRound[n].done}/${p.byRound[n].total}`}
                          />
                        ))}
                        <Muted>% de partidas en que puntuaste primaria en esa ronda.</Muted>
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </Card>

            <Card>
              <Label>{`Lo que te completan ${oppLabel}`}</Label>
              <Muted>
                {oppFaction === ALL
                  ? '% de las veces que tus rivales completan cada secundaria contra ti.'
                  : `% de las veces que ${fname(oppFaction)} completa cada secundaria contra ti.`}
              </Muted>
              {oppSecs.length === 0 ? <Muted>Sin datos.</Muted> : cardList(oppSecs, SERIES.opp, 'opp')}
            </Card>

            <Card>
              <Label>Partidas</Label>
              {filtered.map((g) => (
                <Pressable
                  key={g.matchId}
                  onPress={() => router.push(`/match/${g.matchId}`)}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 }}
                >
                  <FactionIcon id={g.me.faction} size={30} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.text} numberOfLines={1}>{`vs ${playerName(g.opp)} · ${fname(g.opp.faction)}`}</Text>
                    <Muted>{g.playedAt ? new Date(g.playedAt).toLocaleDateString('es-ES') : ''}</Muted>
                  </View>
                  <Text
                    style={{
                      color: g.me.result === 'win' ? colors.win : g.me.result === 'loss' ? colors.danger : colors.muted,
                      fontWeight: '700',
                    }}
                  >
                    {`${scoreOf(g, 'me').total} – ${scoreOf(g, 'opp').total}`}
                  </Text>
                </Pressable>
              ))}
            </Card>
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

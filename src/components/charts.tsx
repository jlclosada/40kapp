import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { colors } from './ui';

/** Colores de serie (validados para daltonismo sobre la tarjeta oscura): tú / rival. */
export const SERIES = { me: '#4f9ee6', opp: '#cc7f35' } as const;

interface Series {
  label: string;
  color: string;
  values: number[];
  dashed?: boolean;
}

/**
 * Líneas de puntos acumulados por ronda (R1–R5). Toca una ronda para ver los valores.
 * Nombre de cada serie en la leyenda; el marcador `highlight` señala una ronda clave.
 */
export function RoundsChart({ series, highlight, height = 180 }: { series: Series[]; highlight?: number | null; height?: number }) {
  const [width, setWidth] = useState(0);
  const [sel, setSel] = useState<number | null>(null);
  const n = series[0]?.values.length ?? 5;
  const max = Math.max(10, ...series.flatMap((s) => s.values));
  const top = Math.ceil(max / 10) * 10;
  const pad = { l: 28, r: 12, t: 10, b: 22 };
  const w = Math.max(width - pad.l - pad.r, 1);
  const h = height - pad.t - pad.b;
  const x = (i: number) => pad.l + (n === 1 ? w / 2 : (i * w) / (n - 1));
  const y = (v: number) => pad.t + h - (v / top) * h;
  const ticks = [0, top / 2, top];
  const shown = sel ?? (highlight != null ? highlight - 1 : null);

  return (
    <View>
      {/* Leyenda */}
      <View style={{ flexDirection: 'row', gap: 16, marginBottom: 6, flexWrap: 'wrap' }}>
        {series.map((s) => (
          <View key={s.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 14, height: 3, borderRadius: 2, backgroundColor: s.color }} />
            <Text style={{ color: colors.text, fontSize: 12 }}>{s.label}</Text>
          </View>
        ))}
      </View>
      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height }}>
        {width > 0 && (
          <Svg width={width} height={height}>
            {ticks.map((t) => (
              <Line key={t} x1={pad.l} x2={pad.l + w} y1={y(t)} y2={y(t)} stroke={colors.border} strokeWidth={1} />
            ))}
            {ticks.map((t) => (
              <SvgText key={`l${t}`} x={pad.l - 6} y={y(t) + 4} fontSize={10} fill={colors.muted} textAnchor="end">
                {t}
              </SvgText>
            ))}
            {Array.from({ length: n }, (_, i) => (
              <SvgText key={`x${i}`} x={x(i)} y={height - 6} fontSize={10} fill={colors.muted} textAnchor="middle">
                {`R${i + 1}`}
              </SvgText>
            ))}
            {shown != null && (
              <Line x1={x(shown)} x2={x(shown)} y1={pad.t} y2={pad.t + h} stroke={colors.muted} strokeWidth={1} strokeDasharray="3 3" />
            )}
            {series.map((s) => (
              <Path
                key={s.label}
                d={s.values.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join(' ')}
                stroke={s.color}
                strokeWidth={2}
                strokeDasharray={s.dashed ? '5 4' : undefined}
                fill="none"
                strokeLinejoin="round"
              />
            ))}
            {series.map((s) =>
              s.values.map((v, i) => (
                <Circle key={`${s.label}${i}`} cx={x(i)} cy={y(v)} r={shown === i ? 5 : 4} fill={s.color} stroke={colors.card} strokeWidth={2} />
              )),
            )}
          </Svg>
        )}
        {/* Zonas táctiles por ronda */}
        <View style={{ position: 'absolute', left: pad.l - w / (2 * Math.max(n - 1, 1)), top: 0, bottom: 0, width: w + w / Math.max(n - 1, 1), flexDirection: 'row' }}>
          {Array.from({ length: n }, (_, i) => (
            <Pressable key={i} style={{ flex: 1 }} onPress={() => setSel(sel === i ? null : i)} />
          ))}
        </View>
      </View>
      {shown != null && (
        <Text style={{ color: colors.text, fontSize: 12, marginTop: 4 }}>
          {`Ronda ${shown + 1}: `}
          {series.map((s) => `${s.label} ${s.values[shown]}`).join(' · ')}
        </Text>
      )}
    </View>
  );
}

/** Barra horizontal de porcentaje con texto. */
export function RateBar({ label, value, detail, color = SERIES.me }: { label: string; value: number; detail?: string; color?: string }) {
  return (
    <View style={{ paddingVertical: 6 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
        <Text style={{ color: colors.text, flexShrink: 1 }} numberOfLines={1}>
          {label}
        </Text>
        <Text style={{ color: colors.text, fontWeight: '700', marginLeft: 8 }}>
          {`${value.toLocaleString('es-ES')}%`}
          {detail ? <Text style={{ color: colors.muted, fontWeight: '400' }}>{`  ${detail}`}</Text> : null}
        </Text>
      </View>
      <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.cardAlt, overflow: 'hidden' }}>
        <View style={{ width: `${Math.min(100, value)}%`, height: 6, borderRadius: 3, backgroundColor: color }} />
      </View>
    </View>
  );
}

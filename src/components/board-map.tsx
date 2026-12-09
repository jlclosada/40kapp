import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { BOARD, type LayoutData } from '@/data/layouts';

const C = {
  board: '#2f3b2f',
  grid: '#3d4a3d',
  centre: '#8a9a8a',
  ruin: '#7a6a55',
  ruinStroke: '#c9b48f',
  crater: '#4f4536',
  wall: '#f2e6c9',
  objective: '#c9a227',
  measure: '#ffffff',
};

/**
 * Dibuja un layout con nuestro propio estilo. `rotated` gira el tablero 90º
 * (para verlo en vertical a pantalla completa).
 */
export function BoardMap({ layout, width, rotated = false }: { layout: LayoutData; width: number; rotated?: boolean }) {
  const vbW = rotated ? BOARD.h : BOARD.w;
  const vbH = rotated ? BOARD.w : BOARD.h;
  const height = (width * vbH) / vbW;
  // Rotación 90º en sentido horario: (x, y) -> (44 - y, x)
  const boardTransform = rotated ? `translate(${BOARD.h} 0) rotate(90)` : undefined;
  const textRotation = rotated ? -90 : 0;

  return (
    <Svg width={width} height={height} viewBox={`0 0 ${vbW} ${vbH}`}>
      <G transform={boardTransform}>
        <Rect x={0} y={0} width={BOARD.w} height={BOARD.h} fill={C.board} />
        {/* Cuadrícula de 6" */}
        {Array.from({ length: 9 }, (_, i) => (i + 1) * 6).map((x) => (
          <Line key={`gx${x}`} x1={x} y1={0} x2={x} y2={BOARD.h} stroke={C.grid} strokeWidth={0.08} />
        ))}
        {Array.from({ length: 7 }, (_, i) => (i + 1) * 6).map((y) => (
          <Line key={`gy${y}`} x1={0} y1={y} x2={BOARD.w} y2={y} stroke={C.grid} strokeWidth={0.08} />
        ))}
        {/* Líneas centrales */}
        <Line x1={BOARD.w / 2} y1={0} x2={BOARD.w / 2} y2={BOARD.h} stroke={C.centre} strokeWidth={0.12} strokeDasharray="0.8 0.6" />
        <Line x1={0} y1={BOARD.h / 2} x2={BOARD.w} y2={BOARD.h / 2} stroke={C.centre} strokeWidth={0.12} strokeDasharray="0.8 0.6" />

        {layout.terrain.map((t, i) => {
          const cx = t.x + t.w / 2;
          const cy = t.y + t.h / 2;
          return (
            <G key={`t${i}`} transform={t.rotation ? `rotate(${t.rotation} ${cx} ${cy})` : undefined}>
              <Rect
                x={t.x}
                y={t.y}
                width={t.w}
                height={t.h}
                rx={t.kind === 'crater' ? Math.min(t.w, t.h) / 2 : 0.2}
                fill={t.kind === 'crater' ? C.crater : C.ruin}
                stroke={C.ruinStroke}
                strokeWidth={0.12}
              />
            </G>
          );
        })}
        {layout.terrain.flatMap((t, i) =>
          (t.walls ?? []).map(([p, q], j) => (
            <Line key={`w${i}-${j}`} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} stroke={C.wall} strokeWidth={0.35} strokeLinecap="round" />
          )),
        )}

        {layout.objectives.map((o, i) => (
          <G key={`o${i}`}>
            <Circle cx={o.x} cy={o.y} r={3} fill="none" stroke={C.objective} strokeWidth={0.1} strokeDasharray="0.5 0.4" />
            <Circle cx={o.x} cy={o.y} r={0.8} fill={C.objective} />
          </G>
        ))}

        {layout.measures.map((m, i) => {
          const mx = (m.from[0] + m.to[0]) / 2;
          const my = (m.from[1] + m.to[1]) / 2;
          return (
            <G key={`m${i}`}>
              <Line
                x1={m.from[0]}
                y1={m.from[1]}
                x2={m.to[0]}
                y2={m.to[1]}
                stroke={C.measure}
                strokeWidth={0.1}
                strokeDasharray="0.4 0.3"
              />
              <SvgText
                x={mx}
                y={my}
                fontSize={1.3}
                fontWeight="bold"
                fill={C.measure}
                stroke={C.board}
                strokeWidth={0.25}
                textAnchor="middle"
                alignmentBaseline="middle"
                rotation={textRotation}
                origin={`${mx}, ${my}`}
              >
                {m.label}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

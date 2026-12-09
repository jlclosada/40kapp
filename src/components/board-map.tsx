import Svg, { Circle, G, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { BOARD, type LayoutData, type ObjectiveType, type Point } from '@/data/layouts';

const C = {
  board: '#2f3b2f',
  grid: '#394639',
  halfway: '#9aa89a',
  attacker: 'rgba(220, 38, 38, 0.22)',
  attackerEdge: '#dc2626',
  defender: 'rgba(59, 130, 246, 0.22)',
  defenderEdge: '#3b82f6',
  area: 'rgba(201, 180, 143, 0.25)',
  areaEdge: '#c9b48f',
  dense: '#8a7556',
  light: '#b8a27c',
  measure: '#ffffff',
};

const OBJECTIVE_COLOR: Record<ObjectiveType, string> = {
  'home-attacker': '#dc2626',
  'home-defender': '#3b82f6',
  central: '#c9a227',
  expansion: '#e5e7eb',
};

const pts = (ps: Point[]) => ps.map(([x, y]) => `${x},${y}`).join(' ');

function rectCorners(x: number, y: number, w: number, h: number, rotation = 0): Point[] {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const r = (rotation * Math.PI) / 180;
  return (
    [
      [x, y],
      [x + w, y],
      [x + w, y + h],
      [x, y + h],
    ] as Point[]
  ).map(([px, py]) => [
    cx + (px - cx) * Math.cos(r) - (py - cy) * Math.sin(r),
    cy + (px - cx) * Math.sin(r) + (py - cy) * Math.cos(r),
  ]);
}

/**
 * Dibuja un layout con nuestro propio estilo: zonas de despliegue (atacante en rojo,
 * defensor en azul), áreas de escenografía, ruinas densas/ligeras, objetivos y medidas.
 * `rotated` gira el tablero 90º para verlo en vertical a pantalla completa.
 */
export function BoardMap({
  layout,
  width,
  rotated = false,
  showMeasures = true,
}: {
  layout: LayoutData;
  width: number;
  rotated?: boolean;
  showMeasures?: boolean;
}) {
  const vbW = rotated ? BOARD.h : BOARD.w;
  const vbH = rotated ? BOARD.w : BOARD.h;
  const height = (width * vbH) / vbW;
  const boardTransform = rotated ? `translate(${BOARD.h} 0) rotate(90)` : undefined;
  const textRotation = rotated ? -90 : 0;
  const halfway = layout.halfwayLine ?? [
    [BOARD.w / 2, 0],
    [BOARD.w / 2, BOARD.h],
  ];

  return (
    <Svg width={width} height={height} viewBox={`0 0 ${vbW} ${vbH}`}>
      <G transform={boardTransform}>
        <Rect x={0} y={0} width={BOARD.w} height={BOARD.h} fill={C.board} />
        {Array.from({ length: 9 }, (_, i) => (i + 1) * 6).map((x) => (
          <Line key={`gx${x}`} x1={x} y1={0} x2={x} y2={BOARD.h} stroke={C.grid} strokeWidth={0.06} />
        ))}
        {Array.from({ length: 7 }, (_, i) => (i + 1) * 6).map((y) => (
          <Line key={`gy${y}`} x1={0} y1={y} x2={BOARD.w} y2={y} stroke={C.grid} strokeWidth={0.06} />
        ))}

        {(layout.deployment ?? []).map((z, i) => (
          <Polygon
            key={`d${i}`}
            points={pts(z.points)}
            fill={z.side === 'attacker' ? C.attacker : C.defender}
            stroke={z.side === 'attacker' ? C.attackerEdge : C.defenderEdge}
            strokeWidth={0.15}
          />
        ))}

        <Line
          x1={halfway[0][0]}
          y1={halfway[0][1]}
          x2={halfway[1][0]}
          y2={halfway[1][1]}
          stroke={C.halfway}
          strokeWidth={0.12}
          strokeDasharray="0.8 0.6"
        />

        {layout.terrain.map((t, i) => (
          <Polygon
            key={`t${i}`}
            points={pts(t.outline ?? rectCorners(t.x, t.y, t.w, t.h, t.rotation))}
            fill={C.area}
            stroke={C.areaEdge}
            strokeWidth={0.12}
          />
        ))}
        {(layout.features ?? []).map((f, i) => (
          <Polygon key={`f${i}`} points={pts(f.corners)} fill={f.density === 'dense' ? C.dense : C.light} />
        ))}
        {layout.terrain.flatMap((t, i) =>
          (t.walls ?? []).map(([p, q], j) => (
            <Line key={`w${i}-${j}`} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} stroke="#f2e6c9" strokeWidth={0.35} />
          )),
        )}

        {layout.objectives.map((o, i) => {
          const color = OBJECTIVE_COLOR[o.type ?? 'central'];
          return (
            <G key={`o${i}`}>
              <Circle cx={o.x} cy={o.y} r={3} fill="none" stroke={color} strokeWidth={0.1} strokeDasharray="0.5 0.4" />
              <Circle cx={o.x} cy={o.y} r={0.8} fill={color} stroke="#111" strokeWidth={0.1} />
            </G>
          );
        })}

        {showMeasures &&
          layout.measures.map((m, i) => {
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
                <Rect x={mx - 1.4} y={my - 0.8} width={2.8} height={1.6} rx={0.3} fill="rgba(0,0,0,0.65)" transform={textRotation ? `rotate(${textRotation} ${mx} ${my})` : undefined} />
                <SvgText
                  x={mx}
                  y={my + 0.45}
                  fontSize={1.2}
                  fontWeight="bold"
                  fill={C.measure}
                  textAnchor="middle"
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

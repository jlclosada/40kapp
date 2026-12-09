// Fichas de misión para consultar y puntuar durante la partida.
// Son resúmenes propios en español, NO el texto literal de las cartas (Chapter Approved 2026-27).
// Ante cualquier duda manda la carta oficial.
//
// Cada condición de puntuación lleva sus PV para que la app sume sola lo que se marca.
// Abreviaturas: R = ronda de batalla, PV = puntos de victoria, "casa" = objetivo de casa (home objective).

export interface MissionAction {
  name: string;
  text: string;
}

export interface ScoringRule {
  /** Texto que ve el jugador. */
  text: string;
  /** PV que da cada vez que se cumple (o por cada unidad/objetivo si `per`). */
  vp: number;
  /** Se cuenta por unidades: "objetivo", "unidad"… El jugador indica cuántos. */
  per?: string;
  /** Máximo de cantidad por turno (por defecto 1: una casilla). */
  max?: number;
  /** Puntúa al final de cualquier turno: puede cumplirse en tu turno y en el del rival. */
  anyTurn?: boolean;
  /** Primera/última ronda en que puntúa (fin de la batalla = from 5). */
  from?: number;
  to?: number;
  /** Reglas alternativas: de un mismo grupo solo cuenta una por turno. */
  group?: string;
  /** Solo secundarias: la condición solo vale jugando la carta como fija o como táctica. */
  mode?: 'fixed' | 'tactical';
}

export interface MissionCard {
  name: string;
  /** Qué hay que hacer, en una frase. */
  summary: string;
  scoring: ScoringRule[];
  /** Máximo de PV que da la carta cada vez que se puntúa (p. ej. secundarias "máximo 5 PV"). */
  max?: number;
  action?: MissionAction;
  /** Preparación, reglas al robar la carta o restricciones. */
  notes?: string[];
  /** Solo secundarias: se puede jugar como fija. */
  fixed?: boolean;
}

/** Cantidad marcada por condición: índice de la regla en `scoring` → veces / unidades. */
export type RuleDetail = Record<string, number>;

const r = (text: string, vp: number, o: Omit<ScoringRule, 'text' | 'vp'> = {}): ScoringRule => ({ text, vp, ...o });

// Condiciones que se repiten mucho
const holdOne = r('Desde R2, en tu fase de mando: 4 PV si controlas algún objetivo que no sea tu casa.', 4, { from: 2 });
const killAny = (vp: number) => r(`Final de cualquier turno: ${vp} PV si se destruyó alguna unidad enemiga.`, vp, { anyTurn: true });
const newObjective = r('Final de tu turno: 3 PV si controlas un objetivo (no casa) que no controlabas al empezar el turno.', 3);
const enemyHome = (vp: number) => r(`Fin de la batalla: ${vp} PV si controlas la casa rival.`, vp, { from: 5 });

const SENSOR_SWEEP: MissionAction = {
  name: 'Sensor Sweep',
  text: 'En tu fase de disparo, una unidad a alcance de un objetivo central (una vez por turno). Se completa al final de tu turno si controlas ese objetivo: retira un marcador de operación del tablero. No se puede si solo queda uno.',
};

export const PRIMARY_CARDS: Record<string, MissionCard> = {
  // ── Take and Hold ──
  'Battlefield Dominance': {
    name: 'Battlefield Dominance',
    summary: 'Controlar más objetivos que el rival y mantener tu casa.',
    scoring: [
      r('R1-2, final de tu turno: 2 PV si controlas más objetivos que el rival.', 2, { to: 2 }),
      r('Desde R2, en tu fase de mando (final de turno en R5): 3 PV por objetivo controlado.', 3, { from: 2, per: 'objetivo', max: 6 }),
      r('Si además controlas tu casa: +2 PV por cada objetivo controlado que no sea tu casa.', 2, { from: 2, per: 'objetivo', max: 5 }),
    ],
  },
  'Immovable Object': {
    name: 'Immovable Object',
    summary: 'Aguantar el centro y los objetivos fuera de casa.',
    scoring: [
      r('Final de cualquier turno: 3 PV si controlas un objetivo central.', 3, { anyTurn: true }),
      r('Desde R2, en tu fase de mando (final de turno en R5): 5 PV por objetivo controlado que no sea tu casa.', 5, { from: 2, per: 'objetivo', max: 5 }),
    ],
  },
  'Determined Acquisition': {
    name: 'Determined Acquisition',
    summary: 'Conquistar objetivos nuevos, sobre todo en territorio enemigo.',
    scoring: [
      r('Final de cualquier turno: 2 PV por objetivo (no casa) que controlas y no controlabas al empezar el turno.', 2, { anyTurn: true, per: 'objetivo', max: 6 }),
      r('Desde R2, en tu fase de mando (final de turno en R5): 3 PV por objetivo controlado.', 3, { from: 2, per: 'objetivo', max: 6 }),
      r('Además, +3 PV por cada uno de esos objetivos en territorio rival.', 3, { from: 2, per: 'objetivo', max: 4 }),
    ],
  },
  'Purge and Secure': {
    name: 'Purge and Secure',
    summary: 'Destruir enemigos cerca de objetivos y asegurar objetivos.',
    scoring: [
      r('Final de cualquier turno: 3 PV si destruiste una unidad enemiga con una unidad a alcance de un objetivo, o una que empezó el turno a alcance de uno.', 3, { anyTurn: true }),
      r('Desde R2, en tu fase de mando: 4 PV por objetivo controlado que no sea tu casa.', 4, { from: 2, per: 'objetivo', max: 5 }),
      newObjective,
    ],
  },
  'Inescapable Dominion': {
    name: 'Inescapable Dominion',
    summary: 'Dominar varios objetivos y acabar en la casa rival.',
    scoring: [
      r('Final de cualquier turno: 4 PV si controlas 3 o más objetivos.', 4, { anyTurn: true }),
      r('Desde R2, en tu fase de mando: 5 PV si controlas 2 o más objetivos…', 5, { from: 2, group: 'control' }),
      r('…o 4 PV si controlas más objetivos que el rival.', 4, { from: 2, group: 'control' }),
      enemyHome(5),
    ],
  },

  // ── Purge the Foe ──
  'Unstoppable Force': {
    name: 'Unstoppable Force',
    summary: 'Matar cada turno y ganar terreno.',
    scoring: [
      killAny(3),
      r('Desde R2, en tu fase de mando: 4 PV por objetivo controlado que no sea tu casa.', 4, { from: 2, per: 'objetivo', max: 5 }),
      newObjective,
      r('Fin de la batalla: 5 PV si controlas algún objetivo central.', 5, { from: 5 }),
    ],
  },
  Meatgrinder: {
    name: 'Meatgrinder',
    summary: 'Ganar la guerra de desgaste.',
    scoring: [
      killAny(3),
      holdOne,
      r('Desde R2, final de tu turno: 5 PV si destruiste más unidades enemigas este turno de las que perdiste el turno anterior.', 5, { from: 2 }),
      enemyHome(5),
    ],
  },
  Punishment: {
    name: 'Punishment',
    summary: 'Condenar unidades enemigas y acabar con ellas.',
    notes: [
      'Al inicio de tu turno elige 1-3 unidades enemigas a alcance de objetivos o que mataron unidades tuyas el turno anterior (si no hay, elige 1 cualquiera). Quedan condenadas hasta tu siguiente turno.',
    ],
    scoring: [
      r('Final de cualquier turno: 5 PV si una unidad condenada salió del tablero.', 5, { anyTurn: true }),
      r('Desde R2, en tu fase de mando: 4 PV si controlas algún objetivo que no sea tu casa…', 4, { from: 2, group: 'control' }),
      r('…o 5 PV si controlas más objetivos que el rival.', 5, { from: 2, group: 'control' }),
      enemyHome(8),
    ],
  },
  Consecrate: {
    name: 'Consecrate',
    summary: 'Usar las bajas que causas para consagrar objetivos.',
    notes: [
      'Cada unidad tuya que destruye una unidad queda lista para consagrar. Al final de tu turno puede consagrar un objetivo (no casa) a su alcance poniendo un marcador de operación.',
    ],
    scoring: [
      r('Final de cualquier turno: 3 PV con 1-2 objetivos consagrados…', 3, { anyTurn: true, group: 'consagrados' }),
      r('…o 6 PV con 3 o más.', 6, { anyTurn: true, group: 'consagrados' }),
      holdOne,
      r('Desde R2, en tu fase de mando: 4 PV si controlas más objetivos que el rival.', 4, { from: 2 }),
      r('Fin de la batalla: 5 PV si la casa rival está consagrada.', 5, { from: 5 }),
    ],
  },
  "Destroyer's Wrath": {
    name: "Destroyer's Wrath",
    summary: 'Matar más de lo que pierdes y dominar objetivos.',
    scoring: [
      killAny(3),
      holdOne,
      r('Desde R2, en tu fase de mando: 6 PV si controlas más objetivos que el rival.', 6, { from: 2 }),
      r('Desde R2, final de tu turno: 4 PV si destruiste más unidades enemigas este turno de las que perdiste el anterior.', 4, { from: 2 }),
    ],
  },

  // ── Disruption ──
  'Death Trap': {
    name: 'Death Trap',
    summary: 'Poner trampas en la escenografía y castigar a quien entre.',
    scoring: [
      r('Final de cualquier turno: 2 PV por zona de escenografía trampeada este turno.', 2, { anyTurn: true, per: 'zona', max: 6 }),
      r('Además, +3 PV por cada una de esas zonas que sea un objetivo.', 3, { anyTurn: true, per: 'zona', max: 6 }),
      r('Final de cualquier turno: 3 PV si se destruyeron unidades enemigas que empezaron el turno en una zona trampeada.', 3, { anyTurn: true }),
      holdOne,
    ],
    action: {
      name: 'Booby Trap',
      text: 'En tu fase de disparo, unidades a alcance de un objetivo (no casa) o en una zona de escenografía fuera de tu despliegue que no esté trampeada, cada una en una zona distinta. Sin límite y se completa al instante: pon un marcador de operación en la zona.',
    },
  },
  'Delaying Action': {
    name: 'Delaying Action',
    summary: 'Desgastar al rival mientras aguantas centro y expansión.',
    scoring: [
      r('Final de cualquier turno: 2 PV por unidad enemiga destruida.', 2, { anyTurn: true, per: 'unidad', max: 8 }),
      holdOne,
      r('Desde R2, final de tu turno: 3 PV si controlas un objetivo central y uno de expansión.', 3, { from: 2 }),
    ],
  },
  Outmanoeuvre: {
    name: 'Outmanoeuvre',
    summary: 'Moverse más rápido que el rival y tomar su casa.',
    scoring: [
      r('Final de cualquier turno: 10 PV si controlas la casa rival.', 10, { anyTurn: true }),
      r('R1, final de tu turno: 4 PV por objetivo controlado que no sea tu casa.', 4, { to: 1, per: 'objetivo', max: 5 }),
      r('R2-3, en tu fase de mando: 5 PV por objetivo controlado que no sea tu casa.', 5, { from: 2, to: 3, per: 'objetivo', max: 5 }),
      r('Desde R4, final de tu turno: 6 PV por objetivo controlado que no sea tu casa.', 6, { from: 4, per: 'objetivo', max: 5 }),
    ],
  },
  'Smoke and Mirrors': {
    name: 'Smoke and Mirrors',
    summary: 'Marcar objetivos como señuelo, mejor en territorio rival.',
    scoring: [
      r('Final de cualquier turno: 2 PV por objetivo con señuelo.', 2, { anyTurn: true, per: 'objetivo', max: 12 }),
      r('Además, +2 PV por cada uno de ellos en territorio rival.', 2, { anyTurn: true, per: 'objetivo', max: 8 }),
      holdOne,
      r('Fin de la batalla: 10 PV si hay 4 o más objetivos con señuelo.', 10, { from: 5 }),
    ],
    action: {
      name: 'Decoy',
      text: 'En tu fase de disparo, unidades a alcance de objetivos (no casa) sin señuelo, cada una en uno distinto. Sin límite. Se completa al final de tu turno si controlas el objetivo: pon un marcador de operación.',
    },
  },
  'Locate and Deny': {
    name: 'Locate and Deny',
    summary: 'Descartar zonas con barridos hasta dejar un solo marcador y ocuparlo.',
    notes: ['Al inicio de la batalla pon un marcador de operación tuyo en 5 zonas de escenografía fuera de tu despliegue.'],
    scoring: [
      r('Final de cualquier turno: 4 PV si se destruyeron unidades enemigas que empezaron el turno a alcance de objetivos.', 4, { anyTurn: true }),
      r('Final de cualquier turno: 4 PV si solo queda un marcador tuyo, tienes unidades en su zona y no hay enemigos en ella.', 4, { anyTurn: true }),
      holdOne,
      r('Fin de la batalla: 5 PV si se cumple lo del marcador único.', 5, { from: 5 }),
    ],
    action: SENSOR_SWEEP,
  },

  // ── Reconnaissance ──
  'Reconnaissance Sweep': {
    name: 'Reconnaissance Sweep',
    summary: 'Repartirse por los cuartos del tablero.',
    scoring: [
      r('Final de cualquier turno: 3 PV con unidades totalmente en 3 cuartos distintos (no a 6" del centro)…', 3, { anyTurn: true, group: 'cuartos' }),
      r('…o 6 PV en los 4 cuartos.', 6, { anyTurn: true, group: 'cuartos' }),
      r('Final de cualquier turno: 1 PV por unidad enemiga destruida.', 1, { anyTurn: true, per: 'unidad', max: 8 }),
      r('Desde R2, en tu fase de mando: 3 PV si controlas algún objetivo que no sea tu casa.', 3, { from: 2 }),
    ],
  },
  Triangulation: {
    name: 'Triangulation',
    summary: 'Triangular objetivos con acciones desde la ronda 2.',
    scoring: [
      holdOne,
      r('Desde R2, final de tu turno: 3 PV con 1 objetivo triangulado…', 3, { from: 2, group: 'triangulados' }),
      r('…6 PV con 2…', 6, { from: 2, group: 'triangulados' }),
      r('…o 10 PV con 3 o más.', 10, { from: 2, group: 'triangulados' }),
      r('Fin de la batalla: 10 PV si controlas 4 o más objetivos.', 10, { from: 5 }),
    ],
    action: {
      name: 'Triangulate',
      text: 'Desde R2, en tu fase de disparo, una unidad a alcance de un objetivo (no casa), una vez por turno. Se completa al final de tu turno si controlas el objetivo: pon un marcador de operación.',
    },
  },
  'Surveil the Foe': {
    name: 'Surveil the Foe',
    summary: 'Vigilar unidades enemigas y limpiar sus marcadores.',
    notes: ['Siempre: si una unidad tuya acaba un movimiento a alcance de un objetivo con marcadores del rival, quítalos.'],
    scoring: [
      r('Final de cualquier turno: 4 PV si vigilaste unidades enemigas (salvo que todas estén en objetivos con marcadores).', 4, { anyTurn: true }),
      holdOne,
      r('Desde R2, en tu fase de mando: 4 PV si controlas más objetivos que el rival.', 4, { from: 2 }),
      r('Final de tu turno: 5 PV si no queda ningún marcador de operación del rival.', 5),
    ],
    action: {
      name: 'Surveil the Foe',
      text: 'En tu fase de disparo, cualquier unidad, sin límite y al instante: elige una unidad enemiga visible a 18" o menos que no esté vigilada. Queda vigilada hasta el final del turno.',
    },
  },
  'Gather Intel': {
    name: 'Gather Intel',
    summary: 'Extraer información de los objetivos y dejar marcadores.',
    scoring: [
      r('R1, final de tu turno: 6 PV si controlas algún objetivo central.', 6, { to: 1 }),
      holdOne,
      r('Desde R2, final de tu turno: 7 PV por cada unidad que completó Extract Intelligence.', 7, { from: 2, per: 'unidad', max: 3 }),
      r('Fin de la batalla: 5 PV con 3 o más marcadores tuyos en el tablero.', 5, { from: 5 }),
      r('Fin de la batalla: 5 PV si uno de tus marcadores está en la casa rival.', 5, { from: 5 }),
    ],
    action: {
      name: 'Extract Intelligence',
      text: 'Desde R2, en tu fase de disparo, unidades a alcance de objetivos (no casa) sin marcador tuyo, cada una en uno distinto. Se completa al final de tu turno si controlas el objetivo: pon un marcador de operación.',
    },
  },
  'Search and Scour': {
    name: 'Search and Scour',
    summary: 'Barrer la escenografía y mantener al rival fuera de tu territorio.',
    scoring: [
      r('Final de cualquier turno: 3 PV si controlas algún objetivo central.', 3, { anyTurn: true }),
      r('Final de cualquier turno: 2 PV si se destruyeron enemigos que empezaron el turno en escenografía.', 2, { anyTurn: true }),
      r('Desde R2, en tu fase de mando: 4 PV por objetivo controlado que no sea tu casa.', 4, { from: 2, per: 'objetivo', max: 5 }),
      r('Fin de la batalla: 5 PV si no hay unidades enemigas totalmente en tu territorio.', 5, { from: 5 }),
    ],
  },

  // ── Priority Assets ──
  'Secure Asset': {
    name: 'Secure Asset',
    summary: 'Asegurar el activo cada turno desde un objetivo.',
    scoring: [
      r('Final de cualquier turno: 4 PV si una unidad tuya aseguró el activo.', 4, { anyTurn: true }),
      r('Final de cualquier turno: 2 PV si se destruyeron enemigos que empezaron a alcance de un objetivo central.', 2, { anyTurn: true }),
      r('Desde R2, en tu fase de mando: 4 PV si controlas algún objetivo que no sea tu casa, o 3 o más objetivos.', 4, { from: 2 }),
    ],
    action: {
      name: 'Secure Asset',
      text: 'En tu fase de disparo, una unidad a alcance de un objetivo (no casa), una vez por turno. Se completa al final de tu turno si controlas el objetivo.',
    },
  },
  'Vital Link': {
    name: 'Vital Link',
    summary: 'Mantener el control de los objetivos centrales.',
    scoring: [
      r('Final de cualquier turno: 2 PV si controlas algún objetivo central.', 2, { anyTurn: true }),
      r('Además, +1 PV por cada marcador tuyo en esos objetivos.', 1, { anyTurn: true, per: 'marcador', max: 10 }),
      holdOne,
      r('Desde R2, en tu fase de mando: +4 PV si alguno de esos objetivos es central.', 4, { from: 2 }),
      enemyHome(10),
    ],
    action: {
      name: 'Maintain Control',
      text: 'En tu fase de disparo, una unidad a alcance de un objetivo central, una vez por turno. Se completa al final de tu turno si lo controlas: pon un marcador de operación.',
    },
  },
  'Extract Relic': {
    name: 'Extract Relic',
    summary: 'Barrer los marcadores del rival hasta dejar uno y ocuparlo.',
    scoring: [
      r('Final de cualquier turno: 4 PV si hiciste un Sensor Sweep este turno.', 4, { anyTurn: true }),
      r('Final de cualquier turno: 3 PV si se destruyeron enemigos que empezaron a alcance de objetivos.', 3, { anyTurn: true }),
      r('Final de cualquier turno: 4 PV si solo queda un marcador del rival, tienes unidades en su zona y no hay enemigos en ella.', 4, { anyTurn: true }),
      holdOne,
      r('Fin de la batalla: 5 PV si se cumple lo del marcador único.', 5, { from: 5 }),
    ],
    action: SENSOR_SWEEP,
  },
  'Vanguard Operation': {
    name: 'Vanguard Operation',
    summary: 'Operar en la escenografía del territorio rival.',
    scoring: [
      r('Final de cualquier turno: 4 PV si hiciste una operación de vanguardia.', 4, { anyTurn: true }),
      r('Final de cualquier turno: 2 PV si se destruyó alguna unidad enemiga.', 2, { anyTurn: true }),
      holdOne,
      enemyHome(10),
    ],
    action: {
      name: 'Vanguard Operation',
      text: 'En tu fase de disparo, una unidad dentro de una zona de escenografía en territorio rival, una vez por turno. Se completa al final de tu turno si no hay enemigos en esa zona.',
    },
  },
  Sabotage: {
    name: 'Sabotage',
    summary: 'Sabotear objetivos, mejor en territorio rival.',
    scoring: [
      r('Final de cualquier turno: 3 PV por unidad que saboteó.', 3, { anyTurn: true, per: 'unidad', max: 6 }),
      r('Además, +2 PV por cada una en un objetivo del territorio rival.', 2, { anyTurn: true, per: 'unidad', max: 6 }),
      holdOne,
    ],
    action: {
      name: 'Sabotage',
      text: 'En tu fase de disparo, unidades a alcance de objetivos (no casa), cada una en uno distinto, sin límite. Se completa al final de tu turno si controlas el objetivo.',
    },
  },
};

const ACTION_RULES =
  'Acciones: no pueden empezarlas unidades que avanzaron, se retiraron, están en combate o acobardadas (battle-shock). La unidad no puede disparar ni cargar ese turno.';

export const SECONDARY_CARDS: Record<string, MissionCard> = {
  Assassination: {
    name: 'Assassination',
    fixed: true,
    summary: 'Matar personajes enemigos.',
    scoring: [
      r('Fija: 3 PV por personaje enemigo destruido…', 3, { mode: 'fixed', per: 'personaje', max: 6 }),
      r('…o 4 PV si tenía 4 o más heridas.', 4, { mode: 'fixed', per: 'personaje', max: 6 }),
      r('Táctica: 5 PV si destruiste un personaje este turno o no quedan personajes enemigos.', 5, { mode: 'tactical' }),
    ],
  },
  'Bring It Down': {
    name: 'Bring It Down',
    fixed: true,
    summary: 'Destruir modelos enemigos de 10 o más heridas.',
    max: 5,
    scoring: [
      r('Fija: 4 PV por modelo destruido, máximo 5 PV por turno.', 4, { mode: 'fixed', per: 'modelo', max: 4 }),
      r('Táctica: 5 PV si destruiste uno.', 5, { mode: 'tactical' }),
    ],
    notes: ['Táctica: si el rival no tiene objetivos válidos, puedes cambiarla al robarla.'],
  },
  'A Grievous Blow': {
    name: 'A Grievous Blow',
    fixed: true,
    summary: 'Destruir unidades enemigas que empezaron con 13 o más modelos (contando personajes unidos).',
    max: 5,
    scoring: [
      r('Fija: 4 PV por unidad destruida, máximo 5 PV por turno.', 4, { mode: 'fixed', per: 'unidad', max: 4 }),
      r('Táctica: 5 PV si destruiste una.', 5, { mode: 'tactical' }),
    ],
    notes: ['Táctica: si el rival no tiene objetivos válidos, puedes cambiarla al robarla.'],
  },
  'Engage on All Fronts': {
    name: 'Engage on All Fronts',
    fixed: true,
    summary: 'Tener unidades en varios cuartos del tablero (no cuentan las que estén a 6" del centro).',
    scoring: [
      r('Fija: unidades totalmente en 3 cuartos: 2 PV…', 2, { mode: 'fixed', group: 'cuartos' }),
      r('…o en los 4 cuartos: 4 PV.', 4, { mode: 'fixed', group: 'cuartos' }),
      r('Táctica: unidades totalmente en 3 cuartos: 3 PV…', 3, { mode: 'tactical', group: 'cuartos' }),
      r('…o en los 4 cuartos: 5 PV.', 5, { mode: 'tactical', group: 'cuartos' }),
    ],
  },
  'No Prisoners': {
    name: 'No Prisoners',
    summary: 'Destruir unidades enemigas.',
    max: 5,
    scoring: [r('2 PV por unidad enemiga destruida este turno, máximo 5 PV.', 2, { per: 'unidad', max: 5 })],
  },
  'Overwhelming Force': {
    name: 'Overwhelming Force',
    summary: 'Echar al enemigo de los objetivos.',
    max: 5,
    scoring: [r('3 PV por unidad enemiga destruida que empezó el turno a alcance de un objetivo, máximo 5 PV.', 3, { per: 'unidad', max: 4 })],
  },
  "Secure No Man's Land": {
    name: "Secure No Man's Land",
    summary: 'Dominar la tierra de nadie.',
    scoring: [r('Final de tu turno: 5 PV si controlas 2 o más objetivos en tierra de nadie.', 5)],
  },
  'Forward Position': {
    name: 'Forward Position',
    summary: 'Tomar objetivos avanzados del rival.',
    scoring: [r('Final de tu turno: 5 PV si controlas la casa rival y/o sus objetivos de expansión.', 5)],
    notes: ['Si la robas en la R1 puedes barajarla y robar otra.'],
  },
  'Defend Stronghold': {
    name: 'Defend Stronghold',
    summary: 'Defender tu casa y tu zona de despliegue.',
    scoring: [
      r('Desde R2, final del turno rival: 3 PV si controlas tu casa.', 3, { from: 2 }),
      r('Además, +2 PV si no hay unidades enemigas en tu zona de despliegue.', 2, { from: 2 }),
    ],
    notes: ['Si la robas en la R1 puedes barajarla y robar otra.'],
  },
  'Centre Ground': {
    name: 'Centre Ground',
    summary: 'Ocupar el centro del tablero.',
    scoring: [
      r('Unidad tuya a 3" del centro y sin enemigos a 3": 3 PV…', 3, { group: 'centro' }),
      r('…o sin enemigos a 6": 5 PV.', 5, { group: 'centro' }),
    ],
  },
  'Display of Might': {
    name: 'Display of Might',
    summary: 'Tener más unidades que el rival en tierra de nadie.',
    scoring: [
      r('Más unidades totalmente en tierra de nadie al final de tu turno: 2 PV…', 2, { group: 'nml' }),
      r('…o al final del turno rival: 5 PV.', 5, { group: 'nml' }),
    ],
  },
  'Behind Enemy Lines': {
    name: 'Behind Enemy Lines',
    summary: 'Infiltrarse en la zona de despliegue rival.',
    max: 5,
    scoring: [r('Final de tu turno: 3 PV por unidad totalmente en la zona de despliegue rival, máximo 5 PV.', 3, { per: 'unidad', max: 4 })],
    notes: ['Si la robas en la R1 puedes barajarla y robar otra.'],
  },
  Outflank: {
    name: 'Outflank',
    summary: 'Flanquear por los bordes del tablero.',
    scoring: [
      r('Una unidad a 6" de un borde y fuera de tu territorio: 3 PV…', 3, { group: 'flanco' }),
      r('…o unidades junto a bordes opuestos, al menos una fuera de tu territorio: 5 PV.', 5, { group: 'flanco' }),
    ],
  },
  'A Tempting Target': {
    name: 'A Tempting Target',
    summary: 'Tomar el objetivo que elige el rival.',
    scoring: [r('Final de tu turno: 5 PV si controlas el objetivo elegido.', 5)],
    notes: ['Al robarla, el rival elige un objetivo de tierra de nadie que no sea casa.'],
  },
  'Burden of Trust': {
    name: 'Burden of Trust',
    summary: 'Asignar guardias a objetivos y que aguanten.',
    max: 5,
    scoring: [r('Final del turno rival: 2 PV por objetivo vigilado que sigues controlando con su unidad a alcance, máximo 5 PV.', 2, { per: 'objetivo', max: 5 })],
  },
  Beacon: {
    name: 'Beacon',
    summary: 'Llevar una unidad elegida lejos de tu despliegue.',
    scoring: [
      r('Final del turno rival: 3 PV si la unidad está fuera de tu zona de despliegue…', 3, { group: 'baliza' }),
      r('…o 5 PV si está fuera de tu territorio.', 5, { group: 'baliza' }),
    ],
    notes: ['Al robarla, elige una de tus unidades.', 'Si esa unidad muere, puedes descartar la carta por 1 PM.'],
  },
  Plunder: {
    name: 'Plunder',
    summary: 'Saquear escenografía fuera de tu territorio.',
    scoring: [r('5 PV al final del turno en que saqueas.', 5)],
    action: {
      name: 'Plunder',
      text: 'En tu fase de disparo, una unidad dentro de una zona de escenografía fuera de tu territorio, una vez por turno.',
    },
    notes: ['Puedes cambiarla si ya tienes Cleanse activa.', ACTION_RULES],
  },
  Cleanse: {
    name: 'Cleanse',
    summary: 'Purificar objetivos que no sean tu casa.',
    scoring: [
      r('1 objetivo purificado: 2 PV…', 2, { group: 'purificados' }),
      r('…o 2 o más: 5 PV.', 5, { group: 'purificados' }),
    ],
    action: {
      name: 'Cleanse',
      text: 'En tu fase de disparo, unidades en objetivos (no casa). Se completa al final del turno si sigues controlándolos.',
    },
    notes: ['Puedes cambiarla si ya tienes Plunder activa.', ACTION_RULES],
  },
};

export function primaryCard(name: string | null | undefined): MissionCard | undefined {
  return name ? PRIMARY_CARDS[name] : undefined;
}

export function secondaryCard(name: string | null | undefined): MissionCard | undefined {
  return name ? SECONDARY_CARDS[name] : undefined;
}

/** Condiciones de la carta que aplican en esta ronda (y modo de secundaria), con su índice. */
export function rulesFor(
  card: MissionCard,
  round: number,
  mode?: 'fixed' | 'tactical',
): { index: number; rule: ScoringRule }[] {
  return card.scoring
    .map((rule, index) => ({ index, rule }))
    .filter(({ rule }) => (rule.from ?? 1) <= round && round <= (rule.to ?? 5) && (!rule.mode || !mode || rule.mode === mode));
}

/** Cuántas veces/unidades puede marcarse una condición en un turno. */
export function ruleMax(rule: ScoringRule): number {
  return rule.max ?? 1;
}

export function isEndOfBattle(rule: ScoringRule): boolean {
  return rule.text.startsWith('Fin de la batalla');
}

/**
 * Claves en las que se guarda lo marcado: "3" = tu turno (o la única vez),
 * "3b" = turno del rival, solo para las condiciones de "final de cualquier turno".
 */
export function keysFor(index: number, rule: ScoringRule): string[] {
  return rule.anyTurn ? [`${index}`, `${index}b`] : [`${index}`];
}

/** Máximo que se puede marcar en una clave dado lo ya marcado en las alternativas de su grupo, en ese mismo turno. */
export function allowedMax(card: MissionCard, key: string, detail: RuleDetail): number {
  const index = parseInt(key, 10);
  const suffix = key.endsWith('b') ? 'b' : '';
  const rule = card.scoring[index];
  if (!rule.group) return ruleMax(rule);
  const others = card.scoring.reduce(
    (sum, x, i) => (i !== index && x.group === rule.group ? sum + (detail[`${i}${suffix}`] ?? 0) : sum),
    0,
  );
  return Math.min(ruleMax(rule), Math.max(0, 1 - others));
}

/** PV que suman las condiciones marcadas en una ronda (respetando máximos de la carta). */
export function vpFromDetail(
  card: MissionCard,
  detail: RuleDetail | null | undefined,
  round: number,
  mode?: 'fixed' | 'tactical',
): number {
  if (!detail) return 0;
  let total = 0;
  for (const { index, rule } of rulesFor(card, round, mode)) {
    for (const key of keysFor(index, rule)) {
      total += Math.max(0, Math.min(detail[key] ?? 0, ruleMax(rule))) * rule.vp;
    }
  }
  return card.max !== undefined ? Math.min(total, card.max) : total;
}

// Fichas de misión para consultar durante la partida.
// Son resúmenes propios en español, NO el texto literal de las cartas (Chapter Approved 2026-27).
// Ante cualquier duda manda la carta oficial.
//
// Abreviaturas: R = ronda de batalla, PV = puntos de victoria,
// "fase de mando" = al final de tu fase de mando, "casa" = objetivo de casa (home objective).

export interface MissionAction {
  name: string;
  text: string;
}

export interface MissionCard {
  name: string;
  /** Qué hay que hacer, en una frase. */
  summary: string;
  /** Cómo se puntúa, un punto por condición. */
  scoring: string[];
  action?: MissionAction;
  /** Reglas al robar la carta o restricciones (solo secundarias). */
  notes?: string[];
  /** Solo secundarias: se puede jugar como fija. */
  fixed?: boolean;
}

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
      'R1-2, final de tu turno: 2 PV si controlas más objetivos que el rival.',
      'Desde R2, fase de mando (final de turno en R5): 3 PV por objetivo controlado.',
      'Si además controlas tu casa: +2 PV por cada objetivo que no sea tu casa.',
    ],
  },
  'Immovable Object': {
    name: 'Immovable Object',
    summary: 'Aguantar el centro y los objetivos fuera de casa.',
    scoring: [
      'Final de cualquier turno: 3 PV si controlas un objetivo central.',
      'R2-4, fase de mando: 5 PV por objetivo controlado que no sea tu casa.',
      'R5, final de tu turno: 5 PV por objetivo controlado que no sea tu casa.',
    ],
  },
  'Determined Acquisition': {
    name: 'Determined Acquisition',
    summary: 'Conquistar objetivos nuevos, sobre todo en territorio enemigo.',
    scoring: [
      'Final de cualquier turno: 2 PV por objetivo (no casa) que controlas y no controlabas al empezar el turno.',
      'Desde R2, fase de mando (final de turno en R5): 3 PV por objetivo controlado, +3 PV por cada uno en territorio rival.',
    ],
  },
  'Purge and Secure': {
    name: 'Purge and Secure',
    summary: 'Destruir enemigos cerca de objetivos y asegurar objetivos.',
    scoring: [
      'Final de cualquier turno: 3 PV si destruiste una unidad enemiga con una unidad a alcance de un objetivo, o una que empezó el turno a alcance de uno.',
      'Desde R2, fase de mando: 4 PV por objetivo controlado que no sea tu casa.',
      'Final de tu turno: 3 PV si controlas un objetivo (no casa) que no controlabas al empezar.',
    ],
  },
  'Inescapable Dominion': {
    name: 'Inescapable Dominion',
    summary: 'Dominar varios objetivos y acabar en la casa rival.',
    scoring: [
      'Final de cualquier turno: 4 PV si controlas 3 o más objetivos.',
      'Desde R2, fase de mando: 5 PV si controlas 2 o más objetivos, o 4 PV si controlas más que el rival.',
      'Fin de la batalla: 5 PV si controlas la casa rival.',
    ],
  },

  // ── Purge the Foe ──
  'Unstoppable Force': {
    name: 'Unstoppable Force',
    summary: 'Matar cada turno y ganar terreno.',
    scoring: [
      'Final de cualquier turno: 3 PV si se destruyó alguna unidad enemiga.',
      'Desde R2, fase de mando: 4 PV por objetivo controlado que no sea tu casa.',
      'Final de tu turno: 3 PV si controlas un objetivo (no casa) que no controlabas al empezar.',
      'Fin de la batalla: 5 PV si controlas algún objetivo central.',
    ],
  },
  Meatgrinder: {
    name: 'Meatgrinder',
    summary: 'Ganar la guerra de desgaste.',
    scoring: [
      'Final de cualquier turno: 3 PV si se destruyó alguna unidad enemiga.',
      'Desde R2, fase de mando: 4 PV si controlas algún objetivo que no sea tu casa.',
      'Desde R2, final de tu turno: 5 PV si destruiste más unidades enemigas este turno de las que perdiste el turno anterior.',
      'Fin de la batalla: 5 PV si controlas la casa rival.',
    ],
  },
  Punishment: {
    name: 'Punishment',
    summary: 'Condenar unidades enemigas y acabar con ellas.',
    scoring: [
      'Inicio de tu turno: elige 1-3 unidades enemigas a alcance de objetivos o que mataron unidades tuyas el turno anterior (si no hay, elige 1 cualquiera). Quedan condenadas hasta tu siguiente turno.',
      'Final de cualquier turno: 5 PV si una unidad condenada salió del tablero.',
      'Desde R2, fase de mando: 4 PV si controlas algún objetivo (no casa), o 5 PV si controlas más que el rival.',
      'Fin de la batalla: 8 PV si controlas la casa rival.',
    ],
  },
  Consecrate: {
    name: 'Consecrate',
    summary: 'Usar las bajas que causas para consagrar objetivos.',
    scoring: [
      'Cada unidad tuya que destruye una unidad queda lista para consagrar. Al final de tu turno, puede consagrar un objetivo (no casa) a su alcance poniendo un marcador de operación.',
      'Final de cualquier turno: 3 PV con 1-2 objetivos consagrados, 6 PV con 3 o más.',
      'Desde R2, fase de mando: 4 PV si controlas algún objetivo (no casa) y otros 4 PV si controlas más que el rival.',
      'Fin de la batalla: 5 PV si la casa rival está consagrada.',
    ],
  },
  "Destroyer's Wrath": {
    name: "Destroyer's Wrath",
    summary: 'Matar más de lo que pierdes y dominar objetivos.',
    scoring: [
      'Final de cualquier turno: 3 PV si se destruyó alguna unidad enemiga.',
      'Desde R2, fase de mando: 4 PV si controlas algún objetivo (no casa) y 6 PV si controlas más que el rival.',
      'Desde R2, final de tu turno: 4 PV si destruiste más unidades enemigas este turno de las que perdiste el anterior.',
    ],
  },

  // ── Disruption ──
  'Death Trap': {
    name: 'Death Trap',
    summary: 'Poner trampas en la escenografía y castigar a quien entre.',
    scoring: [
      'Final de cualquier turno: 2 PV por zona de escenografía trampeada este turno, +3 PV por cada una que sea objetivo.',
      'Final de cualquier turno: 3 PV si se destruyeron unidades enemigas que empezaron el turno en una zona trampeada.',
      'Desde R2, fase de mando: 4 PV si controlas algún objetivo que no sea tu casa.',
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
      'Final de cualquier turno: 2 PV por unidad enemiga destruida.',
      'Desde R2, fase de mando: 4 PV si controlas algún objetivo que no sea tu casa.',
      'Desde R2, final de tu turno: 3 PV si controlas un objetivo central y uno de expansión.',
    ],
  },
  Outmanoeuvre: {
    name: 'Outmanoeuvre',
    summary: 'Moverse más rápido que el rival y tomar su casa.',
    scoring: [
      'Final de cualquier turno: 10 PV si controlas la casa rival.',
      'R1, final de tu turno: 4 PV por objetivo controlado (no casa).',
      'R2-3, fase de mando: 5 PV por objetivo controlado (no casa).',
      'Desde R4, final de tu turno: 6 PV por objetivo controlado (no casa).',
    ],
  },
  'Smoke and Mirrors': {
    name: 'Smoke and Mirrors',
    summary: 'Marcar objetivos como señuelo, mejor en territorio rival.',
    scoring: [
      'Final de cualquier turno: 2 PV por objetivo con señuelo, +2 PV por cada uno en territorio rival.',
      'Desde R2, fase de mando: 4 PV si controlas algún objetivo que no sea tu casa.',
      'Fin de la batalla: 10 PV si hay 4 o más objetivos con señuelo.',
    ],
    action: {
      name: 'Decoy',
      text: 'En tu fase de disparo, unidades a alcance de objetivos (no casa) sin señuelo, cada una en uno distinto. Sin límite. Se completa al final de tu turno si controlas el objetivo: pon un marcador de operación.',
    },
  },
  'Locate and Deny': {
    name: 'Locate and Deny',
    summary: 'Descartar zonas con barridos hasta dejar un solo marcador y ocuparlo.',
    scoring: [
      'Inicio de la batalla: pon un marcador de operación tuyo en 5 zonas de escenografía fuera de tu despliegue.',
      'Final de cualquier turno: 4 PV si se destruyeron unidades enemigas que empezaron el turno a alcance de objetivos.',
      'Final de cualquier turno: 4 PV si solo queda un marcador tuyo, tienes unidades en su zona y no hay enemigos en ella.',
      'Desde R2, fase de mando: 4 PV si controlas algún objetivo que no sea tu casa.',
      'Fin de la batalla: 5 PV si se cumple lo del marcador único.',
    ],
    action: SENSOR_SWEEP,
  },

  // ── Reconnaissance ──
  'Reconnaissance Sweep': {
    name: 'Reconnaissance Sweep',
    summary: 'Repartirse por los cuartos del tablero.',
    scoring: [
      'Final de cualquier turno: 3 PV con unidades totalmente en 3 cuartos distintos, 6 PV en los 4 (no cuentan las que estén a 6" del centro).',
      'Final de cualquier turno: 1 PV por unidad enemiga destruida.',
      'Desde R2, fase de mando: 3 PV si controlas algún objetivo que no sea tu casa.',
    ],
  },
  Triangulation: {
    name: 'Triangulation',
    summary: 'Triangular objetivos con acciones desde la ronda 2.',
    scoring: [
      'Desde R2, fase de mando: 4 PV si controlas algún objetivo que no sea tu casa.',
      'Desde R2, final de tu turno: 3 PV con 1 objetivo triangulado, 6 PV con 2, 10 PV con 3 o más.',
      'Fin de la batalla: 10 PV si controlas 4 o más objetivos.',
    ],
    action: {
      name: 'Triangulate',
      text: 'Desde R2, en tu fase de disparo, una unidad a alcance de un objetivo (no casa), una vez por turno. Se completa al final de tu turno si controlas el objetivo: pon un marcador de operación.',
    },
  },
  'Surveil the Foe': {
    name: 'Surveil the Foe',
    summary: 'Vigilar unidades enemigas y limpiar sus marcadores.',
    scoring: [
      'Siempre: si una unidad tuya acaba un movimiento a alcance de un objetivo con marcadores del rival, quítalos.',
      'Final de cualquier turno: 4 PV si vigilaste unidades enemigas (salvo que todas estén en objetivos con marcadores).',
      'Desde R2, fase de mando: 4 PV si controlas algún objetivo (no casa) y otros 4 PV si controlas más que el rival.',
      'Final de tu turno: 5 PV si no queda ningún marcador de operación del rival.',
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
      'R1, final de tu turno: 6 PV si controlas algún objetivo central.',
      'Desde R2, fase de mando: 4 PV si controlas algún objetivo que no sea tu casa.',
      'Desde R2, final de tu turno: 7 PV por cada unidad que completó Extract Intelligence.',
      'Fin de la batalla: 5 PV con 3 o más marcadores tuyos en el tablero y 5 PV más si uno está en la casa rival.',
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
      'Final de cualquier turno: 3 PV si controlas algún objetivo central, y 2 PV si se destruyeron enemigos que empezaron el turno en escenografía.',
      'Desde R2, fase de mando: 4 PV por objetivo controlado que no sea tu casa.',
      'Fin de la batalla: 5 PV si no hay unidades enemigas totalmente en tu territorio.',
    ],
  },

  // ── Priority Assets ──
  'Secure Asset': {
    name: 'Secure Asset',
    summary: 'Asegurar el activo cada turno desde un objetivo.',
    scoring: [
      'Final de cualquier turno: 4 PV si una unidad tuya aseguró el activo, y 2 PV si se destruyeron enemigos que empezaron a alcance de un objetivo central.',
      'Desde R2, fase de mando: 4 PV si controlas algún objetivo (no casa), o 4 PV si controlas 3 o más.',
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
      'Final de cualquier turno: 2 PV si controlas algún objetivo central, +1 PV por cada marcador tuyo en ellos.',
      'Desde R2, fase de mando: 4 PV si controlas algún objetivo (no casa), +4 PV si alguno es central.',
      'Fin de la batalla: 10 PV si controlas la casa rival.',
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
      'Final de cualquier turno: 4 PV si hiciste un Sensor Sweep este turno.',
      'Final de cualquier turno: 3 PV si se destruyeron enemigos que empezaron a alcance de objetivos.',
      'Final de cualquier turno: 4 PV si solo queda un marcador del rival, tienes unidades en su zona y no hay enemigos en ella.',
      'Desde R2, fase de mando: 4 PV si controlas algún objetivo que no sea tu casa.',
      'Fin de la batalla: 5 PV si se cumple lo del marcador único.',
    ],
    action: SENSOR_SWEEP,
  },
  'Vanguard Operation': {
    name: 'Vanguard Operation',
    summary: 'Operar en la escenografía del territorio rival.',
    scoring: [
      'Final de cualquier turno: 4 PV si hiciste una operación de vanguardia, y 2 PV si se destruyó alguna unidad enemiga.',
      'Desde R2, fase de mando: 4 PV si controlas algún objetivo que no sea tu casa.',
      'Fin de la batalla: 10 PV si controlas la casa rival.',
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
      'Final de cualquier turno: 3 PV por unidad que saboteó, +2 PV por cada una en un objetivo del territorio rival.',
      'Desde R2, fase de mando: 4 PV si controlas algún objetivo que no sea tu casa.',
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
      'Fija: 3 PV por personaje enemigo destruido (4 PV si tenía 4+ heridas).',
      'Táctica: 5 PV si destruiste un personaje este turno o no quedan personajes enemigos.',
    ],
  },
  'Bring It Down': {
    name: 'Bring It Down',
    fixed: true,
    summary: 'Destruir modelos enemigos de 10+ heridas.',
    scoring: ['Fija: 4 PV por modelo, máximo 5 PV por turno.', 'Táctica: 5 PV.'],
    notes: ['Táctica: si el rival no tiene objetivos válidos, puedes cambiarla al robarla.'],
  },
  'A Grievous Blow': {
    name: 'A Grievous Blow',
    fixed: true,
    summary: 'Destruir unidades enemigas que empezaron con 13+ modelos (contando personajes unidos).',
    scoring: ['Fija: 4 PV por unidad, máximo 5 PV por turno.', 'Táctica: 5 PV.'],
    notes: ['Táctica: si el rival no tiene objetivos válidos, puedes cambiarla al robarla.'],
  },
  'Engage on All Fronts': {
    name: 'Engage on All Fronts',
    fixed: true,
    summary: 'Tener unidades en varios cuartos del tablero.',
    scoring: [
      'Unidades totalmente en 3 cuartos: 2 PV (fija) o 3 PV (táctica).',
      'En los 4 cuartos: 4 PV (fija) o 5 PV (táctica).',
      'No cuentan las unidades a 6" del centro.',
    ],
  },
  'No Prisoners': {
    name: 'No Prisoners',
    summary: 'Destruir unidades enemigas.',
    scoring: ['2 PV por unidad enemiga destruida este turno, máximo 5 PV.'],
  },
  'Overwhelming Force': {
    name: 'Overwhelming Force',
    summary: 'Echar al enemigo de los objetivos.',
    scoring: ['3 PV por unidad enemiga destruida que empezó el turno a alcance de un objetivo, máximo 5 PV.'],
  },
  "Secure No Man's Land": {
    name: "Secure No Man's Land",
    summary: 'Dominar la tierra de nadie.',
    scoring: ['Final de tu turno: 5 PV si controlas 2 o más objetivos en tierra de nadie.'],
  },
  'Forward Position': {
    name: 'Forward Position',
    summary: 'Tomar objetivos avanzados del rival.',
    scoring: ['Final de tu turno: 5 PV si controlas la casa rival y/o sus objetivos de expansión.'],
    notes: ['Si la robas en la R1 puedes barajarla y robar otra.'],
  },
  'Defend Stronghold': {
    name: 'Defend Stronghold',
    summary: 'Defender tu casa y tu zona de despliegue.',
    scoring: [
      'Desde R2, final del turno rival: 3 PV si controlas tu casa.',
      '+2 PV si no hay unidades enemigas en tu zona de despliegue.',
    ],
    notes: ['Si la robas en la R1 puedes barajarla y robar otra.'],
  },
  'Centre Ground': {
    name: 'Centre Ground',
    summary: 'Ocupar el centro del tablero.',
    scoring: [
      'Unidad tuya a 3" del centro: 3 PV si no hay enemigos a 3".',
      '5 PV si no hay enemigos a 6".',
    ],
  },
  'Display of Might': {
    name: 'Display of Might',
    summary: 'Tener más unidades que el rival en tierra de nadie.',
    scoring: [
      'Más unidades totalmente en tierra de nadie: 2 PV al final de tu turno.',
      'O 5 PV al final del turno rival.',
    ],
  },
  'Behind Enemy Lines': {
    name: 'Behind Enemy Lines',
    summary: 'Infiltrarse en la zona de despliegue rival.',
    scoring: ['Final de tu turno: 3 PV por unidad totalmente en la zona de despliegue rival, máximo 5 PV.'],
    notes: ['Si la robas en la R1 puedes barajarla y robar otra.'],
  },
  Outflank: {
    name: 'Outflank',
    summary: 'Flanquear por los bordes del tablero.',
    scoring: [
      '3 PV con una unidad a 6" de un borde y fuera de tu territorio.',
      '5 PV con unidades junto a bordes opuestos, al menos una fuera de tu territorio.',
    ],
  },
  'A Tempting Target': {
    name: 'A Tempting Target',
    summary: 'Tomar el objetivo que elige el rival.',
    scoring: ['Final de tu turno: 5 PV si controlas el objetivo elegido.'],
    notes: ['Al robarla, el rival elige un objetivo de tierra de nadie que no sea casa.'],
  },
  'Burden of Trust': {
    name: 'Burden of Trust',
    summary: 'Asignar guardias a objetivos y que aguanten.',
    scoring: ['Final del turno rival: 2 PV por objetivo vigilado que sigues controlando con su unidad a alcance, máximo 5 PV.'],
  },
  Beacon: {
    name: 'Beacon',
    summary: 'Llevar una unidad elegida lejos de tu despliegue.',
    scoring: [
      'Final del turno rival: 3 PV si la unidad está fuera de tu zona de despliegue.',
      '5 PV si está fuera de tu territorio.',
    ],
    notes: ['Al robarla, elige una de tus unidades.', 'Si esa unidad muere, puedes descartar la carta por 1 PM.'],
  },
  Plunder: {
    name: 'Plunder',
    summary: 'Saquear escenografía fuera de tu territorio.',
    scoring: ['5 PV al final del turno en que saqueas.'],
    action: {
      name: 'Plunder',
      text: 'En tu fase de disparo, una unidad dentro de una zona de escenografía fuera de tu territorio, una vez por turno.',
    },
    notes: ['Puedes cambiarla si ya tienes Cleanse activa.', ACTION_RULES],
  },
  Cleanse: {
    name: 'Cleanse',
    summary: 'Purificar objetivos que no sean tu casa.',
    scoring: ['2 PV por un objetivo purificado, 5 PV por 2 o más.'],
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

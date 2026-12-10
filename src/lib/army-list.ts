// Lectura de listas exportadas desde la app oficial de Warhammer 40,000 (texto "Compartir / Exportar").
// No hace falta un formato exacto: se busca el nombre y los puntos en la cabecera, la facción
// por nombre y los destacamentos entre los de esa facción.
import { detachmentsFor, FACTIONS, type Faction } from '../data/factions.ts';

export interface ParsedList {
  name: string;
  points: number | null;
  faction: string | null;
  detachments: string[];
}

const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’`]/g, "'")
    .toLowerCase()
    .trim();

const POINTS_RE = /\(\s*([\d.,]+)\s*(?:points|pts|puntos)\s*\)/i;

function toNumber(s: string): number | null {
  const n = Number(s.replace(/[.,]/g, ''));
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function parseArmyList(text: string): ParsedList {
  const lines = text.split(/\r?\n/).map((l) => l.replace(/^[\s•\-*+]+/, '').trim()).filter(Boolean);
  const first = lines[0] ?? '';
  const headerPts = first.match(POINTS_RE);
  const name = first.replace(POINTS_RE, '').trim() || 'Mi lista';

  // Tamaño de batalla ("Strike Force (2,000 Points)") o, si no, los puntos de la cabecera.
  let points: number | null = null;
  for (const l of lines.slice(0, 12)) {
    if (/^(incursion|strike force|onslaught|combat patrol)\b/i.test(l)) {
      const m = l.match(POINTS_RE);
      if (m) points = toNumber(m[1]);
    }
  }
  if (points === null && headerPts) points = toNumber(headerPts[1]);

  // Facción: la línea de la cabecera que coincide con un nombre. Gana la más específica
  // (p. ej. "Space Marines" + "Blood Angels" → Blood Angels).
  const head = lines.slice(0, 15).map(norm);
  let faction: Faction | undefined;
  for (const f of FACTIONS) {
    if (head.includes(norm(f.name)) && (!faction || f.inherits === faction.id)) faction = f;
  }

  const detachments: string[] = [];
  if (faction) {
    const known = detachmentsFor(faction.id);
    for (const l of lines.slice(0, 25)) {
      const clean = norm(l.replace(POINTS_RE, ''));
      const det = known.find((d) => norm(d.name) === clean);
      if (det && !detachments.includes(det.name)) detachments.push(det.name);
    }
  }

  return { name, points, faction: faction?.id ?? null, detachments };
}

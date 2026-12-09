// Límites de puntuación del mazo Chapter Approved 2026-27 (11ª edición).
export const CAPS = {
  primaryPerRound: 15,
  primaryTotal: 45,
  secondaryPerRound: 15,
  secondaryTotal: 45,
  fixedCardTotal: 20,
  battleReady: 10,
  max: 100,
} as const;

export type SecondaryMode = 'fixed' | 'tactical';

export interface RoundInput {
  round: number;
  primary: number;
}

export interface SecondaryInput {
  round: number;
  card: string;
  vp: number;
}

export interface ScoreInput {
  rounds: RoundInput[];
  secondaries: SecondaryInput[];
  secondaryMode: SecondaryMode | null;
  battleReady: boolean;
}

export interface RoundBreakdown {
  round: number;
  primary: number;
  secondary: number;
}

export interface ScoreBreakdown {
  rounds: RoundBreakdown[];
  primary: number;
  secondary: number;
  battleReady: number;
  total: number;
}

const clamp = (v: number, max: number) => Math.max(0, Math.min(v, max));

/**
 * Aplica los límites en el orden en que se puntúa durante la partida:
 * primero por ronda, después el acumulado total, y en modo fijo el límite por carta.
 */
export function computeScore(input: ScoreInput): ScoreBreakdown {
  const roundNumbers = new Set<number>();
  input.rounds.forEach((r) => roundNumbers.add(r.round));
  input.secondaries.forEach((s) => roundNumbers.add(s.round));
  const ordered = [...roundNumbers].sort((a, b) => a - b);

  let primaryAcc = 0;
  let secondaryAcc = 0;
  const perCard = new Map<string, number>();
  const rounds: RoundBreakdown[] = [];

  for (const round of ordered) {
    const rawPrimary = input.rounds
      .filter((r) => r.round === round)
      .reduce((sum, r) => sum + r.primary, 0);
    const primary = clamp(
      clamp(rawPrimary, CAPS.primaryPerRound),
      CAPS.primaryTotal - primaryAcc,
    );
    primaryAcc += primary;

    let roundSecondary = 0;
    for (const s of input.secondaries.filter((x) => x.round === round)) {
      let vp = Math.max(0, s.vp);
      if (input.secondaryMode === 'fixed') {
        const used = perCard.get(s.card) ?? 0;
        vp = clamp(vp, CAPS.fixedCardTotal - used);
        perCard.set(s.card, used + vp);
      }
      roundSecondary += vp;
    }
    const secondary = clamp(
      clamp(roundSecondary, CAPS.secondaryPerRound),
      CAPS.secondaryTotal - secondaryAcc,
    );
    secondaryAcc += secondary;

    rounds.push({ round, primary, secondary });
  }

  const battleReady = input.battleReady ? CAPS.battleReady : 0;
  return {
    rounds,
    primary: primaryAcc,
    secondary: secondaryAcc,
    battleReady,
    total: Math.min(primaryAcc + secondaryAcc + battleReady, CAPS.max),
  };
}

export type MatchResult = 'win' | 'loss' | 'draw';

export function resultFor(mine: number, theirs: number): MatchResult {
  if (mine > theirs) return 'win';
  if (mine < theirs) return 'loss';
  return 'draw';
}

export type PlayerRole = 'KEEPER' | 'DEFENDER' | 'MIDFIELDER' | 'WINGER' | 'STRIKER';

export interface IndividualPlayerAttributes {
  pace: number;
  endurance: number;
  passing: number;
  tackling: number;
  finishing: number;
}

const ROLE_PROFILE: Record<PlayerRole, IndividualPlayerAttributes> = {
  KEEPER: { pace: 0.92, endurance: 0.96, passing: 0.88, tackling: 0.78, finishing: 0.48 },
  DEFENDER: { pace: 0.96, endurance: 1.12, passing: 0.86, tackling: 1.18, finishing: 0.62 },
  MIDFIELDER: { pace: 1.02, endurance: 1.18, passing: 1.18, tackling: 0.94, finishing: 0.86 },
  WINGER: { pace: 1.16, endurance: 1.04, passing: 0.98, tackling: 0.82, finishing: 0.94 },
  STRIKER: { pace: 1.08, endurance: 0.98, passing: 0.90, tackling: 0.86, finishing: 1.18 },
};

const ATTRIBUTE_KEYS: (keyof IndividualPlayerAttributes)[] = [
  'pace', 'endurance', 'passing', 'tackling', 'finishing',
];

function stableHash(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Builds repeatable player-specific strengths around the role profile.
 * The same player always receives the same attributes across matches/devices.
 */
export function getIndividualPlayerAttributes(
  role: PlayerRole,
  playerName: string,
  rating = 70,
): IndividualPlayerAttributes {
  const profile = ROLE_PROFILE[role];
  const safeName = playerName.trim().toLocaleLowerCase('id-ID') || role;
  const safeRating = Number.isFinite(rating) ? Math.max(40, Math.min(99, rating)) : 70;
  const ratingScale = Math.max(0.82, Math.min(1.22, safeRating / 70));
  const result = {} as IndividualPlayerAttributes;

  for (const key of ATTRIBUTE_KEYS) {
    const variationHash = stableHash(`${safeName}:${key}`);
    // Individual variation is deliberately subtle (about +/- 7%) so role identity remains clear.
    const variation = 0.93 + ((variationHash % 1401) / 10000);
    result[key] = Math.round(profile[key] * variation * ratingScale * 100) / 100;
  }
  return result;
}

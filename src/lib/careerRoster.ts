export interface CareerRosterMember {
  id: string;
  name: string;
  role: string;
  rating: number;
  appearances: number;
}

const DEFAULT_ROSTER: CareerRosterMember[] = [
  { id: 'gk', name: 'Rizky', role: 'Kiper', rating: 70, appearances: 0 },
  { id: 'def', name: 'Bima', role: 'Bek', rating: 70, appearances: 0 },
  { id: 'def2', name: 'Rendi', role: 'Bek', rating: 70, appearances: 0 },
  { id: 'mid', name: 'Doni', role: 'Gelandang', rating: 70, appearances: 0 },
  { id: 'wing', name: 'Fajar', role: 'Sayap', rating: 70, appearances: 0 },
  { id: 'str', name: 'Agus', role: 'Penyerang', rating: 70, appearances: 0 },
];

export function createDefaultCareerRoster(): CareerRosterMember[] {
  return DEFAULT_ROSTER.map((player) => ({ ...player }));
}

/**
 * Upgrade saved career squads from the old five-player format to the current
 * six-player match format without resetting names, ratings, or appearances.
 */
export function normalizeCareerRoster(value: unknown): CareerRosterMember[] {
  const roster: CareerRosterMember[] = [];
  const seenIds = new Set<string>();

  if (Array.isArray(value)) {
    for (const item of value) {
      if (
        !item ||
        typeof item !== 'object' ||
        typeof item.id !== 'string' ||
        typeof item.name !== 'string' ||
        typeof item.role !== 'string' ||
        typeof item.rating !== 'number' ||
        !Number.isFinite(item.rating) ||
        typeof item.appearances !== 'number' ||
        !Number.isFinite(item.appearances) ||
        seenIds.has(item.id)
      ) continue;

      roster.push({
        id: item.id,
        name: item.name,
        role: item.role,
        rating: Math.max(0, Math.min(100, item.rating)),
        appearances: Math.max(0, item.appearances),
      });
      seenIds.add(item.id);
    }
  }

  const requiredRoles: Record<string, number> = {
    Kiper: 1,
    Bek: 2,
    Gelandang: 1,
    Sayap: 1,
    Penyerang: 1,
  };
  const counts = () => roster.reduce<Record<string, number>>((result, player) => {
    result[player.role] = (result[player.role] ?? 0) + 1;
    return result;
  }, {});

  // Add every missing required position before trimming extras. This also
  // repairs six-player saves that contain only one defender.
  for (const fallback of DEFAULT_ROSTER) {
    const currentCounts = counts();
    const requiredCount = requiredRoles[fallback.role] ?? 0;
    if ((currentCounts[fallback.role] ?? 0) >= requiredCount) continue;
    if (seenIds.has(fallback.id)) continue;
    roster.push({ ...fallback });
    seenIds.add(fallback.id);
  }

  // Keep six players while preserving at least one of each role and two
  // defenders. Remove surplus/unknown roles from the end of the saved roster.
  while (roster.length > 6) {
    const currentCounts = counts();
    let removeIndex = -1;
    for (let index = roster.length - 1; index >= 0; index -= 1) {
      const role = roster[index].role;
      if ((currentCounts[role] ?? 0) > (requiredRoles[role] ?? 0)) {
        removeIndex = index;
        break;
      }
    }
    if (removeIndex < 0) removeIndex = roster.length - 1;
    roster.splice(removeIndex, 1);
  }

  return roster;
}

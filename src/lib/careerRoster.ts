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

  const roleCounts = () => roster.reduce<Record<string, number>>((counts, player) => {
    counts[player.role] = (counts[player.role] ?? 0) + 1;
    return counts;
  }, {});
  const counts = roleCounts();

  for (const fallback of DEFAULT_ROSTER) {
    const requiredCount = fallback.role === 'Bek' ? 2 : 1;
    if (roster.length >= 6 && (counts[fallback.role] ?? 0) >= requiredCount) continue;
    if (seenIds.has(fallback.id) || (counts[fallback.role] ?? 0) >= requiredCount) continue;
    roster.push({ ...fallback });
    seenIds.add(fallback.id);
    counts[fallback.role] = (counts[fallback.role] ?? 0) + 1;
  }

  return roster.slice(0, 6);
}

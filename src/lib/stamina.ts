/** Balanced player stamina drain and recovery, expressed per simulated second. */
export const SPRINT_STAMINA_DRAIN_PER_SECOND = 0.065;
export const STAMINA_RECOVERY_PER_SECOND = 0.045;

export function advancePlayerStamina(
  current: number,
  sprinting: boolean,
  deltaSeconds: number,
  endurance: number,
): number {
  const stamina = Number.isFinite(current) ? Math.max(0, Math.min(1, current)) : 0;
  if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) return stamina;
  const safeEndurance = Number.isFinite(endurance) ? Math.max(0.5, Math.min(2, endurance)) : 1;
  const change = sprinting
    ? -deltaSeconds * (SPRINT_STAMINA_DRAIN_PER_SECOND / safeEndurance)
    : deltaSeconds * STAMINA_RECOVERY_PER_SECOND * safeEndurance;
  return Math.max(0, Math.min(1, stamina + change));
}

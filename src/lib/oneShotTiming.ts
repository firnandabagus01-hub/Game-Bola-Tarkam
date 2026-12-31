export type OneShotAction = 'kickR' | 'kickL' | 'roll' | 'slide' | 'hit' | 'interact' | 'save';

/** Hold authored one-shot clips long enough to preserve their actual action phase. */
export function getOneShotHoldDuration(
  key: OneShotAction,
  clipDuration: number,
  playbackSpeed: number
): number {
  if (!Number.isFinite(clipDuration) || clipDuration <= 0 ||
      !Number.isFinite(playbackSpeed) || playbackSpeed <= 0) return 0;
  const isKick = key === 'kickR' || key === 'kickL';
  const fraction = isKick ? 0.84 : 0.82;
  const min = isKick ? 0.24 : 0.18;
  const max = isKick ? 0.95 : 0.82;
  return Math.min(max, Math.max(min, (clipDuration / Math.max(0.25, playbackSpeed)) * fraction));
}

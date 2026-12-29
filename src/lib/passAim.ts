/** Convert a screen swipe into the pitch X/Z ground plane. */
export interface PitchPassAim { x: number; z: number }

export const screenSwipeToPitchAim = (deltaX: number, deltaY: number): PitchPassAim => {
  const length = Math.hypot(deltaX, deltaY);
  if (length <= 0.001) return { x: 0, z: 0 };
  return { x: deltaX / length, z: deltaY / length };
};


export type ThroughGestureMode = 'ground' | 'lob' | 'accurate';

/** Tap sends a ground pass; a normal swipe leads a teammate accurately;
 * holding TEROBOS before swiping requests a lofted through ball. */
export const getThroughGestureMode = (distance: number, holdDurationMs: number): ThroughGestureMode => {
  if (!Number.isFinite(distance) || distance < 28) return 'ground';
  return Number.isFinite(holdDurationMs) && holdDurationMs >= 320 ? 'lob' : 'accurate';
};

/** Convert a screen swipe into the pitch X/Z ground plane. */
export interface PitchPassAim { x: number; z: number }

export const screenSwipeToPitchAim = (deltaX: number, deltaY: number): PitchPassAim => {
  const length = Math.hypot(deltaX, deltaY);
  if (length <= 0.001) return { x: 0, z: 0 };
  return { x: deltaX / length, z: deltaY / length };
};

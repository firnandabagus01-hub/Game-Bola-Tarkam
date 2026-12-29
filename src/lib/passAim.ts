/**
 * Convert a screen-space swipe into the pitch's X/Z ground plane.
 *
 * The match camera looks from the positive-Z touchline: screen-right maps
 * to world +X, while screen-up maps away from the camera toward world -Z.
 * Keep this mapping shared by normal and through-pass gestures.
 */
export interface PitchPassAim {
  x: number;
  z: number;
}

export const screenSwipeToPitchAim = (deltaX: number, deltaY: number): PitchPassAim => {
  const length = Math.hypot(deltaX, deltaY);
  if (length <= 0.001) return { x: 0, z: 0 };
  return {
    x: deltaX / length,
    z: -deltaY / length,
  };
};

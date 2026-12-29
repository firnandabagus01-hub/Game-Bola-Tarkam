/** Convert a screen swipe into the pitch X/Z ground plane. */
export interface PitchPassAim { x: number; z: number }

/** Horizontal components of the camera's screen-right and screen-up axes. */
export interface PitchCameraBasis {
  rightX: number;
  rightZ: number;
  upX: number;
  upZ: number;
}

export const screenSwipeToPitchAim = (
  deltaX: number,
  deltaY: number,
  cameraBasis?: PitchCameraBasis | null,
): PitchPassAim => {
  if (![deltaX, deltaY].every(Number.isFinite)) return { x: 0, z: 0 };
  let x = deltaX;
  let z = deltaY;
  if (cameraBasis && Object.values(cameraBasis).every(Number.isFinite)) {
    // A screen-up swipe follows the camera's up vector, not a fixed world -Z.
    // Project both screen axes onto the pitch so orbiting the camera never
    // silently rotates a deliberate pass or shot away from the player's gesture.
    x = cameraBasis.rightX * deltaX - cameraBasis.upX * deltaY;
    z = cameraBasis.rightZ * deltaX - cameraBasis.upZ * deltaY;
  }
  const length = Math.hypot(x, z);
  if (length <= 0.001) return { x: 0, z: 0 };
  return { x: x / length, z: z / length };
};


export type ThroughGestureMode = 'ground' | 'lob' | 'accurate';

/** Tap sends a ground pass; a normal swipe leads a teammate accurately;
 * holding TEROBOS before swiping requests a lofted through ball. */
export const getThroughGestureMode = (distance: number, holdDurationMs: number): ThroughGestureMode => {
  if (!Number.isFinite(distance) || distance < 28) return 'ground';
  return Number.isFinite(holdDurationMs) && holdDurationMs >= 320 ? 'lob' : 'accurate';
};

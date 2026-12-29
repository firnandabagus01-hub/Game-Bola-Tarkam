import { describe, expect, test } from 'bun:test';
import {
  getSurfaceGroundDrag,
  predictGroundBallFlightTime,
  predictGroundBallPosition,
} from './groundBallTrajectory';

describe('uneven-pitch ground-ball prediction', () => {
  test('surface drag is deterministic and remains inside the pitch profile range', () => {
    const first = getSurfaceGroundDrag(7.25, -4.5);
    const second = getSurfaceGroundDrag(7.25, -4.5);
    expect(first).toBe(second);
    expect(first).toBeGreaterThanOrEqual(1.18);
    expect(first).toBeLessThanOrEqual(1.38);
  });

  test('position prediction does not move the ball when elapsed time is zero', () => {
    expect(predictGroundBallPosition(2, -3, 8, 4, 0)).toEqual({
      x: 2, z: -3, vx: 8, vz: 4,
    });
  });

  test('rolling prediction advances the ball and reduces its velocity', () => {
    const result = predictGroundBallPosition(0, 0, 10, 0, 0.5);
    expect(result.x).toBeGreaterThan(0);
    expect(result.x).toBeLessThan(5);
    expect(result.vx).toBeGreaterThan(0);
    expect(result.vx).toBeLessThan(10);
    expect(result.vz).toBe(0);
  });

  test('flight time increases with target distance along the same path', () => {
    const shortPass = predictGroundBallFlightTime(0, 0, 1, 0, 18, 5);
    const longPass = predictGroundBallFlightTime(0, 0, 1, 0, 18, 9);
    expect(shortPass).toBeGreaterThanOrEqual(0.06);
    expect(longPass).toBeGreaterThan(shortPass);
    expect(longPass).toBeLessThan(1.8);
  });

  test('unreachable distance is capped at the prediction horizon', () => {
    expect(predictGroundBallFlightTime(0, 0, 1, 0, 0.2, 100)).toBe(1.8);
  });
});

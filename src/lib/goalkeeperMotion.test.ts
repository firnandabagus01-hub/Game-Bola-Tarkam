import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getGoalkeeperInterceptTarget,
  getKeeperSaveAnimationCandidates,
  isKeeperSaveIdleFallback,
  getGroundedKeeperDiveOffset,
  getKeeperDiveArcHeight,
  getKeeperDiveBodyRoll,
  shouldGoalkeeperDiveAtShot,
} from './goalkeeperMotion';

test('keeper dive compresses toward the pitch instead of lifting the torso', () => {
  for (const extension of [0, 0.1, 0.5, 1]) {
    for (const reach of [0, 0.5, 1]) {
      assert.ok(getGroundedKeeperDiveOffset(extension, reach) <= 0);
    }
  }
});

test('keeper torso returns to rest at the start and end of the dive', () => {
  assert.equal(getGroundedKeeperDiveOffset(0, 1), 0);
  assert.equal(getGroundedKeeperDiveOffset(1e-9, 0.4) < 0, true);
});

test('higher saves do not lift the keeper root', () => {
  assert.ok(getGroundedKeeperDiveOffset(1, 1) < getGroundedKeeperDiveOffset(1, 0));
});

test('invalid animation inputs safely fall back to a grounded neutral pose', () => {
  assert.equal(getGroundedKeeperDiveOffset(Number.NaN, Number.POSITIVE_INFINITY), 0);
  assert.ok(getGroundedKeeperDiveOffset(2, -1) <= 0);
});

test('fallback rig uses a separately bounded, lower body compression', () => {
  assert.ok(getGroundedKeeperDiveOffset(1, 1, 0.035, 0.015) < 0);
  assert.ok(getGroundedKeeperDiveOffset(1, 1, 0.035, 0.015) > getGroundedKeeperDiveOffset(1, 1));
});

 
test('keeper dives deterministically for fast shots outside standing reach', () => {
  assert.equal(shouldGoalkeeperDiveAtShot({ timeToGoalLine: 0.42, lateralOffset: 2.1, ballHeight: 0.8, planarSpeed: 18 }), true);
  assert.equal(shouldGoalkeeperDiveAtShot({ timeToGoalLine: 0.42, lateralOffset: 0.5, ballHeight: 0.8, planarSpeed: 18 }), false);
});

test('keeper reacts to high shots with a smaller lateral reach threshold', () => {
  assert.equal(shouldGoalkeeperDiveAtShot({ timeToGoalLine: 0.5, lateralOffset: 0.9, ballHeight: 2.1, planarSpeed: 22 }), true);
});

test('keeper does not waste a dive on slow, distant, or out-of-mouth shots', () => {
  assert.equal(shouldGoalkeeperDiveAtShot({ timeToGoalLine: 1.0, lateralOffset: 2.0, ballHeight: 0.8, planarSpeed: 18 }), false);
  assert.equal(shouldGoalkeeperDiveAtShot({ timeToGoalLine: 0.4, lateralOffset: 2.0, ballHeight: 0.8, planarSpeed: 5 }), false);
  assert.equal(shouldGoalkeeperDiveAtShot({ timeToGoalLine: 0.4, lateralOffset: 5.0, ballHeight: 0.8, planarSpeed: 18 }), false);
  assert.equal(shouldGoalkeeperDiveAtShot({ timeToGoalLine: Number.NaN, lateralOffset: 2.0, ballHeight: 0.8, planarSpeed: 18 }), false);
});

test('keeper dive roll stays athletic and returns to neutral', () => {
  assert.equal(getKeeperDiveBodyRoll(0, 0, 1), 0);
  assert.ok(Math.abs(getKeeperDiveBodyRoll(0.5, 0, 1)) <= 0.34);
  assert.equal(getKeeperDiveBodyRoll(1, 0, 1), 0);
  assert.ok(Math.abs(getKeeperDiveBodyRoll(0, 1, 1)) <= 0.1);
});

test('keeper dive arc launches smoothly off the pitch and lands cleanly', () => {
  assert.equal(getKeeperDiveArcHeight(0, 0.8), 0);
  assert.equal(getKeeperDiveArcHeight(1, 0.8), 0);
  const lowPeak = getKeeperDiveArcHeight(0.5, 0.1);
  const highPeak = getKeeperDiveArcHeight(0.5, 0.95);
  assert.ok(lowPeak > 0.3 && highPeak > lowPeak && highPeak <= 0.9);
  assert.equal(getKeeperDiveArcHeight(Number.NaN, 0.5), 0);
});

test('keeper rushes out only when 1v1 dribblers enter close box danger', () => {
  const leftKeeper = getGoalkeeperInterceptTarget({
    goalLineX: -31,
    attackDir: 1,
    ballX: -24.5,
    ballZ: 2.4,
    opponentHasBall: true,
    looseBallInBox: false,
    goalHalfWidth: 4.2,
  });
  assert.equal(leftKeeper.shouldRush, true);
  assert.ok(leftKeeper.targetX > -28.5 && leftKeeper.targetX < -24.5);
  assert.ok(leftKeeper.targetZ > 0 && leftKeeper.targetZ < 2.4);

  const rightKeeper = getGoalkeeperInterceptTarget({
    goalLineX: 31,
    attackDir: -1,
    ballX: 25,
    ballZ: -2,
    opponentHasBall: true,
    looseBallInBox: false,
    goalHalfWidth: 4.2,
  });
  assert.equal(rightKeeper.shouldRush, true);
  assert.ok(rightKeeper.targetX < 28.5 && rightKeeper.targetX > 25);
  assert.ok(rightKeeper.targetZ < 0);
});

test('keeper claims close loose balls in the box and holds position for distant balls', () => {
  const closeLoose = getGoalkeeperInterceptTarget({
    goalLineX: -36,
    attackDir: 1,
    ballX: -28,
    ballZ: -3,
    opponentHasBall: false,
    looseBallInBox: true,
    goalHalfWidth: 4.4,
  });
  assert.equal(closeLoose.shouldRush, true);
  assert.equal(closeLoose.targetX, -28);
  assert.equal(closeLoose.targetZ, -3);

  const farLoose = getGoalkeeperInterceptTarget({
    goalLineX: -36,
    attackDir: 1,
    ballX: -20,
    ballZ: -3,
    opponentHasBall: false,
    looseBallInBox: true,
    goalHalfWidth: 4.4,
  });
  assert.equal(farLoose.shouldRush, false);

  const distant = getGoalkeeperInterceptTarget({
    goalLineX: -36,
    attackDir: 1,
    ballX: 0,
    ballZ: 0,
    opponentHasBall: true,
    looseBallInBox: false,
    goalHalfWidth: 4.4,
  });
  assert.equal(distant.shouldRush, false);
});


test('keeper anticipates a moving loose ball instead of following its previous position', () => {
  const current = getGoalkeeperInterceptTarget({
    goalLineX: -31,
    attackDir: 1,
    ballX: -25,
    ballZ: 0,
    ballVelocityX: 0,
    ballVelocityZ: 8,
    predictionSeconds: 0.36,
    opponentHasBall: false,
    looseBallInBox: true,
    goalHalfWidth: 4.2,
  });
  assert.equal(current.shouldRush, true);
  assert.ok(current.targetZ > 2.7);
});

test('keeper prediction is bounded and ignores non-finite velocity values', () => {
  const invalidVelocity = getGoalkeeperInterceptTarget({
    goalLineX: -31,
    attackDir: 1,
    ballX: -25,
    ballZ: 1,
    ballVelocityX: Number.NaN,
    ballVelocityZ: Number.POSITIVE_INFINITY,
    predictionSeconds: 0.36,
    opponentHasBall: false,
    looseBallInBox: true,
    goalHalfWidth: 4.2,
  });
  const stationary = getGoalkeeperInterceptTarget({
    goalLineX: -31,
    attackDir: 1,
    ballX: -25,
    ballZ: 1,
    opponentHasBall: false,
    looseBallInBox: true,
    goalHalfWidth: 4.2,
  });
  assert.deepEqual(invalidVelocity, stationary);
});

test('keeper prediction horizon is capped to avoid extreme extrapolation', () => {
  const bounded = getGoalkeeperInterceptTarget({
    goalLineX: -31,
    attackDir: 1,
    ballX: -25,
    ballZ: 0,
    ballVelocityX: 0,
    ballVelocityZ: 20,
    predictionSeconds: 100,
    opponentHasBall: false,
    looseBallInBox: true,
    goalHalfWidth: 4.2,
  });
  const capped = getGoalkeeperInterceptTarget({
    goalLineX: -31,
    attackDir: 1,
    ballX: -25,
    ballZ: 0,
    ballVelocityX: 0,
    ballVelocityZ: 20,
    predictionSeconds: 0.72,
    opponentHasBall: false,
    looseBallInBox: true,
    goalHalfWidth: 4.2,
  });
  assert.deepEqual(bounded, capped);
});

test('keeper save fallback never uses a full-body roll clip', () => {
  const candidates = getKeeperSaveAnimationCandidates();
  assert.ok(candidates.includes('Goalkeeper Save 01'));
  assert.ok(candidates.includes('CharacterArmature|HitRecieve'));
  assert.ok(candidates.includes('CharacterArmature|Idle'));
  assert.equal(candidates.some((name) => /roll/i.test(name)), false);
});

test('idle is a looping fallback rather than a one-shot keeper save', () => {
  assert.equal(isKeeperSaveIdleFallback('CharacterArmature|Idle'), true);
  assert.equal(isKeeperSaveIdleFallback('Goalkeeper Save 01'), false);
  assert.equal(isKeeperSaveIdleFallback('CharacterArmature|HitRecieve'), false);
});

test('keeper intercept fallback always returns finite coordinates for invalid match positions', () => {
  const invalidGoalLine = getGoalkeeperInterceptTarget({
    goalLineX: Number.NaN,
    attackDir: 1,
    ballX: -25,
    ballZ: 1,
    opponentHasBall: false,
    looseBallInBox: false,
    goalHalfWidth: 4.2,
  });
  assert.deepEqual(invalidGoalLine, { shouldRush: false, targetX: 1.4, targetZ: 0 });

  const invalidBall = getGoalkeeperInterceptTarget({
    goalLineX: -31,
    attackDir: 1,
    ballX: Number.POSITIVE_INFINITY,
    ballZ: 1,
    opponentHasBall: false,
    looseBallInBox: false,
    goalHalfWidth: 4.2,
  });
  assert.deepEqual(invalidBall, { shouldRush: false, targetX: -29.6, targetZ: 0 });

  const invalidDirection = getGoalkeeperInterceptTarget({
    goalLineX: -31,
    attackDir: 0 as 1,
    ballX: -25,
    ballZ: 1,
    opponentHasBall: false,
    looseBallInBox: false,
    goalHalfWidth: 4.2,
  });
  assert.equal(Number.isFinite(invalidDirection.targetX), true);
  assert.equal(Number.isFinite(invalidDirection.targetZ), true);
});

test('keeper commits earlier to a fast corner-bound shot', () => {
  assert.equal(shouldGoalkeeperDiveAtShot({ timeToGoalLine: 0.82, lateralOffset: 1.9, ballHeight: 0.9, planarSpeed: 13 }), true);
});

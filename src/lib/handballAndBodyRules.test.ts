import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyBodyControlPart,
  computeGoalSeekingShotDirection,
  getFoulRestartKind,
  isKeeperHandlingOutsideBox,
  isOutfieldHandballContact,
  shouldKeeperCatchShot,
} from './handballAndBodyRules';

test('classifyBodyControlPart maps ball height to legal non-hand body zones', () => {
  assert.equal(classifyBodyControlPart(0.2), 'foot');
  assert.equal(classifyBodyControlPart(0.75), 'thigh');
  assert.equal(classifyBodyControlPart(1.3), 'chest');
  assert.equal(classifyBodyControlPart(1.9), 'head');
});

test('shouldKeeperCatchShot catches moderate shots near body and parries rockets/far corners', () => {
  assert.equal(shouldKeeperCatchShot(14.5, 0.4, 1.3), true);
  assert.equal(shouldKeeperCatchShot(25.0, 0.2, 1.2), false);
  assert.equal(shouldKeeperCatchShot(13.0, 1.15, 1.2), false);
  assert.equal(shouldKeeperCatchShot(13.0, 0.3, 2.7), false);
});

test('isOutfieldHandballContact deterministically detects only eligible lateral arm-span contacts', () => {
  const base = {
    isKeeper: false,
    ballHeight: 1.15,
    distXZ: 0.46,
    lateralOffset: 0.38,
    ballSpeed: 12.0,
    cooldownRemaining: 0,
  };
  assert.equal(isOutfieldHandballContact(base), true);
  assert.equal(isOutfieldHandballContact({ ...base, isKeeper: true }), false);
  assert.equal(isOutfieldHandballContact({ ...base, lateralOffset: 0.1 }), false);
  assert.equal(isOutfieldHandballContact({ ...base, ballHeight: 0.4 }), false);
  assert.equal(isOutfieldHandballContact({ ...base, cooldownRemaining: 3.0 }), false);
  assert.equal(isOutfieldHandballContact({ ...base, lateralOffset: 0.25 }), false);
  assert.equal(isOutfieldHandballContact({ ...base, ballSpeed: 5.9 }), false);
  assert.equal(isOutfieldHandballContact({ ...base, ballHeight: 1.6 }), false);
  assert.equal(isOutfieldHandballContact({ ...base, distXZ: 0.7 }), false);
});

test('isKeeperHandlingOutsideBox detects hands outside own penalty box only', () => {
  // Team 0 defends x <= -25 (half length 36, penalty depth 11)
  assert.equal(isKeeperHandlingOutsideBox(0, -32, 0, 36), false);
  assert.equal(isKeeperHandlingOutsideBox(0, -22, 0, 36), true);
  assert.equal(isKeeperHandlingOutsideBox(0, -30, 12, 36), true);
  // Team 1 defends x >= 25
  assert.equal(isKeeperHandlingOutsideBox(1, 31, 3, 36), false);
  assert.equal(isKeeperHandlingOutsideBox(1, 20, 0, 36), true);
  // Behind either goal line is outside the penalty area, even if still aligned with the box.
  assert.equal(isKeeperHandlingOutsideBox(0, -36.5, 0, 36), true);
  assert.equal(isKeeperHandlingOutsideBox(1, 36.5, 0, 36), true);
  // Beyond the lateral edge of the box is also outside.
  assert.equal(isKeeperHandlingOutsideBox(0, -30, 9.3, 36), true);
  assert.equal(isKeeperHandlingOutsideBox(1, 30, -9.3, 36), true);
});

test('getFoulRestartKind awards PENALTY inside defending penalty box and FREE_KICK outside', () => {
  assert.equal(getFoulRestartKind(1, 30, 2, 36), 'PENALTY');
  assert.equal(getFoulRestartKind(1, 18, 2, 36), 'FREE_KICK');
  assert.equal(getFoulRestartKind(0, -31, -4, 36), 'PENALTY');
  assert.equal(getFoulRestartKind(0, -20, -4, 36), 'FREE_KICK');
});

test('computeGoalSeekingShotDirection always targets the goal mouth even when facing away', () => {
  // Even with userAim pointing backwards (-1, 0), shot goes forward toward team 0 target goal (+36)
  const backAim = computeGoalSeekingShotDirection({
    ballX: 20,
    ballZ: 4,
    attackDir: 1,
    pitchHalfLength: 36,
    goalHalfWidth: 3.66,
    keeperZ: 1.5,
    userAimX: -1,
    userAimZ: 0,
    spread: 0,
  });
  assert.ok(backAim.x > 0.85, `expected strong forward x, got ${backAim.x}`);
  // Open corner away from keeperZ > 0 is negative Z
  assert.ok(backAim.z < 0, `expected aim toward open negative corner, got ${backAim.z}`);

  // Left/right user aim selects respective side of goal
  const rightAim = computeGoalSeekingShotDirection({
    ballX: 22,
    ballZ: 0,
    attackDir: 1,
    pitchHalfLength: 36,
    goalHalfWidth: 3.66,
    keeperZ: 0,
    userAimX: 0.4,
    userAimZ: 0.9,
    spread: 0,
  });
  assert.ok(rightAim.x > 0.9 && rightAim.z > 0.08);
});

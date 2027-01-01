import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_CELEBRATION_VARIANTS,
  classifyAerialAction,
  classifyKickTechnique,
  computeFullBodyFallReaction,
  selectCelebrationVariant,
  selectFallAndGetup,
  selectTackleVariant,
  WORLD_SCALE_AUDIT,
} from './footballBiomechanics';

test('selectFallAndGetup picks context-appropriate fall variants and matching get-up sequences', () => {
  const pushBehind = selectFallAndGetup({
    cause: 'push_behind',
    hitFromBehindDot: -0.8,
    lateralHitSign: 0,
    runnerSpeed: 5.0,
    hadBall: false,
  });
  assert.equal(pushBehind.fall, 'arm_brace');
  assert.equal(pushBehind.getup, 'from_prone_pushup');

  const slideHit = selectFallAndGetup({
    cause: 'slide_tackle',
    hitFromBehindDot: 0.6,
    lateralHitSign: 1,
    runnerSpeed: 4.0,
    hadBall: true,
  });
  assert.equal(slideHit.fall, 'slide_tackle');
  assert.equal(slideHit.getup, 'from_supine_situp');

  const aerial = selectFallAndGetup({
    cause: 'aerial_duel',
    hitFromBehindDot: 0,
    lateralHitSign: 1,
    runnerSpeed: 2.0,
    hadBall: false,
  });
  assert.equal(aerial.fall, 'aerial_duel');
  assert.equal(aerial.getup, 'from_side_roll');

  const forwardPose = computeFullBodyFallReaction('forward', 'from_prone_pushup', 0.42);
  const backwardPose = computeFullBodyFallReaction('backward_push', 'from_supine_situp', 0.42);
  assert.ok(forwardPose.rotX > 0.5, 'forward fall should pitch chest forward');
  assert.ok(backwardPose.rotX < -0.5, 'backward fall should pitch torso backward');
});

test('selectTackleVariant chooses distinct slide, block, clearance, interception, and L/R standing tackles', () => {
  assert.equal(selectTackleVariant({ isSliding: true, attackerFacingDot: 0, lateralBallOffset: 0, inOwnBox: false, isShotBlock: true, distToBall: 1.0 }), 'slide_block');
  assert.equal(selectTackleVariant({ isSliding: false, attackerFacingDot: 0, lateralBallOffset: 0, inOwnBox: false, isShotBlock: true, distToBall: 0.8 }), 'body_block');
  assert.equal(selectTackleVariant({ isSliding: true, attackerFacingDot: -0.4, lateralBallOffset: 0, inOwnBox: true, isShotBlock: false, distToBall: 1.0 }), 'slide_clearance');
  assert.equal(selectTackleVariant({ isSliding: true, attackerFacingDot: 0.8, lateralBallOffset: 0, inOwnBox: false, isShotBlock: false, distToBall: 1.1 }), 'slide_chase');
  assert.equal(selectTackleVariant({ isSliding: false, attackerFacingDot: 0, lateralBallOffset: 0.2, inOwnBox: false, isShotBlock: false, distToBall: 0.7 }), 'standing_right');
  assert.equal(selectTackleVariant({ isSliding: false, attackerFacingDot: 0, lateralBallOffset: -0.2, inOwnBox: false, isShotBlock: false, distToBall: 0.7 }), 'standing_left');
  assert.equal(selectTackleVariant({ isSliding: false, attackerFacingDot: 0, lateralBallOffset: 0, inOwnBox: false, isShotBlock: false, distToBall: 1.2 }), 'intercept_foot');
});

test('classifyAerialAction strictly separates forehead headers from chest, thigh, and foot control', () => {
  // Chest height MUST be chest control, NEVER a standing header!
  const chestCtrl = classifyAerialAction({
    ballHeight: 1.3,
    intent: 'pass',
    runnerSpeed: 2.0,
    isAttackingBox: false,
  });
  assert.equal(chestCtrl.kind, 'control');
  assert.equal(chestCtrl.contactPoint, 'chest');

  // Head height shot produces downward forehead header
  const downward = classifyAerialAction({
    ballHeight: 1.78,
    intent: 'shot',
    runnerSpeed: 3.0,
    isAttackingBox: true,
  });
  assert.equal(downward.kind, 'header');
  assert.equal(downward.headerVariant, 'downward');
  assert.equal(downward.contactPoint, 'forehead');

  // High aerial ball forces jumping header
  const jumping = classifyAerialAction({
    ballHeight: 2.18,
    intent: 'shot',
    runnerSpeed: 2.5,
    isAttackingBox: true,
  });
  assert.equal(jumping.kind, 'header');
  assert.equal(jumping.headerVariant, 'jumping');

  // Low attacking box finish allows diving header with forehead contact
  const diving = classifyAerialAction({
    ballHeight: 1.15,
    intent: 'shot',
    runnerSpeed: 5.2,
    isAttackingBox: true,
  });
  assert.equal(diving.kind, 'header');
  assert.equal(diving.headerVariant, 'diving');
  assert.equal(diving.allowDivingHeader, true);
  assert.equal(diving.contactPoint, 'forehead');

  // Thigh & foot control remain cleanly separated
  assert.equal(classifyAerialAction({ ballHeight: 0.85, intent: 'control', runnerSpeed: 2, isAttackingBox: false }).contactPoint, 'thigh');
  assert.equal(classifyAerialAction({ ballHeight: 0.25, intent: 'control', runnerSpeed: 2, isAttackingBox: false, lateralBallOffset: 0.22 }).controlVariant, 'outside_foot');
});

test('classifyKickTechnique mirrors L/R foot and distinguishes shots, volleys, passes, and clearances', () => {
  const volley = classifyKickTechnique({ speed: 22, lift: 2, ballHeight: 0.9, isShot: true, runnerSpeed: 2, lateralBallOffset: 0.15 });
  assert.equal(volley.technique, 'volley');
  assert.equal(volley.clipKey, 'kickR');

  const powerLeft = classifyKickTechnique({ speed: 25, lift: 1.4, ballHeight: 0.17, isShot: true, runnerSpeed: 3, lateralBallOffset: -0.2, preferredFoot: 'right' });
  assert.equal(powerLeft.technique, 'power_shot');
  assert.equal(powerLeft.clipKey, 'kickL');
  assert.equal(powerLeft.isWeakFoot, true);

  const loft = classifyKickTechnique({ speed: 16, lift: 5.1, ballHeight: 0.17, isShot: false, runnerSpeed: 2, lateralBallOffset: 0.1 });
  assert.equal(loft.technique, 'lofted_pass');

  const clear = classifyKickTechnique({ speed: 22, lift: 4.5, ballHeight: 0.17, isShot: false, isClearance: true, runnerSpeed: 3, lateralBallOffset: 0.1 });
  assert.equal(clear.technique, 'clearance');

  const through = classifyKickTechnique({ speed: 14, lift: 0.3, ballHeight: 0.17, isShot: false, isThroughPass: true, runnerSpeed: 3, lateralBallOffset: -0.1 });
  assert.equal(through.technique, 'through_pass');
  assert.equal(through.clipKey, 'kickL');
});

test('selectCelebrationVariant cycles cleanly across all 9 celebration styles and preserves BALL_RADIUS audit', () => {
  assert.equal(ALL_CELEBRATION_VARIANTS.length, 9);
  assert.equal(selectCelebrationVariant(4, true), 'point_teammate');
  const seen = new Set(Array.from({ length: 9 }, (_, i) => selectCelebrationVariant(i, false)));
  assert.equal(seen.size, 9);
  assert.equal(WORLD_SCALE_AUDIT.ballRadiusPreserved, 0.165);
  assert.ok(WORLD_SCALE_AUDIT.ballToLivePlayerRatio > 0.15 && WORLD_SCALE_AUDIT.ballToLivePlayerRatio < 0.2);
});

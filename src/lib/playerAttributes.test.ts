import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeHeaderActionEligibility,
  computeImpactResponse,
  computePassErrorRad,
  computeSaveQualityScore,
  computeShotDecision,
  computeThroughPassLead,
  getFullPlayerAttributes,
} from './playerAttributes';

test('6v6 roster players resolve distinct tactical roles and meaningful attributes', () => {
  const gk = getFullPlayerAttributes('Budi', 'KEEPER', 76);
  const cb = getFullPlayerAttributes('Udin', 'DEFENDER', 78);
  const dm = getFullPlayerAttributes('Rendi', 'MIDFIELDER', 84);
  const pm = getFullPlayerAttributes('Rizky', 'MIDFIELDER', 92);
  const am = getFullPlayerAttributes('Dika', 'WINGER', 82);
  const st = getFullPlayerAttributes('Bagas', 'STRIKER', 89);

  assert.equal(gk.tacticalRole, 'GK');
  assert.equal(cb.tacticalRole, 'CB');
  assert.equal(dm.tacticalRole, 'DM');
  assert.equal(pm.tacticalRole, 'PM');
  assert.equal(am.tacticalRole, 'AM');
  assert.equal(st.tacticalRole, 'ST');
  assert.ok(pm.throughPass > cb.throughPass);
  assert.ok(cb.tackling > st.tackling);
  assert.ok(st.finishing > dm.finishing);
  assert.ok(gk.reaction > am.reaction);
});

test('shot decision evaluates range, lane block, pressure, and open teammates', () => {
  assert.equal(
    computeShotDecision({
      distanceToGoal: 6.5,
      lateralAngleAbs: 2.0,
      shotLaneBlocked: false,
      hasOpenTeammate: true,
      nearestOpponentDist: 2.5,
      shootingAttr: 0.9,
      finishingAttr: 0.95,
      keeperCenteredOffset: 0.4,
    }),
    'shoot'
  );

  assert.equal(
    computeShotDecision({
      distanceToGoal: 14.0,
      lateralAngleAbs: 2.5,
      shotLaneBlocked: true,
      hasOpenTeammate: true,
      nearestOpponentDist: 1.8,
      shootingAttr: 0.85,
      finishingAttr: 0.82,
      keeperCenteredOffset: 0.2,
    }),
    'pass'
  );

  assert.equal(
    computeShotDecision({
      distanceToGoal: 22.0,
      lateralAngleAbs: 3.0,
      shotLaneBlocked: false,
      hasOpenTeammate: false,
      nearestOpponentDist: 5.5,
      shootingAttr: 1.0,
      finishingAttr: 1.0,
      keeperCenteredOffset: 0.5,
    }),
    'dribble'
  );
});

test('pass accuracy improves with passing attribute and degrades under pressure', () => {
  const calmElite = computePassErrorRad(1.22, 6.0, false);
  const pressedWeak = computePassErrorRad(0.75, 1.0, false);
  assert.ok(calmElite < pressedWeak);
  assert.ok(computePassErrorRad(1.0, 4.0, true) > computePassErrorRad(1.0, 4.0, false));
});

test('through pass leads into open space behind defender inside pitch bounds', () => {
  const lead = computeThroughPassLead({
    receiverX: 10,
    receiverZ: 4,
    receiverVx: 6,
    receiverVz: -1,
    attackDir: 1,
    throughPassAttr: 1.15,
    nearestDefenderX: 11.5,
    pitchHalfLength: 36,
    pitchHalfWidth: 23,
  });
  assert.ok(lead.x > 16);
  assert.ok(lead.x <= 34.2);
  assert.ok(Math.abs(lead.z) <= 21.4);
});

test('ball impact absorbs slow balls, rebounds hard shots, and resists automatic falls', () => {
  assert.equal(
    computeImpactResponse({ ballSpeed: 6.0, balanceAttr: 1.0, strengthAttr: 1.0, roll: 0.0, bodyHeight: 0.9 }).outcome,
    'absorb'
  );
  assert.equal(
    computeImpactResponse({ ballSpeed: 20.0, balanceAttr: 1.1, strengthAttr: 1.1, roll: 0.01, bodyHeight: 1.0 }).outcome,
    'rebound'
  );
  assert.equal(
    computeImpactResponse({ ballSpeed: 30.5, balanceAttr: 0.85, strengthAttr: 0.85, roll: 0.02, bodyHeight: 1.1 }).outcome,
    'stumble'
  );
});

test('header guard prevents same-player double headers and teammate ping-pong chains', () => {
  // Same player too soon -> rejected
  assert.equal(
    computeHeaderActionEligibility({
      playerId: 3,
      lastHeaderPlayerId: 3,
      elapsedSinceLastHeader: 0.4,
      ballY: 2.0,
      distXZ: 1.2,
      isIntendedReceiver: false,
      isKeeper: false,
      hasBallOwner: false,
      playerCooldown: 0,
      sameTeamAsLastHeader: true,
    }),
    false
  );
  // Teammate immediate ping-pong -> rejected
  assert.equal(
    computeHeaderActionEligibility({
      playerId: 4,
      lastHeaderPlayerId: 3,
      elapsedSinceLastHeader: 0.5,
      ballY: 2.2,
      distXZ: 1.3,
      isIntendedReceiver: false,
      isKeeper: false,
      hasBallOwner: false,
      playerCooldown: 0,
      sameTeamAsLastHeader: true,
    }),
    false
  );
  // Opponent contesting high ball cleanly -> allowed
  assert.equal(
    computeHeaderActionEligibility({
      playerId: 8,
      lastHeaderPlayerId: 3,
      elapsedSinceLastHeader: 0.5,
      ballY: 2.2,
      distXZ: 1.4,
      isIntendedReceiver: false,
      isKeeper: false,
      hasBallOwner: false,
      playerCooldown: 0,
      sameTeamAsLastHeader: false,
    }),
    true
  );
});

test('keeper save quality score rises with reflexes/positioning and drops vs fast corner rockets', () => {
  const easy = computeSaveQualityScore({
    shotSpeed: 12,
    lateralOffset: 0.4,
    ballHeight: 1.0,
    distanceToGoal: 20,
    reactionAttr: 1.16,
    positioningAttr: 1.1,
  });
  const rocket = computeSaveQualityScore({
    shotSpeed: 29,
    lateralOffset: 3.1,
    ballHeight: 2.1,
    distanceToGoal: 7,
    reactionAttr: 0.9,
    positioningAttr: 0.9,
  });
  assert.ok(easy > rocket + 0.35);
});

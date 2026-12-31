import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advancePossessionChallenge,
  FREE_KICK_WALL_DISTANCE,
  KICKOFF_OPPONENT_RADIUS,
  getFreeKickMarkingPosition,
  getFreeKickReceiverPosition,
  getFreeKickSupportPosition,
  getFreeKickTakerPosition,
  getFreeKickWallPositions,
  getKickoffReceiverPosition,
  getKickoffTakerPosition,
  isRecklessSlideFoul,
  moveKickoffOpponentOutsideCircle,
  shouldWaitForManualKickoff,
} from './matchRestartRules';

test('kickoff puts taker and receiver strictly inside their own half', () => {
  assert.deepEqual(getKickoffTakerPosition(0), { x: -0.72, z: 0 });
  assert.deepEqual(getKickoffTakerPosition(1), { x: 0.72, z: 0 });
  assert.ok(getKickoffReceiverPosition(0).x < -1.5);
  assert.ok(getKickoffReceiverPosition(1).x > 1.5);
});

test('kickoff opponent is kept strictly in their own half and outside the centre circle', () => {
  const moved = moveKickoffOpponentOutsideCircle(0, 0, 0);
  assert.ok(Math.hypot(moved.x, moved.z) >= KICKOFF_OPPONENT_RADIUS - 0.001);
  assert.ok(moved.x >= 1.2);
  const crossedHalf = moveKickoffOpponentOutsideCircle(-4, 2, 0);
  assert.ok(crossedHalf.x >= 1.2);
  assert.ok(Math.hypot(crossedHalf.x, crossedHalf.z) >= KICKOFF_OPPONENT_RADIUS - 0.001);
});

test('kickoff opponent placement mirrors correctly for both kickoff teams', () => {
  for (const kickoffTeam of [0, 1] as const) {
    const opponent = moveKickoffOpponentOutsideCircle(0, 0, kickoffTeam);
    assert.ok(Math.hypot(opponent.x, opponent.z) >= KICKOFF_OPPONENT_RADIUS - 0.001);
    assert.ok(kickoffTeam === 0 ? opponent.x >= 1.2 : opponent.x <= -1.2);
  }
});

test('kickoff opponent radius follows the 9.15 metre regulation centre circle', () => {
  assert.equal(KICKOFF_OPPONENT_RADIUS, 9.15);
  const moved = moveKickoffOpponentOutsideCircle(1.2, 0, 0);
  assert.ok(Math.hypot(moved.x, moved.z) >= 9.15 - 0.001);
  assert.ok(moved.x >= 1.2);
});

test('kickoff opponents already on their own side outside the centre circle keep their formation', () => {
  assert.deepEqual(moveKickoffOpponentOutsideCircle(2, 10, 0), { x: 2, z: 10 });
});

test('free-kick wall stands at or beyond the regulation distance', () => {
  const spot = { x: 0, z: 0 };
  const wall = getFreeKickWallPositions(spot, { x: 1, z: 0 }, 3, 31, 20);
  assert.equal(wall.length, 3);
  for (const player of wall) {
    assert.ok(Math.hypot(player.x - spot.x, player.z - spot.z) >= FREE_KICK_WALL_DISTANCE - 0.001);
  }
});

test('free-kick wall remains on the pitch for a restart close to the goal line', () => {
  const spot = { x: 29, z: 0 };
  const wall = getFreeKickWallPositions(spot, { x: 1, z: 0 }, 3, 31, 20);
  assert.equal(wall.length, 3);
  for (const player of wall) {
    assert.ok(player.x < 30.4);
    assert.ok(Math.abs(player.z) > 0.7 && Math.abs(player.z) < 19.3);
    assert.ok(Math.hypot(player.x - spot.x, player.z - spot.z) >= FREE_KICK_WALL_DISTANCE - 0.001);
  }
});

test('free-kick taker and receiver occupy separate playable positions', () => {
  const spot = { x: 8, z: -5 };
  const direction = { x: 0.976187, z: 0.21693 };
  const taker = getFreeKickTakerPosition(spot, direction, 31, 20);
  const receiver = getFreeKickReceiverPosition(spot, direction, 31, 20);
  assert.ok(Math.hypot(taker.x - spot.x, taker.z - spot.z) > 1.2);
  assert.ok(Math.hypot(receiver.x - spot.x, receiver.z - spot.z) > 4.5);
});

test('free-kick support and marking positions are bounded by the pitch', () => {
  for (const position of [
    getFreeKickMarkingPosition({ x: 29, z: 18 }, { x: 1, z: 0 }, 4, 31, 20),
    getFreeKickSupportPosition({ x: -29, z: -18 }, { x: -1, z: 0 }, 4, 31, 20),
  ]) {
    assert.ok(position.x >= -30.2 && position.x <= 30.2);
    assert.ok(position.z >= -19.2 && position.z <= 19.2);
  }
});

test('possession contest builds over several contact frames rather than instantaneously', () => {
  let progress = 0;
  progress = advancePossessionChallenge(progress, 1 / 60, true);
  assert.ok(progress < 0.12);
  for (let frame = 0; frame < 7; frame++) {
    progress = advancePossessionChallenge(progress, 1 / 60, true);
  }
  assert.equal(progress, 0.12);
});

test('possession contest progress decays when contact is lost', () => {
  const progress = advancePossessionChallenge(0.1, 0.02, false);
  assert.ok(progress < 0.1);
});

test('only a fast, clearly rearward slide into a player contesting the ball without winning the ball first is a foul', () => {
  assert.equal(isRecklessSlideFoul(-0.85, 10, true, 0.6), true);
  assert.equal(isRecklessSlideFoul(-0.85, 10, false, 0.8), true);
  assert.equal(isRecklessSlideFoul(-0.5, 10, true, 0.6), false); // side-rear diagonal challenge is playable
  assert.equal(isRecklessSlideFoul(0.1, 10, true, 0.6), false);
  assert.equal(isRecklessSlideFoul(-0.85, 6.5, true, 0.6), false); // slowing slide end is not reckless
  assert.equal(isRecklessSlideFoul(-0.85, 10, false, 1.4), false);
  assert.equal(isRecklessSlideFoul(-0.85, 10, true, 0.6, true), false); // winning the ball first is clean
});

test('possession contest progress stays bounded for invalid or out-of-range inputs', () => {
  assert.equal(advancePossessionChallenge(-0.2, 0.02, true), 0.02);
  assert.equal(advancePossessionChallenge(0.2, 0.02, true), 0.12);
  assert.equal(advancePossessionChallenge(0.2, 0.02, false), 0.064);
  assert.equal(advancePossessionChallenge(0.04, 0.02, true, Number.NaN), 0);
  assert.equal(advancePossessionChallenge(0.04, 0.02, true, -1), 0);
  assert.equal(advancePossessionChallenge(0.04, 0.02, true, 0), 0);
  assert.equal(advancePossessionChallenge(0.04, Number.NaN, true), 0);
});

test('human kickoff waits for a deliberate pass while CPU kickoff can proceed', () => {
  assert.equal(shouldWaitForManualKickoff(0, 0), true);
  assert.equal(shouldWaitForManualKickoff(1, 0), false);
  assert.equal(shouldWaitForManualKickoff(1, 1), true);
});

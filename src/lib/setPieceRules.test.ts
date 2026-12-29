import test from 'node:test';
import assert from 'node:assert/strict';
import { getCornerRestartSetup, getPenaltySpot, isPenaltyAreaFoul, isPenaltyShootoutDecided, resolvePenaltyAttempt } from './setPieceRules';

test('corner setup keeps the ball at the corner and places taker inside the touchlines', () => {
  for (const team of [0, 1] as const) for (const side of [-1, 1] as const) {
    const setup = getCornerRestartSetup(team, side, 31, 20, 3, 4);
    assert.ok(Math.abs(setup.ball.x) <= 31 && Math.abs(setup.ball.z) <= 20);
    assert.ok(Math.abs(setup.taker.x) < 31 && Math.abs(setup.taker.z) < 20);
    assert.ok(Math.hypot(setup.taker.x - setup.ball.x, setup.taker.z - setup.ball.z) < 1);
    assert.equal(setup.attackingSupport.length, 3);
    assert.equal(setup.defendingOutfield.length, 4);
    assert.ok(Math.abs(setup.goalkeeper.x) < 31);
  }
});

test('corner support and defensive markers use distinct lanes', () => {
  const setup = getCornerRestartSetup(0, 1, 31, 20, 3, 4);
  const positions = [setup.receiver, ...setup.attackingSupport, ...setup.defendingOutfield, setup.goalkeeper];
  for (let i = 0; i < positions.length; i++) for (let j = i + 1; j < positions.length; j++) {
    assert.ok(Math.hypot(positions[i].x - positions[j].x, positions[i].z - positions[j].z) > 0.7);
  }
});

test('penalty is scored only when the keeper chooses the wrong side and the shot is not missed', () => {
  assert.equal(resolvePenaltyAttempt(0, 1, 0.5), true);
  assert.equal(resolvePenaltyAttempt(1, 1, 0.5), false);
  assert.equal(resolvePenaltyAttempt(2, 0, 0.01), false);
  assert.equal(resolvePenaltyAttempt(2.5, 0, 0.5), false);
  assert.equal(resolvePenaltyAttempt(2, 0, 1.5), false);
});

test('only fouls inside the correct attacking penalty area award a penalty', () => {
  assert.equal(isPenaltyAreaFoul(0, 24, 4, 31), true);
  assert.equal(isPenaltyAreaFoul(1, -24, -4, 31), true);
  assert.equal(isPenaltyAreaFoul(0, -24, 4, 31), false);
  assert.equal(isPenaltyAreaFoul(0, 24, 10, 31), false);
  assert.equal(isPenaltyAreaFoul(0, 19, 0, 31), false);
});

test('penalty spot is placed 11 metres from the defending goal for either side', () => {
  assert.deepEqual(getPenaltySpot(0, 31), { x: 20, z: 0 });
  assert.deepEqual(getPenaltySpot(1, 31), { x: -20, z: 0 });
});

test('penalty shootout stops when the trailing team cannot catch up', () => {
  assert.equal(isPenaltyShootoutDecided([4, 1], 7), true);
  assert.equal(isPenaltyShootoutDecided([3, 2], 7), false);
  assert.equal(isPenaltyShootoutDecided([5, 4], 9), false);
  assert.equal(isPenaltyShootoutDecided([5, 3], 9), true);
});

test('sudden death waits for both teams to take a kick in the pair', () => {
  assert.equal(isPenaltyShootoutDecided([6, 5], 11), false);
  assert.equal(isPenaltyShootoutDecided([6, 5], 12), true);
  assert.equal(isPenaltyShootoutDecided([6, 6], 12), false);
});

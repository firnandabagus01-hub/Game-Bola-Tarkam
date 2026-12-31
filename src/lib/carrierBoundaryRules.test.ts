import test from 'node:test';
import assert from 'node:assert/strict';
import { getCarrierBoundaryRestart } from './carrierBoundaryRules';

test('carrier crossing either touchline gives the throw-in to the opponents', () => {
  assert.deepEqual(getCarrierBoundaryRestart(0, 12, 23.4, 36, 23, 4.4), {
    kind: 'THROW_IN', team: 1,
  });
  assert.deepEqual(getCarrierBoundaryRestart(1, -12, -23.4, 36, 23, 4.4), {
    kind: 'THROW_IN', team: 0,
  });
});

test('defender last touch over own endline awards a corner to opponents', () => {
  assert.deepEqual(getCarrierBoundaryRestart(1, 36.4, 8, 36, 23, 4.4), {
    kind: 'CORNER', team: 0,
  });
  assert.deepEqual(getCarrierBoundaryRestart(0, -36.4, -8, 36, 23, 4.4), {
    kind: 'CORNER', team: 1,
  });
});

test('attacker last touch over opponent endline awards a goal kick to defenders', () => {
  assert.deepEqual(getCarrierBoundaryRestart(0, 36.4, 8, 36, 23, 4.4), {
    kind: 'GOAL_KICK', team: 1,
  });
  assert.deepEqual(getCarrierBoundaryRestart(1, -36.4, -8, 36, 23, 4.4), {
    kind: 'GOAL_KICK', team: 0,
  });
});

test('goal-mouth crossing is left to the goal resolver', () => {
  assert.equal(getCarrierBoundaryRestart(0, 36.4, 0, 36, 23, 4.4), null);
  assert.equal(getCarrierBoundaryRestart(1, -36.4, 2, 36, 23, 4.4), null);
});

test('inside markings and invalid coordinates do not trigger restarts', () => {
  assert.equal(getCarrierBoundaryRestart(0, 35.9, 22.9, 36, 23, 4.4), null);
  assert.equal(getCarrierBoundaryRestart(0, Number.NaN, 24, 36, 23, 4.4), null);
  assert.equal(getCarrierBoundaryRestart(0, 40, 30, 0, 23, 4.4), null);
});

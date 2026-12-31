import test from 'node:test';
import assert from 'node:assert/strict';
import { shouldSprintForBallReception } from './receiverMovement';

test('receiver jogs for a nearby interception point', () => {
  assert.equal(shouldSprintForBallReception(2.4, 1), false);
  assert.equal(shouldSprintForBallReception(2.2, 1), false);
});

test('receiver sprints for a distant interception point with stamina', () => {
  assert.equal(shouldSprintForBallReception(2.41, 1), true);
  assert.equal(shouldSprintForBallReception(5, 0.06), true);
});

test('receiver does not sprint when stamina is exhausted', () => {
  assert.equal(shouldSprintForBallReception(5, 0.05), false);
  assert.equal(shouldSprintForBallReception(5, 0), false);
});

test('invalid movement measurements never trigger sprinting', () => {
  assert.equal(shouldSprintForBallReception(Number.NaN, 1), false);
  assert.equal(shouldSprintForBallReception(5, Number.NaN), false);
});

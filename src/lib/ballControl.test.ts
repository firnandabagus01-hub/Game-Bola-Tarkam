import test from 'node:test';
import assert from 'node:assert/strict';
import { canTrapBall, getBallTrapRadius } from './ballControl';

test('intended receiver keeps priority on a fast pass', () => {
  assert.equal(canTrapBall(0.9, getBallTrapRadius(true, true), true, -1, true), true);
});

test('defender facing an incoming fast pass can intercept it', () => {
  assert.equal(canTrapBall(0.5, getBallTrapRadius(false, true), true, 0.8, false), true);
});

test('defender with back turned cannot magnetically steal a fast pass', () => {
  assert.equal(canTrapBall(0.3, getBallTrapRadius(false, true), true, -0.7, false), false);
});

test('slow loose ball remains playable regardless of facing', () => {
  assert.equal(canTrapBall(0.7, getBallTrapRadius(false, false), false, -1, false), true);
});

test('fast pass uses a tighter interception radius', () => {
  assert.ok(getBallTrapRadius(false, true) < getBallTrapRadius(false, false));
  assert.equal(canTrapBall(0.7, getBallTrapRadius(false, true), true, 1, false), false);
});

test('players outside the trap radius cannot claim the ball', () => {
  assert.equal(canTrapBall(1.1, getBallTrapRadius(true, true), true, 1, true), false);
});

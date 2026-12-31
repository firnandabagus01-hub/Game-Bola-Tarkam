import test from 'node:test';
import assert from 'node:assert/strict';
import { canChallengeForPossession, canTrapBall, getBallTrapRadius } from './ballControl';

test('intended receiver can cushion a fast pass from the side', () => {
  assert.equal(canTrapBall(0.9, getBallTrapRadius(true, true), true, -0.1, true), true);
});

test('intended receiver cannot magnetically absorb a fast pass while facing away', () => {
  assert.equal(canTrapBall(0.9, getBallTrapRadius(true, true), true, -0.6, true), false);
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

test('standing challenge succeeds only at close range and while facing the carrier', () => {
  assert.equal(canChallengeForPossession(0.62, 0.8, 0), true);
});

test('standing challenge cannot magnetically steal from the side or behind', () => {
  assert.equal(canChallengeForPossession(0.62, 0.1, 0), false);
  assert.equal(canChallengeForPossession(0.62, -0.5, 0), false);
});

test('standing challenge requires genuine close contact', () => {
  assert.equal(canChallengeForPossession(0.98, 1, 0), false);
  assert.equal(canChallengeForPossession(0.9, 1, 0), true);
});

test('standing challenge respects the ball protection lock', () => {
  assert.equal(canChallengeForPossession(0.4, 1, 0.2), false);
});

test('invalid challenge measurements are rejected safely', () => {
  assert.equal(canChallengeForPossession(Number.NaN, 1, 0), false);
  assert.equal(canChallengeForPossession(0.4, Number.NaN, 0), false);
});


test('high first touches require players to get closer than ground-ball controls', () => {
  const ground = getBallTrapRadius(true, true, 0.3);
  const chest = getBallTrapRadius(true, true, 1.25);
  const head = getBallTrapRadius(true, true, 1.9);
  assert.ok(chest < ground);
  assert.ok(head < chest);
  assert.equal(canTrapBall(head + 0.01, head, true, 0.8, true), false);
  assert.equal(canTrapBall(head - 0.01, head, true, 0.8, true), true);
});

test('invalid ball height does not create an expanded control radius', () => {
  assert.equal(getBallTrapRadius(true, true, Number.NaN), getBallTrapRadius(true, true));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { shouldBlockPassTeammate } from './passReception';

test('protects the intended receiver from teammate crowding while the pass is fast', () => {
  assert.equal(shouldBlockPassTeammate(true, true, false, false, true), true);
});

test('does not block a teammate when the committed receiver is unavailable', () => {
  assert.equal(shouldBlockPassTeammate(true, false, false, false, true), false);
  assert.equal(shouldBlockPassTeammate(true, false, true, false, true), false);
});

test('passer remains excluded while an available receiver owns the commitment', () => {
  assert.equal(shouldBlockPassTeammate(true, true, true, false, false), true);
});

test('receiver and slow loose balls do not block other teammates', () => {
  assert.equal(shouldBlockPassTeammate(true, true, false, true, true), false);
  assert.equal(shouldBlockPassTeammate(true, true, false, false, false), false);
});

test('inactive pass commitment never blocks teammates', () => {
  assert.equal(shouldBlockPassTeammate(false, true, false, false, true), false);
});

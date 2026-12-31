import test from 'node:test';
import assert from 'node:assert/strict';
import { shouldBlockCommittedTeammate } from './passReception';

test('protects the intended receiver from teammate crowding while the pass is fast', () => {
  assert.equal(shouldBlockCommittedTeammate(true, true, false, false, true), true);
});

test('does not block a teammate when the committed receiver is unavailable', () => {
  assert.equal(shouldBlockCommittedTeammate(true, false, false, false, true), false);
  assert.equal(shouldBlockCommittedTeammate(true, false, true, false, true), false);
});

test('passer remains excluded while an available receiver owns the commitment', () => {
  assert.equal(shouldBlockCommittedTeammate(true, true, true, false, false), true);
});

test('receiver and slow loose balls do not block other teammates', () => {
  assert.equal(shouldBlockCommittedTeammate(true, true, false, true, true), false);
  assert.equal(shouldBlockCommittedTeammate(true, true, false, false, false), false);
});

test('inactive ball commitment never blocks teammates', () => {
  assert.equal(shouldBlockCommittedTeammate(false, true, false, false, true), false);
});

test('throw-in commitment also yields when its receiver is unavailable', () => {
  assert.equal(shouldBlockCommittedTeammate(true, false, false, false, true), false);
  assert.equal(shouldBlockCommittedTeammate(true, true, false, false, true), true);
});

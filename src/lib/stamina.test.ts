import test from 'node:test';
import assert from 'node:assert/strict';
import { advancePlayerStamina, SPRINT_STAMINA_DRAIN_PER_SECOND, STAMINA_RECOVERY_PER_SECOND } from './stamina';

test('sprinting drains stamina gradually rather than emptying it in a few seconds', () => {
  const afterFiveSeconds = advancePlayerStamina(1, true, 5, 1);
  assert.ok(afterFiveSeconds > 0.6 && afterFiveSeconds < 0.75);
  assert.equal(advancePlayerStamina(1, true, 1, 1), 1 - SPRINT_STAMINA_DRAIN_PER_SECOND);
});

test('endurance improves sprint duration and recovery rate', () => {
  assert.ok(advancePlayerStamina(1, true, 5, 1.2) > advancePlayerStamina(1, true, 5, 0.8));
  assert.ok(advancePlayerStamina(0.2, false, 5, 1.2) > advancePlayerStamina(0.2, false, 5, 0.8));
});

test('standing and jogging restore stamina gradually and never exceed limits', () => {
  assert.equal(advancePlayerStamina(0.5, false, 1, 1), 0.5 + STAMINA_RECOVERY_PER_SECOND);
  assert.equal(advancePlayerStamina(1, false, 10, 1), 1);
  assert.equal(advancePlayerStamina(0, true, 10, 1), 0);
});

test('invalid timing and endurance values remain safe', () => {
  assert.equal(advancePlayerStamina(0.5, true, Number.NaN, 1), 0.5);
  assert.equal(advancePlayerStamina(Number.NaN, false, 1, 1), STAMINA_RECOVERY_PER_SECOND);
});

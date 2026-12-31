import test from 'node:test';
import assert from 'node:assert/strict';
import { getThroughReceiverLead } from './throughPassLead';

test('through-pass lead gives longer passes more time for a moving receiver', () => {
  const short = getThroughReceiverLead(5, 0, 8);
  const long = getThroughReceiverLead(5, 0, 24);
  assert.ok(long.x > short.x);
  assert.equal(short.z, 0);
});

test('through-pass lead remains aligned with the receiver run direction', () => {
  const lead = getThroughReceiverLead(3, -4, 18);
  assert.ok(lead.x > 0 && lead.z < 0);
  assert.ok(Math.abs(Math.hypot(lead.x, lead.z) - 2.4) < 1e-9);
});

test('through-pass lead caps displacement for sprinting receivers', () => {
  const lead = getThroughReceiverLead(20, 0, 40);
  assert.ok(Math.abs(Math.hypot(lead.x, lead.z) - 4.4) < 1e-9);
});

test('invalid movement data cannot create a runaway lead', () => {
  assert.deepEqual(getThroughReceiverLead(Number.NaN, 2, 10), { x: 0, z: 0 });
  assert.deepEqual(getThroughReceiverLead(2, 2, 10, Number.NaN), { x: 0, z: 0 });
});

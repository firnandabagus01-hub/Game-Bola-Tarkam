import test from 'node:test';
import assert from 'node:assert/strict';
import { getStandardPassReceiverLead, getThroughPassAimLead, getThroughReceiverLead } from './throughPassLead';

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

test('standard through pass uses a longer forward lead than accurate through pass', () => {
  const standard = getThroughPassAimLead(18, false);
  const accurate = getThroughPassAimLead(18, true);
  assert.ok(standard > accurate);
});

test('through-pass aim lead scales with distance and respects both mode caps', () => {
  assert.ok(getThroughPassAimLead(30, false) > getThroughPassAimLead(10, false));
  assert.equal(getThroughPassAimLead(100, false), 6.8);
  assert.equal(getThroughPassAimLead(100, true), 3.2);
  assert.equal(getThroughPassAimLead(Number.NaN, false), 0);
});

test('standard pass receiver lead follows estimated flight time', () => {
  const short = getStandardPassReceiverLead(4, 0, 0.3, 0.48);
  const long = getStandardPassReceiverLead(4, 0, 0.9, 0.48);
  assert.ok(long.x > short.x);
});

test('standard pass receiver lead respects the delivery displacement cap', () => {
  const lead = getStandardPassReceiverLead(20, 0, 1.2, 0.56);
  assert.ok(Math.abs(Math.hypot(lead.x, lead.z) - 4.4) < 1e-9);
});

test('invalid standard pass flight estimates safely produce no lead', () => {
  assert.deepEqual(getStandardPassReceiverLead(Number.NaN, 2, 0.5, 0.48), { x: 0, z: 0 });
  assert.deepEqual(getStandardPassReceiverLead(2, 2, -1, 0.48), { x: 0, z: 0 });
});

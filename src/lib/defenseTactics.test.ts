import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyActionSwipe,
  computeActiveDefenseTarget,
  findNearestTurnoverDefenderId,
  pickReplayClipKey,
} from './defenseTactics.js';

describe('classifyActionSwipe', () => {
  it('returns tap below threshold', () => {
    assert.equal(classifyActionSwipe(10, -12), 'tap');
  });

  it('classifies vertical up and down swipes reliably', () => {
    assert.equal(classifyActionSwipe(8, -32), 'up');
    assert.equal(classifyActionSwipe(-10, 34), 'down');
  });

  it('classifies horizontal and diagonal swipes', () => {
    assert.equal(classifyActionSwipe(38, 4), 'right');
    assert.equal(classifyActionSwipe(-40, -6), 'left');
    assert.equal(classifyActionSwipe(28, -28), 'diagonal');
  });
});

describe('computeActiveDefenseTarget', () => {
  it('pulls the last defender centrally into the lane instead of staying stranded in a corner', () => {
    const res = computeActiveDefenseTarget({
      role: 'DEFENDER',
      attackDir: 1,
      carrierX: -6,
      carrierZ: 0.5,
      homeX: -14,
      homeZ: 8.5,
      playerX: -18,
      playerZ: 9.0,
      pitchHalfL: 26,
      pitchHalfW: 15,
      isLastOutfieldDefender: true,
      baseTargetX: -16,
      baseTargetZ: 8.2,
    });
    assert.equal(res.isActiveIntercept, true);
    assert.equal(res.shouldSprint, true);
    assert.ok(Math.abs(res.z) < 2.0, `Expected central intercept z, got ${res.z}`);
    assert.ok(res.x < -6, `Expected goal-side x behind carrier, got ${res.x}`);
  });

  it('cuts the passing lane between carrier and dangerous opponent for supporting defender', () => {
    const res = computeActiveDefenseTarget({
      role: 'DEFENDER',
      attackDir: 1,
      carrierX: -8,
      carrierZ: -4,
      homeX: -14,
      homeZ: 4,
      playerX: -15,
      playerZ: 5,
      pitchHalfL: 26,
      pitchHalfW: 15,
      isLastOutfieldDefender: false,
      hasDangerousOpp: true,
      mostDangerousOppX: -12,
      mostDangerousOppZ: 2,
      baseTargetX: -15,
      baseTargetZ: 4.5,
    });
    assert.equal(res.isActiveIntercept, true);
    assert.ok(res.z < 4.0, `Expected defender to shift inward into lane, got ${res.z}`);
  });
});

describe('findNearestTurnoverDefenderId', () => {
  it('chooses closest available outfield defender, excluding keeper and stunned players', () => {
    const id = findNearestTurnoverDefenderId(
      [
        { id: 0, teamId: 0, role: 'KEEPER', x: -24, z: 0, stunTimer: 0, slideTimer: 0 },
        { id: 1, teamId: 0, role: 'DEFENDER', x: -10, z: 1, stunTimer: 0, slideTimer: 0 },
        { id: 2, teamId: 0, role: 'MIDFIELDER', x: -7, z: 0, stunTimer: 0.6, slideTimer: 0 },
        { id: 3, teamId: 0, role: 'STRIKER', x: 6, z: 0, stunTimer: 0, slideTimer: 0 },
        { id: 4, teamId: 1, role: 'STRIKER', x: -8, z: 0, stunTimer: 0, slideTimer: 0 },
      ],
      0,
      -8,
      0,
      -26
    );
    assert.equal(id, 1);
  });

  it('never switches control to a stunned or sliding player, even when closer', () => {
    const id = findNearestTurnoverDefenderId(
      [
        { id: 1, teamId: 0, role: 'DEFENDER', x: -8, z: 0, stunTimer: 0.8, slideTimer: 0 },
        { id: 2, teamId: 0, role: 'MIDFIELDER', x: -14, z: 1, stunTimer: 0, slideTimer: 0 },
        { id: 3, teamId: 0, role: 'WINGER', x: -7, z: 1, stunTimer: 0, slideTimer: 0.5 },
      ],
      0, -8, 0, -26
    );
    assert.equal(id, 2);
  });

  it('returns null when no outfield player can respond or inputs are invalid', () => {
    const players = [
      { id: 1, teamId: 0 as const, role: 'DEFENDER' as const, x: -8, z: 0, stunTimer: 0.5, slideTimer: 0 },
    ];
    assert.equal(findNearestTurnoverDefenderId(players, 0, -8, 0, -26), null);
    assert.equal(findNearestTurnoverDefenderId(players, 0, Number.NaN, 0, -26), null);
  });
});

describe('pickReplayClipKey', () => {
  it('preserves the dedicated slide tackle clip instead of substituting a slow run', () => {
    assert.equal(pickReplayClipKey('run', 7.5, 'slide'), 'slide');
    assert.equal(pickReplayClipKey('slide', 7.5, 'slide'), 'slide');
    assert.equal(pickReplayClipKey('slide', 7.5), 'run');
  });

  it('uses hysteresis to prevent flickering between run, walk, and idle', () => {
    assert.equal(pickReplayClipKey('run', 3.7), 'run');
    assert.equal(pickReplayClipKey('run', 3.0), 'walk');
    assert.equal(pickReplayClipKey('walk', 0.35), 'walk');
    assert.equal(pickReplayClipKey('walk', 0.2), 'idle');
    assert.equal(pickReplayClipKey('idle', 0.4), 'idle');
    assert.equal(pickReplayClipKey('idle', 0.6), 'walk');
    assert.equal(pickReplayClipKey('walk', 4.5), 'run');
  });
});

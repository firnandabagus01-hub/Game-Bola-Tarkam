import test from 'node:test';
import assert from 'node:assert/strict';
import { getIndividualPlayerAttributes } from './individualPlayerAttributes';

test('individual attributes are deterministic for the same player', () => {
  assert.deepEqual(
    getIndividualPlayerAttributes('MIDFIELDER', 'Budi', 80),
    getIndividualPlayerAttributes('MIDFIELDER', 'Budi', 80),
  );
});

test('players in the same role receive distinct balanced attribute profiles', () => {
  const budi = getIndividualPlayerAttributes('MIDFIELDER', 'Budi', 70);
  const udin = getIndividualPlayerAttributes('MIDFIELDER', 'Udin', 70);
  assert.notDeepEqual(budi, udin);
  assert.ok(Math.abs(budi.passing - 1.18) < 0.1);
  assert.ok(Math.abs(udin.passing - 1.18) < 0.1);
});

test('role strengths remain recognisable after individual variation', () => {
  const defender = getIndividualPlayerAttributes('DEFENDER', 'Bima', 70);
  const winger = getIndividualPlayerAttributes('WINGER', 'Rizky', 70);
  assert.ok(defender.tackling > defender.finishing);
  assert.ok(winger.pace > winger.tackling);
});

test('ratings are clamped and invalid ratings fall back safely', () => {
  const low = getIndividualPlayerAttributes('STRIKER', 'Agus', -500);
  const min = getIndividualPlayerAttributes('STRIKER', 'Agus', 40);
  const high = getIndividualPlayerAttributes('STRIKER', 'Agus', 500);
  const max = getIndividualPlayerAttributes('STRIKER', 'Agus', 99);
  const invalid = getIndividualPlayerAttributes('STRIKER', 'Agus', Number.NaN);
  assert.deepEqual(low, min);
  assert.deepEqual(high, max);
  assert.deepEqual(invalid, getIndividualPlayerAttributes('STRIKER', 'Agus', 70));
});

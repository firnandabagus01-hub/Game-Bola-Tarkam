import test from 'node:test';
import assert from 'node:assert/strict';
import { TEAM_ROSTERS } from './tarkamModels';
import { getCharacterCelebrationStyle, getCharacterSignatureSkill } from './characterSignatures';

const rosterNames = [...TEAM_ROSTERS[0], ...TEAM_ROSTERS[1]].map((player) => player.name);

test('every roster character has a distinct signature skill', () => {
  const skills = rosterNames.map((name) => getCharacterSignatureSkill(name));
  assert.equal(new Set(skills).size, rosterNames.length);
});

test('keeper fallback receives a goalkeeper distribution skill', () => {
  assert.equal(getCharacterSignatureSkill('Unknown Keeper', 'KEEPER'), 'keeper_distribution');
});

test('celebrations vary by character and use supported looping clips', () => {
  const styles = rosterNames.map((name) => getCharacterCelebrationStyle(name));
  assert.ok(new Set(styles.map((style) => style.animation)).size > 1);
  assert.ok(new Set(styles.map((style) => style.spin)).size > 1);
  assert.ok(styles.every((style) => style.bounce >= 0 && style.speed > 0));
});

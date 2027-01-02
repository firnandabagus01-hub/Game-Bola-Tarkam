import test from 'node:test';
import assert from 'node:assert/strict';
import { TEAM_ROSTERS, getSkillBasedAppearance } from './tarkamModels';
import {
  GOAL_CELEBRATION_KINDS,
  GOAL_CELEBRATION_LABELS,
  getCharacterCelebrationStyle,
  getCharacterSignatureSkill,
  pickGoalCelebration,
} from './characterSignatures';

const rosterNames = [...TEAM_ROSTERS[0], ...TEAM_ROSTERS[1]].map((player) => player.name);

test('all twenty roster characters have a valid signature skill with broad skill diversity', () => {
  const skills = rosterNames.map((name) => getCharacterSignatureSkill(name));
  assert.equal(rosterNames.length, 20);
  assert.ok(skills.every((skill) => typeof skill === 'string' && skill.length > 0));
  assert.equal(new Set(skills).size, 12);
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

test('goal celebration picker rotates through all celebration variations with labels', () => {
  const picks = Array.from({ length: GOAL_CELEBRATION_KINDS.length }, (_, idx) => pickGoalCelebration('Rizky', idx));
  assert.equal(new Set(picks).size, GOAL_CELEBRATION_KINDS.length);
  for (const kind of GOAL_CELEBRATION_KINDS) {
    assert.ok(GOAL_CELEBRATION_LABELS[kind].length > 0);
  }
});

test('ordinary players keep black hair and retain their individual haircut', () => {
  const original = TEAM_ROSTERS[0].find((player) => player.name === 'Udin')!;
  const appearance = getSkillBasedAppearance(original, 79);
  assert.equal(appearance.hairColor, 0x171311);
  assert.equal(appearance.hairStyle, original.hairStyle);
});

test('ordinary roster keeps more than one natural haircut', () => {
  const styles = TEAM_ROSTERS[0].map((player) => getSkillBasedAppearance(player, 79).hairStyle);
  assert.ok(new Set(styles).size > 1);
});

test('above-average players retain distinct style and receive a dark hair tint', () => {
  const original = TEAM_ROSTERS[0].find((player) => player.name === 'Rizky')!;
  const appearance = getSkillBasedAppearance(original, 92);
  assert.equal(appearance.hairStyle, original.hairStyle);
  assert.notEqual(appearance.hairColor, 0x171311);
});

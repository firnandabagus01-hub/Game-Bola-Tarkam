import test from 'node:test';
import assert from 'node:assert/strict';
import { getCharacterCelebrationStyle, getCharacterSignatureSkill } from './characterSignatures';

test('every roster character has a distinct signature skill', () => {
  const names = ['Budi', 'Udin', 'Rizky', 'Dika', 'Bagas', 'Joko', 'Asep', 'Tono', 'Farhan', 'Gilang'];
  const skills = names.map((name) => getCharacterSignatureSkill(name));
  assert.equal(new Set(skills).size, names.length);
});

test('keeper fallback receives a goalkeeper distribution skill', () => {
  assert.equal(getCharacterSignatureSkill('Unknown Keeper', 'KEEPER'), 'keeper_distribution');
});

test('celebrations vary by character and use supported looping clips', () => {
  const names = ['Budi', 'Udin', 'Rizky', 'Dika', 'Bagas', 'Joko', 'Asep', 'Tono', 'Farhan', 'Gilang'];
  const styles = names.map((name) => getCharacterCelebrationStyle(name));
  assert.ok(new Set(styles.map((style) => style.animation)).size > 1);
  assert.ok(new Set(styles.map((style) => style.spin)).size > 1);
  assert.ok(styles.every((style) => style.bounce >= 0 && style.speed > 0));
});

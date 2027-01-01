import test from 'node:test';
import assert from 'node:assert/strict';
import {
  YOUTH_CHARACTER_ASSETS,
  validateUniqueTeamCharacterAssignments,
  isTeamRosterReady,
  type YouthCharacterAsset,
} from './youthCharacterAssets';

test('catalog keeps separately named candidate identities', () => {
  assert.ok(YOUTH_CHARACTER_ASSETS.length >= 10);
  assert.equal(new Set(YOUTH_CHARACTER_ASSETS.map((asset) => asset.id)).size, YOUTH_CHARACTER_ASSETS.length);
  assert.ok(YOUTH_CHARACTER_ASSETS.every((asset) => asset.status === 'candidate'));
});

test('unimported candidates cannot be assigned as production players', () => {
  const errors = validateUniqueTeamCharacterAssignments([
    { teamId: 'kampung-a', playerId: 'a-01', assetId: 'pm-athlete-teen-boy' },
  ]);
  assert.ok(errors.some((error) => error.includes('not approved/imported')));
});

test('one visible mesh cannot be reused by opposing teams', () => {
  const approved: YouthCharacterAsset = {
    ...YOUTH_CHARACTER_ASSETS[0],
    status: 'approved',
    localGlb: '/models/youth-candidates/athlete.glb',
  };
  const assignments = [
    { teamId: 'kampung-a', playerId: 'a-01', assetId: approved.id },
    { teamId: 'kampung-b', playerId: 'b-01', assetId: approved.id },
  ];
  const errors = validateUniqueTeamCharacterAssignments(assignments, [approved]);
  assert.ok(errors.some((error) => error.includes('Visible character mesh reused')));
});

test('a distinct approved mesh can be assigned once', () => {
  const approved: YouthCharacterAsset = {
    ...YOUTH_CHARACTER_ASSETS[0],
    status: 'approved',
    localGlb: '/models/youth-candidates/athlete.glb',
  };
  assert.deepEqual(
    validateUniqueTeamCharacterAssignments([
      { teamId: 'kampung-a', playerId: 'a-01', assetId: approved.id },
    ], [approved]),
    [],
  );
});

test('a team roster is not ready while its assets are only candidates', () => {
  const assignments = Array.from({ length: 10 }, (_, index) => ({
    teamId: 'kampung-a',
    playerId: `a-${index + 1}`,
    assetId: YOUTH_CHARACTER_ASSETS[index].id,
  }));
  assert.equal(isTeamRosterReady('kampung-a', assignments), false);
});

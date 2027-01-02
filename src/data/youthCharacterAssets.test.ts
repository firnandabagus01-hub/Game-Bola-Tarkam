import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { auditHumanoidBoneNames } from '../lib/characterRigValidation';
import {
  YOUTH_CHARACTER_ASSETS,
  validateUniqueTeamCharacterAssignments,
  isTeamRosterReady,
  type YouthCharacterAsset,
} from './youthCharacterAssets';

test('catalog contains only distinct male child candidates', () => {
  assert.equal(YOUTH_CHARACTER_ASSETS.length, 3);
  assert.equal(new Set(YOUTH_CHARACTER_ASSETS.map((asset) => asset.id)).size, 3);
  assert.equal(YOUTH_CHARACTER_ASSETS.filter((asset) => asset.bodyPresentation === 'child-boy').length, 2);
  assert.equal(YOUTH_CHARACTER_ASSETS.filter((asset) => asset.bodyPresentation === 'adult-reference').length, 1);
});

test('imported 80-bone models record verified fingers but incomplete toe articulation', () => {
  for (const asset of YOUTH_CHARACTER_ASSETS) {
    assert.equal(asset.boneCount, 80);
    assert.equal(asset.status, 'imported');
    assert.equal(asset.rigCompleteness, 'unverified');
    assert.equal(asset.fingerBones, 'complete');
    assert.equal(asset.toeBones, 'base-only');
    assert.equal(asset.includedAnimations, 0);
    assert.ok(asset.localGlb);
    assert.ok(validateUniqueTeamCharacterAssignments([
      { teamId: 'kampung-a', playerId: 'a-01', assetId: asset.id },
    ]).some((error) => error.includes('complete head-to-toe rig QA')));
  }
});

test('a complete rig can be assigned once but not reused by another team', () => {
  const approved: YouthCharacterAsset = {
    ...YOUTH_CHARACTER_ASSETS[0],
    status: 'approved',
    localGlb: '/models/youth-candidates/male-child-01.glb',
    rigCompleteness: 'complete',
    fingerBones: 'complete',
    toeBones: 'complete',
    faceBones: 'complete',
  };
  const assignments = [
    { teamId: 'kampung-a', playerId: 'a-01', assetId: approved.id },
    { teamId: 'kampung-b', playerId: 'b-01', assetId: approved.id },
  ];
  assert.ok(validateUniqueTeamCharacterAssignments(assignments, [approved])
    .some((error) => error.includes('Visible character mesh reused')));
  assert.deepEqual(validateUniqueTeamCharacterAssignments([
    { teamId: 'kampung-a', playerId: 'a-01', assetId: approved.id },
  ], [approved]), []);
});

test('roster cannot become ready while the candidate rigs are unverified', () => {
  const assignments = YOUTH_CHARACTER_ASSETS.map((asset, index) => ({
    teamId: 'kampung-a',
    playerId: `a-${index + 1}`,
    assetId: asset.id,
  }));
  assert.equal(isTeamRosterReady('kampung-a', assignments, 2), false);
});

function readGlbJson(relativePath: string): any {
  const data = readFileSync(resolve(process.cwd(), 'public', relativePath.replace(/^[/]/, '')));
  assert.equal(data.toString('ascii', 0, 4), 'glTF', `${relativePath} must be a binary GLB`);
  assert.equal(data.readUInt32LE(4), 2, `${relativePath} must use GLB v2`);
  assert.equal(data.readUInt32LE(8), data.length, `${relativePath} declared length must match`);
  let offset = 12;
  while (offset + 8 <= data.length) {
    const length = data.readUInt32LE(offset);
    const type = data.readUInt32LE(offset + 4);
    const chunk = data.subarray(offset + 8, offset + 8 + length);
    if (type === 0x4e4f534a) return JSON.parse(chunk.toString('utf8').replace(/\\0+$/, '').trim());
    offset += 8 + length;
  }
  throw new Error(`GLB JSON chunk missing: ${relativePath}`);
}

// Binary asset regression: metadata is read from the checked-in GLBs, not copied from the catalogue.
test('both imported child GLBs have verified body and finger chains, toe-base-only limitation', () => {
  const childAssets = YOUTH_CHARACTER_ASSETS.filter((asset) => asset.bodyPresentation === 'child-boy');
  assert.equal(childAssets.length, 2);
  for (const asset of childAssets) {
    const gltf = readGlbJson(asset.localGlb!);
    assert.equal((gltf.skins ?? []).length, 1, `${asset.displayName} must have one skin`);
    const skin = gltf.skins[0];
    const names = (skin.joints ?? []).map((index: number) => gltf.nodes?.[index]?.name ?? '');
    assert.equal(names.length, 80, `${asset.displayName} skin joint count`);
    assert.equal(new Set(names).size, 80, `${asset.displayName} joint names must be unique`);

    const rig = auditHumanoidBoneNames(names);
    assert.deepEqual(rig.missingBody, [], `${asset.displayName} body chain`);
    assert.deepEqual(rig.missingFingerSegments, [], `${asset.displayName} 30 articulated finger segments`);
    assert.deepEqual(rig.toeBaseOnly.sort(), ['left', 'right'], `${asset.displayName} toe bases`);
    assert.deepEqual(rig.missingToeSegments.sort(), ['left toe end', 'right toe end'], `${asset.displayName} missing toe tips`);

    const facialNodes = names.filter((name: string) => /jaw|mouth|masseter|caninus|nose|eyebrow|cheek|lip|eye|tongue/i.test(name));
    assert.ok(facialNodes.length >= 20, `${asset.displayName} should contain facial rig nodes; weights still need runtime inspection`);
    assert.equal((gltf.animations ?? []).length, 0, `${asset.displayName} has no embedded animation clips`);

    const inverseBind = gltf.accessors?.[skin.inverseBindMatrices];
    assert.equal(inverseBind?.type, 'MAT4', `${asset.displayName} inverse bind matrix type`);
    assert.equal(inverseBind?.count, names.length, `${asset.displayName} inverse bind matrix count`);
    const primitives = (gltf.meshes ?? []).flatMap((mesh: any) => mesh.primitives ?? []);
    assert.ok(primitives.length > 0, `${asset.displayName} must contain mesh primitives`);
    assert.ok(primitives.every((primitive: any) => primitive.attributes?.JOINTS_0 !== undefined && primitive.attributes?.WEIGHTS_0 !== undefined), `${asset.displayName} must contain skin joint and weight attributes`);
  }
});

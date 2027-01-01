import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { auditHumanoidBoneNames } from '../src/lib/characterRigValidation';

function readGlbJson(path: string): any {
  const data = readFileSync(path);
  if (data.toString('ascii', 0, 4) !== 'glTF') throw new Error('Not a binary glTF (.glb) file');
  if (data.readUInt32LE(4) !== 2) throw new Error('Only GLB version 2 is supported');
  const declaredLength = data.readUInt32LE(8);
  if (declaredLength !== data.length) throw new Error('GLB declared length does not match file size');

  let offset = 12;
  while (offset + 8 <= data.length) {
    const length = data.readUInt32LE(offset);
    const type = data.readUInt32LE(offset + 4);
    const chunk = data.subarray(offset + 8, offset + 8 + length);
    if (type === 0x4e4f534a) return JSON.parse(chunk.toString('utf8').replace(/\0+$/, '').trim());
    offset += 8 + length;
  }
  throw new Error('GLB JSON chunk was not found');
}

const file = process.argv[2];
if (!file) {
  process.stderr.write('Usage: npm run validate:character-rig -- path/to/model.glb\n');
  process.exit(2);
}

try {
  const gltf = readGlbJson(resolve(file));
  const jointIndices = new Set<number>((gltf.skins ?? []).flatMap((skin: any) => skin.joints ?? []));
  const names = [...jointIndices].map((index) => gltf.nodes?.[index]?.name ?? '');
  const audit = auditHumanoidBoneNames(names);
  const hasSkin = (gltf.skins ?? []).length > 0;
  const hasInverseBindMatrices = (gltf.skins ?? []).every((skin: any) => {
    // glTF permits omission when inverse bind matrices are identity matrices.
    if (skin.inverseBindMatrices === undefined) return true;
    const accessor = gltf.accessors?.[skin.inverseBindMatrices];
    return Number.isInteger(skin.inverseBindMatrices)
      && accessor?.type === 'MAT4'
      && accessor?.count === (skin.joints ?? []).length;
  });
  const weightedPrimitives = (gltf.meshes ?? []).flatMap((mesh: any) => mesh.primitives ?? []);
  const hasJointWeights = weightedPrimitives.length > 0 && weightedPrimitives.every((primitive: any) =>
    primitive.attributes?.JOINTS_0 !== undefined && primitive.attributes?.WEIGHTS_0 !== undefined
  );

  process.stdout.write(`GLB: ${file}\nBones in skin: ${names.length}\nFinger chains: ${audit.missingFingerSegments.length === 0 ? 'PASS' : 'FAIL'}\nToe articulation: ${audit.missingToeSegments.length === 0 ? (audit.toeBaseOnly.length ? 'BASE + END PASS' : 'PASS') : audit.toeBaseOnly.length ? 'BASE-ONLY' : 'FAIL'}\nBody chain: ${audit.missingBody.length === 0 ? 'PASS' : 'FAIL'}\nSkin present: ${hasSkin ? 'YES' : 'NO'}\nInverse bind matrices: ${hasInverseBindMatrices ? 'YES' : 'NO'}\nJoint/weight attributes: ${hasJointWeights ? 'YES' : 'NO'}\nEmbedded animations: ${(gltf.animations ?? []).length}\n`);
  if (!audit.complete || !hasSkin || !hasInverseBindMatrices || !hasJointWeights) {
    process.stderr.write(`Missing requirements:\n- ${audit.missing.join('\n- ') || 'None'}\n`);
    process.exitCode = 1;
  } else {
    process.stdout.write('RIG_NAME_AND_SKIN_GATE_PASS (visual deformation and goalkeeper ball tests still required)\n');
  }
} catch (error) {
  process.stderr.write(`Rig validation failed: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
}

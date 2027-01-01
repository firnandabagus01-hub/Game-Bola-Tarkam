import test from 'node:test';
import assert from 'node:assert/strict';
import { auditHumanoidBoneNames } from './characterRigValidation';

const completeNames = [
  'mixamorigHips','mixamorigSpine','mixamorigSpine2','mixamorigNeck','mixamorigHead',
  ...['Left','Right'].flatMap((side) => [
    `mixamorig${side}Shoulder`,`mixamorig${side}Arm`,`mixamorig${side}ForeArm`,`mixamorig${side}Hand`,
    `mixamorig${side}UpLeg`,`mixamorig${side}Leg`,`mixamorig${side}Foot`,
    ...['Thumb','Index','Middle','Ring','Pinky'].flatMap((finger) =>
      [1,2,3].map((segment) => `mixamorig${side}Hand${finger}${segment}`)),
    `mixamorig${side}ToeBase`,`mixamorig${side}Toe_End`,
  ]),
];

test('complete head-to-toe rig passes articulated fingers and toes', () => {
  const result = auditHumanoidBoneNames(completeNames);
  assert.equal(result.complete, true);
  assert.deepEqual(result.missing, []);
});

test('missing one finger segment or toe articulation blocks the rig', () => {
  const incomplete = completeNames.filter((name) =>
    name !== 'mixamorigLeftHandPinky3' && name !== 'mixamorigRightToe_End');
  const result = auditHumanoidBoneNames(incomplete);
  assert.equal(result.complete, false);
  assert.ok(result.missingFingerSegments.includes('left pinky segment 3'));
  assert.ok(result.missingToeSegments.includes('right toe end'));
});

test('body-chain report is independent from finger and toe failures', () => {
  const incomplete = completeNames.filter((name) =>
    name !== 'mixamorigLeftHandPinky3' && name !== 'mixamorigRightToe_End');
  const result = auditHumanoidBoneNames(incomplete);
  assert.deepEqual(result.missingBody, []);
  assert.equal(result.missing.length, 2);
});

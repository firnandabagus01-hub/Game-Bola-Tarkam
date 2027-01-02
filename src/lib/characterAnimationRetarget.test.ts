import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  auditAnimationRigCompatibility,
  auditClipDeformation,
  auditClipTransition,
  buildYouthFootballTestClips,
  canonicalHumanoidBone,
  retargetClipToTargetRig,
  verifyRetargetedAnimationClip,
  YOUTH_FOOTBALL_CLIP_META,
  type YouthFootballClipId,
} from './characterAnimationRetarget';

test('canonical humanoid mapping preserves all 40 finger joints across Biped and Mixamo naming', () => {
  const fingers = ['thumb', 'index', 'middle', 'ring', 'pinky'] as const;
  const sides = ['left', 'right'] as const;
  for (const side of sides) {
    for (const finger of fingers) {
      for (let segment = 1; segment <= 4; segment++) {
        const key = `${side}${finger}${segment}`;
        const semanticName = `${side === 'left' ? 'Left' : 'Right'}Hand${finger[0].toUpperCase()}${finger.slice(1)}${segment}`;
        assert.equal(canonicalHumanoidBone(semanticName), key, semanticName);
      }
    }
  }

  const bipedFingerNames = [
    'Bip02 L Finger0', 'Bip02 L Finger01', 'Bip02 L Finger02', 'Bip02 L Finger03',
    'Bip02 R Finger4', 'Bip02 R Finger41', 'Bip02 R Finger42', 'Bip02 R Finger43',
  ];
  assert.deepEqual(
    bipedFingerNames.map(canonicalHumanoidBone),
    ['leftthumb1', 'leftthumb2', 'leftthumb3', 'leftthumb4', 'rightpinky1', 'rightpinky2', 'rightpinky3', 'rightpinky4'],
  );
});

function createSyntheticBipedRig(prefix: 'Bip02' | 'Bip01', scale = 1): THREE.Group {
  const root = new THREE.Group();
  root.name = `${prefix}Root`;

  const bip = new THREE.Bone();
  bip.name = prefix;
  bip.position.set(0, 0.707 * scale, 0);
  // 3ds Max Biped root orientation (local +X along bone up)
  bip.quaternion.set(-0.5, -0.5, -0.5, 0.5);
  root.add(bip);

  const pelvis = new THREE.Bone();
  pelvis.name = `${prefix} Pelvis`;
  pelvis.quaternion.set(-0.5, -0.5, -0.5, 0.5);
  bip.add(pelvis);

  const spine = new THREE.Bone();
  spine.name = `${prefix} Spine`;
  spine.position.set(0.095 * scale, -0.001 * scale, 0);
  pelvis.add(spine);

  const spine1 = new THREE.Bone();
  spine1.name = `${prefix} Spine1`;
  spine1.position.set(0.121 * scale, 0, 0);
  spine.add(spine1);

  const spine2 = new THREE.Bone();
  spine2.name = `${prefix} Spine2`;
  spine2.position.set(0.121 * scale, 0, 0);
  spine1.add(spine2);

  const neck = new THREE.Bone();
  neck.name = `${prefix} Neck`;
  neck.position.set(0.157 * scale, 0.012 * scale, 0);
  spine2.add(neck);

  const head = new THREE.Bone();
  head.name = `${prefix} Head`;
  head.position.set(0.055 * scale, 0, 0);
  neck.add(head);

  // Arms in A-pose
  const lClav = new THREE.Bone();
  lClav.name = `${prefix} L Clavicle`;
  lClav.position.set(-0.049 * scale, 0.006 * scale, 0.058 * scale);
  lClav.quaternion.set(0.614, -0.114, 0.771, 0.125).normalize();
  neck.add(lClav);

  const lUpper = new THREE.Bone();
  lUpper.name = `${prefix} L UpperArm`;
  lUpper.position.set(0.111 * scale, 0, 0);
  lUpper.quaternion.set(0.09, 0.267, -0.03, 0.959).normalize();
  lClav.add(lUpper);

  const lFore = new THREE.Bone();
  lFore.name = `${prefix} L Forearm`;
  lFore.position.set(0.22 * scale, 0, 0);
  lUpper.add(lFore);

  const lHand = new THREE.Bone();
  lHand.name = `${prefix} L Hand`;
  lHand.position.set(0.214 * scale, 0, 0);
  lFore.add(lHand);

  const rClav = new THREE.Bone();
  rClav.name = `${prefix} R Clavicle`;
  rClav.position.set(-0.049 * scale, 0.006 * scale, -0.058 * scale);
  rClav.quaternion.set(-0.614, 0.114, 0.771, 0.125).normalize();
  neck.add(rClav);

  const rUpper = new THREE.Bone();
  rUpper.name = `${prefix} R UpperArm`;
  rUpper.position.set(0.111 * scale, 0, 0);
  rUpper.quaternion.set(-0.09, -0.267, -0.03, 0.959).normalize();
  rClav.add(rUpper);

  const rFore = new THREE.Bone();
  rFore.name = `${prefix} R Forearm`;
  rFore.position.set(0.22 * scale, 0, 0);
  rUpper.add(rFore);

  const rHand = new THREE.Bone();
  rHand.name = `${prefix} R Hand`;
  rHand.position.set(0.214 * scale, 0, 0);
  rFore.add(rHand);

  // Legs parented under Spine (matches real Male_Child_01/02 & Sports_Male_02!)
  const lThigh = new THREE.Bone();
  lThigh.name = `${prefix} L Thigh`;
  lThigh.position.set(-0.095 * scale, -0.003 * scale, 0.07 * scale);
  lThigh.quaternion.set(0.002, 0.99, 0.138, -0.026).normalize();
  spine.add(lThigh);

  const lCalf = new THREE.Bone();
  lCalf.name = `${prefix} L Calf`;
  lCalf.position.set(0.315 * scale, 0, 0);
  lThigh.add(lCalf);

  const lFoot = new THREE.Bone();
  lFoot.name = `${prefix} L Foot`;
  lFoot.position.set(0.313 * scale, 0, 0);
  lCalf.add(lFoot);

  const lToe = new THREE.Bone();
  lToe.name = `${prefix} L Toe0`;
  lToe.position.set(0.08 * scale, 0.108 * scale, 0);
  lFoot.add(lToe);

  const rThigh = new THREE.Bone();
  rThigh.name = `${prefix} R Thigh`;
  rThigh.position.set(-0.095 * scale, -0.003 * scale, -0.07 * scale);
  rThigh.quaternion.set(0.002, 0.99, -0.138, 0.026).normalize();
  spine.add(rThigh);

  const rCalf = new THREE.Bone();
  rCalf.name = `${prefix} R Calf`;
  rCalf.position.set(0.315 * scale, 0, 0);
  rThigh.add(rCalf);

  const rFoot = new THREE.Bone();
  rFoot.name = `${prefix} R Foot`;
  rFoot.position.set(0.313 * scale, 0, 0);
  rCalf.add(rFoot);

  const rToe = new THREE.Bone();
  rToe.name = `${prefix} R Toe0`;
  rToe.position.set(0.08 * scale, 0.108 * scale, 0);
  rFoot.add(rToe);

  root.updateMatrixWorld(true);
  return root;
}

function createSyntheticLegacySource(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'CharacterArmature';

  const hips = new THREE.Bone();
  hips.name = 'Hips';
  hips.position.set(0, 0.92, 0);
  root.add(hips);

  const abdomen = new THREE.Bone();
  abdomen.name = 'Abdomen';
  abdomen.position.set(0, 0.12, 0);
  hips.add(abdomen);

  const torso = new THREE.Bone();
  torso.name = 'Torso';
  torso.position.set(0, 0.16, 0);
  abdomen.add(torso);

  const chest = new THREE.Bone();
  chest.name = 'Chest';
  chest.position.set(0, 0.2, 0);
  torso.add(chest);

  const lUpperLeg = new THREE.Bone();
  lUpperLeg.name = 'UpperLeg.L';
  lUpperLeg.position.set(0.11, -0.05, 0);
  hips.add(lUpperLeg);

  const lLowerLeg = new THREE.Bone();
  lLowerLeg.name = 'LowerLeg.L';
  lLowerLeg.position.set(0, -0.44, 0);
  lUpperLeg.add(lLowerLeg);

  const lFoot = new THREE.Bone();
  lFoot.name = 'Foot.L';
  lFoot.position.set(0.11, 0.02, 0);
  root.add(lFoot); // IK foot under Root like casual_character.glb!

  const rUpperArm = new THREE.Bone();
  rUpperArm.name = 'UpperArm.R';
  rUpperArm.position.set(-0.2, 0.12, 0);
  chest.add(rUpperArm);

  const rLowerArm = new THREE.Bone();
  rLowerArm.name = 'LowerArm.R';
  rLowerArm.position.set(0, -0.25, 0);
  rUpperArm.add(rLowerArm);

  const rWrist = new THREE.Bone();
  rWrist.name = 'Wrist.R';
  rWrist.position.set(0, -0.24, 0);
  rLowerArm.add(rWrist);

  root.updateMatrixWorld(true);
  return root;
}

test('canonicalizes common Mixamo, CharacterArmature, Bip01, and Bip02 humanoid names', () => {
  assert.equal(canonicalHumanoidBone('mixamorigHips'), 'hips');
  assert.equal(canonicalHumanoidBone('Bip02 Pelvis'), 'hips');
  assert.equal(canonicalHumanoidBone('Bip01 Spine1'), 'spine1');
  assert.equal(canonicalHumanoidBone('Abdomen'), 'spine');
  assert.equal(canonicalHumanoidBone('Torso'), 'spine1');
  assert.equal(canonicalHumanoidBone('mixamorigLeftForeArm'), 'leftforearm');
  assert.equal(canonicalHumanoidBone('Bip02 R UpperArm'), 'rightupperarm');
  assert.equal(canonicalHumanoidBone('Wrist.R'), 'righthand');
  assert.equal(canonicalHumanoidBone('UpperLeg.L'), 'leftupperleg');
  assert.equal(canonicalHumanoidBone('LowerLeg.R'), 'rightlowerleg');
  assert.equal(canonicalHumanoidBone('Bip02 L Calf'), 'leftlowerleg');
  assert.equal(canonicalHumanoidBone('Bip02 L Toe0'), 'lefttoe');
  assert.equal(canonicalHumanoidBone('mixamorigRightFoot'), 'rightfoot');
  // Must NOT misclassify Root or facial bones as limbs
  assert.equal(canonicalHumanoidBone('Root'), '');
  assert.equal(canonicalHumanoidBone('Bip02 LEye'), '');
  assert.equal(canonicalHumanoidBone('Bip02 RMasseter'), '');
  assert.equal(canonicalHumanoidBone('Bip02 L Finger01'), 'leftthumb2');
});

test('reports compatible body joints without claiming a retarget has happened', () => {
  const result = auditAnimationRigCompatibility(
    'legacy',
    ['mixamorigHips', 'mixamorigSpine', 'mixamorigLeftArm', 'mixamorigRightArm'],
    ['Bip02 Pelvis', 'Bip02 Spine', 'Bip02 L UpperArm', 'Bip02 R UpperArm', 'Bip02 Head'],
    12,
  );
  assert.equal(result.matchedBones, 4);
  assert.equal(result.targetBones, 5);
  assert.deepEqual(result.unmatchedTarget, ['Bip02 Head']);
  assert.equal(result.sourceAnimations, 12);
});

test('world-space delta quaternion retargeter transfers rotation delta across mismatched rest orientations without distorting bone lengths', () => {
  const src = createSyntheticLegacySource();
  const tgt = createSyntheticBipedRig('Bip02', 1.0);

  const lUpperSrc = src.getObjectByName('UpperLeg.L')!;
  const q0 = lUpperSrc.quaternion.clone();
  const delta = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.6);
  const q1 = q0.clone().premultiply(delta).normalize();

  const srcClip = new THREE.AnimationClip('test_swing', 0.5, [
    new THREE.QuaternionKeyframeTrack(
      'UpperLeg.L.quaternion',
      [0, 0.25, 0.5],
      [q0.x, q0.y, q0.z, q0.w, q1.x, q1.y, q1.z, q1.w, q0.x, q0.y, q0.z, q0.w],
    ),
    new THREE.VectorKeyframeTrack(
      'Hips.position',
      [0, 0.25, 0.5],
      [0, 0.92, 0, 0, 1.02, 0, 0, 0.92, 0],
    ),
  ]);

  const lThighTgt = tgt.getObjectByName('Bip02 L Thigh')!;
  const tgtRestWorldQ = lThighTgt.getWorldQuaternion(new THREE.Quaternion());
  const tgtRestHipPos = tgt.getObjectByName('Bip02 Pelvis')!.getWorldPosition(new THREE.Vector3());

  const result = retargetClipToTargetRig(src, srcClip, tgt, {
    clipName: 'retargeted_jump_swing',
    sampleFps: 20,
    armRelaxRad: 0,
  });

  assert.ok(result.mappedBones.includes('leftupperleg'));
  assert.ok(result.mappedBones.includes('hips'));
  assert.ok(result.mappedBones.includes('righthand'));
  assert.ok(result.hipScale > 0.6 && result.hipScale < 0.95);
  assert.equal(result.rootMotionTransferred, false, 'hips.position must not be misclassified as scene root motion');
  assert.equal(result.rootMotionNodeName, null);
  assert.ok(result.sourceTrackCount >= 2);
  assert.ok(result.animatedBones.includes('leftupperleg'), 'diagnostics must identify the moving leg');
  assert.ok(result.maxRotationRad > 0.4, 'diagnostics must report meaningful angular motion');
  assert.ok(result.bodyRegionCoverage.includes('leftLeg'), 'diagnostics must report active body regions');

  const mixer = new THREE.AnimationMixer(tgt);
  mixer.clipAction(result.clip).play();
  mixer.setTime(0.25);
  tgt.updateMatrixWorld(true);

  const tgtMidWorldQ = lThighTgt.getWorldQuaternion(new THREE.Quaternion());
  const observedDelta = tgtMidWorldQ.clone().multiply(tgtRestWorldQ.clone().invert()).normalize();
  const angleError = observedDelta.angleTo(delta);
  assert.ok(angleError < 0.02, `Expected world-space delta match <0.02 rad, got ${angleError}`);

  const tgtMidHipPos = tgt.getObjectByName('Bip02 Pelvis')!.getWorldPosition(new THREE.Vector3());
  const expectedLift = 0.1 * result.hipScale;
  assert.ok(Math.abs((tgtMidHipPos.y - tgtRestHipPos.y) - expectedLift) < 0.01);

  mixer.stopAllAction();
  mixer.uncacheRoot(tgt);

  const report = verifyRetargetedAnimationClip(tgt, result.clip, 'Test Swing', 'legacy');
  assert.equal(report.status, 'PASS');
  assert.equal(report.finiteValues, true);
  assert.equal(report.quaternionsNormalized, true);
  assert.ok(report.maxBoneLengthDrift < 0.002);
  assert.ok(report.maxScaleDrift < 0.001);
});

test('retargeter transfers source scene root translation into the target root track exactly once', () => {
  const src = new THREE.Group();
  const armature = createSyntheticLegacySource();
  src.add(armature); // Match GLTFLoader: a static scene wrapper contains the animated armature.
  const tgt = createSyntheticBipedRig('Bip02', 1.0);
  const srcClip = new THREE.AnimationClip('root_translation', 0.5, [
    new THREE.VectorKeyframeTrack(
      'CharacterArmature.position',
      [0, 0.25, 0.5],
      [0, 0, 0, 0.1, 0, 0, 0.2, 0, 0],
    ),
  ]);

  const result = retargetClipToTargetRig(src, srcClip, tgt, {
    clipName: 'root_translation_retargeted',
    sampleFps: 20,
    armRelaxRad: 0,
  });

  assert.equal(result.rootMotionTransferred, true);
  assert.equal(result.rootMotionNodeName, 'CharacterArmature');
  assert.ok(result.rootTravel > 0.09, 'diagnostics must report transferred root travel');
  const rootTrack = result.clip.tracks.find((track) => track.name === 'Bip02Root.position');
  assert.ok(rootTrack, 'target root translation track must be generated');

  const mixer = new THREE.AnimationMixer(tgt);
  mixer.clipAction(result.clip).play();
  mixer.setTime(0.25);
  tgt.updateMatrixWorld(true);

  const expectedRootX = 0.1 * result.hipScale;
  assert.ok(
    Math.abs(tgt.position.x - expectedRootX) < 0.002,
    `expected root X ${expectedRootX.toFixed(4)}, got ${tgt.position.x.toFixed(4)}`,
  );

  mixer.stopAllAction();
  mixer.uncacheRoot(tgt);
});

test('all 29 youth football biomechanics clips verify cleanly on Bip02 and Bip01 rigs without distortion, ground penetration, or joint issues', () => {
  for (const [prefix, scale] of [['Bip02', 1.0], ['Bip01', 1.266]] as const) {
    const rig = createSyntheticBipedRig(prefix, scale);
    const clips = buildYouthFootballTestClips(rig, 24);
    assert.equal(Object.keys(clips).length, YOUTH_FOOTBALL_CLIP_META.length);
    assert.equal(Object.keys(clips).length, 29);
    for (const meta of YOUTH_FOOTBALL_CLIP_META) {
      const report = verifyRetargetedAnimationClip(rig, clips[meta.id], meta.label, 'football');
      assert.equal(report.status, 'PASS', `${prefix} ${meta.id} failed: ${report.notes.join('; ')}`);
      assert.equal(report.finiteValues, true);
      assert.equal(report.quaternionsNormalized, true);
      assert.ok(report.movedJoints >= 10, `${prefix} ${meta.id} expected >=10 moved joints, got ${report.movedJoints}`);
      assert.ok(report.maxBoneLengthDrift < 0.002, `${prefix} ${meta.id} bone drift ${report.maxBoneLengthDrift}`);
      assert.ok(report.maxScaleDrift < 0.001, `${prefix} ${meta.id} scale drift ${report.maxScaleDrift}`);
      assert.ok(
        report.maxGroundPenetration <= 0.015,
        `${prefix} ${meta.id} penetrated ground by ${(report.maxGroundPenetration * 100).toFixed(2)}cm`,
      );
      assert.deepEqual(
        report.jointLimitIssues,
        [],
        `${prefix} ${meta.id} joint limit issues: ${report.jointLimitIssues.join('; ')}`,
      );
      if (
        meta.id === 'idle' ||
        meta.id === 'walk' ||
        meta.id === 'backpedal' ||
        meta.id === 'turn_cut' ||
        meta.id === 'dribble' ||
        meta.id === 'kick' ||
        meta.id === 'gk_ready'
      ) {
        assert.ok(
          report.maxFloatGap <= 0.035,
          `${prefix} ${meta.id} floated by ${(report.maxFloatGap * 100).toFixed(2)}cm`,
        );
      }
    }
  }
});

test('key football animation transitions audit cleanly including prone and supine fall-to-getup pairs', () => {
  const rig = createSyntheticBipedRig('Bip02', 1.0);
  const clips = buildYouthFootballTestClips(rig, 24);
  const pairs: ReadonlyArray<[YouthFootballClipId, YouthFootballClipId, string]> = [
    ['idle', 'walk', 'Idle → Berjalan'],
    ['walk', 'run', 'Berjalan → Berlari'],
    ['run', 'sprint', 'Berlari → Sprint'],
    ['run', 'dribble', 'Berlari → Dribble'],
    ['dribble', 'kick', 'Dribble → Menendang'],
    ['run', 'tackle_slide', 'Berlari → Sliding'],
    ['fall', 'getup', 'Jatuh → Bangkit'],
    ['fall_backward', 'getup_from_back', 'Jatuh Belakang → Bangkit Terlentang'],
    ['gk_ready', 'gk_dive', 'Kiper Siap → Dive'],
    ['celebration', 'idle', 'Selebrasi → Idle'],
  ];

  for (const [fromId, toId, label] of pairs) {
    const rep = auditClipTransition(rig, clips[fromId], fromId, clips[toId], toId, label);
    assert.equal(rep.status, 'PASS', `${label} failed (${rep.status}): ${rep.note}`);
    if (fromId === 'fall' && toId === 'getup') {
      assert.ok(rep.hipDeltaY < 0.1, `Expected fall→getup hipDeltaY < 0.10, got ${rep.hipDeltaY}`);
      assert.ok(rep.headDeltaY < 0.12, `Expected fall→getup headDeltaY < 0.12, got ${rep.headDeltaY}`);
    }
  }

  const defReport = auditClipDeformation(rig, clips.celebration, 'Selebrasi V-Jump');
  assert.equal(defReport.status, 'PASS');
});

test('fall ends prone on the ground, getup starts from matching prone posture and returns to standing idle', () => {
  const rig = createSyntheticBipedRig('Bip02', 1.0);
  const clips = buildYouthFootballTestClips(rig, 30);
  const hips = rig.getObjectByName('Bip02 Pelvis')!;
  const head = rig.getObjectByName('Bip02 Head')!;
  const wp = new THREE.Vector3();

  const samplePose = (clip: THREE.AnimationClip, t: number, once: boolean) => {
    const mixer = new THREE.AnimationMixer(rig);
    const action = mixer.clipAction(clip);
    action.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity);
    action.clampWhenFinished = once;
    action.play();
    mixer.setTime(t);
    rig.updateMatrixWorld(true);
    const hipY = hips.getWorldPosition(wp).y;
    const headY = head.getWorldPosition(wp).y;
    mixer.stopAllAction();
    mixer.uncacheRoot(rig);
    return { hipY, headY };
  };

  const idleStart = samplePose(clips.idle, 0, false);
  const fallStart = samplePose(clips.fall, 0, true);
  const fallEnd = samplePose(clips.fall, clips.fall.duration, true);
  const getupStart = samplePose(clips.getup, 0, true);
  const getupMid = samplePose(clips.getup, clips.getup.duration * 0.5, true);
  const getupEnd = samplePose(clips.getup, clips.getup.duration, true);

  assert.ok(fallEnd.headY < fallStart.headY - 0.65, `Expected fall to lower head substantially, got ${fallStart.headY} -> ${fallEnd.headY}`);
  assert.ok(Math.abs(fallEnd.hipY - getupStart.hipY) < 0.08, `Expected fall@end hipY (${fallEnd.hipY}) close to getup@0 (${getupStart.hipY})`);
  assert.ok(Math.abs(fallEnd.headY - getupStart.headY) < 0.08, `Expected fall@end headY (${fallEnd.headY}) close to getup@0 (${getupStart.headY})`);
  assert.ok(getupMid.headY > getupStart.headY + 0.45, `Expected getup@50% to rise smoothly, got ${getupStart.headY} -> ${getupMid.headY}`);
  assert.ok(Math.abs(getupEnd.hipY - idleStart.hipY) < 0.04, `Expected getup@end hipY (${getupEnd.hipY}) near idle (${idleStart.hipY})`);
  assert.ok(Math.abs(getupEnd.headY - idleStart.headY) < 0.04, `Expected getup@end headY (${getupEnd.headY}) near idle (${idleStart.headY})`);
});

test('sprint has longer stride than run, bounded athletic lean, and tucked elbows without chicken-wing flare', () => {
  const rig = createSyntheticBipedRig('Bip02', 1.0);
  const clips = buildYouthFootballTestClips(rig, 30);
  const lFoot = rig.getObjectByName('Bip02 L Foot')!;
  const rFoot = rig.getObjectByName('Bip02 R Foot')!;
  const hips = rig.getObjectByName('Bip02 Pelvis')!;
  const head = rig.getObjectByName('Bip02 Head')!;
  const lUpperArm = rig.getObjectByName('Bip02 L UpperArm')!;
  const lHand = rig.getObjectByName('Bip02 L Hand')!;
  const wpA = new THREE.Vector3();
  const wpB = new THREE.Vector3();

  const measureGait = (clip: THREE.AnimationClip) => {
    const mixer = new THREE.AnimationMixer(rig);
    mixer.clipAction(clip).play();
    let maxStrideZ = 0;
    let maxLeanRad = 0;
    let maxArmFlareX = 0;
    for (let i = 0; i <= 16; i++) {
      mixer.setTime((i / 16) * clip.duration);
      rig.updateMatrixWorld(true);
      const stride = Math.abs(lFoot.getWorldPosition(wpA).z - rFoot.getWorldPosition(wpB).z);
      if (stride > maxStrideZ) maxStrideZ = stride;
      hips.getWorldPosition(wpA);
      head.getWorldPosition(wpB);
      const lean = Math.atan2(wpB.z - wpA.z, Math.max(0.05, wpB.y - wpA.y));
      if (lean > maxLeanRad) maxLeanRad = lean;
      const flare = Math.abs(lHand.getWorldPosition(wpA).x - lUpperArm.getWorldPosition(wpB).x);
      if (flare > maxArmFlareX) maxArmFlareX = flare;
    }
    mixer.stopAllAction();
    mixer.uncacheRoot(rig);
    return { maxStrideZ, maxLeanRad, maxArmFlareX };
  };

  const runStats = measureGait(clips.run);
  const sprintStats = measureGait(clips.sprint);

  assert.ok(sprintStats.maxStrideZ > runStats.maxStrideZ + 0.05, `Expected sprint stride (${sprintStats.maxStrideZ.toFixed(3)}) > run stride (${runStats.maxStrideZ.toFixed(3)})`);
  assert.ok(sprintStats.maxLeanRad > 0.08 && sprintStats.maxLeanRad < 0.45, `Expected balanced sprint lean (0.08-0.45 rad), got ${sprintStats.maxLeanRad.toFixed(3)}`);
  assert.ok(sprintStats.maxArmFlareX < 0.22, `Expected tucked sprint elbows (<0.22m lateral flare), got ${sprintStats.maxArmFlareX.toFixed(3)}`);
});

test('celebration performs 3-phase anticipation dip, jump peak with raised hands, and smooth return to idle', () => {
  const rig = createSyntheticBipedRig('Bip02', 1.0);
  const clips = buildYouthFootballTestClips(rig, 30);
  const hips = rig.getObjectByName('Bip02 Pelvis')!;
  const head = rig.getObjectByName('Bip02 Head')!;
  const lHand = rig.getObjectByName('Bip02 L Hand')!;
  const rHand = rig.getObjectByName('Bip02 R Hand')!;
  const wp = new THREE.Vector3();

  const mixer = new THREE.AnimationMixer(rig);
  mixer.clipAction(clips.celebration).play();

  const sampleAt = (u: number) => {
    mixer.setTime(u * clips.celebration.duration);
    rig.updateMatrixWorld(true);
    return {
      hipY: hips.getWorldPosition(wp).y,
      headY: head.getWorldPosition(wp).y,
      lHandY: lHand.getWorldPosition(wp).y,
      rHandY: rHand.getWorldPosition(wp).y,
    };
  };

  const start = sampleAt(0.0);
  const dip = sampleAt(0.2);
  const peak = sampleAt(0.42);
  const end = sampleAt(1.0);

  mixer.stopAllAction();
  mixer.uncacheRoot(rig);

  assert.ok(dip.hipY < start.hipY - 0.04 || dip.headY < start.headY - 0.04, `Expected anticipation crouch dip at u=0.20`);
  assert.ok(peak.hipY > start.hipY + 0.08, `Expected joyful jump peak (+0.08m hip lift), got ${start.hipY.toFixed(3)} -> ${peak.hipY.toFixed(3)}`);
  assert.ok(Math.max(peak.lHandY, peak.rHandY) > peak.headY + 0.12, `Expected hands raised clearly above head at peak`);
  assert.ok(Math.abs(end.hipY - start.hipY) < 0.02, `Expected smooth return to idle hipY (${start.hipY.toFixed(3)} vs ${end.hipY.toFixed(3)})`);
});

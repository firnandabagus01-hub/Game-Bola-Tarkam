import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { applyFootballHandMotionCorrection, inferFootballHandProfile } from './handMotionCorrection';

function addHand(root: THREE.Group, side: 'L' | 'R') {
  const hand = new THREE.Bone();
  hand.name = `Bip02 ${side} Hand`;
  hand.position.set(side === 'L' ? -0.2 : 0.2, 1, 0);
  root.add(hand);
  for (let digit = 0; digit < 5; digit++) {
    let parent: THREE.Object3D = hand;
    for (let segment = 0; segment < 3; segment++) {
      const bone = new THREE.Bone();
      bone.name = `Bip02 ${side} Finger${digit}${segment === 0 ? '' : segment}`;
      bone.position.set((digit - 2) * 0.018, 0.035, side === 'L' ? 0.008 : -0.008);
      parent.add(bone);
      parent = bone;
    }
  }
}

function createRig() {
  const root = new THREE.Group();
  addHand(root, 'L');
  addHand(root, 'R');
  root.updateMatrixWorld(true);
  return root;
}

test('football hand profiles distinguish relaxed running, goalkeeper, open release and fist actions', () => {
  assert.equal(inferFootballHandProfile('Rokoko_Run_Sprint'), 'run');
  assert.equal(inferFootballHandProfile('Cosindra_goalkeeper_dive_take5'), 'keeper');
  assert.equal(inferFootballHandProfile('throw_in_release'), 'release');
  assert.equal(inferFootballHandProfile('celebration_fist_run'), 'fist');
});

test('youth Bip02 rig receives 30 independent finger quaternion tracks without changing body tracks', () => {
  const rig = createRig();
  const hips = new THREE.Bone();
  hips.name = 'Bip02 Pelvis';
  rig.add(hips);
  const source = new THREE.AnimationClip('run_sprint', 0.5, [
    new THREE.QuaternionKeyframeTrack('Bip02 Pelvis.quaternion', [0, 0.5], [0, 0, 0, 1, 0, 0.1, 0, 0.995]),
  ]);

  const result = applyFootballHandMotionCorrection(rig, source);
  assert.equal(result.profile, 'run');
  assert.equal(result.fingerTracks, 30);
  assert.equal(result.clip.tracks.length, 31);
  assert.ok(result.clip.tracks.some((track) => track.name === 'Bip02 Pelvis.quaternion'));
  assert.equal(result.clip.tracks.filter((track) => track.name.endsWith('.quaternion') && /Finger/.test(track.name)).length, 30);
  for (const track of result.clip.tracks) {
    for (const value of track.values) assert.ok(Number.isFinite(value));
  }
});

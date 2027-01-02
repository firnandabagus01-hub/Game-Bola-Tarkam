import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

type FingerName = 'thumb' | 'index' | 'middle' | 'ring' | 'pinky';
type HandSide = 'L' | 'R';

interface FingerPose {
  mcp: number;
  pip: number;
  dip: number;
  spread: number;
}

interface HandProfile {
  fingers: Record<FingerName, FingerPose>;
}

const PROFILE: Record<string, HandProfile> = {
  relaxed: { fingers: {
    thumb: { mcp: 8, pip: 10, dip: 6, spread: 12 },
    index: { mcp: 12, pip: 16, dip: 10, spread: 4 },
    middle: { mcp: 16, pip: 20, dip: 12, spread: 0 },
    ring: { mcp: 20, pip: 24, dip: 14, spread: 3 },
    pinky: { mcp: 24, pip: 26, dip: 16, spread: 6 },
  } },
  run: { fingers: {
    thumb: { mcp: 12, pip: 14, dip: 8, spread: 10 },
    index: { mcp: 22, pip: 28, dip: 16, spread: 3 },
    middle: { mcp: 26, pip: 32, dip: 18, spread: 0 },
    ring: { mcp: 30, pip: 36, dip: 20, spread: 2 },
    pinky: { mcp: 34, pip: 38, dip: 22, spread: 4 },
  } },
  control: { fingers: {
    thumb: { mcp: 8, pip: 10, dip: 5, spread: 18 },
    index: { mcp: 10, pip: 14, dip: 8, spread: 7 },
    middle: { mcp: 14, pip: 18, dip: 10, spread: 0 },
    ring: { mcp: 16, pip: 20, dip: 12, spread: 5 },
    pinky: { mcp: 20, pip: 22, dip: 12, spread: 9 },
  } },
  open: { fingers: {
    thumb: { mcp: 2, pip: 6, dip: 4, spread: 24 },
    index: { mcp: 2, pip: 8, dip: 6, spread: 9 },
    middle: { mcp: 4, pip: 10, dip: 6, spread: 0 },
    ring: { mcp: 6, pip: 12, dip: 8, spread: 7 },
    pinky: { mcp: 8, pip: 14, dip: 8, spread: 11 },
  } },
  keeper: { fingers: {
    thumb: { mcp: 14, pip: 12, dip: 6, spread: 28 },
    index: { mcp: 14, pip: 18, dip: 12, spread: 11 },
    middle: { mcp: 16, pip: 20, dip: 12, spread: 0 },
    ring: { mcp: 18, pip: 22, dip: 14, spread: 9 },
    pinky: { mcp: 20, pip: 24, dip: 14, spread: 14 },
  } },
  brace: { fingers: {
    thumb: { mcp: -4, pip: 4, dip: 2, spread: 26 },
    index: { mcp: -6, pip: 6, dip: 4, spread: 10 },
    middle: { mcp: -4, pip: 6, dip: 4, spread: 0 },
    ring: { mcp: -4, pip: 8, dip: 4, spread: 8 },
    pinky: { mcp: -2, pip: 8, dip: 4, spread: 12 },
  } },
  fist: { fingers: {
    thumb: { mcp: 30, pip: 38, dip: 20, spread: 4 },
    index: { mcp: 66, pip: 76, dip: 42, spread: 0 },
    middle: { mcp: 70, pip: 80, dip: 44, spread: 0 },
    ring: { mcp: 72, pip: 82, dip: 46, spread: 0 },
    pinky: { mcp: 74, pip: 80, dip: 44, spread: 0 },
  } },
  release: { fingers: {
    thumb: { mcp: 6, pip: 8, dip: 4, spread: 22 },
    index: { mcp: 4, pip: 8, dip: 5, spread: 9 },
    middle: { mcp: 6, pip: 10, dip: 6, spread: 0 },
    ring: { mcp: 8, pip: 12, dip: 7, spread: 7 },
    pinky: { mcp: 10, pip: 14, dip: 8, spread: 11 },
  } },
};

export function inferFootballHandProfile(clipName: string): keyof typeof PROFILE {
  const n = clipName.toLowerCase();
  if (/throw.?in|throwin|lempar|release|melepas/.test(n)) return 'release';
  if (/fist|kepal|tinju|punch/.test(n)) return 'fist';
  if (/goalkeeper|keeper|kiper|parry|save|catch|tangkap|tepis|dive/.test(n)) return 'keeper';
  if (/fall|brace|jatuh|slide|sliding|tackle/.test(n)) return 'brace';
  if (/celebrat|selebrasi|wave|arms.?spread|bentang/.test(n)) return 'open';
  if (/dribble|giring|control|kontrol|juggle/.test(n)) return 'control';
  if (/run|sprint|jog|lari|walk|mundur/.test(n)) return 'run';
  return 'relaxed';
}

function normalizeName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function collectFingerChains(root: THREE.Object3D, side: HandSide): Map<FingerName, THREE.Object3D[]> {
  const lookup = new Map<string, THREE.Object3D>();
  root.traverse((obj) => {
    if (obj.name) lookup.set(normalizeName(obj.name), obj);
  });
  const digits: FingerName[] = ['thumb', 'index', 'middle', 'ring', 'pinky'];
  const result = new Map<FingerName, THREE.Object3D[]>();
  digits.forEach((digit, digitIndex) => {
    const base = `bip02${side.toLowerCase()}finger${digitIndex}`;
    const chain = ['', '1', '2'].map((suffix) => lookup.get(base + suffix)).filter((bone): bone is THREE.Object3D => Boolean(bone));
    result.set(digit, chain);
  });
  return result;
}

function findBone(root: THREE.Object3D, target: string): THREE.Object3D | null {
  let found: THREE.Object3D | null = null;
  root.traverse((obj) => { if (!found && normalizeName(obj.name) === target) found = obj; });
  return found;
}

function findHand(root: THREE.Object3D, side: HandSide): THREE.Object3D | null {
  const target = `bip02${side.toLowerCase()}hand`;
  return findBone(root, target);
}

function palmNormalFor(
  side: HandSide,
  hand: THREE.Object3D,
  chains: Map<FingerName, THREE.Object3D[]>,
): THREE.Vector3 | null {
  const index = chains.get('index')?.[0];
  const middle = chains.get('middle')?.[0];
  const pinky = chains.get('pinky')?.[0];
  if (!index || !middle || !pinky) return null;
  const pIndex = index.getWorldPosition(new THREE.Vector3());
  const pMiddle = middle.getWorldPosition(new THREE.Vector3());
  const pPinky = pinky.getWorldPosition(new THREE.Vector3());
  const pHand = hand.getWorldPosition(new THREE.Vector3());
  const forward = pMiddle.sub(pHand);
  const across = pPinky.sub(pIndex);
  if (forward.lengthSq() < 1e-7 || across.lengthSq() < 1e-7) return null;
  forward.normalize();
  across.normalize();
  const normal = side === 'L'
    ? new THREE.Vector3().crossVectors(across, forward)
    : new THREE.Vector3().crossVectors(forward, across);
  return normal.lengthSq() > 1e-6 ? normal.normalize() : null;
}

function palmForwardFor(hand: THREE.Object3D, chains: Map<FingerName, THREE.Object3D[]>): THREE.Vector3 | null {
  const middle = chains.get('middle')?.[0];
  if (!middle) return null;
  const direction = middle.getWorldPosition(new THREE.Vector3()).sub(hand.getWorldPosition(new THREE.Vector3()));
  return direction.lengthSq() > 1e-7 ? direction.normalize() : null;
}

function setWorldQuaternion(bone: THREE.Object3D, worldQ: THREE.Quaternion): void {
  if (bone.parent) {
    const parentQ = bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
    bone.quaternion.copy(parentQ.multiply(worldQ)).normalize();
  } else {
    bone.quaternion.copy(worldQ).normalize();
  }
  bone.updateMatrixWorld(true);
}

function smoothStep(edge0: number, edge1: number, value: number): number {
  const x = THREE.MathUtils.clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return x * x * (3 - 2 * x);
}

/**
 * Adds action-specific finger articulation and bounded wrist stabilization.
 * It writes only hand/finger quaternion tracks; body, shoulder, elbow, leg and
 * root tracks remain unchanged. Target naming is verified against Bip02 GLBs.
 */
export function applyFootballHandMotionCorrection(
  targetRoot: THREE.Object3D,
  clip: THREE.AnimationClip,
): { clip: THREE.AnimationClip; profile: keyof typeof PROFILE; fingerTracks: number; wristTracks: number } {
  const profileId = inferFootballHandProfile(clip.name);
  const profile = PROFILE[profileId];
  const clone = SkeletonUtils.clone(targetRoot);
  clone.scale.setScalar(1);
  clone.position.set(0, 0, 0);
  clone.updateMatrixWorld(true);

  const rigs = (['L', 'R'] as const).map((side) => {
    const hand = findHand(clone, side);
    const forearm = findBone(clone, `bip02${side.toLowerCase()}forearm`);
    const chains = collectFingerChains(clone, side);
    const normal = hand ? palmNormalFor(side, hand, chains) : null;
    return { side, hand, forearm, chains, normal };
  });

  const entries: Array<{ bone: THREE.Object3D; rest: THREE.Quaternion; flex: THREE.Vector3; spread: THREE.Vector3; pose: FingerPose; digit: FingerName; segment: number }> = [];
  for (const rig of rigs) {
    if (!rig.hand || !rig.normal) continue;
    const across = new THREE.Vector3();
    const idx = rig.chains.get('index')?.[0];
    const pinky = rig.chains.get('pinky')?.[0];
    if (!idx || !pinky) continue;
    across.copy(pinky.getWorldPosition(new THREE.Vector3())).sub(idx.getWorldPosition(new THREE.Vector3())).normalize();

    for (const digit of ['thumb', 'index', 'middle', 'ring', 'pinky'] as const) {
      const chain = rig.chains.get(digit) ?? [];
      for (let segment = 0; segment < chain.length; segment++) {
        const bone = chain[segment];
        const next = chain[segment + 1];
        let direction: THREE.Vector3;
        if (next) direction = next.getWorldPosition(new THREE.Vector3()).sub(bone.getWorldPosition(new THREE.Vector3())).normalize();
        else if (segment > 0) direction = bone.getWorldPosition(new THREE.Vector3()).sub(chain[segment - 1].getWorldPosition(new THREE.Vector3())).normalize();
        else continue;
        const flexWorld = new THREE.Vector3().crossVectors(direction, rig.normal).normalize();
        if (flexWorld.lengthSq() < 1e-7) flexWorld.copy(across).normalize();
        const inverseWorld = bone.getWorldQuaternion(new THREE.Quaternion()).invert();
        const flexLocal = flexWorld.applyQuaternion(inverseWorld).normalize();
        const spreadLocal = rig.normal.clone().applyQuaternion(inverseWorld).normalize();
        entries.push({
          bone, rest: bone.quaternion.clone(), flex: flexLocal, spread: spreadLocal,
          pose: profile.fingers[digit], digit, segment,
        });
      }
    }
  }

  if (entries.length === 0) return { clip, profile: profileId, fingerTracks: 0, wristTracks: 0 };

  const duration = Math.max(0.05, clip.duration);
  const fps = 24;
  const frameCount = Math.max(2, Math.min(160, Math.ceil(duration * fps) + 1));
  const times = new Float32Array(frameCount);
  const valuesByBone = new Map<string, Float32Array>();
  entries.forEach(({ bone }) => valuesByBone.set(bone.name, new Float32Array(frameCount * 4)));
  const wristRigs = rigs.filter((rig) => rig.hand && rig.forearm);
  const wristValues = new Map<string, Float32Array>();
  wristRigs.forEach((rig) => wristValues.set(rig.hand!.name, new Float32Array(frameCount * 4)));

  const mixer = new THREE.AnimationMixer(clone);
  const action = mixer.clipAction(clip);
  action.play();
  for (let frame = 0; frame < frameCount; frame++) {
    const t = (frame / (frameCount - 1)) * duration;
    times[frame] = t;
    mixer.setTime(t);
    clone.updateMatrixWorld(true);

    // Keep the wrist-to-palm axis within a natural range. This corrects extreme
    // source wrist folding without changing the forearm, elbow or shoulder.
    for (const rig of wristRigs) {
      const hand = rig.hand!;
      const forearm = rig.forearm!;
      const forward = palmForwardFor(hand, rig.chains);
      if (forward) {
        const handPos = hand.getWorldPosition(new THREE.Vector3());
        const forearmPos = forearm.getWorldPosition(new THREE.Vector3());
        const forearmAxis = handPos.sub(forearmPos).normalize();
        const angle = forward.angleTo(forearmAxis);
        const maxWristRad = THREE.MathUtils.degToRad(32);
        if (Number.isFinite(angle) && angle > maxWristRad) {
          const excess = THREE.MathUtils.clamp((angle - maxWristRad) / Math.max(angle, 0.01) * 0.72, 0, 0.72);
          const align = new THREE.Quaternion().setFromUnitVectors(forward, forearmAxis);
          const correction = new THREE.Quaternion().identity().slerp(align, excess);
          correction.multiply(hand.getWorldQuaternion(new THREE.Quaternion())).normalize();
          setWorldQuaternion(hand, correction);
        }
      }
      const q = hand.quaternion;
      const values = wristValues.get(hand.name)!;
      const offset = frame * 4;
      values[offset] = q.x; values[offset + 1] = q.y; values[offset + 2] = q.z; values[offset + 3] = q.w;
    }

    const progress = t / duration;
    const releaseBlend = profileId === 'release' ? smoothStep(0.56, 0.86, progress) : 1;
    const keeperCatchBlend = profileId === 'keeper' ? smoothStep(0.68, 0.92, progress) : 0;
    for (const entry of entries) {
      const poseAngle = [entry.pose.mcp, entry.pose.pip, entry.pose.dip][entry.segment] ?? entry.pose.dip;
      const gripAngle = [28, 44, 28][entry.segment] ?? 28;
      const keeperExtraCurl = keeperCatchBlend * (entry.segment === 0 ? 3 : 5);
      const angle = THREE.MathUtils.lerp(gripAngle, poseAngle, releaseBlend) + keeperExtraCurl;
      const curl = THREE.MathUtils.degToRad(THREE.MathUtils.clamp(angle, -12, 84));
      const gripSpread = entry.digit === 'thumb' ? 5 : 1;
      const poseSpread = entry.pose.spread;
      const spreadDeg = THREE.MathUtils.lerp(gripSpread, poseSpread, releaseBlend);
      const spread = entry.segment === 0 ? THREE.MathUtils.degToRad(spreadDeg * (entry.digit === 'thumb' ? -1 : 1)) : 0;
      const qFlex = new THREE.Quaternion().setFromAxisAngle(entry.flex, curl);
      const qSpread = new THREE.Quaternion().setFromAxisAngle(entry.spread, spread);
      const q = entry.rest.clone().multiply(qFlex).multiply(qSpread).normalize();
      const values = valuesByBone.get(entry.bone.name)!;
      const offset = frame * 4;
      values[offset] = q.x; values[offset + 1] = q.y; values[offset + 2] = q.z; values[offset + 3] = q.w;
    }
  }
  mixer.stopAllAction();

  const fingerNames = new Set(entries.map((entry) => entry.bone.name));
  const wristNames = new Set(wristRigs.map((rig) => rig.hand!.name));
  const tracks = clip.tracks.filter((track) => {
    const dot = track.name.lastIndexOf('.');
    if (dot <= 0 || track.name.slice(dot + 1) !== 'quaternion') return true;
    const boneName = track.name.slice(0, dot);
    return !fingerNames.has(boneName) && !wristNames.has(boneName);
  }).map((track) => track.clone());
  for (const [boneName, values] of wristValues) {
    tracks.push(new THREE.QuaternionKeyframeTrack(`${boneName}.quaternion`, times, values));
  }
  for (const entry of entries) {
    const values = valuesByBone.get(entry.bone.name)!;
    tracks.push(new THREE.QuaternionKeyframeTrack(`${entry.bone.name}.quaternion`, times, values));
  }

  return {
    clip: new THREE.AnimationClip(`${clip.name}__FootballHands`, duration, tracks),
    profile: profileId,
    fingerTracks: entries.length,
    wristTracks: wristRigs.length,
  };
}

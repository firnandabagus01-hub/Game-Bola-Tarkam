import * as THREE from 'three';

export interface CharacterRigMatch {
  sourceName: string;
  sourceBones: number;
  matchedBones: number;
  targetBones: number;
  sourceAnimations: number;
  unmatchedTarget: string[];
}

export type CanonicalBoneKey =
  | 'hips'
  | 'spine'
  | 'spine1'
  | 'chest'
  | 'neck'
  | 'head'
  | 'leftshoulder'
  | 'leftupperarm'
  | 'leftforearm'
  | 'lefthand'
  | 'rightshoulder'
  | 'rightupperarm'
  | 'rightforearm'
  | 'righthand'
  | 'leftupperleg'
  | 'leftlowerleg'
  | 'leftfoot'
  | 'lefttoe'
  | 'rightupperleg'
  | 'rightlowerleg'
  | 'rightfoot'
  | 'righttoe'
  | `${'left' | 'right'}${'thumb' | 'index' | 'middle' | 'ring' | 'pinky'}${1 | 2 | 3 | 4}`;

const FINGER_BONE_KEYS: CanonicalBoneKey[] = (['left', 'right'] as const).flatMap((side) =>
  (['thumb', 'index', 'middle', 'ring', 'pinky'] as const).flatMap((finger) =>
    ([1, 2, 3, 4] as const).map((segment) => `${side}${finger}${segment}` as CanonicalBoneKey),
  ),
);

export const CANONICAL_BONE_ORDER: readonly CanonicalBoneKey[] = [
  'hips',
  'spine',
  'spine1',
  'chest',
  'neck',
  'head',
  'leftshoulder',
  'leftupperarm',
  'leftforearm',
  'lefthand',
  'rightshoulder',
  'rightupperarm',
  'rightforearm',
  'righthand',
  'leftupperleg',
  'leftlowerleg',
  'leftfoot',
  'lefttoe',
  'rightupperleg',
  'rightlowerleg',
  'rightfoot',
  'righttoe',
  ...FINGER_BONE_KEYS,
] as const;

export type YouthFootballClipCategory =
  | 'locomotion'
  | 'control'
  | 'attack'
  | 'defense'
  | 'goalkeeper'
  | 'celebration';

export type YouthFootballClipId =
  | 'idle'
  | 'walk'
  | 'run'
  | 'sprint'
  | 'backpedal'
  | 'turn_cut'
  | 'dribble'
  | 'control_chest'
  | 'control_thigh'
  | 'kick'
  | 'kick_inside_pass'
  | 'kick_volley'
  | 'header'
  | 'header_downward'
  | 'header_diving'
  | 'tackle_standing'
  | 'tackle_slide'
  | 'fall'
  | 'fall_forward'
  | 'fall_backward'
  | 'getup'
  | 'getup_from_back'
  | 'gk_ready'
  | 'gk_dive'
  | 'gk_parry'
  | 'celebration'
  | 'celebration_arms_spread'
  | 'celebration_knee_slide'
  | 'celebration_fist_run';

export interface YouthFootballClipMeta {
  id: YouthFootballClipId;
  label: string;
  category: YouthFootballClipCategory;
  description: string;
  duration: number;
  loop: boolean;
  ballSync: 'none' | 'dribble_feet' | 'kick_contact' | 'header_apex' | 'header_diving' | 'chest_cushion' | 'thigh_cushion' | 'gk_hands' | 'gk_dive_reach';
}

export const YOUTH_FOOTBALL_CLIP_META: readonly YouthFootballClipMeta[] = [
  { id: 'idle', label: 'Idle', category: 'locomotion', description: 'Sikap siap atletik, napas & pergeseran beban alami', duration: 2.2, loop: true, ballSync: 'none' },
  { id: 'walk', label: 'Berjalan', category: 'locomotion', description: 'Langkah heel-to-toe & ayunan lengan rileks', duration: 1.05, loop: true, ballSync: 'none' },
  { id: 'run', label: 'Berlari', category: 'locomotion', description: 'Jogging seimbang dengan fase melayang ringan', duration: 0.72, loop: true, ballSync: 'none' },
  { id: 'sprint', label: 'Sprint', category: 'locomotion', description: 'Langkah panjang, lutut tinggi, pompa siku rapat & condong wajar', duration: 0.52, loop: true, ballSync: 'none' },
  { id: 'backpedal', label: 'Mundur', category: 'locomotion', description: 'Langkah mundur terkendali tanpa moonwalk, lutut rendah & siap berputar', duration: 0.76, loop: true, ballSync: 'none' },
  { id: 'turn_cut', label: 'Berbelok', category: 'locomotion', description: 'Potong arah cepat dengan bank torso ke dalam tikungan & lengan penyeimbang', duration: 0.85, loop: true, ballSync: 'none' },
  { id: 'dribble', label: 'Dribble', category: 'control', description: 'Pusat gravitasi rendah & sentuhan bola rapat kiri-kanan', duration: 0.68, loop: true, ballSync: 'dribble_feet' },
  { id: 'control_chest', label: 'Kontrol Dada', category: 'control', description: 'Membusungkan & menarik dada meredam bola lambung (bukan sundulan)', duration: 0.9, loop: true, ballSync: 'chest_cushion' },
  { id: 'control_thigh', label: 'Kontrol Paha', category: 'control', description: 'Angkat paha kanan meredam bola setinggi pinggang sebelum jatuh ke kaki', duration: 0.84, loop: true, ballSync: 'thigh_cushion' },
  { id: 'kick', label: 'Tendang Power', category: 'attack', description: 'Kaki tumpu mantap, putaran pinggul & ayunan penuh', duration: 0.95, loop: true, ballSync: 'kick_contact' },
  { id: 'kick_inside_pass', label: 'Umpan Sisi Kaki', category: 'attack', description: 'Umpan inside-foot akurat dengan follow-through rendah', duration: 0.78, loop: true, ballSync: 'kick_contact' },
  { id: 'kick_volley', label: 'Tendang Volley', category: 'attack', description: 'Tumpuan miring, lecutan kaki tengah udara untuk bola pantul/lambung', duration: 0.92, loop: true, ballSync: 'kick_contact' },
  { id: 'header', label: 'Sundulan Berdiri', category: 'attack', description: 'Tarik punggung lalu lecutkan dahi ke depan (bukan dada)', duration: 0.96, loop: true, ballSync: 'header_apex' },
  { id: 'header_downward', label: 'Sundulan Lompat', category: 'attack', description: 'Lompatan vertikal tinggi + sundulan dahi tajam menghunjam ke bawah', duration: 0.98, loop: true, ballSync: 'header_apex' },
  { id: 'header_diving', label: 'Diving Header', category: 'attack', description: 'Terjun horizontal menyambut bola rendah dengan dahi di depan', duration: 1.02, loop: false, ballSync: 'header_diving' },
  { id: 'tackle_standing', label: 'Tackle Berdiri', category: 'defense', description: 'Langkah lunge kaki kanan menjangkau bola sambil menjaga keseimbangan', duration: 0.84, loop: false, ballSync: 'kick_contact' },
  { id: 'tackle_slide', label: 'Sliding Samping', category: 'defense', description: 'Jatuh rendah ke samping, kaki sapu lurus depan, tangan penahan & recovery', duration: 0.92, loop: false, ballSync: 'kick_contact' },
  { id: 'fall', label: 'Jatuh Umum', category: 'defense', description: 'Terhuyung, jatuh tertahan & mendarat rata tanpa tembus tanah', duration: 1.05, loop: false, ballSync: 'none' },
  { id: 'fall_forward', label: 'Jatuh Depan (Brace)', category: 'defense', description: 'Tangan refleks menahan benturan ke tanah saat jatuh ke depan', duration: 1.04, loop: false, ballSync: 'none' },
  { id: 'fall_backward', label: 'Jatuh Belakang', category: 'defense', description: 'Terdorong dari depan, jatuh bertumpu pinggul/punggung dengan dagu aman', duration: 1.06, loop: false, ballSync: 'none' },
  { id: 'getup', label: 'Bangkit Tengkurap', category: 'defense', description: 'Tumpuan tangan, push-up, lunge & kembali berdiri', duration: 1.25, loop: false, ballSync: 'none' },
  { id: 'getup_from_back', label: 'Bangkit Terlentang', category: 'defense', description: 'Sit-up dari posisi punggung, tarik lutut, dorong tangan & berdiri', duration: 1.28, loop: false, ballSync: 'none' },
  { id: 'gk_ready', label: 'Kiper Siap', category: 'goalkeeper', description: 'Crouch kiper, langkah geser samping & tangan siap tangkap di depan dada', duration: 1.4, loop: true, ballSync: 'gk_hands' },
  { id: 'gk_dive', label: 'Kiper Dive', category: 'goalkeeper', description: 'Tolakan lateral, rentangan kedua tangan penuh ke bola & pendaratan tertahan', duration: 0.96, loop: false, ballSync: 'gk_dive_reach' },
  { id: 'gk_parry', label: 'Kiper Tepis', category: 'goalkeeper', description: 'Langkah silang & tepisan kuat satu tangan ke luar tiang', duration: 0.88, loop: false, ballSync: 'gk_dive_reach' },
  { id: 'celebration', label: 'Selebrasi V-Jump', category: 'celebration', description: 'Awalan tekuk lutut, lompat puncak V-fist dengan bahu anatomis & kembali siap', duration: 1.8, loop: true, ballSync: 'none' },
  { id: 'celebration_arms_spread', label: 'Bentang Tangan', category: 'celebration', description: 'Lari bangga dada terbuka dengan kedua lengan terbentang simetris', duration: 1.4, loop: true, ballSync: 'none' },
  { id: 'celebration_knee_slide', label: 'Knee Slide', category: 'celebration', description: 'Lari cepat lalu meluncur bertumpu lutut dengan lengan seimbang', duration: 1.5, loop: false, ballSync: 'none' },
  { id: 'celebration_fist_run', label: 'Lari Kepal Tangan', category: 'celebration', description: 'Jogging energik sambil memompa kepalan tangan berirama', duration: 1.15, loop: true, ballSync: 'none' },
] as const;

export interface ClipDeformationReport {
  clipName: string;
  label: string;
  minRatio: number;
  maxRatio: number;
  worstBone: string;
  worstTime: number;
  status: 'PASS' | 'WARN' | 'FAIL';
}

export interface ClipTransitionReport {
  fromId: YouthFootballClipId;
  toId: YouthFootballClipId;
  label: string;
  hipDeltaY: number;
  headDeltaY: number;
  maxJointJumpRad: number;
  status: 'PASS' | 'WARN' | 'FAIL';
  note: string;
}

export const LEGACY_CLIP_ALIASES: ReadonlyArray<{ label: string; sourceName: string; loop: boolean }> = [
  { label: 'Legacy Idle', sourceName: 'CharacterArmature|Idle_Neutral', loop: true },
  { label: 'Legacy Walk', sourceName: 'CharacterArmature|Walk', loop: true },
  { label: 'Legacy Run', sourceName: 'CharacterArmature|Run', loop: true },
  { label: 'Legacy Kick R', sourceName: 'CharacterArmature|Kick_Right', loop: true },
  { label: 'Legacy Hit', sourceName: 'CharacterArmature|HitRecieve', loop: false },
  { label: 'Legacy Wave', sourceName: 'CharacterArmature|Wave', loop: true },
] as const;

export interface RetargetClipOptions {
  referenceClip?: THREE.AnimationClip | null;
  clipName?: string;
  sampleFps?: number;
  armRelaxRad?: number;
  hipScaleOverride?: number;
  preserveRootPosition?: boolean;
}

export interface RetargetResult {
  clip: THREE.AnimationClip;
  mappedBones: CanonicalBoneKey[];
  skippedBones: CanonicalBoneKey[];
  hipScale: number;
  usedReferenceClip: boolean;
  rootMotionTransferred: boolean;
  rootMotionNodeName: string | null;
  sourceTrackCount: number;
  animatedBones: CanonicalBoneKey[];
  maxRotationRad: number;
  bodyRegionCoverage: string[];
  rootTravel: number;
}

export interface AnimationVerificationReport {
  clipName: string;
  label: string;
  source: 'football' | 'legacy';
  duration: number;
  trackCount: number;
  finiteValues: boolean;
  quaternionsNormalized: boolean;
  maxBoneLengthDrift: number;
  maxScaleDrift: number;
  movedJoints: number;
  minY: number;
  maxY: number;
  maxGroundPenetration: number;
  maxFloatGap: number;
  jointLimitIssues: string[];
  usedMeshBounds: boolean;
  status: 'PASS' | 'WARN' | 'FAIL';
  notes: string[];
}

export interface LoadedSkeletonAudit {
  boneCount: number;
  meshCount: number;
  triangleCount: number;
  finiteIbms: number;
  badIbmDeterminants: number;
  minIbmDet: number;
  maxIbmDet: number;
  weightedJoints: number;
  badWeightSums: number;
  facialBoneCount: number;
  weightedFacialBones: number;
  fingerBoneCount: number;
  toeBoneNames: string[];
  toeStatus: 'base-only' | 'complete' | 'missing';
  skeletonRootName: string;
  hipHeight: number;
  headHeight: number;
}

const clean = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '');

const SIDE_PART_SUFFIX = '(?:clavicle|shoulder|upperarm|arm|forearm|lowerarm|hand|wrist|thigh|upperleg|upleg|calf|lowerleg|leg|foot|ankle|toe\d*|finger\\d*)';
const LEFT_SIDE_RE = new RegExp(`(?:left|(?:^|bip\\d*)l${SIDE_PART_SUFFIX}|\\.l$|_l$)`);
const RIGHT_SIDE_RE = new RegExp(`(?:right|(?:^|bip\\d*)r${SIDE_PART_SUFFIX}|\\.r$|_r$)`);

function sideOf(name: string): 'left' | 'right' | '' {
  const lowered = name.toLowerCase().trim();
  if (lowered.endsWith('.l') || lowered.endsWith('_l')) return 'left';
  if (lowered.endsWith('.r') || lowered.endsWith('_r')) return 'right';
  const n = clean(name);
  if (/\bl\s+(?:clavicle|shoulder|upperarm|arm|forearm|lowerarm|hand|wrist|thigh|upperleg|upleg|calf|lowerleg|leg|foot|ankle|toe)/.test(lowered)) return 'left';
  if (/\br\s+(?:clavicle|shoulder|upperarm|arm|forearm|lowerarm|hand|wrist|thigh|upperleg|upleg|calf|lowerleg|leg|foot|ankle|toe)/.test(lowered)) return 'right';
  if (LEFT_SIDE_RE.test(n)) return 'left';
  if (RIGHT_SIDE_RE.test(n)) return 'right';
  return '';
}

export function canonicalHumanoidBone(name: string): string {
  const side = sideOf(name);
  const stripped = name.trim().replace(/[._](?:l|r)$/i, '');
  const n = clean(stripped);
  const prefix = side ? side : '';
  if (/(hips|pelvis)$/.test(n)) return 'hips';
  if (/(spine2|upperchest|chest)$/.test(n)) return 'chest';
  if (/(spine1|torso)$/.test(n)) return 'spine1';
  if (/(spine|abdomen)$/.test(n)) return 'spine';
  if (/neck$/.test(n)) return 'neck';
  if (/head$/.test(n)) return 'head';
  if (/(shoulder|clavicle)$/.test(n)) return prefix + 'shoulder';
  if (/(forearm|lowerarm)$/.test(n)) return prefix + 'forearm';
  if (/(upperarm|arm)$/.test(n)) return prefix + 'upperarm';
  if (/(hand|wrist)$/.test(n)) return prefix + 'hand';
  if (/(upperleg|upleg|thigh)$/.test(n)) return prefix + 'upperleg';
  if (/(lowerleg|calf|leg)$/.test(n)) return prefix + 'lowerleg';
  if (/(foot|ankle)$/.test(n)) return prefix + 'foot';
  if (/toe\d*$/.test(n) || /toebase$/.test(n) || /toeend$/.test(n)) return prefix + 'toe';
  // Preserve metacarpal/base joints and phalanges as independent animated bones.
  if (side) {
    const semanticFinger = n.match(/(?:lefthand|righthand)?(thumb|index|middle|ring|pinky)([1-4])$/);
    if (semanticFinger) return `${prefix}${semanticFinger[1]}${semanticFinger[2]}`;
    const bipedFinger = n.match(/finger([0-4])([0-3])?$/);
    if (bipedFinger) {
      const finger = (['thumb', 'index', 'middle', 'ring', 'pinky'] as const)[Number(bipedFinger[1])];
      const segment = bipedFinger[2] === undefined ? 1 : Number(bipedFinger[2]) + 1;
      return `${prefix}${finger}${segment}`;
    }
  }
  return '';
}

export function auditAnimationRigCompatibility(
  sourceName: string,
  sourceBoneNames: readonly string[],
  targetBoneNames: readonly string[],
  sourceAnimations: number,
): CharacterRigMatch {
  const source = new Set(sourceBoneNames.map(canonicalHumanoidBone).filter(Boolean));
  const target = targetBoneNames
    .map((name) => ({ name, key: canonicalHumanoidBone(name) }))
    .filter((bone) => bone.key);
  const matched = target.filter((bone) => source.has(bone.key));
  return {
    sourceName,
    sourceBones: sourceBoneNames.length,
    matchedBones: matched.length,
    targetBones: targetBoneNames.length,
    sourceAnimations,
    unmatchedTarget: target.filter((bone) => !source.has(bone.key)).map((bone) => bone.name),
  };
}

interface SavedTransform {
  obj: THREE.Object3D;
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
  scale: THREE.Vector3;
}

function collectSkeletonBones(root: THREE.Object3D): THREE.Object3D[] {
  const seen = new Set<THREE.Object3D>();
  const bones: THREE.Object3D[] = [];
  root.traverse((obj) => {
    const skinned = obj as THREE.SkinnedMesh;
    if (skinned.isSkinnedMesh && skinned.skeleton) {
      for (const bone of skinned.skeleton.bones) {
        if (!seen.has(bone)) {
          seen.add(bone);
          bones.push(bone);
        }
      }
    }
  });
  if (bones.length === 0) {
    root.traverse((obj) => {
      if ((obj as THREE.Bone).isBone || canonicalHumanoidBone(obj.name)) {
        if (!seen.has(obj)) {
          seen.add(obj);
          bones.push(obj);
        }
      }
    });
  }
  return bones;
}

function collectCanonicalBoneMap(root: THREE.Object3D): Map<CanonicalBoneKey, THREE.Object3D> {
  const bones = collectSkeletonBones(root);
  const map = new Map<CanonicalBoneKey, THREE.Object3D>();
  for (const bone of bones) {
    const key = canonicalHumanoidBone(bone.name) as CanonicalBoneKey | '';
    if (!key || !CANONICAL_BONE_ORDER.includes(key)) continue;
    if (!map.has(key)) {
      map.set(key, bone);
    }
  }
  return map;
}

function snapshotTransforms(root: THREE.Object3D): SavedTransform[] {
  const list: SavedTransform[] = [];
  root.traverse((obj) => {
    list.push({
      obj,
      position: obj.position.clone(),
      quaternion: obj.quaternion.clone(),
      scale: obj.scale.clone(),
    });
  });
  return list;
}

function restoreTransforms(snapshot: SavedTransform[]): void {
  for (const item of snapshot) {
    item.obj.position.copy(item.position);
    item.obj.quaternion.copy(item.quaternion);
    item.obj.scale.copy(item.scale);
  }
  if (snapshot.length > 0) {
    snapshot[0].obj.updateMatrixWorld(true);
  }
}

function computeHipToFloorHeight(root: THREE.Object3D, boneMap: Map<CanonicalBoneKey, THREE.Object3D>): number {
  root.updateMatrixWorld(true);
  const hips = boneMap.get('hips');
  if (!hips) return 1;
  const hipPos = hips.getWorldPosition(new THREE.Vector3());
  let minY = hipPos.y;
  for (const footKey of ['leftfoot', 'rightfoot', 'lefttoe', 'righttoe'] as const) {
    const foot = boneMap.get(footKey);
    if (!foot) continue;
    const y = foot.getWorldPosition(new THREE.Vector3()).y;
    if (y < minY) minY = y;
  }
  const height = hipPos.y - minY;
  return height > 0.05 ? height : 1;
}

function makeWorldAxisDeltaQuat(axis: THREE.Vector3, angleRad: number): THREE.Quaternion {
  return new THREE.Quaternion().setFromAxisAngle(axis, angleRad);
}

const WORLD_X = new THREE.Vector3(1, 0, 0);
const WORLD_Y = new THREE.Vector3(0, 1, 0);
const WORLD_Z = new THREE.Vector3(0, 0, 1);

function worldEulerDelta(x: number, y: number, z: number): THREE.Quaternion {
  const q = new THREE.Quaternion();
  // Apply Z (abduction/arm relax) first, then X (sagittal swing), then Y (world yaw twist)
  if (z !== 0) q.premultiply(makeWorldAxisDeltaQuat(WORLD_Z, z));
  if (x !== 0) q.premultiply(makeWorldAxisDeltaQuat(WORLD_X, x));
  if (y !== 0) q.premultiply(makeWorldAxisDeltaQuat(WORLD_Y, y));
  return q.normalize();
}

function detectArmRelaxOffset(boneMap: Map<CanonicalBoneKey, THREE.Object3D>): number {
  const lUpper = boneMap.get('leftupperarm');
  const lFore = boneMap.get('leftforearm');
  if (!lUpper || !lFore) return 0;
  const a = lUpper.getWorldPosition(new THREE.Vector3());
  const b = lFore.getWorldPosition(new THREE.Vector3());
  const dir = b.sub(a).normalize();
  // Angle between upper arm and straight down (-Y) in the XY plane
  const angleFromDown = Math.atan2(Math.abs(dir.x), Math.max(0.001, -dir.y));
  // Keep natural ~14° (0.24 rad) gap between arm and torso
  return Math.max(0, Math.min(1.1, angleFromDown - 0.24));
}

function findRootMotionNode(
  sourceRoot: THREE.Object3D,
  clip: THREE.AnimationClip,
  sourceHips: THREE.Object3D | undefined,
): THREE.Object3D {
  // Root translation belongs to an ancestor of the hips (usually the
  // animated armature inside a static GLTF scene wrapper). A hips.position
  // track is pelvis motion and must remain in the hips channel.
  let selected: THREE.Object3D = sourceRoot;
  let selectedDepth = Number.POSITIVE_INFINITY;
  const depthFromRoot = (object: THREE.Object3D): number => {
    let depth = 0;
    let current: THREE.Object3D | null = object;
    while (current && current !== sourceRoot) {
      depth += 1;
      current = current.parent;
    }
    return current === sourceRoot ? depth : Number.POSITIVE_INFINITY;
  };

  for (const track of clip.tracks) {
    if (!track.name.endsWith('.position')) continue;
    const parsed = THREE.PropertyBinding.parseTrackName(track.name);
    const candidate = parsed.nodeName ? sourceRoot.getObjectByName(parsed.nodeName) : sourceRoot;
    if (!candidate || candidate === sourceRoot || candidate === sourceHips) continue;

    let ancestor = sourceHips?.parent ?? null;
    let containsHips = false;
    while (ancestor) {
      if (ancestor === candidate) {
        containsHips = true;
        break;
      }
      ancestor = ancestor.parent;
    }
    if (!containsHips) continue;

    const depth = depthFromRoot(candidate);
    if (depth < selectedDepth) {
      selected = candidate;
      selectedDepth = depth;
    }
  }
  return selected;
}
function buildSampleTimes(duration: number, fps: number): number[] {
  const safeDuration = Math.max(0.05, duration);
  const steps = Math.max(2, Math.ceil(safeDuration * fps));
  const times: number[] = [];
  for (let i = 0; i <= steps; i++) {
    times.push((i / steps) * safeDuration);
  }
  return times;
}

/**
 * World-space delta quaternion retargeter.
 * Preserves target bone lengths, scales, and proportions across mismatched
 * rest orientations (e.g. CharacterArmature Y-up vs 3ds Max Biped Bip01/Bip02 +X-along-bone).
 */
export function retargetClipToTargetRig(
  sourceRoot: THREE.Object3D,
  sourceClip: THREE.AnimationClip,
  targetRoot: THREE.Object3D,
  options: RetargetClipOptions = {},
): RetargetResult {
  const srcSnapshot = snapshotTransforms(sourceRoot);
  const tgtSnapshot = snapshotTransforms(targetRoot);

  try {
    const srcMap = collectCanonicalBoneMap(sourceRoot);
    const tgtMap = collectCanonicalBoneMap(targetRoot);

    const mappedBones: CanonicalBoneKey[] = [];
    const skippedBones: CanonicalBoneKey[] = [];
    for (const key of CANONICAL_BONE_ORDER) {
      if (srcMap.has(key) && tgtMap.has(key)) mappedBones.push(key);
      else skippedBones.push(key);
    }

    // Establish target rest pose in world space
    targetRoot.updateMatrixWorld(true);
    const tgtRestWorldQuat = new Map<CanonicalBoneKey, THREE.Quaternion>();
    for (const key of mappedBones) {
      const bone = tgtMap.get(key)!;
      tgtRestWorldQuat.set(key, bone.getWorldQuaternion(new THREE.Quaternion()));
    }
    const tgtHip = tgtMap.get('hips');
    const tgtRestHipWorldPos = tgtHip
      ? tgtHip.getWorldPosition(new THREE.Vector3())
      : new THREE.Vector3();
    const tgtHipHeight = computeHipToFloorHeight(targetRoot, tgtMap);
    const armRelax = options.armRelaxRad ?? detectArmRelaxOffset(tgtMap);

    // Establish source rest pose (from referenceClip frame 0 if provided, else current bind pose)
    let usedReferenceClip = false;
    if (options.referenceClip) {
      const refMixer = new THREE.AnimationMixer(sourceRoot);
      const refAction = refMixer.clipAction(options.referenceClip);
      refAction.play();
      refMixer.setTime(0);
      refMixer.stopAllAction();
      refMixer.uncacheRoot(sourceRoot);
      usedReferenceClip = true;
    }
    sourceRoot.updateMatrixWorld(true);
    const srcRestWorldQuat = new Map<CanonicalBoneKey, THREE.Quaternion>();
    for (const key of mappedBones) {
      const bone = srcMap.get(key)!;
      srcRestWorldQuat.set(key, bone.getWorldQuaternion(new THREE.Quaternion()));
    }
    const sourceMotionRoot = findRootMotionNode(sourceRoot, sourceClip, srcMap.get('hips'));
    const hasRootMotionTrack = sourceClip.tracks.some((track) => {
      if (!track.name.endsWith('.position')) return false;
      const parsed = THREE.PropertyBinding.parseTrackName(track.name);
      const candidate = parsed.nodeName ? sourceRoot.getObjectByName(parsed.nodeName) : sourceRoot;
      return candidate === sourceMotionRoot;
    });
    const srcRootRestWorldPos = sourceMotionRoot.getWorldPosition(new THREE.Vector3());
    const tgtRootRestLocalPos = targetRoot.position.clone();
    const srcHip = srcMap.get('hips');
    const srcRestHipWorldPos = srcHip
      ? srcHip.getWorldPosition(new THREE.Vector3())
      : new THREE.Vector3();
    const srcHipHeight = computeHipToFloorHeight(sourceRoot, srcMap);
    const hipScale = options.hipScaleOverride ?? (srcHipHeight > 0.05 ? tgtHipHeight / srcHipHeight : 1);

    const sampleFps = options.sampleFps ?? 30;
    const times = buildSampleTimes(sourceClip.duration, sampleFps);

    const quatBuffers = new Map<CanonicalBoneKey, number[]>();
    for (const key of mappedBones) quatBuffers.set(key, []);
    const animatedSourceBones = new Set<CanonicalBoneKey>();
    const maxRotationByBone = new Map<CanonicalBoneKey, number>();
    const sourceTrackKeys = new Set<CanonicalBoneKey>();
    for (const track of sourceClip.tracks) {
      if (!track.name.endsWith('.quaternion')) continue;
      const parsed = THREE.PropertyBinding.parseTrackName(track.name);
      const sourceNode = parsed.nodeName ? sourceRoot.getObjectByName(parsed.nodeName) : sourceRoot;
      if (!sourceNode) continue;
      const key = canonicalHumanoidBone(sourceNode.name) as CanonicalBoneKey;
      if (mappedBones.includes(key)) sourceTrackKeys.add(key);
    }
    const hipPosBuffer: number[] = [];
    const rootPosBuffer: number[] = [];
    const rootMotionTransferred = options.preserveRootPosition !== false && hasRootMotionTrack;

    const mixer = new THREE.AnimationMixer(sourceRoot);
    const action = mixer.clipAction(sourceClip);
    action.play();

    const tmpSrcWorldQ = new THREE.Quaternion();
    const tmpDeltaQ = new THREE.Quaternion();
    const tmpTgtWorldQ = new THREE.Quaternion();
    const tmpParentWorldQ = new THREE.Quaternion();
    const tmpInvParentQ = new THREE.Quaternion();
    const tmpLocalQ = new THREE.Quaternion();
    const tmpSrcHipPos = new THREE.Vector3();
    const tmpSrcRootPos = new THREE.Vector3();
    const tmpRootDelta = new THREE.Vector3();
    const tmpWorldPos = new THREE.Vector3();
    const tmpRelaxL = makeWorldAxisDeltaQuat(WORLD_Z, -armRelax);
    const tmpRelaxR = makeWorldAxisDeltaQuat(WORLD_Z, armRelax);

    for (const t of times) {
      mixer.setTime(t);
      sourceRoot.updateMatrixWorld(true);

      // Reset target to rest before applying topological frame pose
      restoreTransforms(tgtSnapshot);

      // Transfer scene/root translation independently from pelvis motion.
      if (rootMotionTransferred) {
        sourceMotionRoot.getWorldPosition(tmpSrcRootPos);
        tmpRootDelta.copy(tmpSrcRootPos).sub(srcRootRestWorldPos).multiplyScalar(hipScale);
        tmpWorldPos.copy(tgtRootRestLocalPos);
        if (targetRoot.parent) {
          targetRoot.parent.localToWorld(tmpWorldPos);
          tmpWorldPos.add(tmpRootDelta);
          targetRoot.parent.worldToLocal(tmpWorldPos);
        } else {
          tmpWorldPos.add(tmpRootDelta);
        }
        targetRoot.position.copy(tmpWorldPos);
        rootPosBuffer.push(tmpWorldPos.x, tmpWorldPos.y, tmpWorldPos.z);
        targetRoot.updateMatrixWorld(true);
      }

      for (const key of mappedBones) {
        const srcBone = srcMap.get(key)!;
        const tgtBone = tgtMap.get(key)!;
        const srcRestQ = srcRestWorldQuat.get(key)!;
        const tgtRestQ = tgtRestWorldQuat.get(key)!;

        srcBone.getWorldQuaternion(tmpSrcWorldQ);
        tmpDeltaQ.copy(tmpSrcWorldQ).multiply(tmpInvParentQ.copy(srcRestQ).invert()).normalize();
        const angularExcursion = tmpDeltaQ.angleTo(new THREE.Quaternion());
        if (angularExcursion > (maxRotationByBone.get(key) ?? 0)) maxRotationByBone.set(key, angularExcursion);
        if (angularExcursion >= 0.025) animatedSourceBones.add(key);

        // Start from target rest orientation, apply optional arm relax before swing delta
        tmpTgtWorldQ.copy(tgtRestQ);
        if (key === 'leftupperarm' && armRelax > 0) {
          tmpTgtWorldQ.premultiply(tmpRelaxL);
        } else if (key === 'rightupperarm' && armRelax > 0) {
          tmpTgtWorldQ.premultiply(tmpRelaxR);
        }
        tmpTgtWorldQ.premultiply(tmpDeltaQ).normalize();

        if (tgtBone.parent) {
          tgtBone.parent.getWorldQuaternion(tmpParentWorldQ);
          tmpLocalQ.copy(tmpInvParentQ.copy(tmpParentWorldQ).invert()).multiply(tmpTgtWorldQ).normalize();
        } else {
          tmpLocalQ.copy(tmpTgtWorldQ).normalize();
        }

        tgtBone.quaternion.copy(tmpLocalQ);

        if (key === 'hips' && srcHip && tgtHip && options.preserveRootPosition !== false) {
          srcHip.getWorldPosition(tmpSrcHipPos);
          // Root displacement is already on targetRoot; transfer only local pelvis motion.
          sourceMotionRoot.getWorldPosition(tmpSrcRootPos).sub(srcRootRestWorldPos);
          tmpWorldPos.copy(tmpSrcHipPos).sub(srcRestHipWorldPos).sub(tmpSrcRootPos).multiplyScalar(hipScale).add(tgtRestHipWorldPos);
          if (tgtHip.parent) {
            tgtHip.parent.worldToLocal(tmpWorldPos);
          }
          tgtHip.position.copy(tmpWorldPos);
          hipPosBuffer.push(tmpWorldPos.x, tmpWorldPos.y, tmpWorldPos.z);
        }

        tgtBone.updateMatrixWorld(true);
        const buf = quatBuffers.get(key)!;
        buf.push(tmpLocalQ.x, tmpLocalQ.y, tmpLocalQ.z, tmpLocalQ.w);
      }
    }

    mixer.stopAllAction();
    mixer.uncacheRoot(sourceRoot);

    const tracks: THREE.KeyframeTrack[] = [];
    for (const key of mappedBones) {
      const tgtBone = tgtMap.get(key)!;
      const values = quatBuffers.get(key)!;
      tracks.push(new THREE.QuaternionKeyframeTrack(`${tgtBone.name}.quaternion`, times, values));
    }
    if (tgtHip && hipPosBuffer.length === times.length * 3) {
      tracks.push(new THREE.VectorKeyframeTrack(`${tgtHip.name}.position`, times, hipPosBuffer));
    }
    if (rootMotionTransferred && rootPosBuffer.length === times.length * 3) {
      tracks.push(new THREE.VectorKeyframeTrack(`${targetRoot.name}.position`, times, rootPosBuffer));
    }

    const regionDefinitions: Record<string, CanonicalBoneKey[]> = {
      torso: ['hips', 'spine', 'spine1', 'chest'],
      head: ['neck', 'head'],
      leftArm: ['leftshoulder', 'leftupperarm', 'leftforearm', 'lefthand'],
      rightArm: ['rightshoulder', 'rightupperarm', 'rightforearm', 'righthand'],
      leftLeg: ['leftupperleg', 'leftlowerleg', 'leftfoot', 'lefttoe'],
      rightLeg: ['rightupperleg', 'rightlowerleg', 'rightfoot', 'righttoe'],
      fingers: FINGER_BONE_KEYS,
    };
    const bodyRegionCoverage = Object.entries(regionDefinitions)
      .filter(([, keys]) => keys.some((key) => animatedSourceBones.has(key)))
      .map(([region]) => region);
    let rootTravel = 0;
    if (rootMotionTransferred && rootPosBuffer.length >= 6) {
      for (let i = 0; i < rootPosBuffer.length; i += 3) {
        const dx = rootPosBuffer[i] - rootPosBuffer[0];
        const dy = rootPosBuffer[i + 1] - rootPosBuffer[1];
        const dz = rootPosBuffer[i + 2] - rootPosBuffer[2];
        rootTravel = Math.max(rootTravel, Math.hypot(dx, dy, dz));
      }
    }
    const maxRotationRad = Math.max(0, ...maxRotationByBone.values());

    return {
      clip: new THREE.AnimationClip(options.clipName ?? sourceClip.name, Math.max(0.05, sourceClip.duration), tracks),
      mappedBones,
      skippedBones,
      hipScale,
      usedReferenceClip,
      rootMotionTransferred: rootMotionTransferred && rootPosBuffer.length === times.length * 3,
      rootMotionNodeName: rootMotionTransferred && rootPosBuffer.length === times.length * 3 ? sourceMotionRoot.name || null : null,
      sourceTrackCount: sourceClip.tracks.length,
      animatedBones: [...animatedSourceBones],
      maxRotationRad,
      bodyRegionCoverage,
      rootTravel,
    };
  } finally {
    restoreTransforms(srcSnapshot);
    restoreTransforms(tgtSnapshot);
  }
}

interface PoseSpec {
  hipOffsetY?: number;
  hipOffsetZ?: number;
  hipOffsetX?: number;
  thighFollowHipPitch?: number;
  armRelaxScale?: number;
  rotations: Partial<Record<CanonicalBoneKey, [number, number, number]>>;
  groundMode?: 'stance' | 'flight' | 'body' | 'none';
  floorLift?: number;
}

interface SkinnedContactSample {
  mesh: THREE.SkinnedMesh;
  indices: number[];
}

function readAttrComponent(
  attr: THREE.BufferAttribute | THREE.InterleavedBufferAttribute,
  index: number,
  component: number,
): number {
  if (component === 0) return attr.getX(index);
  if (component === 1) return attr.getY(index);
  if (component === 2) return attr.getZ(index);
  return attr.getW(index);
}

function evalSkinnedVertexWorld(
  mesh: THREE.SkinnedMesh,
  index: number,
  out: THREE.Vector3,
  tmpA: THREE.Vector3,
  tmpB: THREE.Vector3,
): boolean {
  const posAttr = mesh.geometry.attributes.position;
  const idxAttr = mesh.geometry.attributes.skinIndex;
  const wAttr = mesh.geometry.attributes.skinWeight;
  if (!posAttr || !idxAttr || !wAttr || !mesh.skeleton) return false;
  tmpA.fromBufferAttribute(posAttr, index);
  out.set(0, 0, 0);
  let totalW = 0;
  for (let k = 0; k < 4; k++) {
    const w = readAttrComponent(wAttr, index, k);
    if (w <= 0) continue;
    const bi = Math.round(readAttrComponent(idxAttr, index, k));
    const bone = mesh.skeleton.bones[bi];
    const ibm = mesh.skeleton.boneInverses[bi];
    if (!bone || !ibm) continue;
    tmpB.copy(tmpA).applyMatrix4(ibm).applyMatrix4(bone.matrixWorld);
    out.addScaledVector(tmpB, w);
    totalW += w;
  }
  return totalW > 0 && Number.isFinite(out.y);
}

function collectSkinnedContactSamples(root: THREE.Object3D, maxTotal = 720): SkinnedContactSample[] {
  const meshes: THREE.SkinnedMesh[] = [];
  root.traverse((obj) => {
    const skinned = obj as THREE.SkinnedMesh;
    if (skinned.isSkinnedMesh && skinned.skeleton && skinned.geometry?.attributes?.position) {
      meshes.push(skinned);
    }
  });
  if (meshes.length === 0) return [];
  const perMeshBudget = Math.max(120, Math.floor(maxTotal / meshes.length));
  const tmp = new THREE.Vector3();
  const tmpA = new THREE.Vector3();
  const tmpB = new THREE.Vector3();
  const samples: SkinnedContactSample[] = [];
  root.updateMatrixWorld(true);

  for (const mesh of meshes) {
    const posAttr = mesh.geometry.attributes.position;
    const count = posAttr.count;
    const picked = new Set<number>();
    const stride = Math.max(1, Math.floor(count / Math.max(1, perMeshBudget * 0.7)));
    for (let i = 0; i < count; i += stride) picked.add(i);

    // Explicitly capture lowest rest-pose vertices (shoe soles & heels) in exact glTF world space
    const lowVerts: Array<{ idx: number; y: number }> = [];
    for (let i = 0; i < count; i++) {
      if (evalSkinnedVertexWorld(mesh, i, tmp, tmpA, tmpB)) {
        lowVerts.push({ idx: i, y: tmp.y });
      }
    }
    lowVerts.sort((a, b) => a.y - b.y);
    const takeLow = Math.min(lowVerts.length, Math.max(60, Math.floor(perMeshBudget * 0.35)));
    for (let i = 0; i < takeLow; i++) picked.add(lowVerts[i].idx);

    samples.push({ mesh, indices: [...picked] });
  }
  return samples;
}

const CONTACT_RADIUS_FACTOR: Partial<Record<CanonicalBoneKey, number>> = {
  // Factors measured directly from deformed Male_Child_01/02 & Sports_Male_02 GLB meshes (scaled by hipHeight/0.707)
  leftfoot: 0.082,
  rightfoot: 0.082,
  lefttoe: 0.014,
  righttoe: 0.014,
  leftlowerleg: 0.056,
  rightlowerleg: 0.056,
  hips: 0.108,
  spine: 0.105,
  spine1: 0.102,
  chest: 0.105,
  head: 0.095,
  leftforearm: 0.048,
  rightforearm: 0.048,
  lefthand: 0.064,
  righthand: 0.064,
};

function computeLowestContactWorldY(
  root: THREE.Object3D,
  boneMap: Map<CanonicalBoneKey, THREE.Object3D>,
  skinnedSamples: SkinnedContactSample[],
  mode: 'feet' | 'body',
  hipHeight: number,
  rootScale: number,
  restFootOffsets: Map<CanonicalBoneKey, THREE.Vector3>,
): number {
  const unitScale = hipHeight / 0.707;
  const tmp = new THREE.Vector3();
  const tmpQ = new THREE.Quaternion();
  let minY = Infinity;

  // 1) Exact deformed glTF world-space SkinnedMesh vertex bounds (zero phantom offsets!)
  if (skinnedSamples.length > 0) {
    const tmpA = new THREE.Vector3();
    const tmpB = new THREE.Vector3();
    const ankleCutY = root.getWorldPosition(new THREE.Vector3()).y + 0.34 * Math.max(0.001, rootScale);
    for (const sample of skinnedSamples) {
      for (const idx of sample.indices) {
        if (!evalSkinnedVertexWorld(sample.mesh, idx, tmp, tmpA, tmpB)) continue;
        if (mode === 'body' || tmp.y < ankleCutY) {
          if (tmp.y < minY) minY = tmp.y;
        }
      }
    }
    if (Number.isFinite(minY)) return minY;
  }

  // 2) Anatomical fallback contact spheres / heel bottom (used only in headless bone-only unit tests without meshes)
  const checkKeys: readonly CanonicalBoneKey[] =
    mode === 'feet'
      ? ['leftfoot', 'rightfoot', 'lefttoe', 'righttoe']
      : [
          'hips',
          'spine',
          'spine1',
          'chest',
          'head',
          'leftforearm',
          'rightforearm',
          'lefthand',
          'righthand',
          'leftlowerleg',
          'rightlowerleg',
          'leftfoot',
          'rightfoot',
          'lefttoe',
          'righttoe',
        ];

  for (const key of checkKeys) {
    const bone = boneMap.get(key);
    if (!bone) continue;
    bone.getWorldPosition(tmp);
    if (key === 'leftfoot' || key === 'rightfoot') {
      const heelOff = restFootOffsets.get(key);
      if (heelOff) {
        bone.getWorldQuaternion(tmpQ);
        const heelWorld = heelOff.clone().applyQuaternion(tmpQ).add(tmp);
        if (heelWorld.y < minY) minY = heelWorld.y;
      } else {
        const ankleBottom = tmp.y - 0.082 * unitScale;
        if (ankleBottom < minY) minY = ankleBottom;
      }
    } else if (key === 'lefttoe' || key === 'righttoe') {
      const toeBottom = tmp.y - 0.014 * unitScale;
      if (toeBottom < minY) minY = toeBottom;
    } else {
      const r = (CONTACT_RADIUS_FACTOR[key] ?? 0.05) * unitScale;
      if (tmp.y - r < minY) minY = tmp.y - r;
    }
  }

  return Number.isFinite(minY) ? minY : 0;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-5, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Sample anatomical football motion in verified Y-up, +Z-forward world space.
 * NOTE: Arms are pre-relaxed from A-pose to straight-down hang BEFORE these deltas apply,
 * so elbow bends (-X) stay cleanly sagittal along the ribs with ZERO chicken-wing bowing!
 *  - +X pitch: thighs/calves swing BACK (+Z -> -Y -> -Z), spine leans FORWARD, toes point DOWN
 *  - -X pitch: thighs/arms swing FORWARD, elbows bend FORWARD
 *  - +Y yaw: twist facing LEFT (+X)
 *  - +Z roll: LEFT arm raises OUT/UP, RIGHT arm drops DOWN (negate for RIGHT arm up)
 */
function sampleFootballPose(clipId: YouthFootballClipId, u: number): PoseSpec {
  const tau = Math.PI * 2;
  const s = Math.sin(u * tau);
  const c = Math.cos(u * tau);

  switch (clipId) {
    case 'idle': {
      const breath = Math.sin(u * tau);
      const sway = Math.sin(u * tau * 0.5);
      return {
        hipOffsetY: -0.01 + breath * 0.004,
        hipOffsetX: sway * 0.012,
        thighFollowHipPitch: 0,
        groundMode: 'stance',
        rotations: {
          hips: [0.02, sway * 0.035, -sway * 0.015],
          spine: [0.02 + breath * 0.014, -sway * 0.02, sway * 0.01],
          spine1: [0.015 + breath * 0.01, -sway * 0.015, 0],
          chest: [0.015 + breath * 0.016, -sway * 0.02, 0],
          head: [-0.04, sway * 0.075, -sway * 0.015],
          // Relaxed slightly open athletic ready stance (no A-pose flare, no stiff glued arms)
          leftupperarm: [-0.04, 0, 0.14],
          rightupperarm: [-0.04, 0, -0.14],
          leftforearm: [-0.26 - breath * 0.03, 0, 0],
          rightforearm: [-0.26 - breath * 0.03, 0, 0],
          leftupperleg: [-0.05, 0, 0.045],
          rightupperleg: [-0.05, 0, -0.045],
          leftlowerleg: [0.1, 0, 0],
          rightlowerleg: [0.1, 0, 0],
          leftfoot: [-0.05, 0, 0],
          rightfoot: [-0.05, 0, 0],
        },
      };
    }
    case 'walk': {
      const lSwing = Math.sin(u * tau);
      const rSwing = -lSwing;
      // Smooth stance knee + swing knee clearance
      const lKnee = Math.max(0, Math.sin(u * tau - 0.85)) * 0.54 + 0.05;
      const rKnee = Math.max(0, Math.sin(u * tau + Math.PI - 0.85)) * 0.54 + 0.05;
      // Heel-to-toe ankle roll
      const lAnkle = lSwing > 0 ? -0.13 * lSwing : 0.16 * -lSwing;
      const rAnkle = rSwing > 0 ? -0.13 * rSwing : 0.16 * -rSwing;
      return {
        hipOffsetY: -0.012 + Math.abs(Math.sin(u * tau + 0.4)) * 0.022,
        thighFollowHipPitch: 0,
        groundMode: 'stance',
        rotations: {
          hips: [0.02, lSwing * 0.065, lSwing * 0.02],
          spine: [0.025, -lSwing * 0.045, 0],
          spine1: [0.015, -lSwing * 0.04, 0],
          chest: [0.015, -lSwing * 0.055, 0],
          head: [-0.04, lSwing * 0.04, 0],
          leftupperarm: [lSwing * 0.3, 0, 0.1],
          rightupperarm: [rSwing * 0.3, 0, -0.1],
          leftforearm: [-0.26 - Math.max(0, -lSwing) * 0.22, 0, 0],
          rightforearm: [-0.26 - Math.max(0, -rSwing) * 0.22, 0, 0],
          leftupperleg: [-lSwing * 0.34 - 0.02, 0, 0.02],
          rightupperleg: [-rSwing * 0.34 - 0.02, 0, -0.02],
          leftlowerleg: [lKnee, 0, 0],
          rightlowerleg: [rKnee, 0, 0],
          leftfoot: [lAnkle, 0, 0],
          rightfoot: [rAnkle, 0, 0],
        },
      };
    }
    case 'run': {
      const lSwing = Math.sin(u * tau);
      const rSwing = -lSwing;
      // Knee bends smoothly behind body during swing recovery; slight cushion during mid-stance
      const lKnee = 0.14 + Math.max(0, Math.sin(u * tau - 0.95)) * 0.88 + Math.max(0, Math.sin(u * tau + 0.4)) * 0.14;
      const rKnee = 0.14 + Math.max(0, Math.sin(u * tau + Math.PI - 0.95)) * 0.88 + Math.max(0, Math.sin(u * tau + Math.PI + 0.4)) * 0.14;
      // True running bounce: lowest at mid-stance (u=0, 0.5), slightly airborne at drive split (u=0.25, 0.75)
      const flight = Math.pow(Math.abs(s), 1.4) * 0.036;
      return {
        hipOffsetY: -0.014 + flight,
        thighFollowHipPitch: 0,
        groundMode: 'flight',
        rotations: {
          // Balanced ~11 deg athletic lean (hips + spine + chest)
          hips: [0.055, lSwing * 0.075, lSwing * 0.02],
          spine: [0.055, -lSwing * 0.05, 0],
          spine1: [0.04, -lSwing * 0.045, 0],
          chest: [0.035, -lSwing * 0.055, 0],
          head: [-0.15, lSwing * 0.04, 0],
          // Opposite arms tucked cleanly beside ribs, ~78 deg elbow bend
          leftupperarm: [lSwing * 0.58 - 0.06, 0, 0.14],
          rightupperarm: [rSwing * 0.58 - 0.06, 0, -0.14],
          leftforearm: [-1.22 - Math.max(0, -lSwing) * 0.18, 0, 0],
          rightforearm: [-1.22 - Math.max(0, -rSwing) * 0.18, 0, 0],
          leftupperleg: [-lSwing * 0.56 - 0.08, 0, 0.025],
          rightupperleg: [-rSwing * 0.56 - 0.08, 0, -0.025],
          leftlowerleg: [lKnee, 0, 0],
          rightlowerleg: [rKnee, 0, 0],
          leftfoot: [lSwing > 0 ? -0.1 * lSwing : 0.22 * -lSwing, 0, 0],
          rightfoot: [rSwing > 0 ? -0.1 * rSwing : 0.22 * -rSwing, 0, 0],
        },
      };
    }
    case 'sprint': {
      // Natural explosive football sprint: long stride, crisp arm pump tucked close, balanced ~17 deg forward lean
      const lSwing = Math.sin(u * tau);
      const rSwing = -lSwing;
      // Asymmetric stride: long forward drive (-0.88 rad), crisp rear push-off (+0.58 rad)
      const lThigh = lSwing > 0 ? -lSwing * 0.84 - 0.06 : -lSwing * 0.58 - 0.06;
      const rThigh = rSwing > 0 ? -rSwing * 0.84 - 0.06 : -rSwing * 0.58 - 0.06;
      // High knee recovery tuck in swing (1.28 rad max), cushioned stance flexion (0.18 rad)
      const lKnee = 0.18 + Math.max(0, Math.sin(u * tau - 0.9)) * 1.12 + Math.max(0, Math.sin(u * tau + 0.35)) * 0.16;
      const rKnee = 0.18 + Math.max(0, Math.sin(u * tau + Math.PI - 0.9)) * 1.12 + Math.max(0, Math.sin(u * tau + Math.PI + 0.35)) * 0.16;
      // Real flight phase: lowest on single-leg stance contact, lifted on full split drive (NO crab crouch!)
      const flight = Math.pow(Math.abs(s), 1.35) * 0.052;
      return {
        hipOffsetY: -0.018 + flight,
        thighFollowHipPitch: 0,
        groundMode: 'flight',
        rotations: {
          // Total lean: 0.08 + 0.08 + 0.06 + 0.06 = 0.28 rad (~16 deg) — athletic & upright, NOT hunched!
          hips: [0.08, lSwing * 0.095, lSwing * 0.025],
          spine: [0.08, -lSwing * 0.05, 0],
          spine1: [0.06, -lSwing * 0.055, 0],
          chest: [0.06, -lSwing * 0.075, 0],
          head: [-0.24, lSwing * 0.05, 0],
          // Opposite arms drive sharply cheek-to-hip, elbows locked smoothly ~86 deg close to waist
          leftupperarm: [lSwing * 0.78 - 0.08, 0, 0.13],
          rightupperarm: [rSwing * 0.78 - 0.08, 0, -0.13],
          leftforearm: [-1.42 - Math.max(0, -lSwing) * 0.14, 0, 0],
          rightforearm: [-1.42 - Math.max(0, -rSwing) * 0.14, 0, 0],
          // Slight lateral clearance so legs never cross
          leftupperleg: [lThigh, 0, 0.03],
          rightupperleg: [rThigh, 0, -0.03],
          leftlowerleg: [lKnee, 0, 0],
          rightlowerleg: [rKnee, 0, 0],
          leftfoot: [lSwing > 0 ? -0.14 * lSwing : 0.26 * -lSwing, 0, 0],
          rightfoot: [rSwing > 0 ? -0.14 * rSwing : 0.26 * -rSwing, 0, 0],
        },
      };
    }
    case 'backpedal': {
      // Defensive backward shuffle: hips lowered, chest upright facing attacker, quick alternating backward steps
      const lSwing = Math.sin(u * tau);
      const rSwing = -lSwing;
      const lKnee = 0.28 + Math.max(0, Math.sin(u * tau + 0.65)) * 0.42;
      const rKnee = 0.28 + Math.max(0, Math.sin(u * tau + Math.PI + 0.65)) * 0.42;
      return {
        hipOffsetY: -0.045 + Math.abs(s) * 0.014,
        thighFollowHipPitch: 0,
        groundMode: 'stance',
        rotations: {
          hips: [0.04, lSwing * 0.055, -lSwing * 0.02],
          spine: [0.03, -lSwing * 0.04, 0],
          spine1: [0.02, -lSwing * 0.03, 0],
          chest: [0.02, -lSwing * 0.04, 0],
          head: [-0.08, 0, 0],
          leftupperarm: [-0.14 + rSwing * 0.24, 0, 0.26],
          rightupperarm: [-0.14 + lSwing * 0.24, 0, -0.26],
          leftforearm: [-0.72, 0, 0],
          rightforearm: [-0.72, 0, 0],
          leftupperleg: [lSwing * 0.34 - 0.14, 0, 0.055],
          rightupperleg: [rSwing * 0.34 - 0.14, 0, -0.055],
          leftlowerleg: [lKnee, 0, 0],
          rightlowerleg: [rKnee, 0, 0],
          leftfoot: [-0.14, 0, 0],
          rightfoot: [-0.14, 0, 0],
        },
      };
    }
    case 'turn_cut': {
      // Sharp football cut: plant right foot, bank torso inward, twist hips toward new direction, recover
      const phase = Math.sin(u * tau);
      const cut = Math.abs(phase);
      const lSwing = Math.sin(u * tau + 0.5);
      return {
        hipOffsetY: -0.04 - cut * 0.035,
        thighFollowHipPitch: 0,
        groundMode: 'stance',
        rotations: {
          hips: [0.09, phase * 0.32, -phase * 0.14],
          spine: [0.06, phase * 0.12, -phase * 0.06],
          spine1: [0.04, phase * 0.1, -phase * 0.04],
          chest: [0.04, phase * 0.14, -phase * 0.05],
          head: [-0.12, -phase * 0.18, phase * 0.06],
          leftupperarm: [lSwing * 0.42 - 0.1, 0, 0.32 + Math.max(0, phase) * 0.18],
          rightupperarm: [-lSwing * 0.42 - 0.1, 0, -0.32 - Math.max(0, -phase) * 0.18],
          leftforearm: [-0.88, 0, 0],
          rightforearm: [-0.88, 0, 0],
          leftupperleg: [-lSwing * 0.48 - 0.14, 0, 0.08],
          rightupperleg: [lSwing * 0.48 - 0.14, 0, -0.08],
          leftlowerleg: [0.34 + Math.max(0, -lSwing) * 0.46, 0, 0],
          rightlowerleg: [0.34 + Math.max(0, lSwing) * 0.46, 0, 0],
          leftfoot: [-0.08, 0, 0],
          rightfoot: [-0.08, 0, 0],
        },
      };
    }
    case 'dribble': {
      const lSwing = Math.sin(u * tau);
      const rSwing = -lSwing;
      const touchTap = Math.max(0, Math.sin(u * tau + 0.45));
      return {
        hipOffsetY: -0.048 + Math.abs(s) * 0.02,
        thighFollowHipPitch: 0,
        groundMode: 'stance',
        rotations: {
          hips: [0.08, lSwing * 0.08, s * 0.025],
          spine: [0.08, -lSwing * 0.05, 0],
          spine1: [0.045, -lSwing * 0.04, 0],
          chest: [0.04, -lSwing * 0.055, 0],
          head: [-0.08, 0, 0],
          // Protective wide balance arms (moderate, not awkward chicken wings)
          leftupperarm: [lSwing * 0.32 - 0.1, 0, 0.28],
          rightupperarm: [rSwing * 0.32 - 0.1, 0, -0.28],
          leftforearm: [-0.82, 0, 0],
          rightforearm: [-0.82, 0, 0],
          leftupperleg: [-lSwing * 0.38 - 0.16, 0, 0.055],
          rightupperleg: [-rSwing * 0.38 - 0.16 - touchTap * 0.16, 0, -0.055],
          leftlowerleg: [0.36 + Math.max(0, -lSwing) * 0.48, 0, 0],
          rightlowerleg: [0.36 + Math.max(0, -rSwing) * 0.48 + touchTap * 0.14, 0, 0],
          leftfoot: [-0.08, 0, 0],
          rightfoot: [touchTap * 0.2 - 0.06, 0, 0],
        },
      };
    }
    case 'kick': {
      // 0.00-0.28 wind-up, 0.28-0.52 explosive strike, 0.52-0.78 follow-through, 0.78-1.00 recover
      let rThigh = -0.06;
      let rKnee = 0.12;
      let rFoot = -0.04;
      let lThigh = -0.1;
      let lKnee = 0.18;
      let trunkPitch = 0.06;
      let trunkYaw = 0;
      let lArmX = -0.12;
      let rArmX = 0.08;

      if (u < 0.28) {
        const k = smoothstep(0, 0.28, u);
        rThigh = lerp(-0.06, 0.68, k);
        rKnee = lerp(0.12, 1.18, k);
        rFoot = lerp(-0.04, 0.22, k);
        lThigh = lerp(-0.1, -0.18, k);
        lKnee = lerp(0.18, 0.32, k);
        trunkPitch = lerp(0.06, -0.04, k);
        trunkYaw = lerp(0, -0.22, k);
        lArmX = lerp(-0.12, -0.58, k);
        rArmX = lerp(0.08, 0.38, k);
      } else if (u < 0.52) {
        const k = smoothstep(0.28, 0.52, u);
        rThigh = lerp(0.68, -0.96, k);
        rKnee = lerp(1.18, 0.1, k);
        rFoot = lerp(0.22, 0.38, k);
        lThigh = lerp(-0.18, -0.14, k);
        lKnee = lerp(0.32, 0.24, k);
        trunkPitch = lerp(-0.04, 0.18, k);
        trunkYaw = lerp(-0.22, 0.26, k);
        lArmX = lerp(-0.58, 0.44, k);
        rArmX = lerp(0.38, -0.56, k);
      } else if (u < 0.78) {
        const k = smoothstep(0.52, 0.78, u);
        rThigh = lerp(-0.96, -0.52, k);
        rKnee = lerp(0.1, 0.5, k);
        rFoot = lerp(0.38, 0.06, k);
        lThigh = lerp(-0.14, -0.08, k);
        lKnee = lerp(0.24, 0.16, k);
        trunkPitch = lerp(0.18, 0.1, k);
        trunkYaw = lerp(0.26, 0.12, k);
        lArmX = lerp(0.44, 0.06, k);
        rArmX = lerp(-0.56, -0.14, k);
      } else {
        const k = smoothstep(0.78, 1.0, u);
        rThigh = lerp(-0.52, -0.06, k);
        rKnee = lerp(0.5, 0.12, k);
        rFoot = lerp(0.06, -0.04, k);
        lThigh = lerp(-0.08, -0.06, k);
        lKnee = lerp(0.16, 0.12, k);
        trunkPitch = lerp(0.1, 0.04, k);
        trunkYaw = lerp(0.12, 0, k);
        lArmX = lerp(0.06, -0.04, k);
        rArmX = lerp(-0.14, -0.04, k);
      }

      return {
        hipOffsetY: -0.025,
        thighFollowHipPitch: 0,
        groundMode: 'stance',
        rotations: {
          hips: [trunkPitch * 0.3, trunkYaw * 0.5, 0.025],
          spine: [trunkPitch * 0.3, -trunkYaw * 0.28, 0],
          spine1: [trunkPitch * 0.2, -trunkYaw * 0.22, 0],
          chest: [trunkPitch * 0.2, -trunkYaw * 0.25, 0],
          head: [-trunkPitch * 0.45, trunkYaw * 0.25, 0],
          leftupperarm: [lArmX, 0, 0.32],
          rightupperarm: [rArmX, 0, -0.26],
          leftforearm: [-0.68, 0, 0],
          rightforearm: [-0.58, 0, 0],
          leftupperleg: [lThigh, 0, 0.05],
          rightupperleg: [rThigh, 0, -0.045],
          leftlowerleg: [lKnee, 0, 0],
          rightlowerleg: [rKnee, 0, 0],
          leftfoot: [-0.06, 0, 0],
          rightfoot: [rFoot, 0, 0],
        },
      };
    }
    case 'header': {
      // 0.00-0.26 crouch prep, 0.26-0.52 jump & arch back, 0.52-0.72 explosive snap forward, 0.72-1.00 land absorb
      let hipY = -0.02;
      let trunkPitch = 0.04;
      let headPitch = -0.06;
      let lArmZ = 0.22;
      let rArmZ = -0.22;
      let lArmX = -0.14;
      let rArmX = -0.14;
      let lThigh = -0.1;
      let rThigh = -0.1;
      let lKnee = 0.2;
      let rKnee = 0.2;
      let footPitch = -0.06;

      if (u < 0.26) {
        const k = smoothstep(0, 0.26, u);
        hipY = lerp(-0.02, -0.11, k);
        trunkPitch = lerp(0.04, 0.16, k);
        headPitch = lerp(-0.06, -0.22, k);
        lArmX = lerp(-0.14, 0.24, k);
        rArmX = lerp(-0.14, 0.24, k);
        lArmZ = lerp(0.22, 0.36, k);
        rArmZ = lerp(-0.22, -0.36, k);
        lThigh = lerp(-0.1, -0.46, k);
        rThigh = lerp(-0.1, -0.42, k);
        lKnee = lerp(0.2, 0.88, k);
        rKnee = lerp(0.2, 0.82, k);
        footPitch = lerp(-0.06, -0.2, k);
      } else if (u < 0.52) {
        const k = smoothstep(0.26, 0.52, u);
        hipY = lerp(-0.08, 0.24, k);
        trunkPitch = lerp(0.14, -0.22, k);
        headPitch = lerp(-0.2, -0.34, k);
        lArmX = lerp(0.24, -0.38, k);
        rArmX = lerp(0.24, -0.38, k);
        lArmZ = lerp(0.36, 0.68, k);
        rArmZ = lerp(-0.36, -0.68, k);
        lThigh = lerp(-0.42, 0.1, k);
        rThigh = lerp(-0.38, -0.24, k);
        lKnee = lerp(0.84, 0.42, k);
        rKnee = lerp(0.78, 0.68, k);
        footPitch = lerp(-0.16, 0.28, k);
      } else if (u < 0.72) {
        const k = smoothstep(0.52, 0.72, u);
        hipY = lerp(0.24, 0.14, k);
        trunkPitch = lerp(-0.22, 0.28, k);
        headPitch = lerp(-0.34, 0.24, k);
        lArmX = lerp(-0.38, 0.18, k);
        rArmX = lerp(-0.38, 0.18, k);
        lArmZ = lerp(0.68, 0.44, k);
        rArmZ = lerp(-0.68, -0.44, k);
        lThigh = lerp(0.1, -0.26, k);
        rThigh = lerp(-0.24, -0.1, k);
        lKnee = lerp(0.42, 0.48, k);
        rKnee = lerp(0.68, 0.36, k);
        footPitch = lerp(0.28, 0.08, k);
      } else {
        const k = smoothstep(0.72, 1.0, u);
        hipY = lerp(0.14, -0.02, k);
        trunkPitch = lerp(0.28, 0.04, k);
        headPitch = lerp(0.24, -0.06, k);
        lArmX = lerp(0.18, -0.14, k);
        rArmX = lerp(0.18, -0.14, k);
        lArmZ = lerp(0.44, 0.22, k);
        rArmZ = lerp(-0.44, -0.22, k);
        lThigh = lerp(-0.26, -0.1, k);
        rThigh = lerp(-0.1, -0.1, k);
        lKnee = lerp(0.48, 0.2, k);
        rKnee = lerp(0.36, 0.2, k);
        footPitch = lerp(0.08, -0.06, k);
      }

      return {
        hipOffsetY: hipY,
        thighFollowHipPitch: 0,
        groundMode: 'flight',
        rotations: {
          hips: [trunkPitch * 0.28, 0, 0],
          spine: [trunkPitch * 0.26, 0, 0],
          spine1: [trunkPitch * 0.24, 0, 0],
          chest: [trunkPitch * 0.22, 0, 0],
          head: [headPitch, 0, 0],
          leftupperarm: [lArmX, 0, lArmZ],
          rightupperarm: [rArmX, 0, rArmZ],
          leftforearm: [-0.84, 0, 0],
          rightforearm: [-0.84, 0, 0],
          leftupperleg: [lThigh, 0, 0.05],
          rightupperleg: [rThigh, 0, -0.05],
          leftlowerleg: [lKnee, 0, 0],
          rightlowerleg: [rKnee, 0, 0],
          leftfoot: [footPitch, 0, 0],
          rightfoot: [footPitch, 0, 0],
        },
      };
    }
    case 'tackle_slide': {
      // Realistic low football slide tackle: approach lunge -> sweeping side skid -> grounded hold -> rise
      const entry = smoothstep(0.0, 0.26, u);
      const exit = u < 0.72 ? 1 : 1 - smoothstep(0.72, 1.0, u);
      const hold = entry * exit;
      return {
        hipOffsetY: -0.52 * hold,
        hipOffsetZ: 0.22 * hold,
        thighFollowHipPitch: hold * 0.45,
        groundMode: 'body',
        rotations: {
          hips: [-0.78 * hold, -0.24 * hold, 0.26 * hold],
          spine: [0.16 * hold, 0.1 * hold, -0.08 * hold],
          spine1: [0.12 * hold, 0.08 * hold, -0.06 * hold],
          chest: [0.12 * hold, 0.08 * hold, 0],
          head: [0.24 * hold, 0.16 * hold, 0],
          // Bracing left hand behind on turf, right arm balanced upward
          leftupperarm: [0.58 * hold, 0, 0.56 * hold + 0.14],
          rightupperarm: [-0.62 * hold, 0, -0.48 * hold - 0.14],
          leftforearm: [-0.36 * hold - 0.22, 0, 0],
          rightforearm: [-0.85 * hold - 0.22, 0, 0],
          // Right leg sweeps forward extended, left leg tucks neatly beneath
          rightupperleg: [-0.72 * hold - 0.05, 0, -0.08],
          leftupperleg: [0.36 * hold - 0.05, 0, 0.22 * hold + 0.05],
          rightlowerleg: [0.12 * hold + 0.08, 0, 0],
          leftlowerleg: [1.05 * hold + 0.1, 0, 0],
          rightfoot: [0.24 * hold, 0, 0],
          leftfoot: [0.1 * hold, 0, 0],
        },
      };
    }
    case 'gk_ready': {
      // Athletic goalkeeper set stance: low knees, subtle weight bounce, both hands cupped forward ready to catch/parry
      const bounce = Math.sin(u * tau * 2) * 0.015;
      const shuffle = Math.sin(u * tau);
      return {
        hipOffsetY: -0.095 + bounce,
        hipOffsetX: shuffle * 0.032,
        thighFollowHipPitch: 0,
        groundMode: 'stance',
        rotations: {
          hips: [0.14, shuffle * 0.04, -shuffle * 0.025],
          spine: [0.1, -shuffle * 0.03, 0],
          spine1: [0.06, -shuffle * 0.02, 0],
          chest: [0.05, 0, 0],
          head: [-0.26, -shuffle * 0.06, 0],
          leftupperarm: [-0.52, 0, 0.42],
          rightupperarm: [-0.52, 0, -0.42],
          leftforearm: [-1.18 + bounce * 3, 0, 0],
          rightforearm: [-1.18 + bounce * 3, 0, 0],
          leftupperleg: [-0.36 - shuffle * 0.04, 0, 0.14],
          rightupperleg: [-0.36 + shuffle * 0.04, 0, -0.14],
          leftlowerleg: [0.64, 0, 0],
          rightlowerleg: [0.64, 0, 0],
          leftfoot: [-0.22, 0, 0],
          rightfoot: [-0.22, 0, 0],
        },
      };
    }
    case 'gk_dive': {
      // Dynamic lateral goalkeeper dive right: explosive push-off -> full horizontal arm reach -> cushioned landing -> gather
      const takeoff = smoothstep(0.0, 0.28, u);
      const flight = Math.sin(Math.min(1, u / 0.76) * Math.PI);
      const settle = smoothstep(0.62, 0.92, u);
      const reach = takeoff * (1 - settle * 0.35);
      return {
        hipOffsetY: lerp(-0.09, -0.46, settle) + (u < 0.74 ? flight * 0.24 : 0),
        hipOffsetX: -takeoff * 0.28,
        thighFollowHipPitch: reach * 0.65,
        groundMode: 'body',
        rotations: {
          hips: [0.12 * reach, -0.16 * reach, -1.08 * reach],
          spine: [0.08 * reach, 0.08 * reach, -0.06 * reach],
          spine1: [0.04 * reach, 0.06 * reach, 0],
          chest: [-0.06 * reach, 0, 0],
          head: [-0.22 * reach, 0.22 * reach, 0.32 * reach],
          // Both gloves reach fully out toward the ball's corner in front of the chest (no torso clipping!)
          rightupperarm: [-0.22 * reach - 0.35, 0, -1.78 * reach - 0.3],
          leftupperarm: [-0.95 * reach - 0.25, 0.22 * reach, -0.58 * reach + 0.22],
          rightforearm: [-0.28 * reach - 0.4, 0, 0],
          leftforearm: [-0.36 * reach - 0.4, 0, 0],
          leftupperleg: [-0.14 * reach - 0.16, 0, 0.12],
          rightupperleg: [0.08 * reach - 0.16, 0, -0.1],
          leftlowerleg: [0.36 * reach + 0.22, 0, 0],
          rightlowerleg: [0.22 * reach + 0.22, 0, 0],
          leftfoot: [0.14 * reach, 0, 0],
          rightfoot: [0.22 * reach, 0, 0],
        },
      };
    }
    case 'fall': {
      // Smooth stumble -> controlled forward drop onto forearms/hands -> flat cushioned settle on ground
      const k1 = smoothstep(0.0, 0.28, u);
      const k2 = smoothstep(0.28, 0.72, u);
      const k3 = smoothstep(0.72, 1.0, u);
      const fallTilt = lerp(0.03, 0.38, k1) + k2 * 0.94 + k3 * 0.06; // ends at ~1.38 rad (~79 deg prone)
      const armFwd = lerp(0.0, -0.78, k1) + lerp(0, -0.58, k2);
      const elbow = lerp(-0.28, -0.9, k2) + k3 * 0.14;
      const lKnee = lerp(0.1, 0.72, k1) * (1 - k2) + lerp(0.72, 0.32, k2);
      const rKnee = lerp(0.1, 0.42, k1) * (1 - k2) + lerp(0.42, 0.22, k2);
      return {
        hipOffsetY: -(k1 * 0.12 + k2 * 0.44 + k3 * 0.02),
        hipOffsetZ: k2 * 0.26,
        thighFollowHipPitch: k2 * 0.92,
        groundMode: 'body',
        rotations: {
          hips: [fallTilt, 0.1 * k2, 0.12 * k2],
          spine: [0.06 * k1 - 0.02 * k2, 0.06 * k2, 0],
          spine1: [0.03 * k1 - 0.03 * k2, 0, 0],
          chest: [-0.06 * k2, -0.06 * k2, 0],
          // Lift chin so face stays clear of grass when prone
          head: [-0.52 * k2, -0.22 * k2, 0],
          leftupperarm: [armFwd, 0, 0.34 * k2 + 0.12],
          rightupperarm: [armFwd * 0.88, 0, -0.34 * k2 - 0.12],
          leftforearm: [elbow, 0, 0],
          rightforearm: [elbow, 0, 0],
          leftupperleg: [-0.18 * k1 + 0.16 * k2, 0, 0.1 * k2 + 0.04],
          rightupperleg: [-0.08 * k1 + 0.08 * k2, 0, -0.1 * k2 - 0.04],
          leftlowerleg: [lKnee, 0, 0],
          rightlowerleg: [rKnee, 0, 0],
          leftfoot: [0.24 * k2, 0, 0],
          rightfoot: [0.2 * k2, 0, 0],
        },
      };
    }
    case 'getup': {
      // Continuous piecewise transition from fall's exact prone settle (u=0) -> push-up (0.32) -> lunge (0.66) -> idle (1.0)
      let hipPitch = 1.38;
      let thighFollow = 0.92;
      let hipDrop = -0.56;
      let lThigh = 0.16;
      let rThigh = 0.08;
      let lKnee = 0.32;
      let rKnee = 0.22;
      let armFwd = -1.26;
      let armSpread = 0.42;
      let elbow = -0.76;
      let lFoot = 0.24;
      let rFoot = 0.2;
      let hipYaw = 0.08;
      let chestPitch = -0.05;

      if (u < 0.32) {
        const k = smoothstep(0.0, 0.32, u);
        hipPitch = lerp(1.38, 0.88, k);
        thighFollow = lerp(0.92, 0.45, k);
        hipDrop = lerp(-0.56, -0.34, k);
        lThigh = lerp(0.16, -0.26, k);
        rThigh = lerp(0.08, 0.08, k);
        lKnee = lerp(0.32, 1.05, k);
        rKnee = lerp(0.22, 0.86, k);
        armFwd = lerp(-1.26, -0.82, k);
        armSpread = lerp(0.42, 0.3, k);
        elbow = lerp(-0.76, -0.42, k);
        lFoot = lerp(0.24, 0.16, k);
        rFoot = lerp(0.2, 0.18, k);
        hipYaw = lerp(0.08, 0.04, k);
        chestPitch = lerp(-0.05, -0.02, k);
      } else if (u < 0.66) {
        const k = smoothstep(0.32, 0.66, u);
        hipPitch = lerp(0.88, 0.28, k);
        thighFollow = lerp(0.45, 0.0, k);
        hipDrop = lerp(-0.34, -0.18, k);
        lThigh = lerp(-0.26, -0.72, k);
        rThigh = lerp(0.08, 0.18, k);
        lKnee = lerp(1.05, 1.18, k);
        rKnee = lerp(0.86, 0.56, k);
        armFwd = lerp(-0.82, -0.28, k);
        armSpread = lerp(0.3, 0.22, k);
        elbow = lerp(-0.42, -0.34, k);
        lFoot = lerp(0.16, -0.06, k);
        rFoot = lerp(0.18, 0.14, k);
        hipYaw = lerp(0.04, 0.0, k);
        chestPitch = lerp(-0.02, 0.04, k);
      } else {
        const k = smoothstep(0.66, 1.0, u);
        hipPitch = lerp(0.28, 0.02, k);
        thighFollow = 0.0;
        hipDrop = lerp(-0.18, -0.01, k);
        lThigh = lerp(-0.72, -0.05, k);
        rThigh = lerp(0.18, -0.05, k);
        lKnee = lerp(1.18, 0.1, k);
        rKnee = lerp(0.56, 0.1, k);
        armFwd = lerp(-0.28, -0.04, k);
        armSpread = lerp(0.22, 0.14, k);
        elbow = lerp(-0.34, -0.26, k);
        lFoot = lerp(-0.06, -0.05, k);
        rFoot = lerp(0.14, -0.05, k);
        hipYaw = 0.0;
        chestPitch = lerp(0.04, 0.015, k);
      }

      return {
        hipOffsetY: hipDrop,
        thighFollowHipPitch: thighFollow,
        groundMode: u > 0.72 ? 'stance' : 'body',
        rotations: {
          hips: [hipPitch, hipYaw, 0],
          spine: [chestPitch * 0.4, 0, 0],
          spine1: [chestPitch * 0.3, 0, 0],
          chest: [chestPitch * 0.3, 0, 0],
          head: [-Math.min(0.52, hipPitch * 0.38), 0, 0],
          leftupperarm: [armFwd, 0, armSpread],
          rightupperarm: [armFwd, 0, -armSpread],
          leftforearm: [elbow, 0, 0],
          rightforearm: [elbow, 0, 0],
          leftupperleg: [lThigh, 0, 0.05],
          rightupperleg: [rThigh, 0, -0.05],
          leftlowerleg: [lKnee, 0, 0],
          rightlowerleg: [rKnee, 0, 0],
          leftfoot: [lFoot, 0, 0],
          rightfoot: [rFoot, 0, 0],
        },
      };
    }
    case 'celebration': {
      // Expressive 3-phase football celebration:
      //  0.00-0.22: anticipation dip (fists pulled to ribs, knees crouch)
      //  0.22-0.58: joyful jump peak (chest opens, R fist punches diagonally high, L arm flares V-wing!)
      //  0.58-0.80: soft landing cushion + playful double pump (alternates arms!)
      //  0.80-1.00: smooth return back to relaxed idle stance
      let hipY = -0.01;
      let hipPitch = 0.02;
      let hipYaw = 0;
      let chestPitch = 0.01;
      let chestYaw = 0;
      let headPitch = -0.04;
      let headYaw = 0;
      let lArmX = -0.04,
        lArmZ = 0.14,
        lElbow = -0.26;
      let rArmX = -0.04,
        rArmZ = -0.14,
        rElbow = -0.26;
      let lThigh = -0.05,
        lKnee = 0.1,
        lFoot = -0.05;
      let rThigh = -0.05,
        rKnee = 0.1,
        rFoot = -0.05;

      if (u < 0.22) {
        // Expressive anticipation crouch dip (deeper athletic bend before jump takeoff)
        const k = smoothstep(0.0, 0.22, u);
        hipY = lerp(-0.01, -0.14, k);
        hipPitch = lerp(0.02, 0.18, k);
        chestPitch = lerp(0.01, 0.12, k);
        headPitch = lerp(-0.04, -0.2, k);
        lArmX = lerp(-0.04, -0.28, k);
        lArmZ = lerp(0.14, 0.3, k);
        lElbow = lerp(-0.26, -1.36, k);
        rArmX = lerp(-0.04, -0.28, k);
        rArmZ = lerp(-0.14, -0.3, k);
        rElbow = lerp(-0.26, -1.36, k);
        lThigh = lerp(-0.05, -0.58, k);
        rThigh = lerp(-0.05, -0.58, k);
        lKnee = lerp(0.1, 1.08, k);
        rKnee = lerp(0.1, 1.08, k);
        lFoot = lerp(-0.05, -0.26, k);
        rFoot = lerp(-0.05, -0.26, k);
      } else if (u < 0.58) {
        // Joyful takeoff, peak jump & triumphant asymmetric V-fist celebration
        const phase = (u - 0.22) / 0.36;
        const arc = Math.sin(phase * Math.PI);
        const k = smoothstep(0.0, 0.45, phase);
        hipY = lerp(-0.11, 0.0, Math.min(1, phase * 2.5)) + arc * 0.135;
        hipPitch = lerp(0.14, -0.05, k);
        hipYaw = arc * -0.14;
        chestPitch = lerp(0.1, -0.12, k);
        chestYaw = arc * 0.18;
        headPitch = lerp(-0.18, -0.2, k);
        headYaw = arc * 0.12;
        // Right fist punches diagonally high forward-outward (keeps clear of head!)
        rArmX = lerp(-0.26, -0.38, k);
        rArmZ = lerp(-0.28, -2.32, k);
        rElbow = lerp(-1.28, -0.48, k);
        // Left arm opens proud victory wing slightly lower-outward
        lArmX = lerp(-0.26, -0.18, k);
        lArmZ = lerp(0.28, 2.02, k);
        lElbow = lerp(-1.28, -0.62, k);
        // Joyful tucked jump legs (asymmetric kickback!)
        lThigh = lerp(-0.48, -0.14, k) + arc * -0.12;
        rThigh = lerp(-0.48, 0.08, k) + arc * 0.16;
        lKnee = lerp(0.92, 0.48, k) + arc * 0.22;
        rKnee = lerp(0.92, 0.34, k) + arc * 0.36;
        lFoot = lerp(-0.22, 0.22, arc);
        rFoot = lerp(-0.22, 0.28, arc);
      } else if (u < 0.8) {
        // Soft landing cushion + opposite fist pump (left high, right pumps near hip!)
        const k = smoothstep(0.58, 0.8, u);
        const dip = Math.sin(k * Math.PI);
        hipY = -0.01 - dip * 0.055;
        hipPitch = lerp(-0.05, 0.06, dip);
        hipYaw = lerp(-0.14, 0.14, k);
        chestPitch = lerp(-0.12, 0.02, k);
        chestYaw = lerp(0.18, -0.16, k);
        headPitch = lerp(-0.2, -0.1, k);
        headYaw = lerp(0.12, -0.1, k);
        lArmX = lerp(-0.18, -0.4, k);
        lArmZ = lerp(2.02, 2.28, k);
        lElbow = lerp(-0.62, -0.58, k);
        rArmX = lerp(-0.38, -0.16, k);
        rArmZ = lerp(-2.32, -0.48, k);
        rElbow = lerp(-0.48, -1.28, k);
        lThigh = lerp(-0.14, -0.22, dip);
        rThigh = lerp(0.08, -0.22, dip);
        lKnee = lerp(0.48, 0.44, dip);
        rKnee = lerp(0.34, 0.44, dip);
        lFoot = lerp(0.12, -0.08, k);
        rFoot = lerp(0.12, -0.08, k);
      } else {
        // Smooth return to idle stance
        const k = smoothstep(0.8, 1.0, u);
        hipY = lerp(-0.01, -0.01, k);
        hipPitch = lerp(0.02, 0.02, k);
        hipYaw = lerp(0.14, 0, k);
        chestPitch = lerp(0.02, 0.01, k);
        chestYaw = lerp(-0.16, 0, k);
        headPitch = lerp(-0.1, -0.04, k);
        headYaw = lerp(-0.1, 0, k);
        lArmX = lerp(-0.4, -0.04, k);
        lArmZ = lerp(2.28, 0.14, k);
        lElbow = lerp(-0.58, -0.26, k);
        rArmX = lerp(-0.16, -0.04, k);
        rArmZ = lerp(-0.48, -0.14, k);
        rElbow = lerp(-1.28, -0.26, k);
        lThigh = lerp(-0.12, -0.05, k);
        rThigh = lerp(-0.12, -0.05, k);
        lKnee = lerp(0.24, 0.1, k);
        rKnee = lerp(0.24, 0.1, k);
        lFoot = lerp(-0.06, -0.05, k);
        rFoot = lerp(-0.06, -0.05, k);
      }

      return {
        hipOffsetY: hipY,
        thighFollowHipPitch: 0,
        groundMode: 'flight',
        rotations: {
          hips: [hipPitch, hipYaw, c * 0.025],
          spine: [chestPitch * 0.4, chestYaw * 0.35, 0],
          spine1: [chestPitch * 0.3, chestYaw * 0.35, 0],
          chest: [chestPitch * 0.3, chestYaw * 0.3, 0],
          head: [headPitch, headYaw, 0],
          leftupperarm: [lArmX, 0, lArmZ],
          rightupperarm: [rArmX, 0, rArmZ],
          leftforearm: [lElbow, 0, 0],
          rightforearm: [rElbow, 0, 0],
          leftupperleg: [lThigh, 0, 0.06],
          rightupperleg: [rThigh, 0, -0.06],
          leftlowerleg: [lKnee, 0, 0],
          rightlowerleg: [rKnee, 0, 0],
          leftfoot: [lFoot, 0, 0],
          rightfoot: [rFoot, 0, 0],
        },
      };
    }

    case 'control_chest': {
      const cushion = Math.sin(u * Math.PI);
      const arch = u < 0.45 ? smoothstep(0, 0.45, u) : 1 - smoothstep(0.45, 1, u);
      return {
        hipOffsetY: -0.055 * cushion,
        thighFollowHipPitch: 0.25,
        groundMode: 'stance',
        rotations: {
          hips: [0.06 * cushion, 0, 0],
          spine: [-0.26 * arch, 0, 0],
          spine1: [-0.24 * arch, 0, 0],
          chest: [-0.28 * arch, 0, 0],
          head: [0.22 * arch, 0, 0],
          leftupperarm: [-0.18 * arch, 0, 0.85 * arch + 0.16],
          rightupperarm: [-0.18 * arch, 0, -0.85 * arch - 0.16],
          leftforearm: [-0.55 - 0.2 * arch, 0, 0],
          rightforearm: [-0.55 - 0.2 * arch, 0, 0],
          leftupperleg: [-0.16 - 0.14 * cushion, 0, 0.08],
          rightupperleg: [-0.16 - 0.14 * cushion, 0, -0.08],
          leftlowerleg: [0.28 + 0.24 * cushion, 0, 0],
          rightlowerleg: [0.28 + 0.24 * cushion, 0, 0],
          leftfoot: [-0.12, 0, 0],
          rightfoot: [-0.12, 0, 0],
        },
      };
    }

    case 'control_thigh': {
      const lift = Math.sin(u * Math.PI);
      const soften = u > 0.35 && u < 0.72 ? Math.sin(((u - 0.35) / 0.37) * Math.PI) : 0;
      return {
        hipOffsetY: -0.04 * lift,
        thighFollowHipPitch: 0.2,
        groundMode: 'stance',
        rotations: {
          hips: [0.04 * lift, -0.08 * lift, 0.05 * lift],
          spine: [0.05 * lift, 0.08 * lift, 0],
          chest: [0.04 * lift, 0.06 * lift, -0.04 * lift],
          head: [0.14 * lift, 0, 0],
          leftupperarm: [-0.12, 0, 0.45 * lift + 0.15],
          rightupperarm: [-0.12, 0, -0.45 * lift - 0.15],
          leftforearm: [-0.45, 0, 0],
          rightforearm: [-0.45, 0, 0],
          leftupperleg: [-0.08, 0, 0.06],
          leftlowerleg: [0.18, 0, 0],
          rightupperleg: [-0.08 - 1.05 * lift + 0.18 * soften, 0, -0.06],
          rightlowerleg: [0.14 + 1.25 * lift, 0, 0],
          rightfoot: [0.24 * lift, 0, 0],
        },
      };
    }

    case 'kick_inside_pass': {
      const p = u < 0.42 ? smoothstep(0, 0.42, u) : 1 - smoothstep(0.42, 1, u);
      const strike = u >= 0.32 ? smoothstep(0.32, 0.56, u) : 0;
      const follow = u >= 0.56 ? 1 - smoothstep(0.56, 1, u) : 1;
      const swing = (u < 0.38 ? 0.52 * p : -0.68 * strike * follow);
      return {
        hipOffsetY: -0.05 * p,
        thighFollowHipPitch: 0.2,
        groundMode: 'stance',
        rotations: {
          hips: [0.06 * p, -0.22 * p + 0.26 * strike * follow, 0.04 * p],
          spine: [0.05 * p, 0.14 * p - 0.18 * strike * follow, 0],
          chest: [0.04 * p, 0.12 * p - 0.14 * strike * follow, 0],
          head: [0.12 * p, 0, 0],
          leftupperarm: [-0.28 * p + 0.24 * strike * follow, 0, 0.42 * p + 0.16],
          rightupperarm: [0.18 * p - 0.22 * strike * follow, 0, -0.42 * p - 0.16],
          leftforearm: [-0.52, 0, 0],
          rightforearm: [-0.42, 0, 0],
          leftupperleg: [-0.22 * p, 0, 0.08],
          leftlowerleg: [0.34 * p, 0, 0],
          rightupperleg: [swing, -0.35 * strike * follow, -0.18 * strike * follow],
          rightlowerleg: [0.58 * p * (1 - strike * 0.65) + 0.18, 0, 0],
          rightfoot: [0, 0.28 * strike * follow, 0.18 * strike * follow],
        },
      };
    }

    case 'kick_volley': {
      const arc = Math.sin(u * Math.PI);
      const whip = u >= 0.34 ? smoothstep(0.34, 0.55, u) * (1 - smoothstep(0.68, 1, u)) : 0;
      return {
        hipOffsetY: 0.08 * arc,
        thighFollowHipPitch: 0.15,
        groundMode: 'flight',
        rotations: {
          hips: [-0.18 * arc, -0.38 * whip, -0.34 * arc],
          spine: [-0.12 * arc, 0.18 * whip, -0.16 * arc],
          chest: [-0.08 * arc, 0.18 * whip, -0.12 * arc],
          head: [0.18 * arc, 0, 0.2 * arc],
          leftupperarm: [-0.42 * arc, 0, 0.92 * arc + 0.16],
          rightupperarm: [0.22 * arc, 0, -0.78 * arc - 0.16],
          leftforearm: [-0.62, 0, 0],
          rightforearm: [-0.48, 0, 0],
          leftupperleg: [-0.26 * arc, 0, 0.08],
          leftlowerleg: [0.52 * arc, 0, 0],
          rightupperleg: [0.42 * (1 - whip) * arc - 1.24 * whip, 0, -0.26 * whip],
          rightlowerleg: [0.78 * (1 - whip) * arc + 0.14 * whip, 0, 0],
          rightfoot: [0.34 * whip, 0, 0],
        },
      };
    }

    case 'header_downward': {
      const arc = Math.sin(u * Math.PI);
      const load = u < 0.44 ? smoothstep(0, 0.44, u) : 1 - smoothstep(0.44, 0.62, u);
      const snap = u >= 0.42 ? smoothstep(0.42, 0.64, u) * (1 - smoothstep(0.76, 1, u)) : 0;
      return {
        hipOffsetY: -0.09 * smoothstep(0, 0.16, u) * (1 - smoothstep(0.16, 0.28, u)) + 0.18 * Math.sin(Math.max(0, (u - 0.16) / 0.68) * Math.PI) * (u >= 0.16 && u <= 0.84 ? 1 : 0),
        thighFollowHipPitch: 0.1,
        groundMode: 'flight',
        rotations: {
          hips: [0.18 * snap - 0.08 * load, 0, 0],
          spine: [-0.24 * load + 0.26 * snap, 0, 0],
          spine1: [-0.22 * load + 0.26 * snap, 0, 0],
          chest: [-0.2 * load + 0.24 * snap, 0, 0],
          head: [-0.18 * load + 0.42 * snap, 0, 0],
          leftupperarm: [-0.32 * load + 0.35 * snap, 0, 0.68 * arc + 0.18],
          rightupperarm: [-0.32 * load + 0.35 * snap, 0, -0.68 * arc - 0.18],
          leftforearm: [-0.72, 0, 0],
          rightforearm: [-0.72, 0, 0],
          leftupperleg: [0.22 * load - 0.28 * snap, 0, 0.07],
          rightupperleg: [0.14 * load - 0.18 * snap, 0, -0.07],
          leftlowerleg: [0.58 * arc, 0, 0],
          rightlowerleg: [0.64 * arc, 0, 0],
        },
      };
    }

    case 'header_diving': {
      const dive = smoothstep(0, 0.48, u);
      const extend = u < 0.72 ? dive : 1 - smoothstep(0.72, 1, u) * 0.18;
      return {
        hipOffsetY: -0.34 * extend + 0.08 * Math.sin(Math.min(1, u * 1.4) * Math.PI),
        thighFollowHipPitch: 0.85,
        groundMode: 'body',
        rotations: {
          hips: [1.18 * extend, 0, 0],
          spine: [-0.1 * extend, 0, 0],
          chest: [-0.12 * extend, 0, 0],
          head: [-0.46 * extend, 0, 0],
          leftupperarm: [-1.18 * extend, 0, 0.42 * extend + 0.14],
          rightupperarm: [-1.18 * extend, 0, -0.42 * extend - 0.14],
          leftforearm: [-0.52, 0, 0],
          rightforearm: [-0.52, 0, 0],
          leftupperleg: [0.18 * extend, 0, 0.08],
          rightupperleg: [0.26 * extend, 0, -0.08],
          leftlowerleg: [0.46 * extend, 0, 0],
          rightlowerleg: [0.34 * extend, 0, 0],
        },
      };
    }

    case 'tackle_standing': {
      const lunge = u < 0.48 ? smoothstep(0, 0.48, u) : 1 - smoothstep(0.48, 1, u);
      return {
        hipOffsetY: -0.16 * lunge,
        thighFollowHipPitch: 0.25,
        groundMode: 'stance',
        rotations: {
          hips: [0.24 * lunge, -0.22 * lunge, 0.08 * lunge],
          spine: [0.16 * lunge, 0.14 * lunge, 0],
          chest: [0.12 * lunge, 0.12 * lunge, 0],
          head: [-0.16 * lunge, 0, 0],
          leftupperarm: [-0.36 * lunge, 0, 0.56 * lunge + 0.15],
          rightupperarm: [0.28 * lunge, 0, -0.48 * lunge - 0.15],
          leftforearm: [-0.55, 0, 0],
          rightforearm: [-0.45, 0, 0],
          leftupperleg: [0.38 * lunge, 0, 0.1],
          leftlowerleg: [0.78 * lunge, 0, 0],
          rightupperleg: [-0.92 * lunge, 0, -0.08],
          rightlowerleg: [0.18 * lunge, 0, 0],
          rightfoot: [-0.22 * lunge, 0, 0],
        },
      };
    }

    case 'fall_forward': {
      const drop = smoothstep(0, 0.58, u);
      const brace = smoothstep(0.08, 0.42, u);
      return {
        hipOffsetY: -0.46 * drop,
        thighFollowHipPitch: 0.92,
        groundMode: 'body',
        rotations: {
          hips: [1.38 * drop, 0.08 * drop, 0.06 * drop],
          spine: [-0.08 * drop, 0, 0],
          chest: [-0.12 * drop, 0, 0],
          head: [-0.42 * drop, 0.22 * drop, 0],
          leftupperarm: [-1.18 * brace, 0, 0.48 * brace + 0.14],
          rightupperarm: [-1.05 * brace, 0, -0.44 * brace - 0.14],
          leftforearm: [-0.72 * brace, 0, 0],
          rightforearm: [-0.68 * brace, 0, 0],
          leftupperleg: [0.16 * drop, 0, 0.09],
          rightupperleg: [0.06 * drop, 0, -0.09],
          leftlowerleg: [0.42 * drop, 0, 0],
          rightlowerleg: [0.24 * drop, 0, 0],
        },
      };
    }

    case 'fall_backward': {
      const drop = smoothstep(0, 0.62, u);
      return {
        hipOffsetY: -0.52 * drop,
        thighFollowHipPitch: 0.95,
        groundMode: 'body',
        rotations: {
          hips: [-1.42 * drop, 0, 0],
          spine: [0.16 * drop, 0, 0],
          chest: [0.14 * drop, 0, 0],
          head: [0.44 * drop, 0, 0],
          leftupperarm: [0.58 * drop, 0, 0.62 * drop + 0.14],
          rightupperarm: [0.52 * drop, 0, -0.62 * drop - 0.14],
          leftforearm: [-0.52 * drop, 0, 0],
          rightforearm: [-0.48 * drop, 0, 0],
          leftupperleg: [-0.34 * drop, 0, 0.1],
          rightupperleg: [-0.22 * drop, 0, -0.1],
          leftlowerleg: [0.56 * drop, 0, 0],
          rightlowerleg: [0.44 * drop, 0, 0],
        },
      };
    }

    case 'getup_from_back': {
      const sit = smoothstep(0, 0.42, u);
      const stand = smoothstep(0.42, 1.0, u);
      const hipPitch = lerp(-1.42, -0.45, sit) * (1 - stand) + 0.18 * Math.sin(stand * Math.PI);
      return {
        hipOffsetY: lerp(-0.52, -0.24, sit) * (1 - stand),
        thighFollowHipPitch: lerp(0.95, 0.15, stand),
        groundMode: 'body',
        rotations: {
          hips: [hipPitch, 0, 0],
          spine: [lerp(0.16, 0.28, sit) * (1 - stand), 0, 0],
          chest: [lerp(0.14, 0.22, sit) * (1 - stand), 0, 0],
          head: [lerp(0.44, -0.18, sit) * (1 - stand), 0, 0],
          leftupperarm: [lerp(0.58, -0.78, sit) * (1 - stand), 0, lerp(0.62, 0.32, stand) + 0.14],
          rightupperarm: [lerp(0.52, -0.68, sit) * (1 - stand), 0, lerp(-0.62, -0.32, stand) - 0.14],
          leftforearm: [-0.52 * (1 - stand) - 0.24 * stand, 0, 0],
          rightforearm: [-0.48 * (1 - stand) - 0.24 * stand, 0, 0],
          leftupperleg: [lerp(-0.34, -0.96, sit) * (1 - stand), 0, 0.1],
          rightupperleg: [lerp(-0.22, -0.62, sit) * (1 - stand), 0, -0.1],
          leftlowerleg: [lerp(0.56, 1.18, sit) * (1 - stand) + 0.1, 0, 0],
          rightlowerleg: [lerp(0.44, 0.88, sit) * (1 - stand) + 0.1, 0, 0],
        },
      };
    }

    case 'gk_parry': {
      const reach = u < 0.55 ? smoothstep(0, 0.55, u) : 1 - smoothstep(0.55, 1, u) * 0.4;
      return {
        hipOffsetY: -0.18 * reach,
        thighFollowHipPitch: 0.45,
        groundMode: 'body',
        rotations: {
          hips: [0.1 * reach, 0.22 * reach, -0.58 * reach],
          spine: [0.04 * reach, 0.1 * reach, -0.18 * reach],
          chest: [0.02 * reach, 0.08 * reach, -0.14 * reach],
          head: [-0.1 * reach, -0.22 * reach, 0.42 * reach],
          rightupperarm: [-0.42 * reach, 0, -1.96 * reach - 0.16],
          rightforearm: [-0.18, 0, 0],
          leftupperarm: [-0.26 * reach, 0, 0.72 * reach + 0.16],
          leftforearm: [-0.58, 0, 0],
          leftupperleg: [-0.36 * reach, 0, 0.12],
          rightupperleg: [-0.22 * reach, 0, -0.12],
          leftlowerleg: [0.74 * reach, 0, 0],
          rightlowerleg: [0.46 * reach, 0, 0],
        },
      };
    }

    case 'celebration_arms_spread': {
      const w = Math.sin(u * Math.PI * 2);
      const wave = Math.sin(u * Math.PI * 4);
      return {
        hipOffsetY: Math.abs(wave) * 0.026,
        thighFollowHipPitch: 0,
        groundMode: 'flight',
        rotations: {
          hips: [0.08, w * 0.08, w * 0.04],
          spine: [-0.08, -w * 0.06, 0],
          chest: [-0.1, -w * 0.06, 0],
          head: [-0.14, 0, 0],
          leftupperarm: [-0.16, 0, 1.48],
          rightupperarm: [-0.16, 0, -1.48],
          leftforearm: [-0.22, 0, 0],
          rightforearm: [-0.22, 0, 0],
          leftupperleg: -0.05 + w * 0.44 > -99 ? [w * 0.44, 0, 0.06] : [0, 0, 0],
          rightupperleg: [-w * 0.44, 0, -0.06],
          leftlowerleg: [Math.max(0.14, -w * 0.62 + 0.25), 0, 0],
          rightlowerleg: [Math.max(0.14, w * 0.62 + 0.25), 0, 0],
        },
      };
    }

    case 'celebration_knee_slide': {
      const slide = smoothstep(0.12, 0.45, u);
      const hold = u < 0.85 ? slide : slide * (1 - smoothstep(0.85, 1, u) * 0.15);
      return {
        hipOffsetY: -0.28 * hold,
        thighFollowHipPitch: 0.45,
        groundMode: 'body',
        rotations: {
          hips: [-0.36 * hold, 0, 0],
          spine: [-0.14 * hold, 0, 0],
          chest: [-0.12 * hold, 0, 0],
          head: [-0.18 * hold, 0, 0],
          leftupperarm: [-0.18 * hold, 0, 1.18 * hold + 0.16],
          rightupperarm: [-0.18 * hold, 0, -1.18 * hold - 0.16],
          leftforearm: [-0.62 * hold, 0, 0],
          rightforearm: [-0.62 * hold, 0, 0],
          leftupperleg: [-0.18 * hold, 0, 0.1],
          rightupperleg: [-0.18 * hold, 0, -0.1],
          leftlowerleg: [1.56 * hold + 0.1, 0, 0],
          rightlowerleg: [1.56 * hold + 0.1, 0, 0],
        },
      };
    }

    case 'celebration_fist_run': {
      const s = Math.sin(u * Math.PI * 2);
      const c = Math.cos(u * Math.PI * 2);
      return {
        hipOffsetY: Math.abs(c) * 0.04,
        thighFollowHipPitch: 0,
        groundMode: 'flight',
        rotations: {
          hips: [0.1, s * 0.14, c * 0.04],
          spine: [0.04, -s * 0.1, 0],
          chest: [0.02, -s * 0.1, 0],
          head: [-0.12, 0, 0],
          leftupperarm: [-0.42 + s * 0.42, 0, 0.42],
          rightupperarm: [-0.65 - s * 0.56, 0, -0.58],
          leftforearm: [-1.18, 0, 0],
          rightforearm: [-1.32, 0, 0],
          leftupperleg: [s * 0.56 - 0.08, 0, 0.06],
          rightupperleg: [-s * 0.56 - 0.08, 0, -0.06],
          leftlowerleg: [Math.max(0.16, -s * 0.72 + 0.32), 0, 0],
          rightlowerleg: [Math.max(0.16, s * 0.72 + 0.32), 0, 0],
        },
      };
    }
  }
}

export function buildYouthFootballTestClip(
  targetRoot: THREE.Object3D,
  clipId: YouthFootballClipId,
  sampleFps = 30,
): THREE.AnimationClip {
  const meta = YOUTH_FOOTBALL_CLIP_META.find((entry) => entry.id === clipId)!;
  const snapshot = snapshotTransforms(targetRoot);

  try {
    targetRoot.updateMatrixWorld(true);
    const boneMap = collectCanonicalBoneMap(targetRoot);
    const activeKeys = CANONICAL_BONE_ORDER.filter((key) => boneMap.has(key));
    const restWorldQuat = new Map<CanonicalBoneKey, THREE.Quaternion>();
    for (const key of activeKeys) {
      restWorldQuat.set(key, boneMap.get(key)!.getWorldQuaternion(new THREE.Quaternion()));
    }

    const hips = boneMap.get('hips');
    const restHipWorldPos = hips ? hips.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3();
    const hipHeight = computeHipToFloorHeight(targetRoot, boneMap);
    const hipScale = hipHeight / 0.707;
    const armRelax = detectArmRelaxOffset(boneMap);
    const rootScale = Math.max(0.001, targetRoot.getWorldScale(new THREE.Vector3()).y);
    const skinnedSamples = collectSkinnedContactSamples(targetRoot);

    // Pre-relax A-pose arm rest orientation across UpperArm -> Forearm -> Hand so elbows bend cleanly forward!
    const relaxedRestQuat = new Map<CanonicalBoneKey, THREE.Quaternion>(restWorldQuat);
    if (armRelax > 0) {
      const relaxL = makeWorldAxisDeltaQuat(WORLD_Z, -armRelax);
      const relaxR = makeWorldAxisDeltaQuat(WORLD_Z, armRelax);
      for (const k of ['leftupperarm', 'leftforearm', 'lefthand'] as const) {
        const q = relaxedRestQuat.get(k);
        if (q) relaxedRestQuat.set(k, relaxL.clone().multiply(q).normalize());
      }
      for (const k of ['rightupperarm', 'rightforearm', 'righthand'] as const) {
        const q = relaxedRestQuat.get(k);
        if (q) relaxedRestQuat.set(k, relaxR.clone().multiply(q).normalize());
      }
    }

    // Measure rest-pose floor Y & foot-to-heel offsets in target local frame
    const restFootOffsets = new Map<CanonicalBoneKey, THREE.Vector3>();
    for (const fk of ['leftfoot', 'rightfoot'] as const) {
      const b = boneMap.get(fk);
      if (!b) continue;
      // Heel sits ~8.2cm below ankle and ~2cm behind ankle in world space
      const worldOff = new THREE.Vector3(0, -0.082 * hipScale, -0.02 * hipScale);
      const invRestQ = restWorldQuat.get(fk)!.clone().invert();
      restFootOffsets.set(fk, worldOff.applyQuaternion(invRestQ));
    }
    const restFloorY = computeLowestContactWorldY(
      targetRoot,
      boneMap,
      skinnedSamples,
      'feet',
      hipHeight,
      rootScale,
      restFootOffsets,
    );

    const times = buildSampleTimes(meta.duration, sampleFps);
    const quatBuffers = new Map<CanonicalBoneKey, number[]>();
    for (const key of activeKeys) quatBuffers.set(key, []);
    const hipPosBuffer: number[] = [];

    const ANATOMICAL_PARENT: Partial<Record<CanonicalBoneKey, CanonicalBoneKey>> = {
      spine: 'hips',
      spine1: 'spine',
      chest: 'spine1',
      neck: 'chest',
      head: 'neck',
      leftshoulder: 'chest',
      leftupperarm: 'leftshoulder',
      leftforearm: 'leftupperarm',
      lefthand: 'leftforearm',
      rightshoulder: 'chest',
      rightupperarm: 'rightshoulder',
      rightforearm: 'rightupperarm',
      righthand: 'rightforearm',
      leftupperleg: 'hips',
      leftlowerleg: 'leftupperleg',
      leftfoot: 'leftlowerleg',
      lefttoe: 'leftfoot',
      rightupperleg: 'hips',
      rightlowerleg: 'rightupperleg',
      rightfoot: 'rightlowerleg',
      righttoe: 'rightfoot',
    };

    const tmpParentWorldQ = new THREE.Quaternion();
    const tmpInvParentQ = new THREE.Quaternion();
    const tmpLocalDeltaQ = new THREE.Quaternion();
    const tmpWorldQ = new THREE.Quaternion();
    const tmpLocalQ = new THREE.Quaternion();
    const tmpHipWorldPos = new THREE.Vector3();
    const tmpPos = new THREE.Vector3();
    const tmpHipEuler = new THREE.Euler(0, 0, 0, 'YXZ');
    const tmpBlendedHipQ = new THREE.Quaternion();
    const boneWorldDeltas = new Map<CanonicalBoneKey, THREE.Quaternion>();

    for (const t of times) {
      const u = meta.duration > 0 ? t / meta.duration : 0;
      const pose = sampleFootballPose(clipId, u);
      const thighFollow = pose.thighFollowHipPitch ?? 0;

      restoreTransforms(snapshot);
      boneWorldDeltas.clear();

      // Anatomical Scapulohumeral Rhythm: share ~32% of glenohumeral elevation/abduction
      // into the clavicle (leftshoulder/rightshoulder) so Linear Blend Skinning never collapses
      // or shrinks the upper arm during high raises (celebration, gk_dive, sprint, fall)!
      const effectiveRotations: Partial<Record<CanonicalBoneKey, [number, number, number]>> = {
        ...pose.rotations,
      };
      const applyScapulohumeral = (
        clavKey: 'leftshoulder' | 'rightshoulder',
        armKey: 'leftupperarm' | 'rightupperarm',
        sideSign: 1 | -1,
      ) => {
        const armRot = effectiveRotations[armKey];
        if (!armRot || effectiveRotations[clavKey]) return;
        const elev = armRot[2] * sideSign;
        if (elev > 0.25) {
          const share = Math.min(0.42, (elev - 0.25) * 0.34);
          effectiveRotations[clavKey] = [0, -armRot[0] * 0.12, share * sideSign];
          effectiveRotations[armKey] = [armRot[0], armRot[1], armRot[2] - share * sideSign * 0.92];
        } else if (Math.abs(armRot[0]) > 0.4) {
          effectiveRotations[clavKey] = [0, -armRot[0] * 0.1, 0];
        }
      };
      applyScapulohumeral('leftshoulder', 'leftupperarm', 1);
      applyScapulohumeral('rightshoulder', 'rightupperarm', -1);

      for (const key of activeKeys) {
        const bone = boneMap.get(key)!;
        const baseRestQ = relaxedRestQuat.get(key) ?? restWorldQuat.get(key)!;
        const rot = effectiveRotations[key];
        const parentKey = ANATOMICAL_PARENT[key];

        let parentDelta = parentKey ? boneWorldDeltas.get(parentKey) : undefined;
        // Decouple upright thigh swings from pelvis pitch/roll so sprint/kick legs swing straight relative to gravity!
        if ((key === 'leftupperleg' || key === 'rightupperleg') && parentDelta && thighFollow < 0.999) {
          tmpHipEuler.setFromQuaternion(parentDelta, 'YXZ');
          tmpBlendedHipQ.setFromEuler(
            new THREE.Euler(tmpHipEuler.x * thighFollow, tmpHipEuler.y, tmpHipEuler.z * thighFollow, 'YXZ'),
          );
          parentDelta = tmpBlendedHipQ;
        }

        const composedDelta = new THREE.Quaternion();
        if (parentDelta) composedDelta.copy(parentDelta);
        if (rot) {
          tmpLocalDeltaQ.copy(worldEulerDelta(rot[0], rot[1], rot[2]));
          composedDelta.multiply(tmpLocalDeltaQ).normalize();
        }
        boneWorldDeltas.set(key, composedDelta);

        tmpWorldQ.copy(composedDelta).multiply(baseRestQ).normalize();

        if (bone.parent) {
          bone.parent.getWorldQuaternion(tmpParentWorldQ);
          tmpLocalQ.copy(tmpInvParentQ.copy(tmpParentWorldQ).invert()).multiply(tmpWorldQ).normalize();
        } else {
          tmpLocalQ.copy(tmpWorldQ).normalize();
        }

        bone.quaternion.copy(tmpLocalQ);

        if (key === 'hips' && hips) {
          tmpHipWorldPos.set(
            restHipWorldPos.x + (pose.hipOffsetX ?? 0) * hipScale,
            restHipWorldPos.y + (pose.hipOffsetY ?? 0) * hipScale,
            restHipWorldPos.z + (pose.hipOffsetZ ?? 0) * hipScale,
          );
          if (hips.parent) {
            tmpPos.copy(tmpHipWorldPos);
            hips.parent.worldToLocal(tmpPos);
            hips.position.copy(tmpPos);
          } else {
            hips.position.copy(tmpHipWorldPos);
          }
        }
        bone.updateMatrixWorld(true);
      }

      // Mesh- & heel-aware ground contact solver:
      //  - stance: snap stance foot sole straight onto floorY (no floating, no sinking)
      //  - flight (run, sprint, celebration): keep natural airborne arc; ONLY push UP if sole dips below floorY
      //  - body (fall, getup): keep entire deformed body/hands/head/knees/feet cleanly above floorY
      if (hips && pose.groundMode && pose.groundMode !== 'none') {
        targetRoot.updateMatrixWorld(true);
        const contactMode = pose.groundMode === 'body' ? 'body' : 'feet';
        const minContactY = computeLowestContactWorldY(
          targetRoot,
          boneMap,
          skinnedSamples,
          contactMode,
          hipHeight,
          rootScale,
          restFootOffsets,
        );
        const targetFloorY = Math.max(restFloorY, targetRoot.getWorldPosition(tmpPos).y) + (pose.floorLift ?? 0) * hipScale;
        const shouldAdjust =
          pose.groundMode === 'stance' ? true : minContactY < targetFloorY;

        if (shouldAdjust && Number.isFinite(minContactY)) {
          const adjustY = targetFloorY - minContactY;
          hips.getWorldPosition(tmpHipWorldPos);
          tmpHipWorldPos.y += adjustY;
          if (hips.parent) {
            hips.parent.worldToLocal(tmpHipWorldPos);
          }
          hips.position.copy(tmpHipWorldPos);
          hips.updateMatrixWorld(true);
        }
      }

      for (const key of activeKeys) {
        const bone = boneMap.get(key)!;
        const buf = quatBuffers.get(key)!;
        buf.push(bone.quaternion.x, bone.quaternion.y, bone.quaternion.z, bone.quaternion.w);
      }
      if (hips) {
        hipPosBuffer.push(hips.position.x, hips.position.y, hips.position.z);
      }
    }

    const tracks: THREE.KeyframeTrack[] = [];
    for (const key of activeKeys) {
      const bone = boneMap.get(key)!;
      tracks.push(new THREE.QuaternionKeyframeTrack(`${bone.name}.quaternion`, times, quatBuffers.get(key)!));
    }
    if (hips && hipPosBuffer.length === times.length * 3) {
      tracks.push(new THREE.VectorKeyframeTrack(`${hips.name}.position`, times, hipPosBuffer));
    }
    return new THREE.AnimationClip(`tarkam_youth_${clipId}`, meta.duration, tracks);
  } finally {
    restoreTransforms(snapshot);
  }
}

export function buildYouthFootballTestClips(
  targetRoot: THREE.Object3D,
  sampleFps = 30,
): Record<YouthFootballClipId, THREE.AnimationClip> {
  const result = {} as Record<YouthFootballClipId, THREE.AnimationClip>;
  for (const meta of YOUTH_FOOTBALL_CLIP_META) {
    result[meta.id] = buildYouthFootballTestClip(targetRoot, meta.id, sampleFps);
  }
  return result;
}

export function verifyRetargetedAnimationClip(
  targetRoot: THREE.Object3D,
  clip: THREE.AnimationClip,
  label: string,
  source: 'football' | 'legacy',
): AnimationVerificationReport {
  const snapshot = snapshotTransforms(targetRoot);
  try {
    let finiteValues = true;
    let quaternionsNormalized = true;

    for (const track of clip.tracks) {
      for (let i = 0; i < track.values.length; i++) {
        if (!Number.isFinite(track.values[i])) {
          finiteValues = false;
          break;
        }
      }
      if (track.name.endsWith('.quaternion')) {
        for (let i = 0; i < track.values.length; i += 4) {
          const x = track.values[i];
          const y = track.values[i + 1];
          const z = track.values[i + 2];
          const w = track.values[i + 3];
          const len = Math.hypot(x, y, z, w);
          if (!Number.isFinite(len) || Math.abs(len - 1) > 0.02) {
            quaternionsNormalized = false;
          }
        }
      }
    }

    const bones = collectSkeletonBones(targetRoot);
    const boneMap = collectCanonicalBoneMap(targetRoot);
    targetRoot.updateMatrixWorld(true);

    const restParentDist = new Map<THREE.Object3D, number>();
    const restWorldQuat = new Map<THREE.Object3D, THREE.Quaternion>();
    const restWorldPos = new Map<THREE.Object3D, THREE.Vector3>();
    const restLocalScale = new Map<THREE.Object3D, THREE.Vector3>();
    const hipBone = boneMap.get('hips');
    const hipHeight = computeHipToFloorHeight(targetRoot, boneMap);
    const hipScale = hipHeight / 0.707;
    const rootWorldPos = targetRoot.getWorldPosition(new THREE.Vector3());
    const rootScale = Math.max(0.001, targetRoot.getWorldScale(new THREE.Vector3()).y);
    const skinnedSamples = collectSkinnedContactSamples(targetRoot);

    const restFootOffsets = new Map<CanonicalBoneKey, THREE.Vector3>();
    for (const fk of ['leftfoot', 'rightfoot'] as const) {
      const b = boneMap.get(fk);
      if (!b) continue;
      const worldOff = new THREE.Vector3(0, -0.082 * hipScale, -0.02 * hipScale);
      restFootOffsets.set(fk, worldOff.applyQuaternion(b.getWorldQuaternion(new THREE.Quaternion()).invert()));
    }

    for (const bone of bones) {
      restWorldQuat.set(bone, bone.getWorldQuaternion(new THREE.Quaternion()));
      restWorldPos.set(bone, bone.getWorldPosition(new THREE.Vector3()));
      restLocalScale.set(bone, bone.scale.clone());
      if (bone.parent && bone !== hipBone) {
        const bp = bone.getWorldPosition(new THREE.Vector3());
        const pp = bone.parent.getWorldPosition(new THREE.Vector3());
        restParentDist.set(bone, bp.distanceTo(pp));
      }
    }

    const isGroundClip = /fall|getup|hit|tackle|gk_dive|gk_parry|header_diving|knee_slide/i.test(clip.name);
    const isAirborneAllowed = /sprint|run|celebration|jump|header|gk_dive|gk_parry|volley/i.test(clip.name);

    const mixer = new THREE.AnimationMixer(targetRoot);
    const action = mixer.clipAction(clip);
    action.setLoop(isGroundClip ? THREE.LoopOnce : THREE.LoopRepeat, isGroundClip ? 1 : Infinity);
    action.clampWhenFinished = isGroundClip;
    action.play();

    let maxBoneLengthDrift = 0;
    let maxScaleDrift = 0;
    let minY = Infinity;
    let maxY = -Infinity;
    let maxGroundPenetration = 0;
    let maxFloatGap = 0;
    const jointLimitSet = new Set<string>();
    const movedSet = new Set<THREE.Object3D>();
    const samples = 17;
    const tmpQ = new THREE.Quaternion();
    const tmpP = new THREE.Vector3();
    const tmpParentP = new THREE.Vector3();

    for (let i = 0; i < samples; i++) {
      const t = (i / (samples - 1)) * Math.max(0.05, clip.duration);
      mixer.setTime(t);
      targetRoot.updateMatrixWorld(true);

      const frameContactY = computeLowestContactWorldY(
        targetRoot,
        boneMap,
        skinnedSamples,
        isGroundClip ? 'body' : 'feet',
        hipHeight,
        rootScale,
        restFootOffsets,
      );
      const relContactY = (frameContactY - rootWorldPos.y) / rootScale;
      if (relContactY < minY) minY = relContactY;
      if (relContactY < 0) {
        maxGroundPenetration = Math.max(maxGroundPenetration, -relContactY);
      }
      if (!isGroundClip && relContactY > maxFloatGap) {
        maxFloatGap = relContactY;
      }

      // Joint sanity checks: crossed knees, hand-into-head collision
      const lCalf = boneMap.get('leftlowerleg');
      const rCalf = boneMap.get('rightlowerleg');
      const lHand = boneMap.get('lefthand');
      const rHand = boneMap.get('righthand');
      const head = boneMap.get('head');
      if (lCalf && rCalf) {
        const lx = lCalf.getWorldPosition(tmpP).x;
        const rx = rCalf.getWorldPosition(tmpParentP).x;
        if ((lx - rx) / rootScale < -0.025) {
          jointLimitSet.add('Lutut menyilang');
        }
      }
      if (head && (lHand || rHand)) {
        const hp = head.getWorldPosition(tmpP);
        if (lHand && lHand.getWorldPosition(tmpParentP).distanceTo(hp) / rootScale < 0.08) {
          jointLimitSet.add('Tangan kiri terlalu dekat/tembus kepala');
        }
        if (rHand && rHand.getWorldPosition(tmpParentP).distanceTo(hp) / rootScale < 0.08) {
          jointLimitSet.add('Tangan kanan terlalu dekat/tembus kepala');
        }
      }

      for (const bone of bones) {
        bone.getWorldPosition(tmpP);
        bone.getWorldQuaternion(tmpQ);
        if (!Number.isFinite(tmpP.x) || !Number.isFinite(tmpP.y) || !Number.isFinite(tmpP.z)) {
          finiteValues = false;
          continue;
        }
        const relY = (tmpP.y - rootWorldPos.y) / rootScale;
        if (relY > maxY) maxY = relY;

        const baseDist = restParentDist.get(bone);
        if (baseDist !== undefined && bone.parent) {
          bone.parent.getWorldPosition(tmpParentP);
          const drift = Math.abs(tmpP.distanceTo(tmpParentP) - baseDist) / rootScale;
          if (drift > maxBoneLengthDrift) maxBoneLengthDrift = drift;
        }

        const baseScale = restLocalScale.get(bone)!;
        const sDrift = Math.max(
          Math.abs(bone.scale.x - baseScale.x),
          Math.abs(bone.scale.y - baseScale.y),
          Math.abs(bone.scale.z - baseScale.z),
        );
        if (sDrift > maxScaleDrift) maxScaleDrift = sDrift;

        const angle = tmpQ.angleTo(restWorldQuat.get(bone)!);
        const posDelta = tmpP.distanceTo(restWorldPos.get(bone)!) / rootScale;
        if (angle > 0.03 || posDelta > 0.005) {
          movedSet.add(bone);
        }
      }
    }

    mixer.stopAllAction();
    mixer.uncacheRoot(targetRoot);

    const jointLimitIssues = [...jointLimitSet];
    const notes: string[] = [];
    if (!finiteValues) notes.push('Ditemukan nilai NaN/Infinity');
    if (!quaternionsNormalized) notes.push('Ada kuaternion tidak ternormalisasi');
    if (maxBoneLengthDrift > 0.01) notes.push(`Perubahan panjang tulang ${(maxBoneLengthDrift * 100).toFixed(2)} cm`);
    if (maxScaleDrift > 0.002) notes.push(`Perubahan skala tulang ${maxScaleDrift.toFixed(4)}`);
    if (movedSet.size === 0) notes.push('Tidak ada sendi yang bergerak');
    if (maxGroundPenetration > 0.015) {
      notes.push(`Tembus tanah ${(maxGroundPenetration * 100).toFixed(1)} cm`);
    }
    if (!isAirborneAllowed && !isGroundClip && maxFloatGap > 0.035) {
      notes.push(`Terangkat/melayang ${(maxFloatGap * 100).toFixed(1)} cm`);
    }
    if (jointLimitIssues.length > 0) {
      notes.push(...jointLimitIssues);
    }

    let status: 'PASS' | 'WARN' | 'FAIL' = 'PASS';
    if (
      !finiteValues ||
      !quaternionsNormalized ||
      movedSet.size === 0 ||
      maxBoneLengthDrift > 0.03 ||
      maxScaleDrift > 0.01 ||
      maxGroundPenetration > 0.02
    ) {
      status = 'FAIL';
    } else if (notes.length > 0) {
      status = 'WARN';
    }

    return {
      clipName: clip.name,
      label,
      source,
      duration: clip.duration,
      trackCount: clip.tracks.length,
      finiteValues,
      quaternionsNormalized,
      maxBoneLengthDrift,
      maxScaleDrift,
      movedJoints: movedSet.size,
      minY: Number.isFinite(minY) ? minY : 0,
      maxY: Number.isFinite(maxY) ? maxY : 0,
      maxGroundPenetration,
      maxFloatGap,
      jointLimitIssues,
      usedMeshBounds: skinnedSamples.length > 0,
      status,
      notes,
    };
  } finally {
    restoreTransforms(snapshot);
  }
}

/**
 * Measures actual SkinnedMesh radial cross-section preservation across limb
 * segments (upper arms, forearms, thighs) during clip playback to detect LBS
 * shoulder collapse, arm shrinking, or candy-wrapper twisting.
 */
export function auditClipDeformation(
  targetRoot: THREE.Object3D,
  clip: THREE.AnimationClip,
  label: string,
): ClipDeformationReport {
  const snapshot = snapshotTransforms(targetRoot);
  try {
    targetRoot.updateMatrixWorld(true);
    const boneMap = collectCanonicalBoneMap(targetRoot);
    const pairs: ReadonlyArray<[CanonicalBoneKey, CanonicalBoneKey, string]> = [
      ['leftupperarm', 'leftforearm', 'L UpperArm'],
      ['rightupperarm', 'rightforearm', 'R UpperArm'],
      ['leftforearm', 'lefthand', 'L Forearm'],
      ['rightforearm', 'righthand', 'R Forearm'],
      ['leftupperleg', 'leftlowerleg', 'L Thigh'],
      ['rightupperleg', 'rightlowerleg', 'R Thigh'],
    ];

    const measureSegment = (parentBone: THREE.Object3D, childBone: THREE.Object3D, targetName: string): number => {
      const pPos = parentBone.getWorldPosition(new THREE.Vector3());
      const cPos = childBone.getWorldPosition(new THREE.Vector3());
      const axis = cPos.clone().sub(pPos).normalize();
      if (axis.lengthSq() < 0.01) return 0;
      const v = new THREE.Vector3();
      const s = new THREE.Vector3();
      const tmp = new THREE.Vector3();
      let sumPerp = 0;
      let count = 0;
      targetRoot.traverse((obj) => {
        const mesh = obj as THREE.SkinnedMesh;
        if (!mesh.isSkinnedMesh || !mesh.skeleton) return;
        const skel = mesh.skeleton;
        const bm: THREE.Matrix4[] = skel.bones.map((b, bi) =>
          new THREE.Matrix4().multiplyMatrices(b.matrixWorld, skel.boneInverses[bi]),
        );
        const posAttr = mesh.geometry.attributes.position;
        const si = mesh.geometry.attributes.skinIndex;
        const sw = mesh.geometry.attributes.skinWeight;
        if (!posAttr || !si || !sw) return;
        const step = Math.max(1, Math.floor(posAttr.count / 1200));
        for (let i = 0; i < posAttr.count; i += step) {
          const w0 = sw.getX(i), w1 = sw.getY(i), w2 = sw.getZ(i), w3 = sw.getW(i);
          const i0 = si.getX(i), i1 = si.getY(i), i2 = si.getZ(i), i3 = si.getW(i);
          let domW = w0, domI = i0;
          if (w1 > domW) { domW = w1; domI = i1; }
          if (w2 > domW) { domW = w2; domI = i2; }
          if (w3 > domW) { domW = w3; domI = i3; }
          if (domW < 0.25 || skel.bones[domI]?.name !== targetName) continue;
          v.fromBufferAttribute(posAttr, i);
          s.set(0, 0, 0);
          if (w0 > 0 && bm[i0]) s.add(tmp.copy(v).applyMatrix4(bm[i0]).multiplyScalar(w0));
          if (w1 > 0 && bm[i1]) s.add(tmp.copy(v).applyMatrix4(bm[i1]).multiplyScalar(w1));
          if (w2 > 0 && bm[i2]) s.add(tmp.copy(v).applyMatrix4(bm[i2]).multiplyScalar(w2));
          if (w3 > 0 && bm[i3]) s.add(tmp.copy(v).applyMatrix4(bm[i3]).multiplyScalar(w3));
          const rel = s.sub(pPos);
          const along = rel.dot(axis);
          sumPerp += rel.addScaledVector(axis, -along).length();
          count += 1;
        }
      });
      return count > 0 ? sumPerp / count : 0;
    };

    const activePairs = pairs
      .map(([pk, ck, nice]) => ({ pk, ck, nice, p: boneMap.get(pk), c: boneMap.get(ck) }))
      .filter((x): x is { pk: CanonicalBoneKey; ck: CanonicalBoneKey; nice: string; p: THREE.Object3D; c: THREE.Object3D } => Boolean(x.p && x.c));

    const restRadii = activePairs.map((item) => measureSegment(item.p, item.c, item.p.name));
    if (restRadii.every((r) => r <= 0)) {
      return { clipName: clip.name, label, minRatio: 1, maxRatio: 1, worstBone: '—', worstTime: 0, status: 'PASS' };
    }

    const mixer = new THREE.AnimationMixer(targetRoot);
    const isOnce = /fall|getup|hit|tackle|gk_dive|gk_parry|header_diving|knee_slide/i.test(clip.name);
    const action = mixer.clipAction(clip);
    action.setLoop(isOnce ? THREE.LoopOnce : THREE.LoopRepeat, isOnce ? 1 : Infinity);
    action.clampWhenFinished = isOnce;
    action.play();

    let minRatio = 1;
    let maxRatio = 1;
    let worstBone = '—';
    let worstTime = 0;
    const samples = 8;
    for (let s = 0; s <= samples; s++) {
      const t = (s / samples) * clip.duration;
      mixer.setTime(t);
      targetRoot.updateMatrixWorld(true);
      for (let pi = 0; pi < activePairs.length; pi++) {
        const base = restRadii[pi];
        if (base <= 0.001) continue;
        const r = measureSegment(activePairs[pi].p, activePairs[pi].c, activePairs[pi].p.name) / base;
        if (r < minRatio) {
          minRatio = r;
          worstBone = activePairs[pi].nice;
          worstTime = t;
        }
        if (r > maxRatio) maxRatio = r;
      }
    }
    mixer.stopAllAction();
    mixer.uncacheRoot(targetRoot);

    const status: 'PASS' | 'WARN' | 'FAIL' =
      minRatio < 0.72 || maxRatio > 1.35 ? 'FAIL' : minRatio < 0.85 || maxRatio > 1.2 ? 'WARN' : 'PASS';
    return { clipName: clip.name, label, minRatio, maxRatio, worstBone, worstTime, status };
  } finally {
    restoreTransforms(snapshot);
  }
}

export function auditClipTransition(
  targetRoot: THREE.Object3D,
  fromClip: THREE.AnimationClip,
  fromId: YouthFootballClipId,
  toClip: THREE.AnimationClip,
  toId: YouthFootballClipId,
  label: string,
): ClipTransitionReport {
  const snapshot = snapshotTransforms(targetRoot);
  try {
    const boneMap = collectCanonicalBoneMap(targetRoot);
    const activeKeys = CANONICAL_BONE_ORDER.filter((key) => boneMap.has(key));
    const sampleEndOrStart = (clip: THREE.AnimationClip, atEnd: boolean) => {
      const mixer = new THREE.AnimationMixer(targetRoot);
      const isOnce = /fall|getup|hit|tackle_slide|gk_dive/i.test(clip.name);
      const action = mixer.clipAction(clip);
      action.setLoop(isOnce ? THREE.LoopOnce : THREE.LoopRepeat, isOnce ? 1 : Infinity);
      action.clampWhenFinished = isOnce;
      action.play();
      mixer.setTime(atEnd ? clip.duration : 0);
      targetRoot.updateMatrixWorld(true);
      const wp = new THREE.Vector3();
      const quats = new Map<CanonicalBoneKey, THREE.Quaternion>();
      for (const key of activeKeys) {
        quats.set(key, boneMap.get(key)!.getWorldQuaternion(new THREE.Quaternion()));
      }
      const hipY = boneMap.get('hips')?.getWorldPosition(wp).y ?? 0;
      const headY = boneMap.get('head')?.getWorldPosition(wp).y ?? 0;
      mixer.stopAllAction();
      mixer.uncacheRoot(targetRoot);
      return { quats, hipY, headY };
    };

    const endPose = sampleEndOrStart(fromClip, true);
    const startPose = sampleEndOrStart(toClip, false);
    const hipDeltaY = Math.abs(endPose.hipY - startPose.hipY);
    const headDeltaY = Math.abs(endPose.headY - startPose.headY);
    let maxJointJumpRad = 0;
    for (const key of activeKeys) {
      const a = endPose.quats.get(key);
      const b = startPose.quats.get(key);
      if (!a || !b) continue;
      const ang = a.angleTo(b);
      if (ang > maxJointJumpRad) maxJointJumpRad = ang;
    }

    const isExactMatch = fromId === 'fall' && toId === 'getup';
    const isBlendedMatch = !isExactMatch;
    let status: 'PASS' | 'WARN' | 'FAIL' = 'PASS';
    let note = 'Mulus dengan crossfade';
    if (isExactMatch) {
      if (hipDeltaY > 0.1 || headDeltaY > 0.12) {
        status = 'FAIL';
        note = 'Posisi tengkurap jatuh & bangkit belum tersambung';
      } else {
        note = 'Kontinu langsung tengkurap → bangkit';
      }
    } else if (isBlendedMatch && (hipDeltaY > 0.28 || maxJointJumpRad > 2.2)) {
      status = 'WARN';
      note = 'Perlu crossfade ~0,14–0,22s agar halus';
    }

    return {
      fromId,
      toId,
      label,
      hipDeltaY,
      headDeltaY,
      maxJointJumpRad,
      status,
      note,
    };
  } finally {
    restoreTransforms(snapshot);
  }
}

export function auditLoadedCharacterSkeleton(root: THREE.Object3D): LoadedSkeletonAudit {
  root.updateMatrixWorld(true);
  let meshCount = 0;
  let triangleCount = 0;
  const boneSet = new Set<THREE.Object3D>();
  const weightedSet = new Set<THREE.Object3D>();
  let finiteIbms = 0;
  let badIbmDeterminants = 0;
  let minIbmDet = Infinity;
  let maxIbmDet = -Infinity;
  let badWeightSums = 0;
  let skeletonRootName = '—';

  const facialRe = /(eye|brow|lip|mouth|cheek|nose|jaw|tongue|blink|chin|ear|masseter|caninus|forehead)/i;
  const fingerRe = /finger/i;
  const toeRe = /toe/i;

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    meshCount += 1;
    const geom = mesh.geometry;
    if (geom.index) triangleCount += Math.floor(geom.index.count / 3);
    else if (geom.attributes.position) triangleCount += Math.floor(geom.attributes.position.count / 3);

    const skinned = obj as THREE.SkinnedMesh;
    if (!skinned.isSkinnedMesh || !skinned.skeleton) return;
    const skel = skinned.skeleton;
    if (skeletonRootName === '—' && skel.bones[0]) skeletonRootName = skel.bones[0].name;

    skel.bones.forEach((b, i) => {
      if (!boneSet.has(b)) {
        boneSet.add(b);
        const ibm = skel.boneInverses[i];
        if (ibm) {
          const allFinite = ibm.elements.every((v) => Number.isFinite(v));
          if (allFinite) finiteIbms += 1;
          const det = ibm.determinant();
          if (!Number.isFinite(det) || Math.abs(det) < 1e-6) {
            badIbmDeterminants += 1;
          } else {
            if (det < minIbmDet) minIbmDet = det;
            if (det > maxIbmDet) maxIbmDet = det;
          }
        }
      }
    });

    const skinIndex = geom.attributes.skinIndex;
    const skinWeight = geom.attributes.skinWeight;
    if (skinIndex && skinWeight) {
      for (let i = 0; i < skinIndex.count; i++) {
        const w0 = skinWeight.getX(i);
        const w1 = skinWeight.getY(i);
        const w2 = skinWeight.getZ(i);
        const w3 = skinWeight.getW(i);
        const sum = w0 + w1 + w2 + w3;
        if (!Number.isFinite(sum) || Math.abs(sum - 1) > 0.02) badWeightSums += 1;
        if (w0 > 0 && skel.bones[skinIndex.getX(i)]) weightedSet.add(skel.bones[skinIndex.getX(i)]);
        if (w1 > 0 && skel.bones[skinIndex.getY(i)]) weightedSet.add(skel.bones[skinIndex.getY(i)]);
        if (w2 > 0 && skel.bones[skinIndex.getZ(i)]) weightedSet.add(skel.bones[skinIndex.getZ(i)]);
        if (w3 > 0 && skel.bones[skinIndex.getW(i)]) weightedSet.add(skel.bones[skinIndex.getW(i)]);
      }
    }
  });

  const allBones = [...boneSet];
  const facialBones = allBones.filter((b) => facialRe.test(b.name));
  const weightedFacialBones = facialBones.filter((b) => weightedSet.has(b)).length;
  const fingerBoneCount = allBones.filter((b) => fingerRe.test(b.name)).length;
  const toeBoneNames = allBones.filter((b) => toeRe.test(b.name)).map((b) => b.name);
  const hasToeEnd = toeBoneNames.some((n) => /(end|tip|toe1|toe2)/i.test(n));
  const toeStatus: 'base-only' | 'complete' | 'missing' =
    toeBoneNames.length === 0 ? 'missing' : hasToeEnd ? 'complete' : 'base-only';

  const boneMap = collectCanonicalBoneMap(root);
  const hipBone = boneMap.get('hips');
  const headBone = boneMap.get('head');
  const rootPos = root.getWorldPosition(new THREE.Vector3());
  const rootScale = Math.max(0.001, root.getWorldScale(new THREE.Vector3()).y);
  const hipHeight = hipBone ? (hipBone.getWorldPosition(new THREE.Vector3()).y - rootPos.y) / rootScale : 0;
  const headHeight = headBone ? (headBone.getWorldPosition(new THREE.Vector3()).y - rootPos.y) / rootScale : 0;

  return {
    boneCount: boneSet.size,
    meshCount,
    triangleCount,
    finiteIbms,
    badIbmDeterminants,
    minIbmDet: Number.isFinite(minIbmDet) ? minIbmDet : 0,
    maxIbmDet: Number.isFinite(maxIbmDet) ? maxIbmDet : 0,
    weightedJoints: weightedSet.size,
    badWeightSums,
    facialBoneCount: facialBones.length,
    weightedFacialBones,
    fingerBoneCount,
    toeBoneNames,
    toeStatus,
    skeletonRootName,
    hipHeight,
    headHeight,
  };
}

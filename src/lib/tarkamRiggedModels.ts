import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { createFabricTexture, createFabricBumpTexture } from './tarkamTextures';
import { getKeeperSaveAnimationCandidates, isKeeperSaveIdleFallback } from './goalkeeperMotion';
import type { KidAppearance } from './tarkamModels';

export type RiggedAnimKey =
  | 'idle'
  | 'walk'
  | 'run'
  | 'runBack'
  | 'kickR'
  | 'kickL'
  | 'roll'
  | 'slide'
  | 'fall'
  | 'hit'
  | 'wave'
  | 'interact'
  | 'save';

export interface RiggedPlayerVisual {
  isRigged: true;
  root: THREE.Group;
  modelWrap: THREE.Group;
  activeRing: THREE.Mesh;
  aimArrow: THREE.Mesh;
  stunGroup: THREE.Group;
  mixer: THREE.AnimationMixer;
  actions: Partial<Record<RiggedAnimKey, THREE.AnimationAction>>;
  currentKey: RiggedAnimKey;
  oneShotTimer: number;
  baseScale: number;
  restY: number;
  setSurfaceDetail: (near: boolean) => void;
  dispose: () => void;
}

const MODEL_PATHS = [
  '/models/casual_character.glb',
  '/models/beach_character.glb',
  '/models/hoodie_character.glb',
  '/models/punk.glb',
];

const CLIP_NAME_MAP: Record<RiggedAnimKey, string[]> = {
  idle: ['CharacterArmature|Idle', 'CharacterArmature|Idle_Neutral', 'Idle'],
  walk: ['CharacterArmature|Walk', 'Walk'],
  run: ['CharacterArmature|Run', 'Run'],
  runBack: ['CharacterArmature|Run_Back', 'Run_Back'],
  kickR: ['CharacterArmature|Kick_Right', 'Kick_Right'],
  kickL: ['CharacterArmature|Kick_Left', 'Kick_Left'],
  roll: ['CharacterArmature|Roll', 'Roll'],
  // Prefer a dedicated slide/tackle clip; use a low roll clip only when the asset has no tackle clip.
  slide: ['CharacterArmature|Slide_Tackle', 'Slide_Tackle', 'CharacterArmature|Slide', 'Slide', 'CharacterArmature|Roll', 'Roll'],
  // Do NOT map fall to Death — Death translates hips into -Y causing underground clipping!
  fall: ['CharacterArmature|HitRecieve', 'CharacterArmature|HitRecieve_2', 'CharacterArmature|Idle', 'Idle'],
  hit: ['CharacterArmature|HitRecieve', 'CharacterArmature|HitRecieve_2', 'HitRecieve'],
  wave: ['CharacterArmature|Wave', 'Wave'],
  interact: ['CharacterArmature|Interact', 'Interact'],
  save: getKeeperSaveAnimationCandidates(),
};

const ONE_SHOT_KEYS = new Set<RiggedAnimKey>(['kickR', 'kickL', 'roll', 'slide', 'hit', 'interact', 'save']);

let cachedPromise: Promise<GLTF[]> | null = null;
let cachedGltfs: GLTF[] | null = null;
const fabricTexCache = new Map<string, THREE.CanvasTexture>();
const fabricBumpCache = new Map<number, THREE.CanvasTexture>();

function getSharedFabricTexture(hex: string, pattern: 0 | 1 | 2): THREE.CanvasTexture {
  const key = `${hex}_${pattern}`;
  let tex = fabricTexCache.get(key);
  if (!tex) {
    tex = createFabricTexture(hex, pattern);
    fabricTexCache.set(key, tex);
  }
  return tex;
}

function getSharedFabricBumpTexture(pattern: 0 | 1 | 2): THREE.CanvasTexture {
  let texture = fabricBumpCache.get(pattern);
  if (!texture) {
    texture = createFabricBumpTexture(pattern);
    fabricBumpCache.set(pattern, texture);
  }
  return texture;
}

export function getLoadedRiggedGltfs(): GLTF[] | null {
  return cachedGltfs;
}

export function preloadRiggedCharacters(): Promise<GLTF[]> {
  if (cachedPromise) return cachedPromise;
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  cachedPromise = Promise.all(
    MODEL_PATHS.map(
      (url) =>
        new Promise<GLTF>((resolve, reject) => {
          loader.load(url, resolve, undefined, reject);
        })
    )
  )
    .then((gltfs) => {
      cachedGltfs = gltfs;
      return gltfs;
    })
    .catch((err) => {
      cachedPromise = null;
      throw err;
    });
  return cachedPromise;
}

function findClip(clips: THREE.AnimationClip[], candidates: string[]): THREE.AnimationClip | null {
  for (const name of candidates) {
    const exact = clips.find((c) => c.name === name);
    if (exact) return exact;
  }
  const lower = candidates.map((n) => n.toLowerCase().split('|').pop() ?? n.toLowerCase());
  return clips.find((c) => lower.some((k) => c.name.toLowerCase().includes(k))) ?? null;
}

function isFaceMesh(name: string): boolean {
  return /head|face|skin|neck/i.test(name);
}
function isHairMesh(name: string): boolean {
  return /hair|hairstyle|brow/i.test(name);
}
function isBodyMesh(name: string): boolean {
  return /body|torso|shirt|hoodie/i.test(name);
}
function isLegsMesh(name: string): boolean {
  return /leg|pants|short/i.test(name);
}
function isFeetMesh(name: string): boolean {
  return /feet|foot|shoe/i.test(name);
}

export function buildRiggedPlayerModel(
  gltfs: GLTF[],
  variantIndex: number,
  teamId: 0 | 1,
  isKeeper: boolean,
  shadowTex: THREE.Texture,
  appearance: KidAppearance,
  targetHeight = 1.92
): RiggedPlayerVisual {
  const gltf = gltfs[variantIndex % gltfs.length];
  const root = new THREE.Group();

  // Ground contact shadow (crisp, zero-cost broadcast football grounding)
  const shadowMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.58, 1.58),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.78 })
  );
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.018;
  root.add(shadowMesh);

  // Active player ring indicator + aiming arrow
  const ringColor = teamId === 0 ? 0xf2c14e : 0x74e3b0;
  const ringMat = new THREE.MeshBasicMaterial({
    color: ringColor,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const activeRing = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.82, 32), ringMat);
  activeRing.rotation.x = -Math.PI / 2;
  activeRing.position.y = 0.032;
  activeRing.visible = false;
  root.add(activeRing);

  const arrowShape = new THREE.Shape();
  arrowShape.moveTo(0, 0.36);
  arrowShape.lineTo(0.24, 0);
  arrowShape.lineTo(-0.24, 0);
  arrowShape.closePath();
  const aimArrow = new THREE.Mesh(
    new THREE.ShapeGeometry(arrowShape),
    new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide })
  );
  aimArrow.rotation.x = Math.PI / 2;
  aimArrow.position.set(0, 0.038, 0.92);
  aimArrow.visible = false;
  root.add(aimArrow);

  // Clone real 62-bone skinned character independently
  const cloned = SkeletonUtils.clone(gltf.scene);
  const modelWrap = new THREE.Group();
  modelWrap.add(cloned);

  // Vivid high-contrast team kits so players pop sharply in Full HD broadcast view
  const isCompactGpu = typeof window !== 'undefined' && (window.innerWidth < 900 || Boolean(window.matchMedia?.('(pointer: coarse)').matches));
  const jerseyHex = isKeeper
    ? teamId === 0 ? '#F5A623' : '#1E90FF'
    : teamId === 0 ? '#DC3522' : '#0FA968';
  const accentHex = teamId === 0 ? '#FFE066' : '#FFFFFF';
  const shortsHex = teamId === 0 ? '#1F2D42' : '#E6ECF0';
  const shoeHex = isKeeper ? '#181818' : teamId === 0 ? '#F5F2EB' : '#1B2220';

  const jerseyPattern = teamId === 0 ? 0 : 1;
  const jerseyTex = getSharedFabricTexture(jerseyHex, jerseyPattern);
  const shortsTex = getSharedFabricTexture(shortsHex, 2);
  const jerseyBump = isCompactGpu ? null : getSharedFabricBumpTexture(jerseyPattern);
  const shortsBump = isCompactGpu ? null : getSharedFabricBumpTexture(2);
  const accentColor = new THREE.Color(accentHex);
  const skinColor = new THREE.Color(appearance.skinHex);
  const shoeColor = new THREE.Color(shoeHex);
  const clonedMats: THREE.Material[] = [];

  const applyMaterial = (mesh: THREE.Mesh, mat: THREE.Material): THREE.Material => {
    const std = mat.clone() as THREE.MeshStandardMaterial;
    const matName = std.name || '';
    const mName = mesh.name || '';

    // Detect hair before the broad "head" face matcher because imported assets
    // may name hair meshes "Head_Hair" or "HeadHair".
    if (/hair/i.test(matName) || isHairMesh(mName)) {
      std.color.setHex(appearance.hairColor);
      std.roughness = 0.88;
    } else if (/skin/i.test(matName) || isFaceMesh(mName)) {
      // Keep skin tint independent from each roster character's hair color.
      std.color.copy(skinColor);
      if (/darker/i.test(matName)) std.color.multiplyScalar(0.84);
      std.roughness = 0.68;
    } else if (/eye|eyebrow/i.test(matName)) {
      std.roughness = 0.35;
    } else if (/earring/i.test(matName)) {
      std.color.setHex(0xd4a44d);
      std.metalness = 0.6;
      std.roughness = 0.32;
    } else if (isBodyMesh(mName)) {
      // Primary team jersey on torso/arms (keep white trim subtly readable)
      if (/white/i.test(matName) && !/hoodie/i.test(gltf.scene.name || '')) {
        std.color.copy(accentColor);
        std.roughness = 0.78;
      } else {
        std.map = jerseyTex;
        if (jerseyBump) {
          std.bumpMap = jerseyBump;
          std.bumpScale = 0.022;
        }
        std.color.setHex(0xffffff);
        std.roughness = 0.82;
      }
      std.metalness = 0.02;
    } else if (isLegsMesh(mName)) {
      std.map = shortsTex;
      if (shortsBump) {
        std.bumpMap = shortsBump;
        std.bumpScale = 0.018;
      }
      std.color.setHex(0xffffff);
      std.roughness = 0.86;
    } else if (isFeetMesh(mName)) {
      std.color.copy(shoeColor);
      std.roughness = 0.52;
    }
    clonedMats.push(std);
    return std;
  };

  cloned.traverse((obj) => {
    if ((obj as THREE.SkinnedMesh).isMesh) {
      const m = obj as THREE.Mesh;
      m.castShadow = false;
      m.receiveShadow = false;
      if (Array.isArray(m.material)) {
        m.material = m.material.map((mat) => applyMaterial(m, mat));
      } else if (m.material) {
        m.material = applyMaterial(m, m.material);
      }
    }
  });

  // Normalize scale so feet sit flush on y = 0 at exact target height
  cloned.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(cloned);
  const rawH = box.max.y - box.min.y;
  const validBounds = Number.isFinite(rawH) && rawH > 0.25 && rawH < 5.0;
  const baseScale = validBounds ? targetHeight / rawH : 1;
  const physiqueSeed = Array.from(appearance.name).reduce((value, char) => (value * 33 + char.charCodeAt(0)) >>> 0, 11);
  const widthScale = 0.94 + (physiqueSeed % 13) * 0.01;
  const heightScale = 0.96 + ((physiqueSeed >>> 4) % 9) * 0.01;
  const depthScale = 0.94 + ((physiqueSeed >>> 8) % 11) * 0.012;
  const restY = validBounds ? -box.min.y * baseScale * heightScale : 0;
  modelWrap.scale.set(baseScale * widthScale, baseScale * heightScale, baseScale * depthScale);
  modelWrap.position.y = restY;
  root.add(modelWrap);

  // Set up real AnimationMixer with all built-in skeletal clips
  const mixer = new THREE.AnimationMixer(cloned);
  const actions: Partial<Record<RiggedAnimKey, THREE.AnimationAction>> = {};
  (Object.keys(CLIP_NAME_MAP) as RiggedAnimKey[]).forEach((key) => {
    const clip = findClip(gltf.animations, CLIP_NAME_MAP[key]);
    if (!clip) return;
    const action = mixer.clipAction(clip);
    if (ONE_SHOT_KEYS.has(key) || key === 'fall') {
      const loopingSaveFallback = key === 'save' && isKeeperSaveIdleFallback(clip.name);
      action.setLoop(loopingSaveFallback ? THREE.LoopRepeat : THREE.LoopOnce, loopingSaveFallback ? Infinity : 1);
      action.clampWhenFinished = key === 'fall' || (key === 'save' && !loopingSaveFallback);
    } else {
      action.setLoop(THREE.LoopRepeat, Infinity);
    }
    actions[key] = action;
  });

  if (actions.idle) {
    actions.idle.play();
  }

  // Stun rotating stars indicator above head
  const stunGroup = new THREE.Group();
  stunGroup.position.y = targetHeight + 0.25;
  stunGroup.visible = false;
  const starMat = new THREE.MeshBasicMaterial({ color: 0xf7d060 });
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), starMat);
    star.position.set(Math.cos(angle) * 0.36, 0, Math.sin(angle) * 0.36);
    stunGroup.add(star);
  }
  root.add(stunGroup);

  return {
    isRigged: true,
    root,
    modelWrap,
    activeRing,
    aimArrow,
    stunGroup,
    mixer,
    actions,
    currentKey: 'idle',
    oneShotTimer: 0,
    baseScale,
    setSurfaceDetail: (near: boolean) => {
      for (const material of clonedMats) {
        const standard = material as THREE.MeshStandardMaterial;
        if (standard.bumpMap) standard.bumpScale = near ? 0.024 : 0;
      }
    },
    restY,
    dispose: () => {
      mixer.stopAllAction();
      clonedMats.forEach((m) => m.dispose());
      shadowMesh.geometry.dispose();
      (shadowMesh.material as THREE.Material).dispose();
      activeRing.geometry.dispose();
      ringMat.dispose();
      aimArrow.geometry.dispose();
      (aimArrow.material as THREE.Material).dispose();
      stunGroup.children.forEach((c) => {
        if ((c as THREE.Mesh).isMesh) {
          (c as THREE.Mesh).geometry.dispose();
        }
      });
      starMat.dispose();
    },
  };
}


/** Build a lightweight crowd instance from the legacy rigged characters.
 * These four legacy GLBs are retained for spectators while youth rigs are prepared
 * for the active roster; source materials and geometry remain shared.
 */
export function buildRiggedSpectatorModel(gltfs: GLTF[], variantIndex: number): THREE.Group {
  const gltf = gltfs[variantIndex % gltfs.length];
  const root = new THREE.Group();
  const cloned = SkeletonUtils.clone(gltf.scene);
  cloned.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.frustumCulled = true;
    }
  });
  cloned.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(cloned);
  const height = bounds.max.y - bounds.min.y;
  const scale = Number.isFinite(height) && height > 0.2 ? 1.58 / height : 1;
  const wrap = new THREE.Group();
  wrap.add(cloned);
  wrap.scale.setScalar(scale);
  wrap.position.y = -bounds.min.y * scale;
  root.add(wrap);

  const mixer = new THREE.AnimationMixer(cloned);
  const idleClip = findClip(gltf.animations, ['CharacterArmature|Idle', 'Idle_Neutral', 'Idle', 'Breathing']);
  const cheerClip = findClip(gltf.animations, ['CharacterArmature|Wave', 'CharacterArmature|Cheer', 'Wave', 'Cheer', 'Celebrate']);
  const idle = idleClip ? mixer.clipAction(idleClip) : null;
  const cheer = cheerClip ? mixer.clipAction(cheerClip) : null;
  if (idle) idle.setLoop(THREE.LoopRepeat, Infinity).play();
  else if (cheer) cheer.setLoop(THREE.LoopRepeat, Infinity).play();
  root.userData.spectatorMixer = mixer;
  root.userData.spectatorIdle = idle;
  root.userData.spectatorCheer = cheer;
  root.userData.spectatorCheering = false;
  return root;
}

export function setRiggedSpectatorCheering(root: THREE.Group, cheering: boolean): void {
  if (root.userData.spectatorCheering === cheering) return;
  root.userData.spectatorCheering = cheering;
  const idle = root.userData.spectatorIdle as THREE.AnimationAction | null;
  const cheer = root.userData.spectatorCheer as THREE.AnimationAction | null;
  if (!cheer) return;
  if (cheering) {
    cheer.reset().setLoop(THREE.LoopRepeat, Infinity).fadeIn(0.18).play();
    idle?.fadeOut(0.18);
  } else {
    cheer.fadeOut(0.22);
    if (idle) idle.reset().fadeIn(0.22).play();
  }
}

export function playRiggedAnim(
  rig: RiggedPlayerVisual,
  key: RiggedAnimKey,
  speed = 1.0,
  fadeSec = 0.14,
  forceRestart = false
) {
  const next = rig.actions[key];
  if (!next) return;
  if (rig.currentKey === key && !forceRestart) {
    next.setEffectiveTimeScale(speed);
    return;
  }
  const prev = rig.actions[rig.currentKey];
  next.reset();
  next.enabled = true;
  next.paused = false;
  next.setEffectiveTimeScale(speed);
  next.setEffectiveWeight(1);
  next.play();
  if (prev && prev !== next) {
    prev.crossFadeTo(next, fadeSec, false);
  } else {
    next.fadeIn(fadeSec);
  }
  rig.currentKey = key;
  if (ONE_SHOT_KEYS.has(key)) {
    const dur = next.getClip().duration / Math.max(0.25, speed);
    rig.oneShotTimer = key === 'kickL' ? Math.min(0.26, dur * 0.56) : Math.min(0.38, dur * 0.68);
  }
}

export function resetRigToClip(
  rig: RiggedPlayerVisual,
  key: RiggedAnimKey,
  speed = 1.0,
  startTimeFrac = 0
) {
  const next = rig.actions[key];
  if (!next) return;
  rig.mixer.stopAllAction();
  rig.oneShotTimer = 0;
  next.reset();
  next.enabled = true;
  next.paused = false;
  next.setEffectiveTimeScale(speed);
  next.setEffectiveWeight(1);
  const clipDur = next.getClip().duration;
  if (clipDur > 0 && startTimeFrac > 0) {
    next.time = (startTimeFrac % 1) * clipDur;
  }
  next.play();
  rig.currentKey = key;
  rig.modelWrap.rotation.set(0, 0, 0);
}

/**
 * Evaluates a single exact skeletal clip pose at `phaseTimeSec` with zero
 * lingering crossfade blend. Driving replay walk/run from cumulative distance
 * traveled guarantees natural footwork with zero sliding or dragging.
 */
export function setReplayRigPose(
  rig: RiggedPlayerVisual,
  key: RiggedAnimKey,
  phaseTimeSec: number,
  clampOneShot = false
) {
  const target = rig.actions[key] ?? rig.actions.idle;
  if (!target) return;
  const clipDur = target.getClip().duration;
  const safeTime = Number.isFinite(phaseTimeSec) ? Math.max(0, phaseTimeSec) : 0;

  for (const actKey of Object.keys(rig.actions) as RiggedAnimKey[]) {
    const act = rig.actions[actKey];
    if (!act) continue;
    if (act === target) {
      act.enabled = true;
      act.paused = false;
      act.setEffectiveWeight(1);
      act.setEffectiveTimeScale(0);
      if (!act.isRunning()) act.play();
    } else {
      act.setEffectiveWeight(0);
      act.enabled = false;
    }
  }

  if (clipDur > 0.001) {
    target.time = clampOneShot
      ? Math.min(clipDur - 0.001, safeTime)
      : safeTime % clipDur;
  } else {
    target.time = 0;
  }
  rig.currentKey = key;
  rig.mixer.update(0);
}


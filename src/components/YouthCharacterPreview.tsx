import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import {
  auditAnimationRigCompatibility,
  canonicalHumanoidBone,
  auditClipDeformation,
  auditClipTransition,
  auditLoadedCharacterSkeleton,
  buildYouthFootballTestClips,
  LEGACY_CLIP_ALIASES,
  retargetClipToTargetRig,
  verifyRetargetedAnimationClip,
  YOUTH_FOOTBALL_CLIP_META,
  type AnimationVerificationReport,
  type CharacterRigMatch,
  type ClipDeformationReport,
  type ClipTransitionReport,
  type LoadedSkeletonAudit,
  type RetargetResult,
  type YouthFootballClipCategory,
  type YouthFootballClipId,
} from '../lib/characterAnimationRetarget';
import { WORLD_SCALE_AUDIT } from '../lib/footballBiomechanics';

const LEGACY_RIGS = [
  { name: 'Casual', path: '/models/casual_character.glb' },
  { name: 'Beach', path: '/models/beach_character.glb' },
  { name: 'Hoodie', path: '/models/hoodie_character.glb' },
  { name: 'Punk', path: '/models/punk.glb' },
] as const;

const CANDIDATES = [
  {
    name: 'Male Child 01',
    path: '/models/youth/Male_Child_01.glb',
    kind: 'Kandidat anak',
    isAdultReference: false,
  },
  {
    name: 'Male Child 02',
    path: '/models/youth/Male_Child_02.glb',
    kind: 'Kandidat anak',
    isAdultReference: false,
  },
  {
    name: 'Sports Male 02',
    path: '/models/youth/Sports_Male_02.glb',
    kind: 'Referensi dewasa · bukan roster',
    isAdultReference: true,
  },
] as const;

const CURATED_MOCAP_SOURCES = [
  { name: 'Mocap GK Dive', path: '/models/mocap/curated/Cosindra_goalkeeper_dive_take5.fbx.glb' },
  { name: 'Mocap Dribble', path: '/models/mocap/curated/Cosindra_soccer_dribble_take3_Loop.fbx.glb' },
  { name: 'Mocap Rise 01 · Bangkit', path: '/models/mocap/curated/Rokoko_Studio_(Mocap)__IdlesMocapPack_noFACE__Rise_01_mixamo.fbx.glb' },
  { name: 'Mocap Rise 02 · Bangkit', path: '/models/mocap/curated/Rokoko_Studio_(Mocap)__IdlesMocapPack_noFACE__Rise_02_mixamo.fbx.glb' },
  { name: 'Mocap Rise 03 · Bangkit', path: '/models/mocap/curated/Rokoko_Studio_(Mocap)__IdlesMocapPack_noFACE__Rise_03_mixamo.fbx.glb' },
  { name: 'Mocap Rise 04 · Bangkit', path: '/models/mocap/curated/Rokoko_Studio_(Mocap)__IdlesMocapPack_noFACE__Rise_04_Smooth_mixamo.fbx.glb' },
  { name: 'Mocap Rise 05 · Bangkit', path: '/models/mocap/curated/Rokoko_Studio_(Mocap)__IdlesMocapPack_noFACE__Rise_05_Smooth2_mixamo.fbx.glb' },
  { name: 'Mocap Header', path: '/models/mocap/curated/Cosindra_soccer_header_take5.fbx.glb' },
  { name: 'Mocap Kick', path: '/models/mocap/curated/Cosindra_soccer_kick_take5.fbx.glb' },
  { name: 'Mocap Soccer Passing', path: '/models/mocap/curated/Rokoko_Studio_(Mocap)__Sports__Soccer_Passing_mixamo.fbx.glb' },
  { name: 'Mocap Penalty Kick', path: '/models/mocap/curated/Rokoko_Studio_(Mocap)__Sports__Soccer_PenaltyKick_mixamo.fbx.glb' },
  { name: 'Mocap Celebration', path: '/models/mocap/curated/Rokoko_Studio_Legacy_Mocap_(older)__Misc__Celebration_HUMANIK_TF1.fbx.glb' },
  { name: 'Mocap Dive', path: '/models/mocap/curated/Rokoko_Studio_Legacy_Mocap_(older)__Movement__Dive_HUMANIK_TF1.fbx.glb' },
  { name: 'Mocap Falling', path: '/models/mocap/curated/Rokoko_Studio_Legacy_Mocap_(older)__Movement__Falling_HUMANIK_TF1.fbx.glb' },
] as const;

type ClipSourceMode = 'football' | 'legacy';
type CategoryFilter = 'all' | YouthFootballClipCategory;

const BALL_RADIUS_REF = 0.165;

const CATEGORY_TABS: ReadonlyArray<{ id: CategoryFilter; label: string }> = [
  { id: 'all', label: 'Semua' },
  { id: 'locomotion', label: 'Locomotion' },
  { id: 'control', label: 'Kontrol Bola' },
  { id: 'attack', label: 'Serang' },
  { id: 'defense', label: 'Bertahan' },
  { id: 'goalkeeper', label: 'Kiper' },
  { id: 'celebration', label: 'Selebrasi' },
] as const;

type CameraPresetId = 'front' | 'side' | 'back' | 'three_quarter' | 'shoulder_zoom';

const CAMERA_PRESETS: ReadonlyArray<{ id: CameraPresetId; label: string; yaw: number; pitch: number; dist: number; lookY: number }> = [
  { id: 'front', label: 'Depan', yaw: 0, pitch: 0.02, dist: 5.1, lookY: 1.05 },
  { id: 'side', label: 'Samping', yaw: Math.PI * 0.5, pitch: 0.02, dist: 5.1, lookY: 1.05 },
  { id: 'back', label: 'Belakang', yaw: Math.PI, pitch: 0.02, dist: 5.1, lookY: 1.05 },
  { id: 'three_quarter', label: '3/4', yaw: Math.PI * 0.22, pitch: 0.08, dist: 5.0, lookY: 1.05 },
  { id: 'shoulder_zoom', label: 'Zoom Bahu', yaw: Math.PI * 0.14, pitch: 0.06, dist: 2.55, lookY: 1.48 },
] as const;

const TRANSITION_AUDIT_PAIRS: ReadonlyArray<[YouthFootballClipId, YouthFootballClipId, string]> = [
  ['idle', 'walk', 'Idle → Berjalan'],
  ['walk', 'run', 'Berjalan → Berlari'],
  ['run', 'sprint', 'Berlari → Sprint'],
  ['run', 'dribble', 'Berlari → Dribble'],
  ['dribble', 'kick', 'Dribble → Menendang'],
  ['run', 'tackle_slide', 'Berlari → Sliding'],
  ['fall', 'getup', 'Jatuh → Bangkit Tengkurap'],
  ['fall_backward', 'getup_from_back', 'Jatuh Belakang → Bangkit Terlentang'],
  ['gk_ready', 'gk_dive', 'Kiper Siap → Dive'],
  ['celebration', 'idle', 'Selebrasi → Idle'],
] as const;

interface PlaybackEntry {
  key: string;
  label: string;
  source: ClipSourceMode;
  loop: boolean;
  ballSync: 'none' | 'dribble_feet' | 'kick_contact' | 'header_apex' | 'header_diving' | 'chest_cushion' | 'thigh_cushion' | 'gk_hands' | 'gk_dive_reach';
  clip: THREE.AnimationClip;
  report: AnimationVerificationReport;
  retargetDiagnostics?: Pick<RetargetResult, 'sourceTrackCount' | 'animatedBones' | 'maxRotationRad' | 'bodyRegionCoverage' | 'rootMotionTransferred' | 'rootMotionNodeName' | 'rootTravel'>;
}

function createPreviewBallTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f5f2ea';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#1f2326';
    for (let x = 24; x < 256; x += 48) {
      ctx.beginPath();
      ctx.arc(x, 40, 12, 0, Math.PI * 2);
      ctx.arc(x + 24, 90, 12, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function disposeObjectResources(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry?.dispose();
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    materials.forEach((material) => {
      if (!material) return;
      Object.values(material).forEach((value) => {
        if (value && typeof value === 'object' && 'isTexture' in value && value.isTexture) {
          (value as THREE.Texture).dispose();
        }
      });
      material.dispose();
    });
  });
}

export function YouthCharacterPreview() {
  const hostRef = useRef<HTMLDivElement>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const activeActionRef = useRef<THREE.AnimationAction | null>(null);
  const activeEntryRef = useRef<PlaybackEntry | null>(null);
  const skeletonHelperRef = useRef<THREE.SkeletonHelper | null>(null);
  const ballMeshRef = useRef<THREE.Mesh | null>(null);
  const modelScaleRef = useRef<number>(1);
  const modelRawHeightRef = useRef<number>(1.4);
  const entriesRef = useRef<PlaybackEntry[]>([]);
  const cameraCmdRef = useRef<{ yaw: number; pitch: number; dist: number; lookY: number } | null>(null);
  const scrubUiTimerRef = useRef(0);

  const [selected, setSelected] = useState(0);
  const [status, setStatus] = useState('Memuat model…');
  const [details, setDetails] = useState<{ height: number; meshes: number; materials: string[] } | null>(null);
  const [skeletonAudit, setSkeletonAudit] = useState<LoadedSkeletonAudit | null>(null);
  const [animationAudit, setAnimationAudit] = useState<CharacterRigMatch[]>([]);
  const [clipReports, setClipReports] = useState<AnimationVerificationReport[]>([]);
  const [deformationReports, setDeformationReports] = useState<ClipDeformationReport[]>([]);
  const [transitionReports, setTransitionReports] = useState<ClipTransitionReport[]>([]);
  const [clipMode, setClipMode] = useState<ClipSourceMode>('football');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [activeClipKey, setActiveClipKey] = useState<string>('idle');
  const [playing, setPlaying] = useState(true);
  const [replayTick, setReplayTick] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<0.25 | 0.5 | 1>(1);
  const [showSkeleton, setShowSkeleton] = useState(false);
  const [showBall, setShowBall] = useState(true);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('three_quarter');
  const [scrubProgress, setScrubProgress] = useState(0);
  const [clipDurationSec, setClipDurationSec] = useState(1);

  const playingRef = useRef(playing);
  const speedRef = useRef(playbackRate);
  const showSkeletonRef = useRef(showSkeleton);
  const showBallRef = useRef(showBall);

  useEffect(() => {
    playingRef.current = playing;
    if (activeActionRef.current) activeActionRef.current.paused = !playing;
  }, [playing]);

  useEffect(() => {
    speedRef.current = playbackRate;
    if (mixerRef.current) mixerRef.current.timeScale = playbackRate;
  }, [playbackRate]);

  useEffect(() => {
    showSkeletonRef.current = showSkeleton;
    if (skeletonHelperRef.current) skeletonHelperRef.current.visible = showSkeleton;
  }, [showSkeleton]);

  useEffect(() => {
    showBallRef.current = showBall;
    if (ballMeshRef.current && !showBall) ballMeshRef.current.visible = false;
  }, [showBall]);

  const applyCameraPreset = (presetId: CameraPresetId) => {
    const preset = CAMERA_PRESETS.find((c) => c.id === presetId) ?? CAMERA_PRESETS[3];
    setCameraPreset(preset.id);
    cameraCmdRef.current = { yaw: preset.yaw, pitch: preset.pitch, dist: preset.dist, lookY: preset.lookY };
  };

  const seekNormalized = (nextU: number) => {
    const action = activeActionRef.current;
    const entry = activeEntryRef.current;
    const mixer = mixerRef.current;
    if (!action || !entry || !mixer) return;
    const u = Math.max(0, Math.min(1, nextU));
    const dur = Math.max(0.05, entry.clip.duration);
    action.paused = true;
    setPlaying(false);
    action.time = u * dur;
    mixer.update(0);
    setScrubProgress(u);
    setClipDurationSec(dur);
  };

  const stepFrame = (deltaFrames: number) => {
    const entry = activeEntryRef.current;
    if (!entry) return;
    const fps = 30;
    const dur = Math.max(0.05, entry.clip.duration);
    const totalFrames = Math.max(1, Math.round(dur * fps));
    const next = scrubProgress + deltaFrames / totalFrames;
    seekNormalized(entry.loop ? ((next % 1) + 1) % 1 : Math.max(0, Math.min(1, next)));
  };

  // Switch active clip on the loaded Three.js mixer
  useEffect(() => {
    const mixer = mixerRef.current;
    if (!mixer || entriesRef.current.length === 0) return;
    const found =
      entriesRef.current.find((entry) => entry.key === activeClipKey && entry.source === clipMode) ??
      (clipMode === 'legacy'
        ? entriesRef.current.find((entry) => entry.key.startsWith('mocap:'))
        : undefined) ??
      entriesRef.current.find((entry) => entry.source === clipMode) ??
      entriesRef.current[0];
    if (!found) return;

    if (activeActionRef.current) {
      activeActionRef.current.stop();
    }
    const nextAction = mixer.clipAction(found.clip);
    nextAction.reset();
    nextAction.setLoop(found.loop ? THREE.LoopRepeat : THREE.LoopOnce, found.loop ? Infinity : 1);
    nextAction.clampWhenFinished = !found.loop;
    nextAction.paused = !playingRef.current;
    nextAction.play();
    activeActionRef.current = nextAction;
    activeEntryRef.current = found;
    setClipDurationSec(Math.max(0.05, found.clip.duration));
    setScrubProgress(0);
    mixer.timeScale = speedRef.current;
    mixer.update(0);
  }, [activeClipKey, clipMode, clipReports, replayTick]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;
    let frame = 0;
    let model: THREE.Group | null = null;
    let dragPointer: number | null = null;
    let previousX = 0;
    let previousY = 0;
    let yaw = Math.PI * 0.12;
    let pitch = 0;

    entriesRef.current = [];
    mixerRef.current = null;
    activeActionRef.current = null;
    activeEntryRef.current = null;
    skeletonHelperRef.current = null;
    ballMeshRef.current = null;
    modelScaleRef.current = 1;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#b7c1bd');
    const camera = new THREE.PerspectiveCamera(34, 1, 0.05, 100);
    camera.position.set(0, 1.1, 5.4);
    camera.lookAt(0, 1.05, 0);
    const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    host.replaceChildren(renderer.domElement);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'pan-y';

    scene.add(new THREE.HemisphereLight(0xffffff, 0x58615c, 2.0));
    const key = new THREE.DirectionalLight(0xffffff, 2.6);
    key.position.set(3, 5, 4);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xdce9ff, 1.0);
    fill.position.set(-4, 2, -3);
    scene.add(fill);
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(1.4, 48),
      new THREE.MeshStandardMaterial({ color: '#777b70', roughness: 0.96 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.0005;
    scene.add(floor);
    const grid = new THREE.GridHelper(4, 20, 0x65716a, 0x87918a);
    grid.position.y = 0.0005;
    scene.add(grid);

    const ballPivot = new THREE.Group();
    const ballMesh = new THREE.Mesh(
      new THREE.SphereGeometry(BALL_RADIUS_REF, 18, 14),
      new THREE.MeshStandardMaterial({
        map: createPreviewBallTexture(),
        roughness: 0.42,
        metalness: 0.05,
      }),
    );
    ballMesh.visible = false;
    ballPivot.add(ballMesh);
    scene.add(ballPivot);
    ballMeshRef.current = ballMesh;

    const resize = () => {
      if (!host || disposed) return;
      const width = Math.max(1, host.clientWidth);
      const height = Math.max(1, host.clientHeight);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();

    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    setStatus('Memuat ' + CANDIDATES[selected].name + '…');
    setDetails(null);
    setSkeletonAudit(null);
    setAnimationAudit([]);
    setClipReports([]);
    setDeformationReports([]);
    setTransitionReports([]);

    loader.load(
      CANDIDATES[selected].path,
      (gltf) => {
        if (disposed) {
          disposeObjectResources(gltf.scene);
          return;
        }
        model = gltf.scene;
        model.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (!mesh.isMesh) return;
          mesh.castShadow = true;
          mesh.frustumCulled = false; // Prevent frustum pop during wide kicks/falls
          if (mesh.material) {
            const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            materials.forEach((material) => {
              const standard = material as THREE.MeshStandardMaterial;
              standard.side = THREE.DoubleSide;
              standard.needsUpdate = true;
            });
          }
        });
        model.updateMatrixWorld(true);
        const bounds = new THREE.Box3().setFromObject(model);
        const rawHeight = bounds.max.y - bounds.min.y;
        const center = bounds.getCenter(new THREE.Vector3());
        const scale = rawHeight > 0.01 ? 2.15 / rawHeight : 1;
        modelScaleRef.current = scale;
        modelRawHeightRef.current = rawHeight > 0.01 ? rawHeight : 1.4;
        model.scale.setScalar(scale);
        model.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
        ballMesh.scale.setScalar(scale);
        scene.add(model);

        // Optional skeleton wireframe overlay
        const helper = new THREE.SkeletonHelper(model);
        helper.visible = showSkeletonRef.current;
        scene.add(helper);
        skeletonHelperRef.current = helper;

        const materialNames = new Set<string>();
        let meshCount = 0;
        model.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (!mesh.isMesh) return;
          meshCount += 1;
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((mat) => materialNames.add(mat.name || '(material tanpa nama)'));
        });
        setDetails({ height: rawHeight, meshes: meshCount, materials: [...materialNames] });

        // Live binary skeleton, IBM & skinning audit on the actual loaded model
        const skelAudit = auditLoadedCharacterSkeleton(model);
        setSkeletonAudit(skelAudit);

        // Build and verify all 29 football biomechanics animations on the real GLB skeleton
        const footballClips = buildYouthFootballTestClips(model, 30);
        const builtEntries: PlaybackEntry[] = YOUTH_FOOTBALL_CLIP_META.map((meta) => {
          const clip = footballClips[meta.id];
          const report = verifyRetargetedAnimationClip(model!, clip, meta.label, 'football');
          return {
            key: meta.id,
            label: meta.label,
            source: 'football',
            loop: meta.loop,
            ballSync: meta.ballSync,
            clip,
            report,
          };
        });

        const builtDeform: ClipDeformationReport[] = YOUTH_FOOTBALL_CLIP_META.map((meta) =>
          auditClipDeformation(model!, footballClips[meta.id], meta.label),
        );
        setDeformationReports(builtDeform);

        const builtTransitions: ClipTransitionReport[] = TRANSITION_AUDIT_PAIRS.map(([fromId, toId, label]) =>
          auditClipTransition(model!, footballClips[fromId], fromId, footballClips[toId], toId, label),
        );
        setTransitionReports(builtTransitions);

        const mixer = new THREE.AnimationMixer(model);
        mixer.timeScale = speedRef.current;
        mixerRef.current = mixer;
        entriesRef.current = builtEntries;
        setClipReports(builtEntries.map((entry) => entry.report));

        // Start playing idle immediately
        const defaultEntry = builtEntries.find((entry) => entry.key === 'idle') ?? builtEntries[0];
        if (defaultEntry) {
          const action = mixer.clipAction(defaultEntry.clip);
          action.setLoop(THREE.LoopRepeat, Infinity);
          action.paused = !playingRef.current;
          action.play();
          activeActionRef.current = action;
          activeEntryRef.current = defaultEntry;
        }

        const targetBoneNames: string[] = [];
        model.traverse((obj) => {
          const skinned = obj as THREE.SkinnedMesh;
          if (skinned.isSkinnedMesh && skinned.skeleton) {
            skinned.skeleton.bones.forEach((bone) => targetBoneNames.push(bone.name));
          }
        });

        setStatus('Membandingkan rig & meretarget mocap sepak bola ke model anak…');
        const loadSource = (entry: { name: string; path: string }) =>
          new Promise<{ name: string; path: string; gltf: import('three/addons/loaders/GLTFLoader.js').GLTF }>((resolve, reject) => {
            loader.load(entry.path, (source) => resolve({ name: entry.name, path: entry.path, gltf: source }), undefined, reject);
          });

        Promise.allSettled([...LEGACY_RIGS, ...CURATED_MOCAP_SOURCES].map(loadSource)).then((results) => {
          const audits: CharacterRigMatch[] = [];
          const legacyRetargeted: PlaybackEntry[] = [];

          for (const result of results) {
            if (result.status !== 'fulfilled') continue;
            const sourceBoneNames: string[] = [];
            result.value.gltf.scene.traverse((obj) => {
              const skinned = obj as THREE.SkinnedMesh;
              if (skinned.isSkinnedMesh && skinned.skeleton) {
                skinned.skeleton.bones.forEach((bone) => sourceBoneNames.push(bone.name));
              } else if ((obj as THREE.Bone).isBone || canonicalHumanoidBone(obj.name)) {
                // Animation-only mocap GLBs may carry a skeleton without a skinned mesh.
                sourceBoneNames.push(obj.name);
              }
            });
            audits.push(
              auditAnimationRigCompatibility(
                result.value.name,
                sourceBoneNames,
                targetBoneNames,
                result.value.gltf.animations.length,
              ),
            );

            // Retarget real embedded clips from casual_character.glb using Idle_Neutral reference pose
            if (!disposed && model && result.value.name === 'Casual') {
              const refClip =
                result.value.gltf.animations.find((a) => a.name === 'CharacterArmature|Idle_Neutral') ??
                result.value.gltf.animations.find((a) => a.name === 'CharacterArmature|Idle') ??
                null;

              for (const alias of LEGACY_CLIP_ALIASES) {
                const srcClip = result.value.gltf.animations.find((a) => a.name === alias.sourceName);
                if (!srcClip) continue;
                const retargeted = retargetClipToTargetRig(result.value.gltf.scene, srcClip, model, {
                  referenceClip: refClip,
                  clipName: `retarget_${alias.sourceName}`,
                  sampleFps: 24,
                });
                const report = verifyRetargetedAnimationClip(model, retargeted.clip, alias.label, 'legacy');
                legacyRetargeted.push({
                  key: alias.sourceName,
                  label: alias.label,
                  source: 'legacy',
                  loop: alias.loop,
                  ballSync: alias.sourceName.includes('Kick') ? 'kick_contact' : 'none',
                  clip: retargeted.clip,
                  report,
                  retargetDiagnostics: retargeted,
                });
              }
            }

            const isCuratedMocap = CURATED_MOCAP_SOURCES.some((entry) => entry.path === result.value.path);
            if (!disposed && model && isCuratedMocap) {
              const referencePose =
                result.value.gltf.animations.find((a) => /^(restpose|tpose)$/i.test(a.name)) ?? null;
              for (const srcClip of result.value.gltf.animations) {
                if (/^(restpose|tpose)$/i.test(srcClip.name)) continue;
                try {
                  const retargeted = retargetClipToTargetRig(result.value.gltf.scene, srcClip, model, {
                    referenceClip: referencePose,
                    clipName: `mocap_${result.value.name.replace(/[^a-z0-9]+/gi, '_')}_${srcClip.name}`,
                    sampleFps: 24,
                  });
                  const label = `${result.value.name} · ${srcClip.name}`;
                  const report = verifyRetargetedAnimationClip(model, retargeted.clip, label, 'legacy');
                  const path = result.value.path.toLowerCase();
                  const ballSync =
                    path.includes('header') ? 'header_apex' :
                    path.includes('kick') || path.includes('penalty') ? 'kick_contact' :
                    path.includes('dribble') ? 'dribble_feet' : 'none';
                  legacyRetargeted.push({
                    key: `mocap:${result.value.path}:${srcClip.name}`,
                    label,
                    source: 'legacy',
                    loop: path.includes('dribble'),
                    ballSync,
                    clip: retargeted.clip,
                    report,
                  retargetDiagnostics: retargeted,
                  });
                } catch (error) {
                  console.warn(`Mocap retarget skipped: ${result.value.name} / ${srcClip.name}`, error);
                }
              }
            }

            disposeObjectResources(result.value.gltf.scene);
          }

          if (disposed) return;
          setAnimationAudit(audits);
          if (legacyRetargeted.length > 0) {
            entriesRef.current = [...builtEntries, ...legacyRetargeted];
            setClipReports(entriesRef.current.map((entry) => entry.report));
          }
          setStatus(
            `Preview & uji animasi siap · ${builtEntries.filter((e) => e.report.status === 'PASS').length}/${builtEntries.length} klip football PASS` +
              (legacyRetargeted.length > 0
                ? `, ${legacyRetargeted.filter((e) => e.report.status === 'PASS').length}/${legacyRetargeted.length} klip legacy retarget PASS`
                : ''),
          );
        });
      },
      undefined,
      (error) => {
        if (!disposed) {
          setStatus('Gagal memuat GLB: ' + (error instanceof Error ? error.message : 'periksa file /models/youth/'));
        }
      },
    );

    const onDown = (event: PointerEvent) => {
      dragPointer = event.pointerId;
      previousX = event.clientX;
      previousY = event.clientY;
      renderer.domElement.setPointerCapture(event.pointerId);
    };
    const onMove = (event: PointerEvent) => {
      if (dragPointer !== event.pointerId) return;
      yaw += (event.clientX - previousX) * 0.009;
      pitch = THREE.MathUtils.clamp(pitch + (event.clientY - previousY) * 0.006, -0.55, 0.55);
      previousX = event.clientX;
      previousY = event.clientY;
    };
    const onUp = (event: PointerEvent) => {
      if (dragPointer === event.pointerId) dragPointer = null;
    };
    renderer.domElement.addEventListener('pointerdown', onDown);
    renderer.domElement.addEventListener('pointermove', onMove);
    renderer.domElement.addEventListener('pointerup', onUp);
    renderer.domElement.addEventListener('pointercancel', onUp);

    let lastTime = performance.now();
    const animate = (now: number) => {
      frame = requestAnimationFrame(animate);
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;
      if (mixerRef.current && playingRef.current) {
        mixerRef.current.update(dt);
      }
      if (cameraCmdRef.current) {
        yaw = cameraCmdRef.current.yaw;
        pitch = cameraCmdRef.current.pitch;
        camera.position.set(0, cameraCmdRef.current.lookY + 0.06, cameraCmdRef.current.dist);
        camera.lookAt(0, cameraCmdRef.current.lookY, 0);
        cameraCmdRef.current = null;
      }
      if (model) {
        model.rotation.y = yaw;
        model.rotation.x = pitch;
        ballPivot.rotation.y = yaw;
        ballPivot.rotation.x = pitch;
      }

      const activeEntry = activeEntryRef.current;
      const activeAction = activeActionRef.current;
      const sc = modelScaleRef.current;
      const ballR = BALL_RADIUS_REF * sc;
      if (activeEntry && activeAction) {
        const dur = Math.max(0.05, activeEntry.clip.duration);
        const u = activeEntry.loop ? (((activeAction.time % dur) + dur) % dur) / dur : Math.min(1, activeAction.time / dur);
        if (playingRef.current && now - scrubUiTimerRef.current > 80) {
          scrubUiTimerRef.current = now;
          setScrubProgress(u);
        }
        if (showBallRef.current && activeEntry.ballSync !== 'none') {
          ballMesh.visible = true;
          if (activeEntry.ballSync === 'dribble_feet') {
            const phase = u * Math.PI * 2;
            ballMesh.position.set(Math.sin(phase) * 0.16 * sc, ballR, (0.34 + Math.abs(Math.sin(phase)) * 0.11) * sc);
            ballMesh.rotation.x = u * Math.PI * 4;
          } else if (activeEntry.ballSync === 'kick_contact') {
            const strikeU = activeEntry.key === 'tackle_slide' || activeEntry.key === 'tackle_standing' ? 0.42 : 0.45;
            if (u < strikeU) {
              ballMesh.position.set(0.06 * sc, ballR, 0.34 * sc);
              ballMesh.rotation.x = 0;
            } else {
              const p = (u - strikeU) / (1 - strikeU);
              const isSlide = activeEntry.key.startsWith('tackle_');
              ballMesh.position.set(
                (0.06 + (isSlide ? 0.25 * p : 0.04 * p)) * sc,
                ballR + (isSlide ? 0.04 * Math.sin(p * Math.PI) : 0.32 * p * (1 - 0.35 * p)) * sc,
                (0.34 + p * (isSlide ? 1.05 : 1.35)) * sc,
              );
              ballMesh.rotation.x = p * Math.PI * 5;
            }
          } else if (activeEntry.ballSync === 'chest_cushion') {
            const contactU = 0.46;
            const chestY = modelRawHeightRef.current * 0.68 * sc;
            if (u < contactU) {
              const p = u / contactU;
              ballMesh.position.set(0, chestY + (1 - p) * 0.32 * sc, (0.95 - p * 0.72) * sc);
            } else {
              const p = (u - contactU) / (1 - contactU);
              ballMesh.position.set(0, Math.max(ballR, chestY * (1 - p) + ballR * p), (0.23 + p * 0.32) * sc);
            }
            ballMesh.rotation.x = u * Math.PI * 2;
          } else if (activeEntry.ballSync === 'thigh_cushion') {
            const contactU = 0.5;
            const thighY = modelRawHeightRef.current * 0.48 * sc;
            if (u < contactU) {
              const p = u / contactU;
              ballMesh.position.set(0.11 * sc, thighY + (1 - p) * 0.28 * sc, (0.88 - p * 0.58) * sc);
            } else {
              const p = (u - contactU) / (1 - contactU);
              ballMesh.position.set(0.11 * sc, Math.max(ballR, thighY * (1 - p) + ballR * p), (0.3 + p * 0.24) * sc);
            }
            ballMesh.rotation.x = u * Math.PI * 2;
          } else if (activeEntry.ballSync === 'header_diving') {
            const contactU = 0.5;
            const diveHeadY = modelRawHeightRef.current * 0.45 * sc;
            if (u < contactU) {
              const p = u / contactU;
              ballMesh.position.set(0, diveHeadY + (1 - p) * 0.28 * sc, (1.3 - p * 0.5) * sc);
            } else {
              const p = (u - contactU) / (1 - contactU);
              ballMesh.position.set(0, Math.max(ballR, diveHeadY - p * 0.3 * sc), (0.8 + p * 1.15) * sc);
            }
            ballMesh.rotation.x = u * Math.PI * 4;
          } else if (activeEntry.ballSync === 'header_apex') {
            const contactU = 0.52;
            const headY = modelRawHeightRef.current * (activeEntry.key === 'header_downward' ? 1.02 : 0.9) * sc;
            if (u < contactU) {
              const p = u / contactU;
              ballMesh.position.set(0, headY + (1 - p) * 0.52 * sc, (1.05 - p * 0.77) * sc);
            } else {
              const p = (u - contactU) / (1 - contactU);
              const downward = activeEntry.key === 'header_downward';
              ballMesh.position.set(
                0,
                downward ? Math.max(ballR, headY * (1 - p * 0.65)) : headY + 0.18 * Math.sin(p * Math.PI) * sc,
                (0.28 + p * 1.15) * sc,
              );
            }
            ballMesh.rotation.x = u * Math.PI * 3;
          } else if (activeEntry.ballSync === 'gk_hands') {
            ballMesh.position.set(Math.sin(u * Math.PI * 2) * 0.08 * sc, modelRawHeightRef.current * 0.56 * sc, 0.3 * sc);
            ballMesh.rotation.y = u * Math.PI;
          } else if (activeEntry.ballSync === 'gk_dive_reach') {
            const p = Math.min(1, u / 0.52);
            const ease = 1 - (1 - p) * (1 - p);
            ballMesh.position.set((0.18 + ease * 0.58) * sc, (0.68 - ease * 0.18) * sc, (0.22 + ease * 0.1) * sc);
            ballMesh.rotation.z = -u * Math.PI * 2;
          }
        } else {
          ballMesh.visible = false;
        }
      } else {
        ballMesh.visible = false;
      }

      renderer.render(scene, camera);
    };
    frame = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onDown);
      renderer.domElement.removeEventListener('pointermove', onMove);
      renderer.domElement.removeEventListener('pointerup', onUp);
      renderer.domElement.removeEventListener('pointercancel', onUp);
      if (mixerRef.current && model) {
        mixerRef.current.stopAllAction();
        mixerRef.current.uncacheRoot(model);
      }
      if (skeletonHelperRef.current) {
        skeletonHelperRef.current.dispose();
        scene.remove(skeletonHelperRef.current);
      }
      disposeObjectResources(scene);
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [selected]);

  const footballReports = clipReports.filter((r) => r.source === 'football');
  const legacyReports = clipReports.filter((r) => r.source === 'legacy');
  const filteredFootballMeta =
    categoryFilter === 'all'
      ? YOUTH_FOOTBALL_CLIP_META
      : YOUTH_FOOTBALL_CLIP_META.filter((m) => m.category === categoryFilter);
  const visibleReports =
    clipMode === 'football'
      ? footballReports.filter((r) =>
          filteredFootballMeta.some((m) => `tarkam_youth_${m.id}` === r.clipName),
        )
      : legacyReports;
  // Keep real imported mocap entries distinct from the six old legacy demonstration clips.
  const mocapEntries = entriesRef.current.filter((entry) => entry.key.startsWith('mocap:'));
  const activeCandidate = CANDIDATES[selected];
  const activePlaybackEntry =
    entriesRef.current.find((entry) => entry.key === activeClipKey && entry.source === clipMode) ?? null;

  const numericPassCount = footballReports.filter((r) => r.finiteValues && r.quaternionsNormalized && r.maxBoneLengthDrift < 0.002 && r.maxScaleDrift < 0.001).length;
  const deformPassCount = deformationReports.filter((d) => d.status === 'PASS').length;
  const worstDeform = deformationReports.reduce<ClipDeformationReport | null>((acc, d) => (!acc || d.minRatio < acc.minRatio ? d : acc), null);
  const maxPenCm = footballReports.reduce((acc, r) => Math.max(acc, r.maxGroundPenetration * 100), 0);
  const ballSyncClipCount = YOUTH_FOOTBALL_CLIP_META.filter((m) => m.ballSync !== 'none').length;
  const transPassCount = transitionReports.filter((t) => t.status === 'PASS').length;
  const transWarnCount = transitionReports.filter((t) => t.status === 'WARN').length;
  const transFailCount = transitionReports.filter((t) => t.status === 'FAIL').length;
  const activeFrameCount = Math.max(1, Math.round(clipDurationSec * 30));
  const activeFrameIdx = Math.round(scrubProgress * activeFrameCount);

  const handleSelectMode = (nextMode: ClipSourceMode) => {
    setClipMode(nextMode);
    if (nextMode === 'football') {
      setActiveClipKey('idle');
    } else {
      // Entering the mocap mode must play a real curated mocap clip, not the old legacy idle.
      const firstMocap = entriesRef.current.find((entry) => entry.key.startsWith('mocap:'));
      if (firstMocap) setActiveClipKey(firstMocap.key);
      else if (LEGACY_CLIP_ALIASES[0]) setActiveClipKey(LEGACY_CLIP_ALIASES[0].sourceName);
    }
  };

  return (
    <main className="mx-auto max-w-[1100px] space-y-4 px-4 py-6 text-[#F3EFE8] sm:px-6">
      <header className="space-y-2">
        <p className="text-xs font-mono text-[#F2C14E]">QA KARAKTER · MOCAP KURASI</p>
        <h1 className="text-2xl font-bold">Audit Rig & Retarget Animasi 3D</h1>
        <p className="max-w-3xl text-sm leading-relaxed text-[#BDB5AB]">
          Ruang inspeksi model GLB asli dengan pemetaan tulang world-space delta quaternion. Geser area 3D untuk memutar
          sudut kamera, lalu uji seluruh klip sepak bola dan hasil retarget legacy tanpa mengubah aset sumber.
        </p>
      </header>

      <div className="flex flex-wrap gap-2">
        {CANDIDATES.map((candidate, index) => (
          <button
            key={candidate.path}
            type="button"
            onClick={() => {
              setSelected(index);
              setClipMode('football');
              setActiveClipKey('idle');
            }}
            className={`rounded-md border px-3 py-2 text-left text-sm ${
              selected === index
                ? 'border-[#F2C14E] bg-[#3a3020] text-white'
                : 'border-[#49423a] bg-[#1a1715] text-[#CFC8BE]'
            }`}
          >
            <span className="block font-semibold">{candidate.name}</span>
            <span className="block text-[11px] opacity-75">{candidate.kind}</span>
          </button>
        ))}
      </div>

      {activeCandidate.isAdultReference && (
        <div className="rounded-md border border-[#7A5B2A] bg-[#2B2114] px-3 py-2 text-xs text-[#F2D59B]">
          <strong>Referensi Dewasa · Bukan Roster:</strong> Sports Male 02 dipertahankan hanya untuk perbandingan rig
          & proporsi dewasa (Bip01), tidak dimasukkan ke skuad pemain anak.
        </div>
      )}

      <section className="overflow-hidden rounded-xl border border-[#49423a] bg-[#b7c1bd]">
        <div ref={hostRef} className="h-[min(60vh,520px)] min-h-[340px] w-full touch-pan-y" />
      </section>

      {/* Interactive animation controls */}
      <section className="space-y-3 rounded-lg border border-[#39332d] bg-[#191614] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => handleSelectMode('football')}
              className={`rounded px-2.5 py-1 text-xs font-medium ${
                clipMode === 'football' ? 'bg-[#F2C14E] text-[#1a1715]' : 'bg-[#2a2520] text-[#CFC8BE]'
              }`}
            >
              Football Retarget ({footballReports.length}/{YOUTH_FOOTBALL_CLIP_META.length})
            </button>
            <button
              type="button"
              onClick={() => handleSelectMode('legacy')}
              className={`rounded px-2.5 py-1 text-xs font-medium ${
                clipMode === 'legacy' ? 'bg-[#F2C14E] text-[#1a1715]' : 'bg-[#2a2520] text-[#CFC8BE]'
              }`}
            >
              Mocap + Legacy Retarget ({legacyReports.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPlaying((v) => !v)}
              className="rounded border border-[#49423a] bg-[#241f1b] px-2.5 py-1 text-xs text-[#F3EFE8]"
            >
              {playing ? 'Jeda' : 'Putar'}
            </button>
            <button
              type="button"
              onClick={() => {
                setReplayTick((t) => t + 1);
                setPlaying(true);
              }}
              className="rounded border border-[#49423a] bg-[#241f1b] px-2.5 py-1 text-xs text-[#F3EFE8]"
              title="Mulai ulang klip dari frame 0 (berguna untuk Jatuh & Bangkit)"
            >
              Putar Ulang
            </button>
            <button
              type="button"
              onClick={() => stepFrame(-1)}
              className="rounded border border-[#49423a] bg-[#241f1b] px-2 py-1 text-xs font-mono text-[#F3EFE8]"
              title="Mundur 1 frame (30 fps)"
            >
              -1f
            </button>
            <button
              type="button"
              onClick={() => stepFrame(1)}
              className="rounded border border-[#49423a] bg-[#241f1b] px-2 py-1 text-xs font-mono text-[#F3EFE8]"
              title="Maju 1 frame (30 fps)"
            >
              +1f
            </button>
            <button
              type="button"
              onClick={() => setPlaybackRate((r) => (r === 1 ? 0.5 : r === 0.5 ? 0.25 : 1))}
              className="rounded border border-[#49423a] bg-[#241f1b] px-2.5 py-1 text-xs font-mono text-[#F3EFE8]"
              title="Kecepatan putar (1x → 0.5x → 0.25x)"
            >
              {playbackRate}x
            </button>
            <button
              type="button"
              onClick={() => setShowBall((v) => !v)}
              className={`rounded border px-2.5 py-1 text-xs ${
                showBall
                  ? 'border-[#7CE08A] bg-[#1c2d1f] text-[#7CE08A]'
                  : 'border-[#49423a] bg-[#241f1b] text-[#CFC8BE]'
              }`}
              title="Bola preview skala BALL_RADIUS = 0.165 m"
            >
              {showBall ? 'Bola 0.165: ON' : 'Bola 0.165: OFF'}
            </button>
            <button
              type="button"
              onClick={() => setShowSkeleton((v) => !v)}
              className={`rounded border px-2.5 py-1 text-xs ${
                showSkeleton
                  ? 'border-[#F2C14E] bg-[#3a3020] text-[#F2C14E]'
                  : 'border-[#49423a] bg-[#241f1b] text-[#CFC8BE]'
              }`}
            >
              {showSkeleton ? 'Tulang: ON' : 'Tulang: OFF'}
            </button>
          </div>
        </div>

        {/* Camera angle presets & frame scrubber */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#2d2722] pt-2">
          <div className="flex flex-wrap items-center gap-1">
            <span className="mr-1 text-[10px] text-[#A89F94]">Kamera:</span>
            {CAMERA_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyCameraPreset(preset.id)}
                className={`rounded px-2 py-0.5 text-[11px] ${
                  cameraPreset === preset.id
                    ? 'bg-[#3a3020] text-[#F2C14E] border border-[#F2C14E]/60'
                    : 'bg-[#211d19] text-[#A89F94] border border-[#352f29]'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
          <div className="flex flex-1 min-w-[200px] max-w-[360px] items-center gap-2">
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={scrubProgress}
              onChange={(e) => seekNormalized(Number(e.target.value))}
              className="flex-1 accent-[#F2C14E]"
              aria-label="Scrub frame animasi"
            />
            <span className="font-mono text-[10px] text-[#BDB5AB] whitespace-nowrap">
              f{activeFrameIdx}/{activeFrameCount} · {(scrubProgress * clipDurationSec).toFixed(2)}s
            </span>
          </div>
        </div>

        {clipMode === 'football' && (
          <div className="flex flex-wrap gap-1 border-t border-[#2d2722] pt-2">
            {CATEGORY_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategoryFilter(tab.id)}
                className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                  categoryFilter === tab.id
                    ? 'bg-[#3a3020] text-[#F2C14E] border border-[#F2C14E]/60'
                    : 'bg-[#211d19] text-[#A89F94] border border-[#352f29]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-wrap gap-1.5">
          {clipMode === 'football'
            ? filteredFootballMeta.map((meta) => {
                const rep = footballReports.find((r) => r.clipName === `tarkam_youth_${meta.id}`);
                const active = activeClipKey === meta.id;
                return (
                  <button
                    key={meta.id}
                    type="button"
                    title={meta.description}
                    onClick={() => {
                      setActiveClipKey(meta.id);
                      setPlaying(true);
                    }}
                    className={`rounded-md border px-2.5 py-1.5 text-xs ${
                      active
                        ? 'border-[#F2C14E] bg-[#3a3020] text-white'
                        : 'border-[#403932] bg-[#211d19] text-[#CFC8BE]'
                    }`}
                  >
                    <span>{meta.label}</span>
                    {rep && (
                      <span
                        className={`ml-1.5 font-mono text-[10px] ${
                          rep.status === 'PASS'
                            ? 'text-[#7CE08A]'
                            : rep.status === 'WARN'
                              ? 'text-[#F2C14E]'
                              : 'text-[#F27979]'
                        }`}
                      >
                        {rep.status}
                      </span>
                    )}
                  </button>
                );
              })
            : LEGACY_CLIP_ALIASES.map((alias) => {
                const rep = legacyReports.find((r) => r.clipName === `retarget_${alias.sourceName}`);
                const active = activeClipKey === alias.sourceName;
                return (
                  <button
                    key={alias.sourceName}
                    type="button"
                    disabled={!rep}
                    onClick={() => {
                      setActiveClipKey(alias.sourceName);
                      setPlaying(true);
                    }}
                    className={`rounded-md border px-2.5 py-1.5 text-xs disabled:opacity-40 ${
                      active
                        ? 'border-[#F2C14E] bg-[#3a3020] text-white'
                        : 'border-[#403932] bg-[#211d19] text-[#CFC8BE]'
                    }`}
                  >
                    <span>{alias.label}</span>
                    {rep && (
                      <span
                        className={`ml-1.5 font-mono text-[10px] ${
                          rep.status === 'PASS'
                            ? 'text-[#7CE08A]'
                            : rep.status === 'WARN'
                              ? 'text-[#F2C14E]'
                              : 'text-[#F27979]'
                        }`}
                      >
                        {rep.status}
                      </span>
                    )}
                  </button>
                );
              })}
          {clipMode === 'legacy' && mocapEntries.length > 0 && (
            <div className="w-full border-t border-[#2d2722] pt-2">
              <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-[#F2C14E]">
                Sumber Mocap Asli · {mocapEntries.length} klip
              </p>
              <div className="flex flex-wrap gap-1.5">
                {mocapEntries.map((entry) => (
                  <button
                    key={entry.key}
                    type="button"
                    onClick={() => {
                      setActiveClipKey(entry.key);
                      setPlaying(true);
                    }}
                    className={`rounded-md border px-2.5 py-1.5 text-xs ${
                      activeClipKey === entry.key
                        ? 'border-[#F2C14E] bg-[#3a3020] text-white'
                        : 'border-[#403932] bg-[#211d19] text-[#CFC8BE]'
                    }`}
                    title={entry.label}
                  >
                    <span>{entry.label}</span>
                    <span className={`ml-1.5 font-mono text-[10px] ${
                      entry.report.status === 'PASS'
                        ? 'text-[#7CE08A]'
                        : entry.report.status === 'WARN'
                          ? 'text-[#F2C14E]'
                          : 'text-[#F27979]'
                    }`}>{entry.report.status}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <p className="text-xs text-[#BDB5AB]" aria-live="polite">
          {status}
        </p>
        {activePlaybackEntry?.retargetDiagnostics && (
          <div className="grid gap-2 border-t border-[#2d2722] pt-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded border border-[#39332d] bg-[#211d19] p-2">
              <span className="block text-[10px] text-[#A89F94]">Track sumber</span>
              <strong className="font-mono text-sm">{activePlaybackEntry.retargetDiagnostics.sourceTrackCount}</strong>
            </div>
            <div className="rounded border border-[#39332d] bg-[#211d19] p-2">
              <span className="block text-[10px] text-[#A89F94]">Tulang bergerak</span>
              <strong className="font-mono text-sm">{activePlaybackEntry.retargetDiagnostics.animatedBones.length}</strong>
            </div>
            <div className="rounded border border-[#39332d] bg-[#211d19] p-2">
              <span className="block text-[10px] text-[#A89F94]">Rotasi maksimum</span>
              <strong className="font-mono text-sm">{activePlaybackEntry.retargetDiagnostics.maxRotationRad.toFixed(2)} rad</strong>
            </div>
            <div className="rounded border border-[#39332d] bg-[#211d19] p-2">
              <span className="block text-[10px] text-[#A89F94]">Perjalanan root</span>
              <strong className="font-mono text-sm">{activePlaybackEntry.retargetDiagnostics.rootTravel.toFixed(3)} unit</strong>
            </div>
            <div className="sm:col-span-2 lg:col-span-4 rounded border border-[#39332d] bg-[#211d19] p-2">
              <span className="block text-[10px] text-[#A89F94]">Bagian tubuh yang terdeteksi bergerak</span>
              <strong>{activePlaybackEntry.retargetDiagnostics.bodyRegionCoverage.length
                ? activePlaybackEntry.retargetDiagnostics.bodyRegionCoverage.join(' · ')
                : 'Tidak ada gerakan rotasi terdeteksi'}</strong>
              <span className="mt-1 block text-[10px] text-[#A89F94]">
                Root motion: {activePlaybackEntry.retargetDiagnostics.rootMotionTransferred
                  ? `aktif · ${activePlaybackEntry.retargetDiagnostics.rootMotionNodeName ?? 'root'}`
                  : 'tidak ada track root terpisah'}
              </span>
            </div>
          </div>
        )}
      </section>

      {details && (
        <section className="grid gap-3 rounded-lg border border-[#39332d] bg-[#191614] p-4 sm:grid-cols-3">
          <div>
            <p className="text-[11px] text-[#A89F94]">Tinggi sumber (unit GLB)</p>
            <p className="font-mono text-lg">{details.height.toFixed(3)}</p>
          </div>
          <div>
            <p className="text-[11px] text-[#A89F94]">Jumlah mesh</p>
            <p className="font-mono text-lg">{details.meshes}</p>
          </div>
          <div>
            <p className="text-[11px] text-[#A89F94]">Material sumber</p>
            <p className="text-sm">{details.materials.join(', ')}</p>
          </div>
        </section>
      )}

      {skeletonAudit && (
        <section className="space-y-3 rounded-lg border border-[#39332d] bg-[#191614] p-4">
          <div>
            <h2 className="font-semibold">Audit Skeleton, Skinning & IBM (GLB Asli)</h2>
            <p className="text-xs text-[#A89F94]">
              Diukur langsung dari buffer <code>SkinnedMesh</code> dan <code>boneInverses</code> yang dimuat browser.
            </p>
          </div>
          <div className="grid gap-2 text-xs sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded border border-[#2f2924] bg-[#211d19] p-2.5">
              <span className="block text-[10px] text-[#A89F94]">Root & Jumlah Tulang</span>
              <span className="font-mono text-sm">{skeletonAudit.boneCount} tulang · {skeletonAudit.skeletonRootName}</span>
            </div>
            <div className="rounded border border-[#2f2924] bg-[#211d19] p-2.5">
              <span className="block text-[10px] text-[#A89F94]">Inverse Bind Matrices</span>
              <span className="font-mono text-sm">
                {skeletonAudit.finiteIbms}/{skeletonAudit.boneCount} finite · det {skeletonAudit.minIbmDet.toFixed(3)}
              </span>
            </div>
            <div className="rounded border border-[#2f2924] bg-[#211d19] p-2.5">
              <span className="block text-[10px] text-[#A89F94]">Skin Weight & Segitiga</span>
              <span className="font-mono text-sm">
                {skeletonAudit.weightedJoints}/{skeletonAudit.boneCount} aktif · {skeletonAudit.triangleCount.toLocaleString('id-ID')} tri
              </span>
            </div>
            <div className="rounded border border-[#2f2924] bg-[#211d19] p-2.5">
              <span className="block text-[10px] text-[#A89F94]">Jari / Wajah / Ujung Kaki</span>
              <span className="font-mono text-sm">
                {skeletonAudit.fingerBoneCount} jari · {skeletonAudit.weightedFacialBones}/{skeletonAudit.facialBoneCount} wajah · toe {skeletonAudit.toeStatus}
              </span>
            </div>
          </div>
        </section>
      )}

      {footballReports.length > 0 && (
        <section className="space-y-3 rounded-lg border border-[#39332d] bg-[#191614] p-4">
          <div>
            <h2 className="font-semibold">Audit 6 Lapisan Kualitas Animasi (Terpisah)</h2>
            <p className="text-xs text-[#A89F94]">
              Tes numerik &amp; deformasi tidak pernah otomatis meluluskan pemeriksaan visual. Cek setiap klip dari sudut depan, samping, belakang, 3/4, dan Zoom Bahu.
            </p>
          </div>
          <div className="grid gap-2 text-xs sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded border border-[#2f2924] bg-[#211d19] p-2.5">
              <span className="block text-[10px] text-[#A89F94]">1. Skeleton Validation</span>
              <span className="font-mono text-sm text-[#7CE08A]">
                {numericPassCount}/{footballReports.length} klip stabil
              </span>
              <span className="block text-[10px] text-[#BDB5AB]">Panjang &amp; skala tulang 0 drift · finite · quaternion unit</span>
            </div>
            <div className="rounded border border-[#2f2924] bg-[#211d19] p-2.5">
              <span className="block text-[10px] text-[#A89F94]">2. Mesh Deformation Validation</span>
              <span className={`font-mono text-sm ${deformPassCount === deformationReports.length ? 'text-[#7CE08A]' : 'text-[#F2C14E]'}`}>
                {deformPassCount}/{deformationReports.length} PASS
                {worstDeform ? ` · min ${(worstDeform.minRatio * 100).toFixed(1)}%` : ''}
              </span>
              <span className="block text-[10px] text-[#BDB5AB]">
                {worstDeform ? `Terendah: ${worstDeform.label} (${worstDeform.worstBone})` : 'Mengukur rasio ketebalan lengan/paha asli'}
              </span>
            </div>
            <div className="rounded border border-[#2f2924] bg-[#211d19] p-2.5">
              <span className="block text-[10px] text-[#A89F94]">3. Ground Contact Validation</span>
              <span className={`font-mono text-sm ${maxPenCm <= 0.8 ? 'text-[#7CE08A]' : 'text-[#F2C14E]'}`}>
                Maks tembus {maxPenCm.toFixed(2)} cm
              </span>
              <span className="block text-[10px] text-[#BDB5AB]">Diukur terhadap bidang lantai visual y = 0</span>
            </div>
            <div className="rounded border border-[#2f2924] bg-[#211d19] p-2.5">
              <span className="block text-[10px] text-[#A89F94]">4. Ball Synchronization Validation</span>
              <span className="font-mono text-sm text-[#7CE08A]">
                {ballSyncClipCount} klip · r = {WORLD_SCALE_AUDIT.ballRadiusPreserved} m
              </span>
              <span className="block text-[10px] text-[#BDB5AB]">Kontrol dada/paha terpisah dari sundulan dahi ({showBall ? 'ON' : 'OFF'})</span>
            </div>
            <div className="rounded border border-[#2f2924] bg-[#211d19] p-2.5">
              <span className="block text-[10px] text-[#A89F94]">5. Transition Validation</span>
              <span className={`font-mono text-sm ${transFailCount > 0 ? 'text-[#F27979]' : transWarnCount > 0 ? 'text-[#F2C14E]' : 'text-[#7CE08A]'}`}>
                {transPassCount}/{transitionReports.length} PASS{transWarnCount > 0 ? ` · ${transWarnCount} WARN` : ''}{transFailCount > 0 ? ` · ${transFailCount} FAIL` : ''}
              </span>
              <span className="block text-[10px] text-[#BDB5AB]">Tengkurap &amp; terlentang fall→getup + crossfade</span>
            </div>
            <div className="rounded border border-[#7A5B2A] bg-[#2B2114] p-2.5">
              <span className="block text-[10px] text-[#F2C14E]">6. Visual Inspection</span>
              <span className="font-mono text-sm text-[#F2D59B]">BELUM DIVERIFIKASI VISUAL</span>
              <span className="block text-[10px] text-[#E6CE9E]">Gunakan 0.25x, -1f/+1f, dan Zoom Bahu untuk cek langsung</span>
            </div>
          </div>

          <div className="rounded border border-[#352f29] bg-[#211d19] p-3 text-xs text-[#CFC8BE]">
            <p className="font-semibold text-[#F3EFE8]">
              Audit Skala Dunia &amp; BALL_RADIUS = {WORLD_SCALE_AUDIT.ballRadiusPreserved} m (Dipertahankan)
            </p>
            <p className="mt-1 leading-relaxed text-[#BDB5AB]">
              Lapangan {WORLD_SCALE_AUDIT.pitchLengthWorld}×{WORLD_SCALE_AUDIT.pitchWidthWorld} m · Gawang {WORLD_SCALE_AUDIT.goalHeightWorld} m (FIFA {WORLD_SCALE_AUDIT.fifaGoalHeightM} m) · Pemain live {WORLD_SCALE_AUDIT.livePlayerHeightWorld} m · Youth GLB {WORLD_SCALE_AUDIT.youthChild01RawHeight}/{WORLD_SCALE_AUDIT.youthChild02RawHeight} m · Dewasa ref {WORLD_SCALE_AUDIT.adultRefSportsMale02RawHeight} m (rasio {WORLD_SCALE_AUDIT.youthToAdultBoneScaleRatio}×).
              Diameter bola live {(WORLD_SCALE_AUDIT.ballDiameterWorld * 100).toFixed(0)} cm = <strong>{(WORLD_SCALE_AUDIT.ballToLivePlayerRatio * 100).toFixed(1)}%</strong> tinggi pemain live vs bola FIFA Size 5 (22 cm) = <strong>{(WORLD_SCALE_AUDIT.fifa5ToYouthChildRatio * 100).toFixed(1)}%</strong> tinggi anak 1,43 m (<strong>{(WORLD_SCALE_AUDIT.fifa5ToAdultRatio * 100).toFixed(1)}%</strong> dewasa). {WORLD_SCALE_AUDIT.recommendation}
            </p>
          </div>
        </section>
      )}

      {visibleReports.length > 0 && (
        <section className="space-y-3 rounded-lg border border-[#39332d] bg-[#191614] p-4">
          <div>
            <h2 className="font-semibold">
              Hasil Uji Runtime Animasi ({clipMode === 'football' ? `${visibleReports.length}/${footballReports.length} Klip Football` : 'Retarget Legacy'})
            </h2>
            <p className="text-xs text-[#A89F94]">
              Mengukur titik terendah mesh terdeformasi (<code>SkinnedMesh</code> + IBM glTF) terhadap permukaan lantai y=0,
              batas sendi dasar (lutut menyilang / tangan ke kepala), kestabilan panjang/skala tulang, dan sendi bergerak.
              Pemeriksaan angka tidak menggantikan pengecekan visual langsung di viewport 3D.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead className="text-[#A89F94]">
                <tr>
                  <th className="py-2">Klip</th>
                  <th>Status</th>
                  <th>Durasi</th>
                  <th>Tembus tanah</th>
                  <th>Float/Lompat</th>
                  <th>Batas sendi</th>
                  <th>Basis ukur</th>
                  <th>Drift panjang</th>
                  <th>Catatan</th>
                </tr>
              </thead>
              <tbody>
                {visibleReports.map((rep) => (
                  <tr key={rep.clipName} className="border-t border-[#39332d]">
                    <td className="py-2 font-semibold">{rep.label}</td>
                    <td
                      className={`font-mono font-semibold ${
                        rep.status === 'PASS'
                          ? 'text-[#7CE08A]'
                          : rep.status === 'WARN'
                            ? 'text-[#F2C14E]'
                            : 'text-[#F27979]'
                      }`}
                    >
                      {rep.status}
                    </td>
                    <td className="font-mono">{rep.duration.toFixed(2)}s</td>
                    <td
                      className={`font-mono ${
                        rep.maxGroundPenetration > 0.015
                          ? 'text-[#F27979]'
                          : rep.maxGroundPenetration > 0.005
                            ? 'text-[#F2C14E]'
                            : 'text-[#7CE08A]'
                      }`}
                    >
                      {(rep.maxGroundPenetration * 100).toFixed(2)} cm
                    </td>
                    <td className="font-mono">{(rep.maxFloatGap * 100).toFixed(2)} cm</td>
                    <td
                      className={`text-[11px] ${
                        rep.jointLimitIssues.length > 0 ? 'text-[#F27979]' : 'text-[#7CE08A]'
                      }`}
                    >
                      {rep.jointLimitIssues.length > 0 ? rep.jointLimitIssues.join(', ') : 'Aman'}
                    </td>
                    <td className="font-mono text-[11px] text-[#CFC8BE]">
                      {rep.usedMeshBounds ? 'mesh' : 'tulang'}
                    </td>
                    <td className="font-mono">{(rep.maxBoneLengthDrift * 100).toFixed(2)} cm</td>
                    <td className="max-w-[180px] text-[#CFC8BE]">{rep.notes.join('; ') || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {transitionReports.length > 0 && (
        <section className="space-y-3 rounded-lg border border-[#39332d] bg-[#191614] p-4">
          <div>
            <h2 className="font-semibold">Audit Transisi Animasi ({transitionReports.length} Pasangan Kunci)</h2>
            <p className="text-xs text-[#A89F94]">
              Membandingkan pose akhir klip asal dan pose awal klip tujuan pada skeleton model GLB asli.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-xs">
              <thead className="text-[#A89F94]">
                <tr>
                  <th className="py-2">Transisi</th>
                  <th>Status</th>
                  <th>Δ Pinggul</th>
                  <th>Δ Kepala</th>
                  <th>Δ Sudut Maks</th>
                  <th>Catatan</th>
                </tr>
              </thead>
              <tbody>
                {transitionReports.map((tr) => (
                  <tr key={`${tr.fromId}-${tr.toId}`} className="border-t border-[#39332d]">
                    <td className="py-2 font-semibold">{tr.label}</td>
                    <td
                      className={`font-mono font-semibold ${
                        tr.status === 'PASS'
                          ? 'text-[#7CE08A]'
                          : tr.status === 'WARN'
                            ? 'text-[#F2C14E]'
                            : 'text-[#F27979]'
                      }`}
                    >
                      {tr.status}
                    </td>
                    <td className="font-mono">{(tr.hipDeltaY * 100).toFixed(1)} cm</td>
                    <td className="font-mono">{(tr.headDeltaY * 100).toFixed(1)} cm</td>
                    <td className="font-mono">{tr.maxJointJumpRad.toFixed(2)} rad</td>
                    <td className="text-[#CFC8BE]">{tr.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="space-y-3 rounded-lg border border-[#39332d] bg-[#191614] p-4">
        <div>
          <h2 className="font-semibold">Perbandingan Sebelum vs Sesudah Perbaikan (Gameplay &amp; Youth GLB)</h2>
          <p className="text-xs text-[#A89F94]">
            Hasil penyempurnaan gerak kedua tim &amp; kedua kiper di arena utama serta audit 15 klip pada vertex terdeformasi <code>Male_Child_01.glb</code> &amp; <code>Male_Child_02.glb</code>.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-xs">
            <thead className="text-[#A89F94]">
              <tr>
                <th className="py-2">Area</th>
                <th>Sebelum</th>
                <th>Sesudah</th>
              </tr>
            </thead>
            <tbody className="text-[#CFC8BE]">
              <tr className="border-t border-[#39332d]">
                <td className="py-2 font-semibold text-[#F3EFE8]">Gerak Mundur &amp; Belok (Live)</td>
                <td>Klip <code>runBack</code> belum pernah dipanggil (risiko moonwalk), tanpa banking tikungan.</td>
                <td>Engine <code>footballMotionEngine.ts</code> mengaktifkan <code>runBack</code> saat mundur, membedakan walk/jog/run/sprint/strafe &amp; banking torso saat berbelok.</td>
              </tr>
              <tr className="border-t border-[#39332d]">
                <td className="py-2 font-semibold text-[#F3EFE8]">Dribble &amp; Tendangan (Live)</td>
                <td>Goyangan bola pakai <code>breezeTime</code> acak tidak terikat langkah; tendangan tidak memilih kaki sisi bola.</td>
                <td>Dribble tersinkron fase langkah kaki kiri/kanan (<code>BALL_RADIUS = 0.165</code>); tendangan memilih <code>kickR</code>/<code>kickL</code> &amp; follow-through; first-touch dada/paha/kepala/kaki aktif.</td>
              </tr>
              <tr className="border-t border-[#39332d]">
                <td className="py-2 font-semibold text-[#F3EFE8]">Sliding, Jatuh &amp; Kiper (Live)</td>
                <td>Sliding memaksa <code>run</code> slow-mo; selesai jatuh langsung snap rotasi; distribusi kiper selalu tendang jauh.</td>
                <td>Sliding memutar klip <code>slide</code> jika tersedia; bangun crossfade halus; kiper memilih <code>LEMPAR</code> (roll/throw dekat) atau <code>TENDANG</code> (punt jauh); sundulan lompat punya fase arch→snap→absorb.</td>
              </tr>
              <tr className="border-t border-[#39332d]">
                <td className="py-2 font-semibold text-[#F3EFE8]">Kontak lantai &amp; 15 Klip Youth</td>
                <td>9 klip dasar dengan risiko tembus lantai; belum ada klip backpedal, turn_cut, header, tackle_slide, gk_ready, gk_dive.</td>
                <td>15 klip dalam 5 kategori, solver vertex <code>SkinnedMesh</code> + IBM terhadap lantai y=0, audit 9 transisi kunci &amp; preview bola skala 0.165 m.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {animationAudit.length > 0 && (
        <section className="space-y-3 rounded-lg border border-[#39332d] bg-[#191614] p-4">
          <div>
            <h2 className="font-semibold">Audit kecocokan rig dengan karakter lama</h2>
            <p className="text-xs text-[#A89F94]">
              Perbandingan nama tulang kanonik antara model lama dan model terpilih. Tulang jari kaki (Toe0) belum ada padanannya di model lama.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-xs">
              <thead className="text-[#A89F94]">
                <tr>
                  <th className="py-2">Model lama</th>
                  <th>Tulang cocok</th>
                  <th>Tulang sumber</th>
                  <th>Klip animasi</th>
                  <th>Tulang target belum cocok</th>
                </tr>
              </thead>
              <tbody>
                {animationAudit.map((audit) => (
                  <tr key={audit.sourceName} className="border-t border-[#39332d]">
                    <td className="py-2 font-semibold">{audit.sourceName}</td>
                    <td className="font-mono">
                      {audit.matchedBones}/{audit.targetBones}
                    </td>
                    <td className="font-mono">{audit.sourceBones}</td>
                    <td className="font-mono">{audit.sourceAnimations}</td>
                    <td className="max-w-[240px] text-[#CFC8BE]">{audit.unmatchedTarget.slice(0, 8).join(', ') || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <p className="text-xs text-[#A89F94]">
        Catatan sisa isu: tulang jari kaki pada ketiga GLB masih <strong>base-only</strong> (tidak ada tulang <em>toe end</em>).
        Model anak belum diaktifkan ke skuad pertandingan langsung sebelum pemeriksaan visual animasi, skinning bahu/lutut,
        genggaman kiper, dan stabilitas FPS selesai disetujui.
      </p>
    </main>
  );
}

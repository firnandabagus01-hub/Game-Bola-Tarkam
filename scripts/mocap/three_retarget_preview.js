import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const MODEL_URL = '/models/beach_character.glb';
const MAP_URL = '/assets/mocap_pack05_eval/pack05_bone_map_hierarchy_candidate.json';
const FBX_BASE = '/assets/mocap_pack05_eval/';
const FBX_FILES = [
  '01_Dribble_01_ue5.fbx',
  '02_Dribble_02_ue5.fbx',
  '08_Side_Foot_Kick_ue5.fbx',
  '09_Power_Kick_ue5.fbx',
  '15_Goalkeeper_Save_01_ue5.fbx',
  '18_Defending_01_ue5.fbx',
  '19_Defending_02_ue5.fbx',
];

const status = document.querySelector('#status');
const grid = document.querySelector('#grid');
const report = { model: MODEL_URL, clips: [], errors: [] };
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(420, 600);
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x202a34);
const camera = new THREE.PerspectiveCamera(36, 420 / 600, 0.05, 50);
camera.position.set(2.35, 1.55, 3.25);
camera.lookAt(0, 0.94, 0);
scene.add(new THREE.HemisphereLight(0xc9d8eb, 0x343a2f, 1.8));
const keyLight = new THREE.DirectionalLight(0xffffff, 2.5);
keyLight.position.set(3, 6, 4);
scene.add(keyLight);
const fillLight = new THREE.DirectionalLight(0x9db8dc, 0.7);
fillLight.position.set(-4, 2, -3);
scene.add(fillLight);
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(8, 8),
  new THREE.MeshStandardMaterial({ color: 0x344638, roughness: 1 })
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.025;
scene.add(ground);

function addCard(title, imageUrl, details = '') {
  const card = document.createElement('section');
  card.className = 'card';
  const heading = document.createElement('h2');
  heading.textContent = title + (details ? ' — ' + details : '');
  const image = document.createElement('img');
  image.src = imageUrl;
  image.alt = title;
  card.append(heading, image);
  grid.append(card);
}

function makeTargetClone(gltf) {
  const clone = SkeletonUtils.clone(gltf.scene);
  clone.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(clone);
  const height = bounds.max.y - bounds.min.y;
  if (!Number.isFinite(height) || height < 0.25) throw new Error('Invalid target model height: ' + height);
  const scale = 1.92 / height;
  clone.scale.setScalar(scale);
  clone.position.y = -bounds.min.y * scale;
  clone.updateMatrixWorld(true);
  const skinnedMeshes = [];
  clone.traverse(object => {
    if (object.isSkinnedMesh && object.skeleton) skinnedMeshes.push(object);
  });
  skinnedMeshes.sort((a, b) => b.skeleton.bones.length - a.skeleton.bones.length);
  const skinnedMesh = skinnedMeshes[0] || null;
  if (!skinnedMesh || !skinnedMesh.skeleton) throw new Error('Target GLB contains no usable SkinnedMesh skeleton');
  // SkeletonUtils.retargetClip expects the mixer/target root itself to expose .skeleton
  // and to contain the bone hierarchy, not the individual SkinnedMesh child.
  clone.skeleton = skinnedMesh.skeleton;
  const primaryBones = new Set(skinnedMesh.skeleton.bones);
  const uniqueSkeletons = new Set(skinnedMeshes.map(mesh => mesh.skeleton));
  return {
    clone,
    skinnedMesh,
    skinnedMeshCount: skinnedMeshes.length,
    skeletonInstanceCount: uniqueSkeletons.size,
    skinnedMeshes: skinnedMeshes.map(mesh => ({
      name: mesh.name,
      boneCount: mesh.skeleton.bones.length,
      boneNames: mesh.skeleton.bones.map(bone => bone.name),
      skeletonUuid: mesh.skeleton.uuid,
      sharesPrimarySkeleton: mesh.skeleton === skinnedMesh.skeleton,
      sharedPrimaryBoneObjects: mesh.skeleton.bones.filter(bone => primaryBones.has(bone)).length,
      bindMode: mesh.bindMode,
      bindMatrix: mesh.bindMatrix.elements,
      bindMatrixInverse: mesh.bindMatrixInverse.elements,
    })),
    scale,
    rawHeight: height,
  };
}

function sourceSkeletonFromFbx(sourceScene) {
  sourceScene.updateMatrixWorld(true);
  const bones = [];
  sourceScene.traverse(object => {
    if (object.isBone) bones.push(object);
  });
  if (!bones.length) throw new Error('FBXLoader found no Bone objects');
  return new THREE.Skeleton(bones);
}

function collectSourceBones(sourceScene) {
  // FBXLoader can expose repeated Bone objects when an FBX contains both
  // skeleton hierarchy nodes and mesh-bound skeleton instances. Never select
  // the first matching name from the whole scene: it may not be the hierarchy
  // that actually deforms the source mesh.
  const skinnedMeshes = [];
  sourceScene.traverse(object => {
    if (object.isSkinnedMesh && object.skeleton?.bones?.length) skinnedMeshes.push(object);
  });
  const skeletonCounts = new Map();
  for (const mesh of skinnedMeshes) {
    const bones = mesh.skeleton.bones;
    const signature = bones.map(bone => bone.uuid).join('|');
    const current = skeletonCounts.get(signature);
    if (!current || mesh.skeleton.bones.length > current.bones.length) {
      skeletonCounts.set(signature, { bones, meshName: mesh.name, meshCount: 1 });
    } else {
      current.meshCount++;
    }
  }
  const candidates = [...skeletonCounts.values()].sort((a, b) => b.bones.length - a.bones.length);
  const selected = candidates[0];
  const sourceBones = selected?.bones || [];
  const boneByName = new Map();
  const duplicateNames = [];
  for (const bone of sourceBones) {
    if (boneByName.has(bone.name)) duplicateNames.push(bone.name);
    else boneByName.set(bone.name, bone);
  }
  // Diagnostic fallback only for FBXs that genuinely have no SkinnedMesh.
  if (!sourceBones.length) {
    sourceScene.traverse(object => {
      if (!object.isBone) return;
      if (boneByName.has(object.name)) duplicateNames.push(object.name);
      else boneByName.set(object.name, object);
    });
  }
  return {
    boneByName,
    duplicateNames,
    selectedSkeletonBoneCount: sourceBones.length,
    selectedSkinnedMesh: selected?.meshName || null,
    sourceSkeletonCandidateCount: candidates.length,
  };
}

async function buildLocalRestRetargetClip(sourceScene, sourceClip, target, targetToSource, fps = 15) {
  const { boneByName, duplicateNames, selectedSkeletonBoneCount, selectedSkinnedMesh, sourceSkeletonCandidateCount } = collectSourceBones(sourceScene);
  // Resolve each source bone through the exact same scene-root lookup used by
  // AnimationMixer/PropertyBinding. FBXLoader may keep separate Bone instances
  // in SkinnedMesh.skeleton.bones and in the animated scene hierarchy; sampling
  // the former silently reads an unchanged duplicate.
  const animationBoundBoneByName = new Map();
  const unresolvedAnimationBones = [];
  for (const track of sourceClip.tracks) {
    let parsed;
    try {
      parsed = THREE.PropertyBinding.parseTrackName(track.name);
    } catch {
      continue;
    }
    const nodeName = parsed?.nodeName;
    if (!nodeName || animationBoundBoneByName.has(nodeName)) continue;
    const resolved = THREE.PropertyBinding.findNode(sourceScene, nodeName);
    if (resolved?.isBone) animationBoundBoneByName.set(nodeName, resolved);
    else if (Object.values(targetToSource).includes(nodeName)) unresolvedAnimationBones.push(nodeName);
  }
  const targetBones = target.skinnedMesh.skeleton.bones;
  const targetBoneByName = new Map(targetBones.map(bone => [bone.name, bone]));
  const mapped = [];
  const missing = [];

  for (const [targetName, sourceName] of Object.entries(targetToSource)) {
    const sourceBone = animationBoundBoneByName.get(sourceName);
    const targetBone = targetBoneByName.get(targetName);
    if (!sourceBone || !targetBone) {
      missing.push({ targetName, sourceName, sourceFound: !!sourceBone, targetFound: !!targetBone });
      continue;
    }
    mapped.push({
      targetName, sourceName, sourceBone, targetBone,
      sourceRestLocal: sourceBone.quaternion.clone().normalize(),
      targetRestLocal: targetBone.quaternion.clone().normalize(),
    });
  }
  if (missing.length) throw new Error('Animation-bound source bones missing: ' + JSON.stringify(missing) + '; unresolved=' + JSON.stringify(unresolvedAnimationBones));

  // The JSON map is a semantic name map, not a guaranteed evaluation order.
  // Solve target joints by their ACTUAL target-rig hierarchy depth so parent
  // transforms (notably Chest->Neck and finger roots->phalanges) are current
  // before their children are converted back to local space.
  const targetDepth = bone => {
    let depth = 0;
    for (let parent = bone.parent; parent; parent = parent.parent) {
      if (parent.isBone) depth++;
    }
    return depth;
  };
  mapped.sort((a, b) => targetDepth(a.targetBone) - targetDepth(b.targetBone));

  // Retarget relative to the animation's evaluated first frame, not the
  // FBX-imported bind pose. Several Pack05 clips start with a 90-degree
  // source-axis correction already baked into their first keyframe. Using the
  // imported pose as the baseline transfers that static correction to every
  // target bone and explodes the mesh. The evaluated t=0 pose is the clip's
  // actual motion baseline; target bones still retain the GLB bind pose.
  sourceScene.updateMatrixWorld(true);
  target.clone.updateMatrixWorld(true);

  const frameCount = Math.ceil(sourceClip.duration * fps) + 1;
  const times = new Float32Array(frameCount);
  const valuesByTarget = new Map(mapped.map(item => [item.targetName, new Float32Array(frameCount * 4)]));
  // FBXLoader exposes a constant -90-degree X conversion on the source
  // root track. The target GLB already has its own mesh/root basis conversion,
  // and gameplay keeps Root in the target bind pose. If this source-only
  // conversion is included in every descendant's world delta, the whole
  // retargeted character is rotated before any limb motion is applied.
  // Remove the animated source-root delta from descendant world transforms;
  // root translation/rotation remains intentionally in-place and is not
  // transferred to the target gameplay root.
  const sourceRootItem = mapped.find(item => item.targetName === 'Root');
  if (!sourceRootItem) throw new Error('Mapped source root is required for basis normalization');
  const sourceMixer = new THREE.AnimationMixer(sourceScene);
  const sourceAction = sourceMixer.clipAction(sourceClip);
  sourceAction.play();
  sourceMixer.setTime(0);
  sourceScene.updateMatrixWorld(true);
  // Freeze the source reference at the evaluated first animation frame.
  // Build each source-to-target basis from this frame so static FBX import
  // offsets are not mistaken for character motion.
  const sourceRestProbe = new Map(mapped.map(item => [item.sourceName, item.sourceBone.quaternion.clone()]));
  for (const item of mapped) {
    item.sourceRestWorld = item.sourceBone.getWorldQuaternion(new THREE.Quaternion()).normalize();
    item.targetRestWorld = item.targetBone.getWorldQuaternion(new THREE.Quaternion()).normalize();
    item.worldBasis = item.targetRestWorld.clone()
      .multiply(item.sourceRestWorld.clone().invert()).normalize();
  }
  const sourceMotionProbe = [];
  const sourceTrackBindingProbe = sourceClip.tracks.slice(0, 96).map(track => {
    let parsed = null;
    let resolvedNode = null;
    let bindingError = null;
    try {
      parsed = THREE.PropertyBinding.parseTrackName(track.name);
      resolvedNode = THREE.PropertyBinding.findNode(sourceScene, parsed.nodeName);
    } catch (error) {
      bindingError = error instanceof Error ? error.message : String(error);
    }
    const mappedSource = mapped.find(item => item.sourceName === parsed?.nodeName);
    const interpolant = track.createInterpolant();
    const samples = [0, 0.25, 0.5, 0.75].map(fraction => {
      const time = Math.min(track.times[track.times.length - 1] || sourceClip.duration, sourceClip.duration * fraction);
      const value = interpolant.evaluate(time);
      return Array.from(value).slice(0, 4);
    });
    return {
      track: track.name,
      parsedNodeName: parsed?.nodeName || null,
      resolvedNodeName: resolvedNode?.name || null,
      resolvedNodeType: resolvedNode?.type || null,
      resolvedIsBone: !!resolvedNode?.isBone,
      resolvedNodeUuid: resolvedNode?.uuid || null,
      mappedBoneUuid: mappedSource?.sourceBone.uuid || null,
      resolvedIsSelectedMappedBone: !!mappedSource && resolvedNode === mappedSource.sourceBone,
      mappedBoneQuaternionBeforeMixer: mappedSource?.sourceBone.quaternion.toArray() || null,
      valueSize: track.getValueSize(),
      sampleValues: samples,
      bindingError,
    };
  });
  for (const probeTime of [0, sourceClip.duration * 0.25, sourceClip.duration * 0.5, sourceClip.duration * 0.75]) {
    sourceMixer.setTime(probeTime);
    sourceScene.updateMatrixWorld(true);
    const moved = mapped.map(item => ({
      sourceName: item.sourceName,
      angle: sourceRestProbe.get(item.sourceName).angleTo(item.sourceBone.quaternion),
    })).filter(item => item.angle > 1e-5);
    sourceMotionProbe.push({
      time: probeTime,
      movedBoneCount: moved.length,
      maxRotationRadians: Math.max(0, ...moved.map(item => item.angle)),
      movedBones: moved.sort((a, b) => b.angle - a.angle).slice(0, 12),
      activeMixerBindings: sourceMixer.stats.bindings.inUse,
    });
  }
  const peakMovedBoneCount = Math.max(0, ...sourceMotionProbe.map(probe => probe.movedBoneCount));
  if (peakMovedBoneCount === 0) {
    throw new Error('AnimationMixer did not move any animation-bound source bones; refusing to generate a false-positive retarget preview');
  }
  if (unresolvedAnimationBones.length) {
    throw new Error('Some mapped animation tracks do not resolve to Bone nodes: ' + JSON.stringify(unresolvedAnimationBones));
  }
  // Reset the mixer to the clip start before deterministic frame sampling.
  sourceMixer.setTime(0);
  sourceScene.updateMatrixWorld(true);

  for (let frame = 0; frame < frameCount; frame++) {
    // Yield periodically so the browser can paint progress and Playwright can observe completion.
    if (frame % 12 === 0) {
      status.textContent = 'Sampling ' + sourceClip.name + ': ' + frame + '/' + frameCount;
      await new Promise(resolve => requestAnimationFrame(() => resolve()));
    }
    const time = Math.min(frame / fps, Math.max(0, sourceClip.duration - 1e-5));
    times[frame] = time;
    sourceMixer.setTime(time);
    sourceScene.updateMatrixWorld(true);

    // Restore the target bind pose before solving this frame. The mapped
    // bones are ordered parent-first in the source map, so each target parent's
    // world transform is current when its child is solved.
    for (const item of mapped) item.targetBone.quaternion.copy(item.targetRestLocal);
    target.clone.updateMatrixWorld(true);

    for (const item of mapped) {
      const sourceCurrentWorld = item.sourceBone.getWorldQuaternion(new THREE.Quaternion()).normalize();
      const sourceRootCurrentWorld = sourceRootItem.sourceBone
        .getWorldQuaternion(new THREE.Quaternion()).normalize();
      const sourceRootDelta = sourceRootCurrentWorld
        .multiply(sourceRootItem.sourceRestWorld.clone().invert()).normalize();
      const sourceRootCorrection = sourceRootDelta.clone().invert();
      const basisNormalizedSourceWorld = sourceRootCorrection.multiply(sourceCurrentWorld).normalize();
      const sourceWorldDelta = basisNormalizedSourceWorld
        .multiply(item.sourceRestWorld.clone().invert()).normalize();
      const targetWorldDelta = item.worldBasis.clone()
        .multiply(sourceWorldDelta)
        .multiply(item.worldBasis.clone().invert()).normalize();
      const desiredWorld = targetWorldDelta.multiply(item.targetRestWorld.clone()).normalize();
      const parentWorld = item.targetBone.parent
        ? item.targetBone.parent.getWorldQuaternion(new THREE.Quaternion()).normalize()
        : new THREE.Quaternion();
      const desiredLocal = parentWorld.invert().multiply(desiredWorld).normalize();
      if (item.targetName === 'Root') desiredLocal.copy(item.targetRestLocal);
      item.targetBone.quaternion.copy(desiredLocal);
      item.targetBone.updateMatrixWorld(true);
      desiredLocal.toArray(valuesByTarget.get(item.targetName), frame * 4);
    }
  }
  sourceMixer.stopAllAction();
  const tracks = mapped.map(item => new THREE.QuaternionKeyframeTrack(
    '.bones[' + item.targetName + '].quaternion',
    times,
    valuesByTarget.get(item.targetName),
    THREE.InterpolateLinear
  ));
  return {
    clip: new THREE.AnimationClip('Pack05_GlobalRestRetarget', sourceClip.duration, tracks),
    mappedBoneCount: mapped.length,
    missing,
    duplicateSourceBoneNames: [...new Set(duplicateNames)],
    sourceMotionProbe,
    sourceTrackBindingProbe,
    sourceBoneInventory: [...animationBoundBoneByName.keys()].slice(0, 100),
    sourceSkeletonInventory: [...boneByName.keys()].slice(0, 100),
    unresolvedAnimationBones,
    sourceTrackNames: sourceClip.tracks.slice(0, 48).map(track => track.name),
    fps,
  };
}

function trackCoverage(clip, sourceNames) {
  const tracks = clip.tracks.map(track => track.name);
  const matched = sourceNames.filter(name => tracks.some(path => path.toLowerCase().includes(name.toLowerCase())));
  return { trackCount: tracks.length, matchedSourceBoneNames: matched, sourceNamesMatched: matched.length };
}

async function renderPreview(title, target, mixer, time, details) {
  scene.add(target);
  mixer.setTime(time);
  target.updateMatrixWorld(true);
  target.traverse(object => {
    if (object.isSkinnedMesh) {
      object.computeBoundingBox();
      object.computeBoundingSphere();
    }
  });
  const bounds = new THREE.Box3().setFromObject(target);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  if (Number.isFinite(size.y) && size.y > 0.1) {
    const distance = Math.max(3.5, size.length() * 1.5);
    camera.position.set(center.x + distance * 0.55, center.y + distance * 0.2, center.z + distance * 0.75);
    camera.lookAt(center);
    camera.updateProjectionMatrix();
  }
  renderer.render(scene, camera);
  await new Promise(resolve => requestAnimationFrame(resolve));
  addCard(title, renderer.domElement.toDataURL('image/png'), details);
  scene.remove(target);
  return {
    min: bounds.min.toArray(),
    max: bounds.max.toArray(),
    size: size.toArray(),
    center: center.toArray(),
  };
}

async function main() {
  const [gltf, map] = await Promise.all([
    new GLTFLoader().loadAsync(MODEL_URL),
    fetch(MAP_URL).then(response => {
      if (!response.ok) throw new Error('Bone map HTTP ' + response.status);
      return response.json();
    }),
  ]);
  const targetToSource = Object.fromEntries(
    Object.entries(map.source_to_target).map(([sourceName, targetName]) => [targetName.replaceAll('.', ''), sourceName])
  );
  const sourceNames = Object.keys(map.source_to_target);
  const neutral = makeTargetClone(gltf);
  const neutralMixer = new THREE.AnimationMixer(neutral.clone);
  report.targetSkinnedMeshes = neutral.skinnedMeshes;
  await renderPreview('Neutral GLB bind pose', neutral.clone, neutralMixer, 0, neutral.skinnedMesh.skeleton.bones.length + ' skin joints');

  for (const file of FBX_FILES) {
    status.textContent = 'Retargeting ' + file + '…';
    try {
      const sourceScene = await new FBXLoader().loadAsync(FBX_BASE + file);
      sourceScene.updateMatrixWorld(true);
      const sourceClip = sourceScene.animations && sourceScene.animations[0];
      if (!sourceClip) throw new Error('FBXLoader found no AnimationClip');
      const target = makeTargetClone(gltf);
      const targetBoneNames = target.skinnedMesh.skeleton.bones.map(bone => bone.name);
      const missingTarget = Object.keys(targetToSource).filter(name => !targetBoneNames.includes(name));
      const sourceBoneInventory = collectSourceBones(sourceScene);
      const missingSource = Object.values(targetToSource).filter(name => !sourceBoneInventory.boneByName.has(name));
      if (missingTarget.length || missingSource.length) {
        throw new Error('Missing joints; target=' + missingTarget.join(',') + '; source=' + missingSource.join(','));
      }

      const coverage = trackCoverage(sourceClip, sourceNames);
      const retargetResult = await buildLocalRestRetargetClip(sourceScene, sourceClip, target, targetToSource, 15);
      const retargetedClip = retargetResult.clip;
      if (!retargetedClip.tracks.length) throw new Error('Local-rest retargeter produced zero target tracks');
      const mixer = new THREE.AnimationMixer(target.clone);
      const beforeBones = target.skinnedMesh.skeleton.bones.map(bone => ({
        name: bone.name,
        position: bone.position.clone(),
        quaternion: bone.quaternion.clone(),
      }));
      const action = mixer.clipAction(retargetedClip);
      action.play();
      const sampleTime = retargetedClip.duration * 0.5;
      mixer.setTime(sampleTime);
      target.clone.updateMatrixWorld(true);
      const changedBones = [];
      for (let index = 0; index < target.skinnedMesh.skeleton.bones.length; index++) {
        const bone = target.skinnedMesh.skeleton.bones[index];
        const before = beforeBones[index];
        const positionDelta = bone.position.distanceTo(before.position);
        const rotationDelta = bone.quaternion.angleTo(before.quaternion);
        if (positionDelta > 1e-6 || rotationDelta > 1e-5) {
          changedBones.push({ name: bone.name, positionDelta, rotationDelta });
        }
      }
      const visualBounds = await renderPreview(
        file.replace('_ue5.fbx', ''),
        target.clone,
        mixer,
        sampleTime,
        retargetedClip.tracks.length + ' retargeted tracks'
      );
      report.clips.push({
        file,
        sourceBones: sourceBoneInventory.boneByName.size,
        selectedSourceSkeletonBoneCount: retargetResult.selectedSkeletonBoneCount,
        selectedSourceSkinnedMesh: retargetResult.selectedSkinnedMesh,
        sourceSkeletonCandidateCount: retargetResult.sourceSkeletonCandidateCount,
        duplicateSourceBoneNames: retargetResult.duplicateSourceBoneNames,
        retargetMethod: 'world-space rest-basis delta transfer with source-root basis normalization; in-place (no root translation)',
        retargetFps: retargetResult.fps,
        sourceMotionProbe: retargetResult.sourceMotionProbe,
        sourceTrackBindingProbe: retargetResult.sourceTrackBindingProbe,
        sourceBoneInventory: retargetResult.sourceBoneInventory,
        sourceSkeletonInventory: retargetResult.sourceSkeletonInventory,
        unresolvedAnimationBones: retargetResult.unresolvedAnimationBones,
        sourceTrackNames: retargetResult.sourceTrackNames,
        targetSkinJoints: targetBoneNames.length,
        targetSkinnedMeshCount: target.skinnedMeshCount,
        selectedSkinnedMesh: target.skinnedMesh.name,
        sourceTracks: sourceClip.tracks.length,
        ...coverage,
        retargetedTracks: retargetedClip.tracks.length,
        mappedBones: retargetResult.mappedBoneCount,
        duration: retargetedClip.duration,
        missingTarget,
        missingSource,
        scale: target.scale,
        visualBounds,
        changedBoneCount: changedBones.length,
        changedBones: changedBones.slice(0, 12),
        mixerActionsInUse: mixer.stats.actions.inUse,
        mixerBindingsInUse: mixer.stats.bindings.inUse,
        retargetTrackNames: retargetedClip.tracks.slice(0, 8).map(track => track.name),
      });
      mixer.stopAllAction();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      report.errors.push({ file, message });
      const card = document.createElement('section');
      card.className = 'card error';
      card.textContent = file + ': ' + message;
      grid.append(card);
    }
  }

  status.textContent = 'Three.js retarget complete: ' + report.clips.length + '/' + FBX_FILES.length + ' clips; ' + report.errors.length + ' errors. See the rendered previews below.';
  window.previewReport = report;
  window.previewDone = true;
}

main().catch(error => {
  const message = error instanceof Error ? error.stack || error.message : String(error);
  status.textContent = message;
  status.className = 'error';
  report.errors.push({ fatal: message });
  window.previewReport = report;
  window.previewDone = true;
});

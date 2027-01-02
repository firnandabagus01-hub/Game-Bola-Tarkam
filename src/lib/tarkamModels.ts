import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  createFabricTexture,
  createFabricBumpTexture,
  createJerseyBackTexture,
  createJerseyFrontTexture,
  createKidFaceTexture,
} from './tarkamTextures';

function mergeAndDispose(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const norm = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  const merged = mergeGeometries(norm, false);
  norm.forEach((g) => g.dispose());
  return merged ?? geos[0];
}

export type TarkamSkillId =
  | 'step_over'
  | 'body_feint'
  | 'roulette'
  | 'elastico'
  | 'rainbow_flick'
  | 'heel_flick'
  | 'nutmeg'
  | 'bicycle_kick'
  | 'power_shot'
  | 'keeper_distribution'
  | 'rabona'
  | 'croqueta';

export interface TarkamSkillSpec {
  id: TarkamSkillId;
  name: string;
  shortLabel: string;
  category: 'dribble' | 'air' | 'shot';
  duration: number;
  cooldown: number;
  color: number;
}

// Port langsung dari scripts/tarkam/gameplay/skill_catalog.gd & skill_controller.gd
export const TARKAM_SKILLS: TarkamSkillSpec[] = [
  { id: 'step_over', name: 'Step Over', shortLabel: 'STEP', category: 'dribble', duration: 0.62, cooldown: 2.2, color: 0xf2c14e },
  { id: 'body_feint', name: 'Body Feint', shortLabel: 'FEINT', category: 'dribble', duration: 0.5, cooldown: 1.9, color: 0xf59e0b },
  { id: 'roulette', name: 'Roulette 360', shortLabel: 'SPIN', category: 'dribble', duration: 0.78, cooldown: 2.8, color: 0x38bdf8 },
  { id: 'elastico', name: 'Elastico', shortLabel: 'ELAS', category: 'dribble', duration: 0.58, cooldown: 2.4, color: 0xa78bfa },
  { id: 'rainbow_flick', name: 'Rainbow Flick', shortLabel: 'FLICK', category: 'air', duration: 0.72, cooldown: 3.0, color: 0x6ec5a0 },
  { id: 'heel_flick', name: 'Heel Flick', shortLabel: 'TUMIT', category: 'air', duration: 0.54, cooldown: 2.2, color: 0x4ade80 },
  { id: 'nutmeg', name: 'Nutmeg / Kolong', shortLabel: 'KOLONG', category: 'dribble', duration: 0.58, cooldown: 2.6, color: 0xfb7185 },
  { id: 'bicycle_kick', name: 'Salto / Bicycle', shortLabel: 'SALTO', category: 'shot', duration: 0.88, cooldown: 3.8, color: 0xd95333 },
  { id: 'power_shot', name: 'Power Shot', shortLabel: 'PETIR', category: 'shot', duration: 0.68, cooldown: 3.2, color: 0xff6b35 },
  { id: 'keeper_distribution', name: 'Keeper Distribution', shortLabel: 'UMPAN GK', category: 'shot', duration: 0.72, cooldown: 4.2, color: 0x89b7e5 },
  { id: 'rabona', name: 'Rabona Cross', shortLabel: 'RABONA', category: 'air', duration: 0.66, cooldown: 2.9, color: 0xf472b6 },
  { id: 'croqueta', name: 'La Croqueta', shortLabel: 'CROQ', category: 'dribble', duration: 0.56, cooldown: 2.1, color: 0x22d3ee },
];

export interface PlayerVisualRefs {
  root: THREE.Group;
  bodyTilt: THREE.Group;
  headGroup: THREE.Group;
  hairGroup: THREE.Group;
  clothMotionGroup: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  activeRing: THREE.Mesh;
  aimArrow: THREE.Mesh;
  stunGroup: THREE.Group;
  jerseyMat: THREE.MeshStandardMaterial;
  setSurfaceDetail: (near: boolean) => void;
}

export type HairStyle = 'jabrik' | 'poni' | 'keriting' | 'bandana' | 'topi' | 'peci';
export type FootwearStyle = 'sandal' | 'nyeker' | 'sepatu';

export interface KidAppearance {
  name: string;
  number: string;
  skinHex: string;
  hairColor: number;
  hairStyle: HairStyle;
  footwear: FootwearStyle;
  sandalColor: number;
  mood: 'happy' | 'focused' | 'keeper';
  /** Stable silhouette controls; values stay close to child-proportion base mesh. */
  physique?: {
    shoulderScale: number;
    heightScale: number;
    torsoDepthScale: number;
    headScale: number;
    legLengthScale: number;
    armLengthScale: number;
  };
}

export const TEAM_ROSTERS: Record<0 | 1, KidAppearance[]> = {
  0: [
    { name: 'Budi', number: '1', skinHex: '#C98E62', hairColor: 0x1e1815, hairStyle: 'topi', footwear: 'sepatu', sandalColor: 0x2e7d54, mood: 'keeper' },
    { name: 'Udin', number: '4', skinHex: '#B87C52', hairColor: 0x221a15, hairStyle: 'bandana', footwear: 'sandal', sandalColor: 0xc83e2b, mood: 'focused' },
    { name: 'Rizky', number: '10', skinHex: '#D0996D', hairColor: 0x1b1613, hairStyle: 'jabrik', footwear: 'sandal', sandalColor: 0x2e7d54, mood: 'happy' },
    { name: 'Dika', number: '7', skinHex: '#C3875C', hairColor: 0x281e18, hairStyle: 'poni', footwear: 'nyeker', sandalColor: 0x2b6cb0, mood: 'happy' },
    { name: 'Bagas', number: '9', skinHex: '#B97B50', hairColor: 0x1b1512, hairStyle: 'keriting', footwear: 'sandal', sandalColor: 0xd97706, mood: 'focused' },
    { name: 'Rendi', number: '6', skinHex: '#C58A5E', hairColor: 0x1d1714, hairStyle: 'jabrik', footwear: 'sepatu', sandalColor: 0x1e6b4f, mood: 'focused' },
    { name: 'Ilham', number: '12', skinHex: '#B77A53', hairColor: 0x211814, hairStyle: 'poni', footwear: 'nyeker', sandalColor: 0x315f9d, mood: 'focused', physique: { shoulderScale: 0.96, heightScale: 0.98, torsoDepthScale: 0.94, headScale: 1.04, legLengthScale: 1.02, armLengthScale: 0.98 } },
    { name: 'Damar', number: '13', skinHex: '#D09A70', hairColor: 0x171311, hairStyle: 'keriting', footwear: 'sandal', sandalColor: 0xc83e2b, mood: 'happy', physique: { shoulderScale: 1.05, heightScale: 0.97, torsoDepthScale: 1.08, headScale: 1.01, legLengthScale: 0.96, armLengthScale: 1.03 } },
    { name: 'Fikri', number: '14', skinHex: '#C2875E', hairColor: 0x2a1c16, hairStyle: 'bandana', footwear: 'sepatu', sandalColor: 0x285c46, mood: 'focused', physique: { shoulderScale: 0.98, heightScale: 1.04, torsoDepthScale: 0.96, headScale: 0.97, legLengthScale: 1.08, armLengthScale: 0.98 } },
    { name: 'Aldi', number: '15', skinHex: '#B77B56', hairColor: 0x1a1512, hairStyle: 'jabrik', footwear: 'nyeker', sandalColor: 0x2e7d54, mood: 'happy', physique: { shoulderScale: 1.07, heightScale: 1.01, torsoDepthScale: 1.04, headScale: 1.03, legLengthScale: 0.98, armLengthScale: 1.05 } },
  ],
  1: [
    { name: 'Joko', number: '1', skinHex: '#BF8459', hairColor: 0x1b1612, hairStyle: 'topi', footwear: 'sepatu', sandalColor: 0x2b6cb0, mood: 'keeper' },
    { name: 'Asep', number: '5', skinHex: '#CD9468', hairColor: 0x1e1714, hairStyle: 'peci', footwear: 'sandal', sandalColor: 0x2b6cb0, mood: 'focused' },
    { name: 'Tono', number: '9', skinHex: '#BA7E53', hairColor: 0x1a1412, hairStyle: 'jabrik', footwear: 'nyeker', sandalColor: 0x2e7d54, mood: 'happy' },
    { name: 'Farhan', number: '8', skinHex: '#C78C60', hairColor: 0x231b16, hairStyle: 'keriting', footwear: 'sandal', sandalColor: 0xc83e2b, mood: 'happy' },
    { name: 'Gilang', number: '11', skinHex: '#D19A6E', hairColor: 0x1d1714, hairStyle: 'bandana', footwear: 'sandal', sandalColor: 0x2e7d54, mood: 'focused' },
    { name: 'Wahyu', number: '3', skinHex: '#BC8156', hairColor: 0x1b1512, hairStyle: 'poni', footwear: 'sepatu', sandalColor: 0x1f4e7a, mood: 'focused' },
    { name: 'Raka', number: '12', skinHex: '#D29A6E', hairColor: 0x241a15, hairStyle: 'topi', footwear: 'nyeker', sandalColor: 0x1f4e7a, mood: 'happy', physique: { shoulderScale: 0.95, heightScale: 1.03, torsoDepthScale: 0.94, headScale: 1.06, legLengthScale: 1.06, armLengthScale: 0.95 } },
    { name: 'Yoga', number: '13', skinHex: '#B77A52', hairColor: 0x191411, hairStyle: 'keriting', footwear: 'sandal', sandalColor: 0xc83e2b, mood: 'focused', physique: { shoulderScale: 1.08, heightScale: 0.98, torsoDepthScale: 1.1, headScale: 0.98, legLengthScale: 0.94, armLengthScale: 1.06 } },
    { name: 'Rian', number: '14', skinHex: '#C58A61', hairColor: 0x2b1e17, hairStyle: 'poni', footwear: 'sepatu', sandalColor: 0x2e7d54, mood: 'focused', physique: { shoulderScale: 0.97, heightScale: 1.06, torsoDepthScale: 0.95, headScale: 0.96, legLengthScale: 1.1, armLengthScale: 0.97 } },
    { name: 'Eko', number: '15', skinHex: '#BF8459', hairColor: 0x171311, hairStyle: 'peci', footwear: 'nyeker', sandalColor: 0x2b6cb0, mood: 'happy', physique: { shoulderScale: 1.06, heightScale: 0.96, torsoDepthScale: 1.07, headScale: 1.05, legLengthScale: 0.95, armLengthScale: 1.04 } },
  ],
};

/** Skill affects subtle hair-colour accents, never the player's base haircut.
 * Name hashing keeps each kid visually distinct at every rating tier. */
export const ROSTER_SKILL_RATINGS: Record<string, number> = {
  Budi: 76, Udin: 78, Rizky: 92, Dika: 82, Bagas: 89, Rendi: 84,
  Joko: 77, Asep: 86, Tono: 88, Farhan: 94, Gilang: 81, Wahyu: 83,
};

export function getSkillBasedAppearance(appearance: KidAppearance, rating: number): KidAppearance {
  const safeRating = Number.isFinite(rating) ? Math.max(0, Math.min(100, rating)) : 70;
  const hash = Array.from(appearance.name).reduce((value, char) => (value * 31 + char.charCodeAt(0)) >>> 0, 7);
  const skilledPalette = [0x302018, 0x3b2419, 0x4a2b1d, 0x261a16];
  // Ordinary kids keep natural black hair; stronger players can show a subtle brown tint.
  const hairColor = safeRating >= 80 ? (skilledPalette[hash % skilledPalette.length] ?? 0x302018) : 0x171311;
  return { ...appearance, hairColor };
}

function addKidHair(
  headGroup: THREE.Group,
  style: HairStyle,
  hairColor: number,
  teamColor: number,
  accentColor: number
) {
  const hairGroup = new THREE.Group();
  const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.92, metalness: 0.0 });
  const bandMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.65 });
  const capMat = new THREE.MeshStandardMaterial({ color: teamColor, roughness: 0.72 });

  // Base hair cap covering crown & back
  const base = new THREE.Mesh(
    new THREE.SphereGeometry(0.282, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat
  );
  base.position.set(0, 0.025, -0.022);
  base.rotation.x = -0.22;
  hairGroup.add(base);

  if (style === 'jabrik') {
    // Rambut jabrik / spiky ala bocah bola tarkam
    const spikeOffsets = [
      [0, 0.29, 0.04, 0.25, 0],
      [-0.11, 0.26, 0.02, 0.1, 0.35],
      [0.11, 0.26, 0.02, 0.1, -0.35],
      [-0.06, 0.27, -0.09, -0.28, 0.2],
      [0.06, 0.27, -0.09, -0.28, -0.2],
      [0, 0.26, 0.13, 0.52, 0],
    ];
    spikeOffsets.forEach(([x, y, z, rx, rz]) => {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.19, 6), hairMat);
      spike.position.set(x, y, z);
      spike.rotation.set(rx, 0, rz);
      spike.castShadow = true;
      hairGroup.add(spike);
    });
  } else if (style === 'poni') {
    // Poni belah samping + jambul depan
    const fringeL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.14), hairMat);
    fringeL.position.set(-0.08, 0.17, 0.2);
    fringeL.rotation.set(0.35, 0.1, 0.18);
    const fringeR = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.09, 0.14), hairMat);
    fringeR.position.set(0.09, 0.16, 0.19);
    fringeR.rotation.set(0.35, -0.1, -0.22);
    hairGroup.add(fringeL, fringeR);
  } else if (style === 'keriting') {
    // Rambut keriting mengembang khas anak desa
    const curls = [
      [0, 0.27, 0], [-0.14, 0.22, 0.05], [0.14, 0.22, 0.05],
      [-0.15, 0.2, -0.09], [0.15, 0.2, -0.09], [0, 0.23, -0.15],
      [-0.08, 0.24, 0.13], [0.08, 0.24, 0.13],
    ];
    curls.forEach(([cx, cy, cz]) => {
      const curl = new THREE.Mesh(new THREE.DodecahedronGeometry(0.105, 0), hairMat);
      curl.position.set(cx, cy, cz);
      curl.castShadow = true;
      hairGroup.add(curl);
    });
  } else if (style === 'bandana') {
    // Ikat kepala kain ala jagoan tarkam + ekor pita di belakang
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.272, 0.036, 8, 22), bandMat);
    band.rotation.x = Math.PI / 2 - 0.12;
    band.position.y = 0.12;
    hairGroup.add(band);

    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), bandMat);
    knot.position.set(0, 0.1, -0.28);
    hairGroup.add(knot);
    const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.025), bandMat);
    tailL.position.set(-0.04, 0.0, -0.31);
    tailL.rotation.set(0.35, 0, -0.25);
    const tailR = tailL.clone();
    tailR.position.x = 0.04;
    tailR.rotation.z = 0.25;
    hairGroup.add(tailL, tailR);
  } else if (style === 'topi') {
    // Topi kiper terbalik/miring ala bocah kampung
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.285, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
      capMat
    );
    dome.position.y = 0.05;
    dome.castShadow = true;
    hairGroup.add(dome);
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.035, 0.26), bandMat);
    brim.position.set(0, 0.07, 0.25);
    brim.rotation.x = 0.14;
    brim.castShadow = true;
    hairGroup.add(brim);
  } else if (style === 'peci') {
    // Peci hitam miring sedikit — detail ikonik bocah kampung sore hari!
    const peci = new THREE.Mesh(
      new THREE.CylinderGeometry(0.235, 0.26, 0.2, 16),
      new THREE.MeshStandardMaterial({ color: 0x161414, roughness: 0.94 })
    );
    peci.position.set(0, 0.22, -0.02);
    peci.rotation.set(-0.1, 0, 0.08);
    peci.castShadow = true;
    hairGroup.add(peci);
  }
  headGroup.add(hairGroup);
  return hairGroup;
}
export function buildPlayerModel(
  teamId: 0 | 1,
  isKeeper: boolean,
  shadowTex: THREE.Texture,
  appearance: KidAppearance,
  shortCode: string
): PlayerVisualRefs {
  const root = new THREE.Group();

  // Contact shadow disc grounded flush at y = 0.018
  const shadowMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.42, 1.42),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.72 })
  );
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.018;
  root.add(shadowMesh);

  // Active player ring indicator + aiming arrow (Total Football VNG style)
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
  const activeRing = new THREE.Mesh(new THREE.RingGeometry(0.58, 0.78, 32), ringMat);
  activeRing.rotation.x = -Math.PI / 2;
  activeRing.position.y = 0.032;
  activeRing.visible = false;
  root.add(activeRing);

  const arrowShape = new THREE.Shape();
  arrowShape.moveTo(0, 0.34);
  arrowShape.lineTo(0.24, 0);
  arrowShape.lineTo(-0.24, 0);
  arrowShape.closePath();
  const aimArrow = new THREE.Mesh(
    new THREE.ShapeGeometry(arrowShape),
    new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.94, depthWrite: false, side: THREE.DoubleSide })
  );
  aimArrow.rotation.x = Math.PI / 2;
  aimArrow.position.set(0, 0.038, 0.84);
  aimArrow.visible = false;
  root.add(aimArrow);

  const bodyTilt = new THREE.Group();
  root.add(bodyTilt);

  const baseHex = isKeeper
    ? teamId === 0 ? '#E09F2D' : '#2C7FB8'
    : teamId === 0 ? '#C83E2B' : '#2E7D54';
  const stripeHex = teamId === 0 ? '#F2C14E' : '#F3EFE8';
  const jerseyHexNum = isKeeper ? '#181412' : '#FFFFFF';
  const jerseyColor = new THREE.Color(baseHex).getHex();

  const frontTex = createJerseyFrontTexture(baseHex, stripeHex, isKeeper ? '#FFFFFF' : stripeHex, shortCode);
  const backTex = createJerseyBackTexture(baseHex, stripeHex, jerseyHexNum, appearance.number, appearance.name);
  const fabricTex = createFabricTexture(baseHex, teamId === 0 ? 0 : 1);
  const shortsHex = teamId === 0 ? '#2A1D1B' : '#1A2A21';
  const shortsTex = createFabricTexture(shortsHex, 2);
  const faceTex = createKidFaceTexture(appearance.skinHex, appearance.mood);

  const jerseyBump = createFabricBumpTexture(teamId === 0 ? 0 : 1);
  const shortsBump = createFabricBumpTexture(2);
  const jerseyMat = new THREE.MeshStandardMaterial({ map: fabricTex, bumpMap: jerseyBump, bumpScale: 0.028, roughness: 0.88, metalness: 0.02 });
  const jerseyFrontMat = new THREE.MeshStandardMaterial({ map: frontTex, bumpMap: jerseyBump, bumpScale: 0.018, roughness: 0.86 });
  const jerseyBackMat = new THREE.MeshStandardMaterial({ map: backTex, bumpMap: jerseyBump, bumpScale: 0.018, roughness: 0.86 });
  const shortsMat = new THREE.MeshStandardMaterial({ map: shortsTex, bumpMap: shortsBump, bumpScale: 0.024, roughness: 0.92 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(stripeHex).getHex(), roughness: 0.68 });
  const skinMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(appearance.skinHex).getHex(), roughness: 0.68 });
  const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.62 });
  const sandalSoleMat = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.8 });
  const sandalStrapMat = new THREE.MeshStandardMaterial({ color: appearance.sandalColor, roughness: 0.58 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x22201d, roughness: 0.48 });

  // Stable per-player silhouette: height, shoulder width and depth vary subtly.
  const physiqueSeed = Array.from(appearance.name).reduce((value, char) => (value * 33 + char.charCodeAt(0)) >>> 0, 11);
  const physique = appearance.physique;
  const build = physique?.shoulderScale ?? (0.94 + (physiqueSeed % 13) * 0.01);
  const stature = physique?.heightScale ?? (0.96 + ((physiqueSeed >>> 4) % 9) * 0.01);
  const depth = physique?.torsoDepthScale ?? (0.94 + ((physiqueSeed >>> 8) % 11) * 0.012);
  const headScale = physique?.headScale ?? (0.96 + (physiqueSeed % 5) * 0.02);
  const legLengthScale = physique?.legLengthScale ?? 1;
  const armLengthScale = physique?.armLengthScale ?? 1;
  bodyTilt.scale.set(build, stature, depth);

  // Torso (proportional kid torso with front sash & back number/name!)
  const torsoGeo = new THREE.BoxGeometry(0.52 * build, 0.56 * stature, 0.31 * depth);
  const torso = new THREE.Mesh(torsoGeo, [
    jerseyMat, // +x
    jerseyMat, // -x
    jerseyMat, // +y
    jerseyMat, // -y
    jerseyFrontMat, // +z front
    jerseyBackMat, // -z back
  ]);
  torso.position.y = 0.94;
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyTilt.add(torso);

  // Loose jersey hem panels provide lightweight cloth follow-through without a costly cloth solver.
  const clothMotionGroup = new THREE.Group();
  clothMotionGroup.position.set(0, 0.68, -0.005);
  const hemMat = jerseyMat;
  const hemFront = new THREE.Mesh(new THREE.BoxGeometry(0.46 * build, 0.09, 0.035), hemMat);
  hemFront.position.set(0, -0.02, 0.17 * depth);
  const hemBack = new THREE.Mesh(new THREE.BoxGeometry(0.46 * build, 0.09, 0.035), hemMat);
  hemBack.position.set(0, -0.02, -0.17 * depth);
  const hemSideL = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.09, 0.25 * depth), hemMat);
  hemSideL.position.set(-0.245 * build, -0.02, 0);
  const hemSideR = hemSideL.clone();
  hemSideR.position.x = 0.245 * build;
  clothMotionGroup.add(hemFront, hemBack, hemSideL, hemSideR);
  clothMotionGroup.traverse((obj) => { if ((obj as THREE.Mesh).isMesh) (obj as THREE.Mesh).castShadow = true; });
  bodyTilt.add(clothMotionGroup);

  // Athletic shorts with side stripes
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.49 * build, 0.24 * stature, 0.3 * depth), shortsMat);
  pelvis.position.y = 0.61;
  pelvis.castShadow = true;
  bodyTilt.add(pelvis);

  for (const sx of [-0.252, 0.252]) {
    const sStripe = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.21, 0.08), stripeMat);
    sStripe.position.set(sx, 0.61, 0);
    bodyTilt.add(sStripe);
  }

  // Short neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.14, 8), skinMat);
  neck.position.y = 1.24;
  bodyTilt.add(neck);

  // Expressive kid head (slightly larger proportion = charming Indonesian arcade village kid!)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.5, 0);
  bodyTilt.add(headGroup);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.265 * headScale, 18, 14),
    [skinMat]
  );
  head.castShadow = true;
  headGroup.add(head);

  // Face plate softly curved on front (+Z) so eyes & smile read crisply from camera!
  const facePlate = new THREE.Mesh(
    new THREE.SphereGeometry(0.268, 16, 12, Math.PI * 0.16, Math.PI * 0.68, Math.PI * 0.18, Math.PI * 0.68),
    faceMat
  );
  // In Three.js SphereGeometry, phi = PI/2 faces +Z directly with rotation.y = 0
  facePlate.rotation.y = 0;
  headGroup.add(facePlate);

  // Ears
  for (const ex of [-0.255, 0.255]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 8), skinMat);
    ear.position.set(ex, -0.02, 0);
    ear.scale.set(0.65, 1, 0.85);
    headGroup.add(ear);
  }

  const hairGroup = addKidHair(headGroup, appearance.hairStyle, appearance.hairColor, jerseyColor, new THREE.Color(stripeHex).getHex());

  // Legs (articulated from hip pivot)
  const makeLeg = (xOffset: number): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(xOffset, 0.56, 0);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.09, 0.26, 8), shortsMat);
    upper.position.y = -0.13;
    upper.castShadow = true;
    leg.add(upper);

    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.068, 0.27, 8), skinMat);
    calf.position.y = -0.36;
    calf.castShadow = true;
    leg.add(calf);

    if (appearance.footwear === 'sandal') {
      // Sandal jepit Swallow kampung (kaki + sol putih + tali warna V)
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.072, 0.24), skinMat);
      foot.position.set(0, -0.5, 0.045);
      foot.castShadow = true;
      leg.add(foot);

      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.036, 0.285), sandalSoleMat);
      sole.position.set(0, -0.545, 0.05);
      sole.castShadow = true;
      leg.add(sole);

      const strapL = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.028, 0.12), sandalStrapMat);
      strapL.position.set(-0.032, -0.478, 0.07);
      strapL.rotation.y = 0.42;
      const strapR = strapL.clone();
      strapR.position.x = 0.032;
      strapR.rotation.y = -0.42;
      leg.add(strapL, strapR);
    } else if (appearance.footwear === 'nyeker') {
      // Nyeker (kaki telanjang asli tarkam!)
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.075, 0.23), skinMat);
      foot.position.set(0, -0.515, 0.045);
      foot.castShadow = true;
      leg.add(foot);
    } else {
      // Sepatu bola/kets lokal + kaos kaki tinggi
      const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.076, 0.18, 8), stripeMat);
      sock.position.y = -0.39;
      leg.add(sock);
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.105, 0.28), shoeMat);
      shoe.position.set(0, -0.51, 0.055);
      shoe.castShadow = true;
      leg.add(shoe);
      const lace = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.02, 0.09), sandalSoleMat);
      lace.position.set(0, -0.455, 0.07);
      leg.add(lace);
    }

    return leg;
  };

  const legL = makeLeg(-0.14);
  const legR = makeLeg(0.14);
  legL.scale.y = legLengthScale;
  legR.scale.y = legLengthScale;
  bodyTilt.add(legL, legR);

  // Arms (articulated from shoulder pivot)
  const makeArm = (xOffset: number): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(xOffset, 1.15, 0);

    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.075, 0.2, 8), jerseyMat);
    sleeve.position.y = -0.09;
    sleeve.castShadow = true;
    arm.add(sleeve);

    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.076, 0.015, 6, 12), stripeMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -0.185;
    arm.add(cuff);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.056, 0.26, 8), skinMat);
    forearm.position.y = -0.29;
    forearm.castShadow = true;
    arm.add(forearm);

    if (isKeeper) {
      const glove = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.12), stripeMat);
      glove.position.y = -0.44;
      glove.castShadow = true;
      arm.add(glove);
    } else {
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.058, 8, 8), skinMat);
      hand.position.y = -0.43;
      arm.add(hand);
    }
    return arm;
  };

  const armL = makeArm(-0.335);
  const armR = makeArm(0.335);
  armL.scale.y = armLengthScale;
  armR.scale.y = armLengthScale;
  bodyTilt.add(armL, armR);

  // Stun rotating stars indicator
  const stunGroup = new THREE.Group();
  stunGroup.position.y = 2.02;
  stunGroup.visible = false;
  const starMat = new THREE.MeshBasicMaterial({ color: 0xf7d060 });
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), starMat);
    star.position.set(Math.cos(angle) * 0.36, 0, Math.sin(angle) * 0.36);
    stunGroup.add(star);
  }
  root.add(stunGroup);

  const bumpMaterials = [jerseyMat, jerseyFrontMat, jerseyBackMat, shortsMat];
  return {
    root, bodyTilt, headGroup, hairGroup, clothMotionGroup, legL, legR, armL, armR,
    activeRing, aimArrow, stunGroup, jerseyMat,
    setSurfaceDetail: (near: boolean) => {
      bumpMaterials.forEach((material) => { material.bumpScale = near ? 0.024 : 0; });
    },
  };
}

export function buildSpectatorKid(shirtHex: number, seed: number): THREE.Group {
  const person = new THREE.Group();
  const archetype = Math.abs(Math.floor(seed)) % 5; // 0: Pak RT, 1: Ibu, 2: Pemuda Ultras, 3: Bocah, 4: Kakek
  const scale = archetype === 3 ? 0.82 : archetype === 1 ? 0.94 : archetype === 4 ? 0.96 : 1.04;
  person.scale.setScalar(scale);

  const skinColors = [0xc89265, 0xba8056, 0xd4a276, 0xb2764c];
  const skinMat = new THREE.MeshStandardMaterial({ color: skinColors[seed % skinColors.length], roughness: 0.62 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.72 });
  const pantsColor = archetype === 0 || archetype === 4 ? 0x264638 : archetype === 1 ? shirtHex : 0x252830;
  const bottomMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.84 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: archetype === 2 ? 0xf2ede4 : 0x4b3322, roughness: 0.78 });
  const hairColors = [0x1b1614, 0x261c17, 0x16141a, archetype === 4 ? 0x8a8782 : 0x1f1916];
  const hairMat = new THREE.MeshStandardMaterial({ color: hairColors[seed % hairColors.length], roughness: 0.82 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x181412 });
  const eyeGlintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  // Ground contact shadow disc
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.32, 12),
    new THREE.MeshBasicMaterial({ color: 0x1c140d, transparent: true, opacity: 0.28, depthWrite: false })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.015;
  person.add(shadowDisc);

  // Legs + sandals/sneakers
  const legGeo = new THREE.CylinderGeometry(0.068, 0.056, 0.44, 7);
  const legL = new THREE.Mesh(legGeo, archetype === 3 ? skinMat : bottomMat);
  legL.position.set(-0.09, 0.26, 0);
  const legR = legL.clone();
  legR.position.x = 0.09;
  const shoeGeo = new THREE.BoxGeometry(0.11, 0.07, 0.19);
  const shoeL = new THREE.Mesh(shoeGeo, shoeMat);
  shoeL.position.set(-0.09, 0.035, 0.03);
  const shoeR = shoeL.clone();
  shoeR.position.x = 0.09;
  person.add(legL, legR, shoeL, shoeR);

  // Sarung / skirt / shorts
  if (archetype === 0 || archetype === 4 || archetype === 1) {
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.25, 0.44, 10), bottomMat);
    skirt.position.y = 0.42;
    person.add(skirt);
  } else {
    const shorts = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.2, 0.26, 9), bottomMat);
    shorts.position.y = 0.50;
    person.add(shorts);
  }

  // Sculpted tapered torso & collar accent
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.50, 10), shirtMat);
  torso.position.y = 0.84;
  person.add(torso);
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.12, 0.028, 6, 12),
    new THREE.MeshStandardMaterial({ color: 0xf4eee4, roughness: 0.68 })
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.08;
  person.add(collar);

  // Articulated left/right cheering arms stored in userData for live animation!
  const makeArm = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.25, 1.01, 0);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.062, 0.18, 7), shirtMat);
    sleeve.position.y = -0.09;
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.044, 0.28, 7), skinMat);
    forearm.position.y = -0.28;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.052, 7, 6), skinMat);
    hand.position.y = -0.42;
    pivot.add(sleeve, forearm, hand);
    return pivot;
  };
  const armL = makeArm(-1);
  const armR = makeArm(1);
  person.add(armL, armR);

  // Optional supporter prop (waving pennant flag or bamboo fan!)
  if (archetype === 2 && seed % 2 === 0) {
    const stick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, 0.82, 6),
      new THREE.MeshStandardMaterial({ color: 0xc2ab70, roughness: 0.78 })
    );
    stick.position.set(0, -0.44, 0.06);
    stick.rotation.x = -0.25;
    const flag = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.28, 0.02),
      new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.55, side: THREE.DoubleSide })
    );
    flag.position.set(0.23, -0.68, 0.12);
    armR.add(stick, flag);
  } else if (archetype === 0 && seed % 2 === 0) {
    const fan = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.018, 8),
      new THREE.MeshStandardMaterial({ color: 0xd8be82, roughness: 0.75 })
    );
    fan.rotation.x = Math.PI / 2;
    fan.position.set(0, -0.48, 0.06);
    armR.add(fan);
  }

  // Head + expressive anime eyes
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 12), skinMat);
  head.position.y = 1.29;
  person.add(head);

  const makeEye = (side: -1 | 1) => {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.032, 7, 6), eyeMat);
    e.position.set(side * 0.072, 1.30, 0.185);
    e.scale.set(0.9, 1.15, 0.45);
    const g = new THREE.Mesh(new THREE.SphereGeometry(0.012, 5, 5), eyeGlintMat);
    g.position.set(side * 0.066, 1.312, 0.201);
    return [e, g];
  };
  const [eyeL, glintL] = makeEye(-1);
  const [eyeR, glintR] = makeEye(1);
  person.add(eyeL, glintL, eyeR, glintR);

  // Distinct headgear / anime hair silhouettes per archetype
  if (archetype === 0) {
    // Black velvet peci cap + mustache
    const peci = new THREE.Mesh(
      new THREE.CylinderGeometry(0.195, 0.21, 0.14, 10),
      new THREE.MeshStandardMaterial({ color: 0x161414, roughness: 0.88 })
    );
    peci.position.y = 1.45;
    const mustache = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.025, 0.03), hairMat);
    mustache.position.set(0, 1.23, 0.196);
    person.add(peci, mustache);
  } else if (archetype === 1) {
    // Bright draped hijab / kerudung framing the face
    const hijabColors = [0xf472b6, 0x38bdf8, 0xfbbf24, 0x34d399, 0xa78bfa];
    const hijabMat = new THREE.MeshStandardMaterial({ color: hijabColors[seed % hijabColors.length], roughness: 0.72 });
    const wrap = new THREE.Mesh(new THREE.SphereGeometry(0.232, 12, 10), hijabMat);
    wrap.position.set(0, 1.30, -0.025);
    const drape = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.26, 0.28, 10), hijabMat);
    drape.position.set(0, 1.09, -0.01);
    person.add(wrap, drape);
  } else if (archetype === 2) {
    // Baseball cap + sporty headband/spiky tufts
    const capColor = shirtHex === 0xf3efe8 ? 0xc83e2b : 0x1d2432;
    const capMat = new THREE.MeshStandardMaterial({ color: capColor, roughness: 0.65 });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.218, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56), capMat);
    dome.position.y = 1.32;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.025, 0.22), capMat);
    visor.position.set(0, 1.36, 0.18);
    visor.rotation.x = 0.08;
    person.add(dome, visor);
  } else if (archetype === 3) {
    // Anime spiky kid hair
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
    cap.position.y = 1.32;
    person.add(cap);
    for (let s = 0; s < 4; s++) {
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.18, 5), hairMat);
      tuft.position.set(-0.10 + s * 0.068, 1.49, 0.06 - (s % 2) * 0.06);
      tuft.rotation.set(-0.35, 0, -0.3 + s * 0.2);
      person.add(tuft);
    }
  } else {
    // Woven village straw hat (caping / fedora)
    const strawMat = new THREE.MeshStandardMaterial({ color: 0xc9a86c, roughness: 0.85 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.035, 12), strawMat);
    brim.position.y = 1.43;
    const crown = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.20, 10), strawMat);
    crown.position.y = 1.54;
    person.add(brim, crown);
  }

  person.userData.armL = armL;
  person.userData.armR = armR;
  person.userData.hasFlag = archetype === 2 && seed % 2 === 0;
  return person;
}

export function buildCornerFlag(colorHex: number): THREE.Group {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.042, 1.35, 6),
    new THREE.MeshStandardMaterial({ color: 0xc2ab70, roughness: 0.8 })
  );
  pole.position.y = 0.675;
  pole.castShadow = true;
  const flagPivot = new THREE.Group();
  flagPivot.position.set(0.03, 1.2, 0);
  const flag = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.28, 0.025),
    new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.62 })
  );
  flag.position.set(0.23, 0, 0);
  flagPivot.add(flag);
  g.add(pole, flagPivot);
  g.userData.flag = flagPivot;
  return g;
}

export function buildBuntingLine(spanLength: number): THREE.Group {
  const g = new THREE.Group();
  const rope = new THREE.Mesh(
    new THREE.CylinderGeometry(0.015, 0.015, spanLength, 6),
    new THREE.MeshStandardMaterial({ color: 0x3b3530, roughness: 0.9 })
  );
  rope.rotation.z = Math.PI / 2;
  g.add(rope);

  const colors = [0xc83e2b, 0xf2ede2, 0xf2c14e, 0x2e7d54];
  const count = Math.floor(spanLength / 1.25);
  const geo = new THREE.ConeGeometry(0.24, 0.42, 3);
  for (let i = 0; i < count; i++) {
    const x = -spanLength / 2 + (i + 0.5) * (spanLength / count);
    const pennant = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.72 })
    );
    pennant.rotation.x = Math.PI;
    pennant.scale.set(1, 1, 0.18);
    pennant.position.set(x, -0.22 - Math.sin((i / count) * Math.PI) * 0.18, 0);
    g.add(pennant);
  }
  return g;
}

export function buildGoalModel(teamId: number, goalHalfWidth: number, goalHeight: number): {
  group: THREE.Group;
  triggerBox: THREE.Mesh;
  backNet: THREE.Mesh;
} {
  const group = new THREE.Group();
  const depth = 1.65;
  const postMat = new THREE.MeshStandardMaterial({ color: 0xc2ab70, roughness: 0.82, metalness: 0.04 });
  const jointMat = new THREE.MeshStandardMaterial({ color: 0x7b6538, roughness: 0.9, metalness: 0.0 });
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0x5c4128, roughness: 0.95, metalness: 0.0 });
  const braceMat = new THREE.MeshStandardMaterial({ color: 0x9b8652, roughness: 0.86, metalness: 0.02 });
  const netMat = new THREE.MeshBasicMaterial({
    color: 0xe6dfd2,
    wireframe: true,
    transparent: true,
    opacity: 0.3,
  });

  const postGeo = new THREE.CylinderGeometry(0.095, 0.115, goalHeight + 0.12, 10);
  const postL = new THREE.Mesh(postGeo, postMat);
  postL.position.set(0, (goalHeight + 0.12) / 2, -goalHalfWidth);
  postL.castShadow = true;
  const postR = postL.clone();
  postR.position.z = goalHalfWidth;

  for (const pz of [-goalHalfWidth, goalHalfWidth]) {
    for (const ry of [0.55, 1.15, 1.75]) {
      const nodeRing = new THREE.Mesh(new THREE.TorusGeometry(0.108, 0.018, 6, 12), jointMat);
      nodeRing.rotation.x = Math.PI / 2;
      nodeRing.position.set(0, ry, pz);
      group.add(nodeRing);
    }
    const rope = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.036, 7, 12), ropeMat);
    rope.position.set(0, goalHeight, pz);
    rope.rotation.y = Math.PI / 4;
    group.add(rope);
  }

  const crossbar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.088, 0.095, goalHalfWidth * 2 + 0.48, 10),
    postMat
  );
  crossbar.rotation.x = Math.PI / 2;
  crossbar.position.set(0, goalHeight, 0);
  crossbar.castShadow = true;

  const rearBar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, goalHalfWidth * 2, 8),
    braceMat
  );
  rearBar.rotation.x = Math.PI / 2;
  rearBar.position.set(-depth, 0.06, 0);

  const sideGeo = new THREE.CylinderGeometry(0.055, 0.055, Math.hypot(depth, goalHeight), 8);
  const sideAngle = Math.atan2(depth, goalHeight);
  const sideL = new THREE.Mesh(sideGeo, braceMat);
  sideL.position.set(-depth / 2, goalHeight / 2, -goalHalfWidth);
  sideL.rotation.z = sideAngle;
  const sideR = sideL.clone();
  sideR.position.z = goalHalfWidth;

  const backNet = new THREE.Mesh(new THREE.PlaneGeometry(goalHalfWidth * 2, goalHeight, 14, 6), netMat);
  backNet.rotation.y = Math.PI / 2;
  backNet.position.set(-depth, goalHeight / 2, 0);

  const topNet = new THREE.Mesh(new THREE.PlaneGeometry(depth, goalHalfWidth * 2, 4, 14), netMat);
  topNet.rotation.x = -Math.PI / 2;
  topNet.position.set(-depth / 2, goalHeight - 0.02, 0);

  const sideNetL = new THREE.Mesh(new THREE.PlaneGeometry(depth, goalHeight, 4, 6), netMat);
  sideNetL.position.set(-depth / 2, goalHeight / 2, -goalHalfWidth);
  const sideNetR = sideNetL.clone();
  sideNetR.position.z = goalHalfWidth;

  const triggerBox = new THREE.Mesh(
    new THREE.BoxGeometry(depth, goalHeight, goalHalfWidth * 2),
    new THREE.MeshBasicMaterial({
      color: teamId === 0 ? 0xd95333 : 0x3b9d6c,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    })
  );
  triggerBox.position.set(-depth / 2, goalHeight / 2, 0);
  triggerBox.visible = false;

  const triggerEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(depth, goalHeight, goalHalfWidth * 2)),
    new THREE.LineBasicMaterial({ color: teamId === 0 ? 0xf27658 : 0x74e3b0 })
  );
  triggerBox.add(triggerEdges);

  group.add(postL, postR, crossbar, rearBar, sideL, sideR, backNet, topNet, sideNetL, sideNetR, triggerBox);
  return { group, triggerBox, backNet };
}

export function buildKampungHouse(wallColor: number, roofColor: number): THREE.Group {
  const house = new THREE.Group();
  const w = 5.4;
  const h = 3.1;
  const d = 4.2;

  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.4, 0.35, d + 0.4),
    new THREE.MeshStandardMaterial({ color: 0x7a6c5d, roughness: 0.92 })
  );
  plinth.position.y = 0.175;
  plinth.receiveShadow = true;
  house.add(plinth);

  const walls = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.88 })
  );
  walls.position.y = 0.35 + h / 2;
  walls.castShadow = false;
  walls.receiveShadow = true;
  house.add(walls);

  const shape = new THREE.Shape();
  shape.moveTo(-d / 2 - 0.65, 0);
  shape.lineTo(0, 1.85);
  shape.lineTo(d / 2 + 0.65, 0);
  shape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(shape, { depth: w + 1.0, bevelEnabled: false });
  roofGeo.rotateY(Math.PI / 2);
  roofGeo.translate(-(w + 1.0) / 2, 0.35 + h - 0.05, 0);
  const roof = new THREE.Mesh(
    roofGeo,
    new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.82 })
  );
  roof.castShadow = false;
  roof.receiveShadow = true;
  house.add(roof);

  const door = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 1.9, 0.12),
    new THREE.MeshStandardMaterial({ color: 0x5c3c27, roughness: 0.72 })
  );
  door.position.set(-0.9, 1.3, d / 2 + 0.04);
  house.add(door);

  const winMat = new THREE.MeshStandardMaterial({ color: 0x3a4a58, roughness: 0.28, metalness: 0.3 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0xf1ece3, roughness: 0.65 });
  for (const wx of [1.05, 2.05]) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.92, 0.12), frameMat);
    frame.position.set(wx - 0.15, 1.95, d / 2 + 0.03);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.74, 0.14), winMat);
    pane.position.set(wx - 0.15, 1.95, d / 2 + 0.04);
    house.add(frame, pane);
  }

  const awning = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.92, 0.1, 1.05),
    new THREE.MeshStandardMaterial({ color: 0x4b5c49, roughness: 0.85 })
  );
  awning.position.set(0, 2.55, d / 2 + 0.48);
  awning.rotation.x = 0.22;
  house.add(awning);

  return house;
}

export function buildKampungTree(scale = 1, tint = 0): THREE.Group {
  const tree = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5d422c, roughness: 0.96 });
  const leafColor = tint === 0 ? 0x3b6e35 : tint === 1 ? 0x4c7a33 : 0x2f5c31;
  const leafMat = new THREE.MeshStandardMaterial({ color: leafColor, roughness: 0.94, flatShading: true });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.36, 2.9, 6), trunkMat);
  trunk.position.y = 1.45;
  tree.add(trunk);

  const puffGeos: THREE.BufferGeometry[] = [];
  const offsets = [
    { x: 0, y: 3.45, z: 0, r: 1.55 },
    { x: -0.95, y: 3.05, z: 0.45, r: 1.05 },
    { x: 0.92, y: 3.1, z: -0.35, r: 1.1 },
    { x: 0.1, y: 4.15, z: -0.25, r: 1.02 },
  ];
  offsets.forEach((o) => {
    const g = new THREE.DodecahedronGeometry(o.r, 1);
    g.translate(o.x, o.y, o.z);
    puffGeos.push(g);
  });
  const canopy = new THREE.Mesh(mergeAndDispose(puffGeos), leafMat);
  tree.add(canopy);

  tree.scale.setScalar(scale);
  return tree;
}

export function buildBambooFenceSegment(length: number): THREE.Group {
  const fence = new THREE.Group();
  const bambooMat = new THREE.MeshLambertMaterial({ color: 0x8f714a });
  const geos: THREE.BufferGeometry[] = [];

  const railTop = new THREE.CylinderGeometry(0.055, 0.055, length, 5);
  railTop.rotateZ(Math.PI / 2);
  railTop.translate(0, 0.88, 0);
  geos.push(railTop);

  const railMid = new THREE.CylinderGeometry(0.055, 0.055, length, 5);
  railMid.rotateZ(Math.PI / 2);
  railMid.translate(0, 0.48, 0);
  geos.push(railMid);

  const postCount = Math.max(2, Math.floor(length / 3.5) + 1);
  for (let i = 0; i < postCount; i++) {
    const x = -length / 2 + (i / (postCount - 1)) * length;
    const post = new THREE.CylinderGeometry(0.075, 0.085, 1.15, 5);
    post.translate(x, 0.575, 0);
    geos.push(post);
  }
  fence.add(new THREE.Mesh(mergeAndDispose(geos), bambooMat));
  return fence;
}

// Rural Indonesian kampung utility poles and sagging overhead cables.
export function buildKampungUtilityLine(spanLength: number): THREE.Group {
  const group = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x66513b, roughness: 0.94 });
  const weatheredMat = new THREE.MeshStandardMaterial({ color: 0x8a765d, roughness: 0.88 });
  const insulatorMat = new THREE.MeshStandardMaterial({ color: 0xaaa79a, roughness: 0.42 });
  const wireMat = new THREE.MeshStandardMaterial({ color: 0x282c2b, roughness: 0.72, metalness: 0.28 });
  const poleXs = [-spanLength / 2, 0, spanLength / 2];

  poleXs.forEach((x, index) => {
    const height = index === 1 ? 10.8 : 9.8;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.2, height, 7), poleMat);
    pole.position.set(x, height / 2, 0);
    pole.castShadow = true;
    group.add(pole);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.16, 0.18), weatheredMat);
    arm.position.set(x, height - 0.72, 0);
    arm.castShadow = true;
    group.add(arm);

    for (const offset of [-0.82, 0, 0.82]) {
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.34, 7), weatheredMat);
      pin.position.set(x + offset, height - 0.45, 0);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.12, 8), insulatorMat);
      cap.position.set(x + offset, height - 0.22, 0);
      group.add(pin, cap);
    }
  });

  // Three lightly sagging cable runs; each wire is one draw call.
  for (const offset of [-0.82, 0, 0.82]) {
    const points = [
      new THREE.Vector3(poleXs[0] + offset, 9.58, 0),
      new THREE.Vector3(poleXs[0] + spanLength * 0.25, 8.92, 0),
      new THREE.Vector3(0, 8.72, 0),
      new THREE.Vector3(poleXs[2] - spanLength * 0.25, 8.92, 0),
      new THREE.Vector3(poleXs[2] + offset, 9.58, 0),
    ];
    const curve = new THREE.CatmullRomCurve3(points);
    const wire = new THREE.Mesh(new THREE.TubeGeometry(curve, 28, 0.025, 5, false), wireMat);
    group.add(wire);
  }
  return group;
}

// Broad tropical banana leaves add varied silhouettes around kampung yards.
export function buildBananaPlant(scale = 1, tint = 0): THREE.Group {
  const plant = new THREE.Group();
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x6c7540, roughness: 0.9 });
  const leafMats = [
    new THREE.MeshStandardMaterial({ color: tint === 0 ? 0x3d743b : 0x4c7d3d, roughness: 0.92, side: THREE.DoubleSide }),
    new THREE.MeshStandardMaterial({ color: 0x5c8844, roughness: 0.94, side: THREE.DoubleSide }),
  ];
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 1.65, 6), stemMat);
  stem.position.y = 0.82;
  plant.add(stem);

  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2 + tint * 0.24;
    const length = 1.55 + (i % 3) * 0.18;
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(1, 7, 5), leafMats[i % 2]);
    leaf.scale.set(0.22, 0.055, length * 0.56);
    leaf.position.set(Math.cos(angle) * length * 0.35, 1.48 + (i % 3) * 0.09, Math.sin(angle) * length * 0.35);
    leaf.rotation.y = -angle;
    leaf.rotation.x = -0.16 - (i % 2) * 0.12;
    leaf.castShadow = true;
    plant.add(leaf);
  }
  plant.scale.setScalar(scale);
  return plant;
}

export function buildBambooClump(seed = 1, scale = 1): THREE.Group {
  const clump = new THREE.Group();
  let s = (seed * 9301 + 49297) % 233280;
  const rnd = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };

  const culmMat = new THREE.MeshStandardMaterial({ color: 0x62853e, roughness: 0.94 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x437033, roughness: 0.96, flatShading: true });
  const culmGeos: THREE.BufferGeometry[] = [];
  const leafGeos: THREE.BufferGeometry[] = [];
  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _e = new THREE.Euler();
  const _p = new THREE.Vector3();
  const _sc = new THREE.Vector3(1, 1, 1);

  const stalkCount = 5 + Math.floor(rnd() * 3);
  for (let i = 0; i < stalkCount; i++) {
    const angle = (i / stalkCount) * Math.PI * 2 + rnd() * 0.4;
    const rad = 0.25 + rnd() * 0.65;
    const height = 6.2 + rnd() * 3.4;
    const rx = (rnd() - 0.5) * 0.14;
    const rz = (rnd() - 0.5) * 0.14;
    const sx = Math.cos(angle) * rad;
    const sz = Math.sin(angle) * rad;

    _e.set(rx, 0, rz);
    _q.setFromEuler(_e);
    _p.set(sx, 0, sz);
    _sc.set(1, 1, 1);
    _m.compose(_p, _q, _sc);

    const culm = new THREE.CylinderGeometry(0.085, 0.135, height, 5);
    culm.translate(0, height / 2, 0);
    culm.applyMatrix4(_m);
    culmGeos.push(culm);

    for (let c = 0; c < 3; c++) {
      const puff = new THREE.DodecahedronGeometry(0.75 + rnd() * 0.42, 0);
      puff.scale(1.25, 0.62, 1.05);
      puff.rotateX(rnd() * 0.5);
      puff.rotateY(rnd() * Math.PI);
      puff.rotateZ(rnd() * 0.5);
      puff.translate((rnd() - 0.5) * 0.9, height - 1.4 + c * 0.72, (rnd() - 0.5) * 0.9);
      puff.applyMatrix4(_m);
      leafGeos.push(puff);
    }
  }

  clump.add(new THREE.Mesh(mergeAndDispose(culmGeos), culmMat));
  clump.add(new THREE.Mesh(mergeAndDispose(leafGeos), leafMat));
  clump.scale.setScalar(scale);
  return clump;
}

// Pohon kelapa khas lingkungan kampung TARKAM SORE (merged to 2 draw calls!)
export function buildCoconutTree(scale = 1, lean = 0.14): THREE.Group {
  const tree = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7b5d3f, roughness: 0.96 });
  const frondMat = new THREE.MeshStandardMaterial({ color: 0x35783d, roughness: 0.95, flatShading: true });
  const trunkGeos: THREE.BufferGeometry[] = [];
  const frondGeos: THREE.BufferGeometry[] = [];

  const segs = 7;
  let curX = 0;
  let curY = 0;
  for (let i = 0; i < segs; i++) {
    const h = 0.98;
    const rTop = 0.24 - i * 0.018;
    const rBot = 0.28 - i * 0.018;
    const seg = new THREE.CylinderGeometry(rTop, rBot, h, 6);
    const tilt = lean * (i / segs) * 1.4;
    seg.rotateZ(-tilt);
    seg.translate(curX, curY + h / 2, 0);
    trunkGeos.push(seg);
    curX += Math.sin(tilt) * h * 0.72;
    curY += Math.cos(tilt) * h * 0.96;
  }

  for (let c = 0; c < 4; c++) {
    const ca = (c / 4) * Math.PI * 2;
    const nut = new THREE.SphereGeometry(0.18, 6, 5);
    nut.translate(curX + Math.cos(ca) * 0.28, curY - 0.18, Math.sin(ca) * 0.28);
    frondGeos.push(nut);
  }

  const frondCount = 8;
  for (let i = 0; i < frondCount; i++) {
    const a = (i / frondCount) * Math.PI * 2;
    const bladeA = new THREE.BoxGeometry(0.32, 0.06, 1.85);
    bladeA.rotateX(-0.18);
    bladeA.translate(0, 0.22, 0.95);
    bladeA.rotateY(a);
    bladeA.translate(curX, curY + 0.05, 0);
    frondGeos.push(bladeA);

    const bladeB = new THREE.BoxGeometry(0.24, 0.05, 1.45);
    bladeB.rotateX(0.42);
    bladeB.translate(0, -0.2, 2.38);
    bladeB.rotateY(a);
    bladeB.translate(curX, curY + 0.05, 0);
    frondGeos.push(bladeB);
  }

  tree.add(new THREE.Mesh(mergeAndDispose(trunkGeos), trunkMat));
  tree.add(new THREE.Mesh(mergeAndDispose(frondGeos), frondMat));
  tree.scale.setScalar(scale);
  return tree;
}

// Warung kopi & jajan pinggir lapangan khas TARKAM SORE
export function buildWarungKampung(): { group: THREE.Group; lanternGlow: THREE.MeshBasicMaterial } {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c5032, roughness: 0.9 });
  const counterMat = new THREE.MeshStandardMaterial({ color: 0x9b6b43, roughness: 0.85 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x26593d, roughness: 0.86 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x8f432e, roughness: 0.78 });
  const tarpMat = new THREE.MeshStandardMaterial({ color: 0x2a6194, roughness: 0.8 });
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 256;
  signCanvas.height = 64;
  const sctx = signCanvas.getContext('2d')!;
  sctx.fillStyle = '#1D4631';
  sctx.fillRect(0, 0, 256, 64);
  sctx.strokeStyle = '#F2C14E';
  sctx.lineWidth = 4;
  sctx.strokeRect(4, 4, 248, 56);
  sctx.fillStyle = '#F3EFE8';
  sctx.font = '700 28px "Barlow Condensed", sans-serif';
  sctx.textAlign = 'center';
  sctx.textBaseline = 'middle';
  sctx.fillText('WARUNG SORE', 128, 34);
  const signTex = new THREE.CanvasTexture(signCanvas);
  signTex.colorSpace = THREE.SRGBColorSpace;
  const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.65 });

  // Base platform
  const base = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.22, 3.2), new THREE.MeshStandardMaterial({ color: 0x73675a, roughness: 0.95 }));
  base.position.y = 0.11;
  base.receiveShadow = true;
  g.add(base);

  // Back & side wooden walls
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.5, 0.18), wallMat);
  backWall.position.set(0, 1.45, -1.25);
  backWall.castShadow = false;
  const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.5, 2.6), wallMat);
  sideL.position.set(-2.35, 1.45, -0.05);
  sideL.castShadow = false;
  const sideR = sideL.clone();
  sideR.position.x = 2.35;
  g.add(backWall, sideL, sideR);

  // Service counter
  const counter = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.96, 0.65), counterMat);
  counter.position.set(0, 0.7, 0.85);
  counter.castShadow = false;
  counter.receiveShadow = true;
  g.add(counter);

  // Colorful drink/snack jars on counter
  const jarColors = [0xe8a832, 0xd95333, 0x3b82f6, 0x22c55e, 0xf2ede2];
  jarColors.forEach((jc, idx) => {
    const jar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, 0.28, 8),
      new THREE.MeshStandardMaterial({ color: jc, roughness: 0.4 })
    );
    jar.position.set(-1.6 + idx * 0.42, 1.32, 0.85);
    g.add(jar);
  });

  // Corrugated roof + blue rain tarp awning
  const roof = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.14, 3.6), roofMat);
  roof.position.set(0, 2.86, 0.05);
  roof.rotation.x = 0.12;
  roof.castShadow = false;
  const tarp = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.06, 1.4), tarpMat);
  tarp.position.set(0, 2.52, 2.02);
  tarp.rotation.x = 0.36;
  tarp.castShadow = false;
  g.add(roof, tarp);

  // Wooden front posts + signboard
  for (const px of [-2.3, 2.3]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 2.7, 6), woodMat);
    post.position.set(px, 1.45, 1.25);
    g.add(post);
  }
  const sign = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.62, 0.08), signMat);
  sign.position.set(0, 2.95, 1.45);
  g.add(sign);

  // Wooden bench in front for spectators
  const bench = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.1, 0.45), woodMat);
  bench.position.set(0, 0.48, 2.05);
  bench.castShadow = false;
  for (const lx of [-1.25, 1.25]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.45, 0.38), woodMat);
    leg.position.set(lx, 0.22, 2.05);
    g.add(leg);
  }
  g.add(bench);

  // Hanging tungsten bulb that glows warmly at dusk / Maghrib
  const lanternGlow = new THREE.MeshBasicMaterial({ color: 0xffd27a });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), lanternGlow);
  bulb.position.set(0, 2.32, 1.2);
  g.add(bulb);

  return { group: g, lanternGlow };
}

// Warm kampung festival string lights along the far fence line (merged bulbs = 2 draw calls!)
export function buildStringLights(spanLength: number): { group: THREE.Group; bulbMat: THREE.MeshBasicMaterial } {
  const g = new THREE.Group();
  const wireMat = new THREE.MeshBasicMaterial({ color: 0x2a241f });
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffe4a0 });
  const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, spanLength, 4), wireMat);
  wire.rotation.z = Math.PI / 2;
  g.add(wire);

  const count = 14;
  const bulbGeos: THREE.BufferGeometry[] = [];
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const x = -spanLength / 2 + t * spanLength;
    const sag = Math.sin(t * Math.PI) * 0.42;
    const b = new THREE.SphereGeometry(0.085, 5, 4);
    b.translate(x, -0.14 - sag, 0);
    bulbGeos.push(b);
  }
  g.add(new THREE.Mesh(mergeAndDispose(bulbGeos), bulbMat));
  return { group: g, bulbMat };
}

// Distant rolling tropical village hills wrapping the horizon (merged into 2 draw calls!)
export function buildDistantHills(): THREE.Group {
  const g = new THREE.Group();
  const farMat = new THREE.MeshStandardMaterial({ color: 0x4b5c47, roughness: 1, fog: true, flatShading: true });
  const midMat = new THREE.MeshStandardMaterial({ color: 0x3f543b, roughness: 1, fog: true, flatShading: true });
  const farGeos: THREE.BufferGeometry[] = [];
  const midGeos: THREE.BufferGeometry[] = [];
  const hills: [number, number, number, number, number, boolean][] = [
    [-78, -4, -74, 38, 17, true],
    [-30, -4, -84, 46, 21, true],
    [22, -4, -86, 42, 19, true],
    [72, -4, -76, 40, 18, true],
    [-56, -3, -68, 28, 12, false],
    [0, -3, -72, 34, 14, false],
    [50, -3, -66, 30, 13, false],
    [-96, -4, -20, 28, 14, true],
    [96, -4, -20, 28, 14, true],
  ];
  hills.forEach(([x, y, z, r, h, isFar]) => {
    const mound = new THREE.SphereGeometry(r, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5);
    mound.scale(1.25, h / r, 0.72);
    mound.translate(x, y, z);
    if (isFar) farGeos.push(mound);
    else midGeos.push(mound);
  });
  g.add(new THREE.Mesh(mergeAndDispose(farGeos), farMat));
  g.add(new THREE.Mesh(mergeAndDispose(midGeos), midMat));
  return g;
}

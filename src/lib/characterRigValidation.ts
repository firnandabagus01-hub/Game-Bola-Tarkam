export interface RigBoneAudit {
  present: string[];
  missingBody: string[];
  missing: string[];
  missingFingerSegments: string[];
  missingToeSegments: string[];
  toeBaseOnly: string[];
  complete: boolean;
}

const normalize = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '');

function hasSide(name: string, side: 'left' | 'right'): boolean {
  const n = normalize(name);
  return side === 'left'
    ? n.includes('left') || /(?:^|bip\d*)l(?=[a-z])/.test(n)
    : n.includes('right') || /(?:^|bip\d*)r(?=[a-z])/.test(n);
}

function findSideBone(names: Set<string>, side: 'left' | 'right', suffix: RegExp): boolean {
  return [...names].some((name) => hasSide(name, side) && suffix.test(name));
}

export function auditHumanoidBoneNames(rawNames: readonly string[]): RigBoneAudit {
  const names = new Set(rawNames.map(normalize));
  const present: string[] = [];
  const missingBody: string[] = [];
  const requireBone = (label: string, predicate: (name: string) => boolean) => {
    if ([...names].some(predicate)) present.push(label);
    else missingBody.push(label);
  };

  requireBone('hips/pelvis', (n) => /(?:hips|pelvis)$/.test(n));
  requireBone('spine', (n) => /spine$/.test(n));
  requireBone('upper spine/chest', (n) => /(?:spine2|chest)$/.test(n));
  requireBone('neck', (n) => /neck$/.test(n));
  requireBone('head', (n) => /head$/.test(n));

  for (const side of ['left', 'right'] as const) {
    requireBone(side + ' shoulder/clavicle', (n) => hasSide(n, side) && /(?:shoulder|clavicle)$/.test(n));
    requireBone(side + ' upper arm', (n) => hasSide(n, side) && /(?:upperarm|arm)$/.test(n) && !/forearm/.test(n));
    requireBone(side + ' forearm', (n) => hasSide(n, side) && /(?:forearm|lowerarm)$/.test(n));
    requireBone(side + ' hand/wrist', (n) => hasSide(n, side) && /hand$/.test(n));
    requireBone(side + ' thigh', (n) => hasSide(n, side) && /(?:upperleg|upleg|thigh)$/.test(n));
    requireBone(side + ' knee/lower leg', (n) => hasSide(n, side) && /(?:lowerleg|leg|calf)$/.test(n) && !/(?:upperleg|upleg)$/.test(n));
    requireBone(side + ' foot/ankle', (n) => hasSide(n, side) && /foot$/.test(n));
  }

  const missingFingerSegments: string[] = [];
  const fingerLabels = ['thumb', 'index', 'middle', 'ring', 'pinky'];
  for (const side of ['left', 'right'] as const) {
    for (let finger = 0; finger < 5; finger++) {
      for (let segment = 0; segment < 3; segment++) {
        const bipSuffix = finger === 0
          ? segment === 0 ? /finger0$/ : segment === 1 ? /finger01$/ : /finger02$/
          : new RegExp('finger' + finger + (segment === 0 ? '' : String(segment)) + '$');
        const standardSuffix = new RegExp(side + 'hand' + fingerLabels[finger] + (segment + 1) + '$');
        const found = findSideBone(names, side, bipSuffix) || [...names].some((name) => standardSuffix.test(name));
        if (!found) missingFingerSegments.push(side + ' ' + fingerLabels[finger] + ' segment ' + (segment + 1));
      }
    }
  }

  const missingToeSegments: string[] = [];
  const toeBaseOnly: string[] = [];
  for (const side of ['left', 'right'] as const) {
    const hasToeBase = findSideBone(names, side, /toe(?:base|0)?$/);
    const hasToeEnd = findSideBone(names, side, /toe(?:end|tip)$/);
    if (!hasToeBase) missingToeSegments.push(side + ' toe base');
    if (!hasToeEnd) {
      missingToeSegments.push(side + ' toe end');
      if (hasToeBase) toeBaseOnly.push(side);
    }
  }

  const allMissing = [
    ...missingBody,
    ...missingFingerSegments.map((value) => 'finger: ' + value),
    ...missingToeSegments.map((value) => 'toe: ' + value),
  ];
  return { present, missingBody, missing: allMissing, missingFingerSegments, missingToeSegments, toeBaseOnly, complete: allMissing.length === 0 };
}

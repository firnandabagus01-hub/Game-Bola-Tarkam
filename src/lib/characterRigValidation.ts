export interface RigBoneAudit {
  present: string[];
  missingBody: string[];
  missing: string[];
  missingFingerSegments: string[];
  missingToeSegments: string[];
  complete: boolean;
}

const normalize = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '');

function findBone(names: Set<string>, patterns: RegExp[]): boolean {
  return [...names].some((name) => patterns.some((pattern) => pattern.test(name)));
}

export function auditHumanoidBoneNames(rawNames: readonly string[]): RigBoneAudit {
  const names = new Set(rawNames.map(normalize));
  const present: string[] = [];
  const missingBody: string[] = [];
  const requireBone = (label: string, patterns: RegExp[]) => {
    if (findBone(names, patterns)) present.push(label);
    else missingBody.push(label);
  };

  requireBone('hips/pelvis', [/hips$/, /pelvis$/]);
  requireBone('spine', [/spine$/]);
  requireBone('upper spine/chest', [/spine2$/, /chest$/]);
  requireBone('neck', [/neck$/]);
  requireBone('head', [/head$/]);

  for (const side of ['left', 'right']) {
    requireBone(`${side} shoulder/clavicle`, [new RegExp(`${side}.*(shoulder|clavicle)$`)]);
    requireBone(`${side} upper arm`, [new RegExp(`${side}.*(arm|upperarm)$`)]);
    requireBone(`${side} forearm`, [new RegExp(`${side}.*(forearm|lowerarm)$`)]);
    requireBone(`${side} hand/wrist`, [new RegExp(`${side}.*hand$`)]);
    requireBone(`${side} thigh`, [new RegExp(`${side}.*(upleg|thigh)$`)]);
    requireBone(`${side} knee/lower leg`, [new RegExp(`${side}.*(leg|calf)$`)]);
    requireBone(`${side} foot/ankle`, [new RegExp(`${side}.*foot$`)]);
  }

  const missingFingerSegments: string[] = [];
  for (const side of ['left', 'right']) {
    for (const finger of ['thumb', 'index', 'middle', 'ring', 'pinky']) {
      for (const segment of [1, 2, 3]) {
        const pattern = new RegExp(`${side}.*hand${finger}${segment}$`);
        if (!findBone(names, [pattern])) missingFingerSegments.push(`${side} ${finger} segment ${segment}`);
      }
    }
  }

  const missingToeSegments: string[] = [];
  for (const side of ['left', 'right']) {
    const hasToeBase = findBone(names, [new RegExp(`${side}.*toebase$`), new RegExp(`${side}.*toe$`)]);
    const hasToeEnd = findBone(names, [new RegExp(`${side}.*toe(end)?_?end$`), new RegExp(`${side}.*toeend$`)]);
    if (!hasToeBase) missingToeSegments.push(`${side} toe base`);
    if (!hasToeEnd) missingToeSegments.push(`${side} toe end`);
  }

  const allMissing = [
    ...missingBody,
    ...missingFingerSegments.map((value) => `finger: ${value}`),
    ...missingToeSegments.map((value) => `toe: ${value}`),
  ];
  return { present, missingBody, missing: allMissing, missingFingerSegments, missingToeSegments, complete: allMissing.length === 0 };
}

export interface CharacterRigMatch {
  sourceName: string;
  sourceBones: number;
  matchedBones: number;
  targetBones: number;
  sourceAnimations: number;
  unmatchedTarget: string[];
}

const clean = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '');

function sideOf(name: string): 'left' | 'right' | '' {
  const n = clean(name);
  if (n.includes('left') || /(?:^|bip\d*)l(?:[a-z]|$)/.test(n)) return 'left';
  if (n.includes('right') || /(?:^|bip\d*)r(?:[a-z]|$)/.test(n)) return 'right';
  return '';
}

export function canonicalHumanoidBone(name: string): string {
  const n = clean(name);
  const side = sideOf(name);
  const prefix = side ? side : '';
  if (/(hips|pelvis)$/.test(n)) return 'hips';
  if (/spine2$/.test(n) || /chest$/.test(n)) return 'chest';
  if (/spine$/.test(n)) return 'spine';
  if (/neck$/.test(n)) return 'neck';
  if (/head$/.test(n)) return 'head';
  if (/(shoulder|clavicle)$/.test(n)) return prefix + 'shoulder';
  if (/(forearm|lowerarm)$/.test(n)) return prefix + 'forearm';
  if (/(upperarm|arm)$/.test(n)) return prefix + 'upperarm';
  if (/hand$/.test(n)) return prefix + 'hand';
  if (/(upperleg|upleg|thigh)$/.test(n)) return prefix + 'upperleg';
  if (/(lowerleg|calf|leg)$/.test(n)) return prefix + 'lowerleg';
  if (/foot$/.test(n)) return prefix + 'foot';
  if (/toe/.test(n)) return prefix + 'toe';
  return '';
}

export function auditAnimationRigCompatibility(
  sourceName: string,
  sourceBoneNames: readonly string[],
  targetBoneNames: readonly string[],
  sourceAnimations: number,
): CharacterRigMatch {
  const source = new Set(sourceBoneNames.map(canonicalHumanoidBone).filter(Boolean));
  const target = targetBoneNames.map((name) => ({ name, key: canonicalHumanoidBone(name) })).filter((bone) => bone.key);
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

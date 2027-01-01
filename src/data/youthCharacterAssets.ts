/**
 * Male child/teen character intake catalogue.
 * Candidates stay quarantined until the GLB's actual skeleton is inspected.
 * Bone count alone never proves complete fingers, toes, or face rigging.
 */
export type YouthAssetStatus = 'candidate' | 'imported' | 'rig-passed' | 'motion-passed' | 'approved';
export type RigCompleteness = 'unverified' | 'complete';
export type ToeRigStatus = 'unverified' | 'base-only' | 'complete';

export interface YouthCharacterAsset {
  id: string;
  displayName: string;
  sourceUrl: string;
  licenseUrl: string;
  license: 'MIT' | 'CC BY 4.0';
  bodyPresentation: 'teen-boy' | 'child-boy' | 'adult-reference';
  defaultTriangles: number;
  boneCount: number;
  fingerBones: 'unverified' | 'complete';
  toeBones: ToeRigStatus;
  faceBones: 'unverified' | 'complete';
  rigCompleteness: RigCompleteness;
  includedAnimations: number;
  status: YouthAssetStatus;
  localGlb?: string;
}

export const YOUTH_CHARACTER_ASSETS: readonly YouthCharacterAsset[] = [
  {
    id: 'codelove-male-child-01',
    displayName: 'Male Child 01',
    sourceUrl: 'https://models.codelove.in/models/male-child-01/',
    licenseUrl: 'https://models.codelove.in/licensing/',
    license: 'MIT',
    bodyPresentation: 'child-boy',
    defaultTriangles: 6660,
    boneCount: 80,
    fingerBones: 'complete',
    toeBones: 'base-only',
    faceBones: 'unverified',
    rigCompleteness: 'unverified',
    includedAnimations: 0,
    status: 'imported',
    localGlb: '/models/youth/Male_Child_01.glb',
  },
  {
    id: 'codelove-male-child-02',
    displayName: 'Male Child 02',
    sourceUrl: 'https://models.codelove.in/models/male-child-02/',
    licenseUrl: 'https://models.codelove.in/licensing/',
    license: 'MIT',
    bodyPresentation: 'child-boy',
    defaultTriangles: 7310,
    boneCount: 80,
    fingerBones: 'complete',
    toeBones: 'base-only',
    faceBones: 'unverified',
    rigCompleteness: 'unverified',
    includedAnimations: 0,
    status: 'imported',
    localGlb: '/models/youth/Male_Child_02.glb',
  },
  {
    id: 'codelove-sports-male-02',
    displayName: 'Sports Male 02',
    sourceUrl: 'https://models.codelove.in/models/sports-male-02/',
    licenseUrl: 'https://models.codelove.in/licensing/',
    license: 'MIT',
    bodyPresentation: 'adult-reference',
    defaultTriangles: 0,
    boneCount: 80,
    fingerBones: 'complete',
    toeBones: 'base-only',
    faceBones: 'unverified',
    rigCompleteness: 'unverified',
    includedAnimations: 0,
    status: 'imported',
    localGlb: '/models/youth/Sports_Male_02.glb',
  },
] as const;

export interface TeamCharacterAssignment {
  teamId: string;
  playerId: string;
  assetId: string;
}

export function validateUniqueTeamCharacterAssignments(
  assignments: readonly TeamCharacterAssignment[],
  assets: readonly YouthCharacterAsset[] = YOUTH_CHARACTER_ASSETS,
): string[] {
  const errors: string[] = [];
  const knownAssets = new Map(assets.map((asset) => [asset.id, asset]));
  const seenPlayers = new Set<string>();
  const seenAssets = new Map<string, string>();

  for (const assignment of assignments) {
    const playerKey = `${assignment.teamId}:${assignment.playerId}`;
    if (seenPlayers.has(playerKey)) errors.push(`Duplicate player identity: ${playerKey}`);
    seenPlayers.add(playerKey);

    const asset = knownAssets.get(assignment.assetId);
    if (!asset) {
      errors.push(`Unknown character asset: ${assignment.assetId}`);
      continue;
    }
    if (
      asset.bodyPresentation === 'adult-reference' ||
      asset.status !== 'approved' ||
      !asset.localGlb ||
      asset.rigCompleteness !== 'complete' ||
      asset.fingerBones !== 'complete' ||
      asset.toeBones !== 'complete' ||
      asset.faceBones !== 'complete'
    ) {
      errors.push(`Character asset has not passed complete head-to-toe rig QA: ${assignment.assetId}`);
    }

    const previousOwner = seenAssets.get(assignment.assetId);
    if (previousOwner) {
      errors.push(`Visible character mesh reused: ${assignment.assetId} is assigned to both ${previousOwner} and ${assignment.teamId}`);
    } else {
      seenAssets.set(assignment.assetId, assignment.teamId);
    }
  }
  return errors;
}

export function isTeamRosterReady(
  teamId: string,
  assignments: readonly TeamCharacterAssignment[],
  requiredPlayers = 10,
): boolean {
  const teamAssignments = assignments.filter((entry) => entry.teamId === teamId);
  if (teamAssignments.length !== requiredPlayers) return false;
  if (validateUniqueTeamCharacterAssignments(assignments).length > 0) return false;
  return teamAssignments.every((entry) => {
    const asset = YOUTH_CHARACTER_ASSETS.find((candidate) => candidate.id === entry.assetId);
    return Boolean(
      asset?.bodyPresentation !== 'adult-reference' &&
      asset?.status === 'approved' &&
      asset.localGlb &&
      asset.rigCompleteness === 'complete' &&
      asset.fingerBones === 'complete' &&
      asset.toeBones === 'complete' &&
      asset.faceBones === 'complete',
    );
  });
}

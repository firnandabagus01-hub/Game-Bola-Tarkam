/**
 * Free youth/teen character intake catalogue.
 *
 * IMPORTANT:
 * - These are candidate source records, NOT local production assets yet.
 * - Never point the match renderer at a candidate until its GLB is downloaded,
 *   checked into public/models/youth-candidates/, and passes visual + motion QA.
 * - Poly Molly's standard rig has 25 humanoid bones and NO finger bones.
 */

export type YouthAssetStatus = 'candidate' | 'imported' | 'rig-passed' | 'motion-passed' | 'approved';

export interface YouthCharacterAsset {
  id: string;
  displayName: string;
  sourceUrl: string;
  licenseUrl: string;
  license: 'Poly Molly Free License';
  bodyPresentation: 'teen-boy' | 'teen-girl' | 'child-boy' | 'child-girl';
  defaultTriangles: number;
  humanoidBones: 25;
  fingerBones: false;
  includedAnimations: number;
  status: YouthAssetStatus;
  localGlb?: string;
}

/**
 * Each entry is a separately listed character asset with its own appearance.
 * A shared skeleton standard is intentional; visible meshes must remain unique.
 * Triangle/animation figures are the source page's default export values.
 */
export const YOUTH_CHARACTER_ASSETS: readonly YouthCharacterAsset[] = [
  {
    id: 'pm-athlete-teen-boy',
    displayName: 'Athlete (teen boy)',
    sourceUrl: 'https://polymolly.dev/characters/athlete',
    licenseUrl: 'https://polymolly.dev/license',
    license: 'Poly Molly Free License',
    bodyPresentation: 'teen-boy',
    defaultTriangles: 2304,
    humanoidBones: 25,
    fingerBones: false,
    includedAnimations: 34,
    status: 'candidate',
  },
  {
    id: 'pm-teen-learner-boy',
    displayName: 'Teen learner',
    sourceUrl: 'https://polymolly.dev/characters/teen-learner',
    licenseUrl: 'https://polymolly.dev/license',
    license: 'Poly Molly Free License',
    bodyPresentation: 'teen-boy',
    defaultTriangles: 2932,
    humanoidBones: 25,
    fingerBones: false,
    includedAnimations: 34,
    status: 'candidate',
  },
  {
    id: 'pm-teen-learner-girl',
    displayName: 'Teen learner (girl)',
    sourceUrl: 'https://polymolly.dev/characters/teen-learner-f',
    licenseUrl: 'https://polymolly.dev/license',
    license: 'Poly Molly Free License',
    bodyPresentation: 'teen-girl',
    defaultTriangles: 3048,
    humanoidBones: 25,
    fingerBones: false,
    includedAnimations: 34,
    status: 'candidate',
  },
  {
    id: 'pm-schoolboy',
    displayName: 'Schoolboy',
    sourceUrl: 'https://polymolly.dev/characters/schoolboy',
    licenseUrl: 'https://polymolly.dev/license',
    license: 'Poly Molly Free License',
    bodyPresentation: 'child-boy',
    defaultTriangles: 2692,
    humanoidBones: 25,
    fingerBones: false,
    includedAnimations: 30,
    status: 'candidate',
  },
  {
    id: 'pm-schoolgirl',
    displayName: 'Schoolgirl',
    sourceUrl: 'https://polymolly.dev/characters/schoolgirl',
    licenseUrl: 'https://polymolly.dev/license',
    license: 'Poly Molly Free License',
    bodyPresentation: 'child-girl',
    defaultTriangles: 3556,
    humanoidBones: 25,
    fingerBones: false,
    includedAnimations: 14,
    status: 'candidate',
  },
  {
    id: 'pm-high-school-boy',
    displayName: 'High-school student',
    sourceUrl: 'https://polymolly.dev/characters/student-jp',
    licenseUrl: 'https://polymolly.dev/license',
    license: 'Poly Molly Free License',
    bodyPresentation: 'teen-boy',
    defaultTriangles: 3808,
    humanoidBones: 25,
    fingerBones: false,
    includedAnimations: 23,
    status: 'candidate',
  },
  {
    id: 'pm-high-school-girl',
    displayName: 'High-school student (girl)',
    sourceUrl: 'https://polymolly.dev/characters/student-jp-f',
    licenseUrl: 'https://polymolly.dev/license',
    license: 'Poly Molly Free License',
    bodyPresentation: 'teen-girl',
    defaultTriangles: 3508,
    humanoidBones: 25,
    fingerBones: false,
    includedAnimations: 20,
    status: 'candidate',
  },
  {
    id: 'pm-y2k-teen-boy',
    displayName: 'Y2K teen',
    sourceUrl: 'https://polymolly.dev/characters/y2k-teen',
    licenseUrl: 'https://polymolly.dev/license',
    license: 'Poly Molly Free License',
    bodyPresentation: 'teen-boy',
    defaultTriangles: 3212,
    humanoidBones: 25,
    fingerBones: false,
    includedAnimations: 34,
    status: 'candidate',
  },
  {
    id: 'pm-y2k-teen-girl',
    displayName: 'Y2K teen (girl)',
    sourceUrl: 'https://polymolly.dev/characters/y2k-teen-f',
    licenseUrl: 'https://polymolly.dev/license',
    license: 'Poly Molly Free License',
    bodyPresentation: 'teen-girl',
    defaultTriangles: 2640,
    humanoidBones: 25,
    fingerBones: false,
    includedAnimations: 34,
    status: 'candidate',
  },
  {
    id: 'pm-arcade-teen',
    displayName: 'Arcade teen',
    sourceUrl: 'https://polymolly.dev/characters/arcade-teen',
    licenseUrl: 'https://polymolly.dev/license',
    license: 'Poly Molly Free License',
    bodyPresentation: 'teen-boy',
    defaultTriangles: 3052,
    humanoidBones: 25,
    fingerBones: false,
    includedAnimations: 34,
    status: 'candidate',
  },
  {
    id: 'pm-squire-teen',
    displayName: 'Squire',
    sourceUrl: 'https://polymolly.dev/characters/squire',
    licenseUrl: 'https://polymolly.dev/license',
    license: 'Poly Molly Free License',
    bodyPresentation: 'teen-boy',
    defaultTriangles: 3520,
    humanoidBones: 25,
    fingerBones: false,
    includedAnimations: 22,
    status: 'candidate',
  },
  {
    id: 'pm-ski-kid',
    displayName: 'Ski kid',
    sourceUrl: 'https://polymolly.dev/characters/ski-kid',
    licenseUrl: 'https://polymolly.dev/license',
    license: 'Poly Molly Free License',
    bodyPresentation: 'child-boy',
    defaultTriangles: 3904,
    humanoidBones: 25,
    fingerBones: false,
    includedAnimations: 30,
    status: 'candidate',
  },
  {
    id: 'pm-wasteland-kid',
    displayName: 'Wasteland kid',
    sourceUrl: 'https://polymolly.dev/characters/wasteland-kid',
    licenseUrl: 'https://polymolly.dev/license',
    license: 'Poly Molly Free License',
    bodyPresentation: 'child-boy',
    defaultTriangles: 3536,
    humanoidBones: 25,
    fingerBones: false,
    includedAnimations: 30,
    status: 'candidate',
  },
] as const;

export interface TeamCharacterAssignment {
  teamId: string;
  playerId: string;
  assetId: string;
}

/**
 * Prevents a team from reusing one visible model for multiple players and
 * prevents two teams in the same save from sharing a visible character mesh.
 */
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
    if (seenPlayers.has(playerKey)) {
      errors.push(`Duplicate player identity: ${playerKey}`);
    }
    seenPlayers.add(playerKey);

    const asset = knownAssets.get(assignment.assetId);
    if (!asset) {
      errors.push(`Unknown character asset: ${assignment.assetId}`);
      continue;
    }
    if (asset.status !== 'approved' || !asset.localGlb) {
      errors.push(`Character asset is not approved/imported: ${assignment.assetId}`);
    }

    const previousOwner = seenAssets.get(assignment.assetId);
    if (previousOwner) {
      errors.push(
        `Visible character mesh reused: ${assignment.assetId} is assigned to both ${previousOwner} and ${assignment.teamId}`,
      );
    } else {
      seenAssets.set(assignment.assetId, assignment.teamId);
    }
  }

  return errors;
}

/** A roster cannot be considered ready merely because it has enough player slots. */
export function isTeamRosterReady(
  teamId: string,
  assignments: readonly TeamCharacterAssignment[],
  requiredPlayers = 10,
): boolean {
  const teamAssignments = assignments.filter((entry) => entry.teamId === teamId);
  if (teamAssignments.length !== requiredPlayers) return false;
  if (validateUniqueTeamCharacterAssignments(teamAssignments).length > 0) return false;
  return teamAssignments.every((entry) => {
    const asset = YOUTH_CHARACTER_ASSETS.find((candidate) => candidate.id === entry.assetId);
    return Boolean(asset?.status === 'approved' && asset.localGlb);
  });
}

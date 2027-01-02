import type { TarkamSkillId } from './tarkamModels';
import type { RiggedAnimKey } from './tarkamRiggedModels';

export interface CharacterCelebrationStyle {
  animation: Extract<RiggedAnimKey, 'wave' | 'walk' | 'run' | 'runBack'>;
  bounce: number;
  spin: number;
  lean: number;
  speed: number;
}

const SIGNATURE_SKILLS: Record<string, TarkamSkillId> = {
  Budi: 'keeper_distribution', Udin: 'nutmeg', Rizky: 'rainbow_flick', Dika: 'step_over', Bagas: 'power_shot', Rendi: 'rabona',
  Joko: 'heel_flick', Asep: 'elastico', Tono: 'roulette', Farhan: 'bicycle_kick', Gilang: 'body_feint', Wahyu: 'croqueta',
  Ilham: 'step_over', Damar: 'power_shot', Fikri: 'nutmeg', Aldi: 'rabona',
  Raka: 'rainbow_flick', Yoga: 'keeper_distribution', Rian: 'elastico', Eko: 'heel_flick',
};

const CELEBRATIONS: Record<string, CharacterCelebrationStyle> = {
  Budi: { animation: 'wave', bounce: 0.08, spin: 0.05, lean: 0.02, speed: 0.92 },
  Udin: { animation: 'walk', bounce: 0.13, spin: 0.32, lean: 0.08, speed: 1.14 },
  Rizky: { animation: 'run', bounce: 0.28, spin: 0.55, lean: 0.06, speed: 1.24 },
  Dika: { animation: 'runBack', bounce: 0.16, spin: -0.42, lean: -0.1, speed: 1.08 },
  Bagas: { animation: 'wave', bounce: 0.2, spin: 0.9, lean: 0.03, speed: 1.34 },
  Rendi: { animation: 'run', bounce: 0.21, spin: -0.68, lean: 0.09, speed: 1.18 },
  Joko: { animation: 'walk', bounce: 0.22, spin: -0.82, lean: 0.1, speed: 1.1 },
  Asep: { animation: 'run', bounce: 0.12, spin: 1.18, lean: -0.08, speed: 1.06 },
  Tono: { animation: 'runBack', bounce: 0.25, spin: -1.02, lean: 0.12, speed: 1.2 },
  Farhan: { animation: 'wave', bounce: 0.3, spin: 1.55, lean: -0.12, speed: 1.26 },
  Gilang: { animation: 'walk', bounce: 0.19, spin: -1.42, lean: 0.1, speed: 0.96 },
  Wahyu: { animation: 'runBack', bounce: 0.18, spin: 0.72, lean: -0.06, speed: 1.12 },
  Ilham: { animation: 'run', bounce: 0.14, spin: -0.28, lean: 0.04, speed: 1.04 },
  Damar: { animation: 'walk', bounce: 0.1, spin: 0.42, lean: -0.02, speed: 0.98 },
  Fikri: { animation: 'wave', bounce: 0.23, spin: -0.9, lean: 0.08, speed: 1.18 },
  Aldi: { animation: 'runBack', bounce: 0.26, spin: 0.8, lean: -0.09, speed: 1.22 },
  Raka: { animation: 'run', bounce: 0.18, spin: 1.02, lean: 0.06, speed: 1.16 },
  Yoga: { animation: 'wave', bounce: 0.07, spin: -0.16, lean: 0.02, speed: 0.94 },
  Rian: { animation: 'walk', bounce: 0.16, spin: 0.64, lean: -0.05, speed: 1.08 },
  Eko: { animation: 'runBack', bounce: 0.2, spin: -0.56, lean: 0.1, speed: 1.1 },
};

export function getCharacterSignatureSkill(name: string, role?: string): TarkamSkillId {
  const signature = SIGNATURE_SKILLS[name];
  if (signature) return signature;
  if (role === 'KEEPER') return 'keeper_distribution';
  const available = Object.values(SIGNATURE_SKILLS);
  const hash = Array.from(name).reduce((value, char) => (value * 31 + char.charCodeAt(0)) >>> 0, 7);
  return available[hash % available.length] ?? 'step_over';
}

export type GoalCelebrationKind =
  | 'corner_slide_huddle'
  | 'sui_jump'
  | 'ball_under_shirt'
  | 'taunt_opponent'
  | 'team_huddle';

export const GOAL_CELEBRATION_KINDS: readonly GoalCelebrationKind[] = [
  'corner_slide_huddle',
  'sui_jump',
  'ball_under_shirt',
  'taunt_opponent',
  'team_huddle',
];

export const GOAL_CELEBRATION_LABELS: Record<GoalCelebrationKind, string> = {
  corner_slide_huddle: 'SLIDING POJOK & KUMPUL',
  sui_jump: 'SIUUU!',
  ball_under_shirt: 'BOLA DI BAJU',
  taunt_opponent: 'EJEK LAWAN',
  team_huddle: 'KUMPUL TIM',
};

export function pickGoalCelebration(name: string, goalIndex: number): GoalCelebrationKind {
  const hash = Array.from(name).reduce((value, char) => (value * 31 + char.charCodeAt(0)) >>> 0, 17);
  const safeIdx = Number.isFinite(goalIndex) ? Math.max(0, Math.floor(goalIndex)) : 0;
  return GOAL_CELEBRATION_KINDS[(hash + safeIdx) % GOAL_CELEBRATION_KINDS.length] ?? 'corner_slide_huddle';
}

export function getCharacterCelebrationStyle(name: string): CharacterCelebrationStyle {
  const style = CELEBRATIONS[name];
  if (style) return style;
  const available = Object.values(CELEBRATIONS);
  const hash = Array.from(name).reduce((value, char) => (value * 31 + char.charCodeAt(0)) >>> 0, 11);
  return available[hash % available.length] ?? CELEBRATIONS.Rizky;
}

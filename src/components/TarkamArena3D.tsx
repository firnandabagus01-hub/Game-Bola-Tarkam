import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import * as THREE from 'three';
import {
  ArrowRightLeft,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Footprints,
  Pause,
  Play,
  RotateCcw,
  Send,
  Shield,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  TARKAM_SKILLS,
  TEAM_ROSTERS,
  ROSTER_SKILL_RATINGS,
  getSkillBasedAppearance,
  buildBambooClump,
  buildBananaPlant,
  buildKampungUtilityLine,
  buildBambooFenceSegment,
  buildBuntingLine,
  buildCoconutTree,
  buildCornerFlag,
  buildDistantHills,
  buildGoalModel,
  buildKampungHouse,
  buildKampungTree,
  buildPlayerModel,
  buildSpectatorKid,
  buildStringLights,
  buildWarungKampung,
  type PlayerVisualRefs,
  type TarkamSkillId,
} from '../lib/tarkamModels';
import { getCharacterCelebrationStyle, getCharacterSignatureSkill } from '../lib/characterSignatures';
import {
  createLabelSprite,
  createOuterGrassTexture,
  createRedEarthPitchTexture,
  createSoccerBallTexture,
  createSoftShadowTexture,
  updateLabelSpriteInPlace,
} from '../lib/tarkamTextures';
import { tarkamAudio } from '../lib/tarkamAudio';
import { getThroughGestureMode, screenSwipeToPitchAim, type PitchCameraBasis } from '../lib/passAim';
import { isPassTargetInAimCone, isAvailableToReceive } from '../lib/passTargeting';
import { canChallengeForPossession, canTrapBall, getBallTrapRadius } from '../lib/ballControl';
import {
  advancePossessionChallenge,
  getFreeKickMarkingPosition,
  getFreeKickReceiverPosition,
  getFreeKickSupportPosition,
  getFreeKickTakerPosition,
  getFreeKickWallPositions,
  getKickoffReceiverPosition,
  getKickoffTakerPosition,
  isRecklessSlideFoul,
  moveKickoffOpponentOutsideCircle,
  POSSESSION_CHALLENGE_TIME,
} from '../lib/matchRestartRules';
import { getCornerRestartSetup, getPenaltySpot, isPenaltyAreaFoul, isPenaltyShootoutDecided, resolvePenaltyAttempt } from '../lib/setPieceRules';
import { getGroundedKeeperDiveOffset, getKeeperDiveBodyRoll, shouldGoalkeeperDiveAtShot } from '../lib/goalkeeperMotion';
import { getSurfaceGroundDrag, predictGroundBallFlightTime, predictGroundBallPosition } from '../lib/groundBallTrajectory';
import { BALL_GRAVITY, getBallHeightAtTime, getBallTimeToHeight } from '../lib/ballFlight';
import { advancePlayerStamina } from '../lib/stamina';
import { getDribbleDistanceDelta } from '../lib/dribbleDistance';
import { canPerformBicycleKick } from '../lib/skillRules';
import { tarkamCommentator, type CommentaryEvent } from '../lib/tarkamCommentator';
import {
  buildRiggedPlayerModel,
  getLoadedRiggedGltfs,
  playRiggedAnim,
  preloadRiggedCharacters,
  type RiggedPlayerVisual,
} from '../lib/tarkamRiggedModels';

// Konstanta sinkron dengan GameConstants.gd
const PITCH_HALF_L = 31.0;
const PITCH_HALF_W = 20.0;
const GOAL_HALF_W = 4.2;
const GOAL_HEIGHT = 2.8;
const BALL_RADIUS = 0.19;

const MAX_BALL_SPEED = 32.0;
const DRIBBLE_MAGNET_DIST = 1.48;
const SHOT_MIN_SPEED = 16.0;
const SHOT_MAX_SPEED = 29.5;
const SHOT_MAX_CHARGE = 0.8;
const SKILL_COOLDOWN = 5.0;
const SKILL_RADIUS = 3.25;
const TACKLE_COOLDOWN = 1.6;
const TACKLE_LUNGE_SPEED = 10.8;
const TACKLE_REACH = 2.25;

type Role = 'KEEPER' | 'DEFENDER' | 'MIDFIELDER' | 'WINGER' | 'STRIKER';
type AIState = 'CHASE_BALL' | 'SUPPORT_SPACE' | 'GK_TRACK' | 'STUNNED' | 'THROW_TAKE' | 'THROW_RECV' | 'WAIT_RESTART';
type MatchPhase = 'MENU' | 'KICKOFF' | 'PLAYING' | 'HALFTIME' | 'GOAL' | 'OUT_EVENT' | 'PENALTIES' | 'ENDED';
type TimeOfDay = 'maghrib' | 'sore' | 'siang';
type TeamPreset = 'kampung' | 'rt';
type CamPreset = 'total' | 'broadcast' | 'isometric' | 'pro';
type FormatPreset = '3v3' | '5v5';
type DifficultyLevel = 1 | 2 | 3;
type OutEventKind = 'THROW_IN' | 'CORNER' | 'GOAL_KICK' | 'FREE_KICK' | 'PENALTY';

interface PlayerAttributes {
  pace: number;
  endurance: number;
  passing: number;
  tackling: number;
  finishing: number;
}

// Role profiles give each position a recognisable strength without making any player universally best.
const ROLE_ATTRIBUTES: Record<Role, PlayerAttributes> = {
  KEEPER: { pace: 0.92, endurance: 0.96, passing: 0.88, tackling: 0.78, finishing: 0.48 },
  DEFENDER: { pace: 0.96, endurance: 1.12, passing: 0.86, tackling: 1.18, finishing: 0.62 },
  MIDFIELDER: { pace: 1.02, endurance: 1.18, passing: 1.18, tackling: 0.94, finishing: 0.86 },
  WINGER: { pace: 1.16, endurance: 1.04, passing: 0.98, tackling: 0.82, finishing: 0.94 },
  STRIKER: { pace: 1.08, endurance: 0.98, passing: 0.90, tackling: 0.86, finishing: 1.18 },
};

const DIFFICULTY_LABELS: Record<DifficultyLevel, string> = {
  1: 'Santai',
  2: 'Normal',
  3: 'Pro',
};

const TEAM_PRESETS: Record<TeamPreset, { names: [string, string]; codes: [string, string] }> = {
  kampung: { names: ['KP. MANGGIS', 'KP. SALAK'], codes: ['MGS', 'SLK'] },
  rt: { names: ['RT 03', 'RT 05'], codes: ['R03', 'R05'] },
};

interface ReplayFrame {
  ball: { x: number; y: number; z: number; rx: number; ry: number; rz: number };
  camera: { x: number; y: number; z: number; fx: number; fy: number; fz: number };
  players: Array<{ id: number; x: number; y: number; z: number; yaw: number }>;
}

interface PlayerEntity {
  id: number;
  teamId: 0 | 1;
  role: Role;
  kidName: string;
  number: string;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  facing: THREE.Vector3;
  homeAnchor: THREE.Vector3;
  oneTwoReturnAnchor: THREE.Vector3;
  oneTwoRunTimer: number;
  knockback: THREE.Vector3;
  stunTimer: number;
  slideTimer: number;
  stealRecovery: number;
  stealLeanTimer: number;
  gkDiveTimer: number;
  gkDiveDir: number;
  gkDiveHeight: number;
  gkRecoveryTimer: number;
  gkCatchTimer: number;
  gkSaveContactFired: boolean;
  visualDetailLevel: number;
  headJumpTimer: number;
  aiState: AIState;
  aiKickCd: number;
  skillCd: number;
  tackleCd: number;
  skillId: TarkamSkillId | '';
  skillTime: number;
  skillDuration: number;
  skillContactFired: boolean;
  biteTimer: number;
  biteTarget: THREE.Vector3;
  stamina: number;
  attributes: PlayerAttributes;
  isControlled: boolean;
  animPhase: number;
  visual?: PlayerVisualRefs;
  rigged?: RiggedPlayerVisual;
  rootObj: THREE.Group;
  activeRing: THREE.Mesh;
  aimArrow: THREE.Mesh;
  stunGroup: THREE.Group;
  restY: number;
  labelSprite: THREE.Sprite;
  lastLabelKey: string;
}

interface DustPuff {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  life: number;
  vel: THREE.Vector3;
}

interface SkillRingFx {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  duration: number;
}

interface ConfettiPiece {
  mesh: THREE.Mesh;
  active: boolean;
  age: number;
  life: number;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
}

interface BallTrailDot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  life: number;
}

interface MatchStats {
  shots: number;
  passes: number;
  tackles: number;
  dribbleMeters: number;
  lastScorer: string;
}

const isSoftwareGl = (() => {
  if (typeof document === 'undefined') return false;
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
})();

const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camFocus = new THREE.Vector3();

function getStateLabelStyle(state: AIState, isCtrl: boolean, kidName: string) {
  if (state === 'THROW_TAKE') return { text: 'LEMPAR', bg: '#D95333', fg: '#FFFFFF' };
  if (state === 'THROW_RECV') return { text: 'TERIMA', bg: '#1D6646', fg: '#FFE066' };
  if (state === 'WAIT_RESTART') return { text: kidName.toUpperCase(), bg: '#1E2421', fg: '#B8C2BC' };
  if (isCtrl) return { text: kidName.toUpperCase(), bg: '#D95333', fg: '#FFFFFF' };
  switch (state) {
    case 'CHASE_BALL':
      return { text: 'KEJAR', bg: '#2A221A', fg: '#F2C14E' };
    case 'GK_TRACK':
      return { text: 'KIPER', bg: '#1B2832', fg: '#89B7E5' };
    case 'STUNNED':
      return { text: 'JATUH', bg: '#4E1D17', fg: '#FF9885' };
    default:
      return { text: 'SIAGA', bg: '#1E2A22', fg: '#9AD4B5' };
  }
}

export interface ArenaMatchResult { score: [number, number]; penalties?: [number, number]; stats: MatchStats; teamNames: [string, string]; playedAt: string; }

export type TrainingDrill = 'passing' | 'shooting' | 'dribbling';
export type CareerPlayerConfig = { name:string; role:string; rating:number };

export function TarkamArena3D({ onMatchComplete, teamNames, trainingDrill, careerSquad, derbyMode, knockoutMode }: { onMatchComplete?: (result: ArenaMatchResult) => void; teamNames?: [string, string]; trainingDrill?: TrainingDrill; careerSquad?: CareerPlayerConfig[]; derbyMode?: boolean; knockoutMode?: boolean } = {}) {
  const mountRef = useRef<HTMLDivElement>(null);

  // Setup & match UI state
  const [phase, setPhase] = useState<MatchPhase>('MENU');
  const [score, setScore] = useState<[number, number]>([0, 0]);
  const [penaltyScore, setPenaltyScore] = useState<[number, number]>([0, 0]);
  const [penaltyTurn, setPenaltyTurn] = useState(0);
  const [penaltyShotDirection, setPenaltyShotDirection] = useState<number | null>(null);
  const [bannerText, setBannerText] = useState('');
  const [bannerSub, setBannerSub] = useState('');
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);

  // Game config (Default: 5v5 Tarkam klasik = 1 Kiper, 2 Bek, 2 Penyerang)
  const [format, setFormat] = useState<FormatPreset>('5v5');
  const [teamPreset, setTeamPreset] = useState<TeamPreset>('kampung');
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('maghrib');
  const [camPreset, setCamPreset] = useState<CamPreset>('broadcast');
  const [matchDuration, setMatchDuration] = useState<180 | 240 | 300>(240);
  const [difficulty, setDifficulty] = useState<DifficultyLevel>(1);
  const [matchHalf, setMatchHalf] = useState<1 | 2>(1);
  const [showAiLabels, setShowAiLabels] = useState(true);
  const [showGoalBoxes, setShowGoalBoxes] = useState(false);
  const [dockOpen, setDockOpen] = useState(false);
  const [controlMode, setControlMode] = useState<'three' | 'four'>('three');
  const [joystickMode, setJoystickMode] = useState<'fixed' | 'dynamic'>('fixed');
  const [gamepadLayout, setGamepadLayout] = useState<'default' | 'traditional' | 'classic'>('default');
  const [gamepadConnected, setGamepadConnected] = useState(false);
  const [showControlSettings, setShowControlSettings] = useState(false);
  const [controlButtonScale, setControlButtonScale] = useState(1);
  const [controlSpacingScale, setControlSpacingScale] = useState(1);
  const [controlOpacity, setControlOpacity] = useState(0.82);
  const [controlOffsetX, setControlOffsetX] = useState(0);
  const [controlOffsetY, setControlOffsetY] = useState(0);
  const [joystickSize, setJoystickSize] = useState(1);
  const [joystickOffsetX, setJoystickOffsetX] = useState(0);
  const [joystickOffsetY, setJoystickOffsetY] = useState(0);
  const [showMenuControlSettings, setShowMenuControlSettings] = useState(false);
  const [editControlLayout, setEditControlLayout] = useState(false);
  const controlDragRef = useRef<{ target: 'actions' | 'joystick'; pointerId: number; startX: number; startY: number; originX: number; originY: number } | null>(null);
  const beginControlDrag = (target: 'actions' | 'joystick', e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    controlDragRef.current = {
      target, pointerId: e.pointerId, startX: e.clientX, startY: e.clientY,
      originX: target === 'actions' ? controlOffsetX : joystickOffsetX,
      originY: target === 'actions' ? controlOffsetY : joystickOffsetY,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const moveControlDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = controlDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (drag.target === 'actions') {
      setControlOffsetX(THREE.MathUtils.clamp(drag.originX + dx, -60, 60));
      setControlOffsetY(THREE.MathUtils.clamp(drag.originY - dy, -60, 60));
    } else {
      setJoystickOffsetX(THREE.MathUtils.clamp(drag.originX + dx, -60, 60));
      setJoystickOffsetY(THREE.MathUtils.clamp(drag.originY - dy, -60, 60));
    }
  };
  const endControlDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (controlDragRef.current?.pointerId !== e.pointerId) return;
    controlDragRef.current = null;
    e.stopPropagation();
  };
  const applyControlPreset = (preset: 'balanced' | 'compact' | 'wide') => {
    setEditControlLayout(false);
    setControlOffsetX(0);
    setControlOffsetY(0);
    setJoystickOffsetX(0);
    setJoystickOffsetY(0);
    if (preset === 'compact') {
      setControlButtonScale(0.9);
      setControlSpacingScale(0.85);
      setControlOpacity(0.88);
      setJoystickSize(0.9);
    } else if (preset === 'wide') {
      setControlButtonScale(1.1);
      setControlSpacingScale(1.15);
      setControlOpacity(0.82);
      setJoystickSize(1.05);
    } else {
      setControlButtonScale(1);
      setControlSpacingScale(1);
      setControlOpacity(0.82);
      setJoystickSize(1);
    }
  };

  const [modelsReady, setModelsReady] = useState(Boolean(getLoadedRiggedGltfs()));

  useEffect(() => {
    try {
      const saved = localStorage.getItem('tarkam-control-layout-v2');
      if (saved) {
        const v = JSON.parse(saved) as Record<string, number>;
        if (Number.isFinite(v.button)) setControlButtonScale(THREE.MathUtils.clamp(v.button, 0.8, 1.3));
        if (Number.isFinite(v.spacing)) setControlSpacingScale(THREE.MathUtils.clamp(v.spacing, 0.75, 1.3));
        if (Number.isFinite(v.opacity)) setControlOpacity(THREE.MathUtils.clamp(v.opacity, 0.25, 1));
        if (Number.isFinite(v.offsetX)) setControlOffsetX(THREE.MathUtils.clamp(v.offsetX, -60, 60));
        if (Number.isFinite(v.offsetY)) setControlOffsetY(THREE.MathUtils.clamp(v.offsetY, -60, 60));
        if (Number.isFinite(v.joySize)) setJoystickSize(THREE.MathUtils.clamp(v.joySize, 0.8, 1.25));
        if (Number.isFinite(v.joyX)) setJoystickOffsetX(THREE.MathUtils.clamp(v.joyX, -60, 60));
        if (Number.isFinite(v.joyY)) setJoystickOffsetY(THREE.MathUtils.clamp(v.joyY, -60, 60));
      }
    } catch { /* Ignore invalid local control preferences. */ }
  }, []);

  useEffect(() => {
    try { localStorage.setItem('tarkam-control-layout-v2', JSON.stringify({ button: controlButtonScale, spacing: controlSpacingScale, opacity: controlOpacity, offsetX: controlOffsetX, offsetY: controlOffsetY, joySize: joystickSize, joyX: joystickOffsetX, joyY: joystickOffsetY })); }
    catch { /* Controls remain usable when storage is unavailable. */ }
  }, [controlButtonScale, controlSpacingScale, controlOpacity, controlOffsetX, controlOffsetY, joystickSize, joystickOffsetX, joystickOffsetY]);

  const [showCommentary, setShowCommentary] = useState(true);
  const [voiceCommentary, setVoiceCommentary] = useState(true);
  const [stats, setStats] = useState<MatchStats>({ shots: 0, passes: 0, tackles: 0, dribbleMeters: 0, lastScorer: '' });
  const teamInfo = teamNames ? { names: teamNames, codes: ['HOME', 'AWAY'] as [string, string] } : TEAM_PRESETS[teamPreset];
  const matchReportedRef = useRef(false);
  useEffect(() => {
    if (phase === 'MENU' || phase === 'KICKOFF') matchReportedRef.current = false;
    if (phase === 'ENDED' && !matchReportedRef.current) {
      matchReportedRef.current = true;
      onMatchComplete?.({ score: [...score] as [number, number], ...(knockoutMode && score[0] === score[1] ? { penalties: [...penaltyScore] as [number, number] } : {}), stats: { ...stats }, teamNames: [...teamInfo.names] as [string, string], playedAt: new Date().toISOString() });
    }
  }, [phase, score, penaltyScore, knockoutMode, stats, teamInfo.names, onMatchComplete]);

  const resolvePenalty = (direction: number) => {
    if (phase !== 'PENALTIES') return;
    if (penaltyShotDirection === null) {
      setPenaltyShotDirection(direction);
      return;
    }
    const shootingTeam = penaltyTurn % 2 === 0 ? 0 : 1;
    const scored = resolvePenaltyAttempt(penaltyShotDirection, direction, Math.random());
    const nextScore: [number, number] = [...penaltyScore];
    if (scored) nextScore[shootingTeam] += 1;
    const nextTurn = penaltyTurn + 1;
    setPenaltyScore(nextScore);
    setPenaltyTurn(nextTurn);
    setPenaltyShotDirection(null);
    if (isPenaltyShootoutDecided(nextScore, nextTurn)) {
      setPhase('ENDED');
      setBannerText('ADU PENALTI SELESAI');
      setBannerSub(nextScore[0] > nextScore[1] ? `${teamInfo.names[0]} MENANG ADU PENALTI` : `${teamInfo.names[1]} MENANG ADU PENALTI`);
    }
  };

  // Direct DOM refs for 60fps stutter-free gauges, joystick, possession clusters, commentator & mini-radar (zero React reconciliation!)
  const passAimBasisRef = useRef<PitchCameraBasis | null>(null);
  const staminaFillRef = useRef<HTMLDivElement>(null);
  const chargeBarWrapRef = useRef<HTMLDivElement>(null);
  const chargeFillRef = useRef<HTMLDivElement>(null);
  const shotFillRef = useRef<HTMLDivElement>(null);
  const shotLabelRef = useRef<HTMLSpanElement>(null);
  const skillCdFillRef = useRef<HTMLDivElement>(null);
  const defenseSkillCdFillRef = useRef<HTMLDivElement>(null);
  const skillLabelRef = useRef<HTMLSpanElement>(null);
  const defenseSkillLabelRef = useRef<HTMLSpanElement>(null);
  const tackleCdFillRef = useRef<HTMLDivElement>(null);
  const radarDotRefs = useRef<(HTMLDivElement | null)[]>([]);
  const radarBallRef = useRef<HTMLDivElement>(null);
  const actionToastRef = useRef<HTMLDivElement>(null);
  const joyThumbRef = useRef<HTMLDivElement>(null);
  const activeKidNameRef = useRef<HTMLSpanElement>(null);
  const statusLabelRef = useRef<HTMLSpanElement>(null);
  const gantiTopBtnRef = useRef<HTMLButtonElement>(null);
  const attackClusterRef = useRef<HTMLDivElement>(null);
  const defenseClusterRef = useRef<HTMLDivElement>(null);
  const sprintBtnElRef = useRef<HTMLButtonElement>(null);
  const sprintIconRef = useRef<HTMLSpanElement>(null);
  const pressBtnElRef = useRef<HTMLButtonElement>(null);
  const pressIconRef = useRef<HTMLSpanElement>(null);
  const teamPressBtnElRef = useRef<HTMLButtonElement>(null);
  const teamPressIconRef = useRef<HTMLSpanElement>(null);
  const commWrapRef = useRef<HTMLDivElement>(null);
  const commTagRef = useRef<HTMLSpanElement>(null);
  const commTextRef = useRef<HTMLSpanElement>(null);
  const clockTextRef = useRef<HTMLSpanElement>(null);
  const commBarRef = useRef<HTMLDivElement>(null);
  const commHideTimerRef = useRef<number | null>(null);
  const lastAppliedPossessionRef = useRef<boolean | null>(null);
  const activeKidNameTextRef = useRef<string>('Rizky #10');
  const lastStaminaPctRef = useRef<number>(-1);
  const lastSkillPctRef = useRef<number>(-1);
  const lastTacklePctRef = useRef<number>(-1);
  const lastChargePctRef = useRef<number>(-1);
  const radarLastCtrlRef = useRef<number>(-1);

  const setSprintVisual = (held: boolean) => {
    const el = sprintBtnElRef.current;
    if (el) {
      el.style.borderColor = held ? '#FFE066' : 'rgba(255,255,255,0.5)';
      el.style.backgroundColor = held ? 'rgba(120,87,18,0.92)' : 'rgba(20,23,21,0.68)';
      el.style.color = held ? '#FFF7D1' : '#F3EFE8';
      el.style.transform = held ? 'scale(0.95)' : '';
    }
    if (sprintIconRef.current) {
      sprintIconRef.current.style.color = held ? '#FFE066' : '#F2C14E';
    }
  };

  const setPressVisual = (held: boolean) => {
    const el = pressBtnElRef.current;
    if (el) {
      el.style.borderColor = held ? '#FFE066' : 'rgba(242,193,78,0.95)';
      el.style.backgroundColor = held ? 'rgba(122,89,18,0.94)' : 'rgba(42,32,16,0.80)';
      el.style.color = held ? '#FFF7D6' : '#F3EFE8';
      el.style.transform = held ? 'scale(0.95)' : '';
    }
    if (pressIconRef.current) {
      pressIconRef.current.style.color = held ? '#FFE066' : '#F2C14E';
    }
  };

  const setTeamPressVisual = (held: boolean) => {
    const el = teamPressBtnElRef.current;
    if (el) {
      el.style.borderColor = held ? '#8FE0B9' : 'rgba(110,197,160,0.9)';
      el.style.backgroundColor = held ? 'rgba(29,102,70,0.92)' : 'rgba(19,41,32,0.78)';
      el.style.color = held ? '#FFFFFF' : '#F3EFE8';
      el.style.transform = held ? 'scale(0.95)' : '';
    }
    if (teamPressIconRef.current) {
      teamPressIconRef.current.style.color = '#8FE0B9';
    }
  };

  const applyPossessionUi = (hasBall: boolean, force = false) => {
    if (!force && lastAppliedPossessionRef.current === hasBall) return;
    lastAppliedPossessionRef.current = hasBall;
    if (attackClusterRef.current) attackClusterRef.current.classList.toggle('hidden', !hasBall);
    if (defenseClusterRef.current) defenseClusterRef.current.classList.toggle('hidden', hasBall);
    if (gantiTopBtnRef.current) gantiTopBtnRef.current.classList.toggle('hidden', !hasBall);
    if (statusLabelRef.current) {
      statusLabelRef.current.textContent = hasBall ? 'SERANG' : 'BERTAHAN';
      statusLabelRef.current.style.color = hasBall ? '#8FE0B9' : '#F2C14E';
    }
    if (hasBall) {
      inputRef.current.pressBtn = false;
      inputRef.current.teamPressBtn = false;
      setPressVisual(false);
      setTeamPressVisual(false);
    } else if (inputRef.current.charging) {
      inputRef.current.charging = false;
      inputRef.current.chargeTime = 0;
      setChargeUi(0);
    }
  };

  const hideCommentary = () => {
    if (commHideTimerRef.current !== null) {
      window.clearTimeout(commHideTimerRef.current);
      commHideTimerRef.current = null;
    }
    const wrap = commWrapRef.current;
    if (wrap) {
      wrap.classList.remove('tarkam-comm-show');
      wrap.classList.add('tarkam-comm-hide');
    }
  };

  const emitCommentary = (ev: CommentaryEvent, playerName?: string) => {
    const line = tarkamCommentator.trigger(ev, playerName);
    if (!line) return;
    const wrap = commWrapRef.current;
    const tag = commTagRef.current;
    const text = commTextRef.current;
    const bar = commBarRef.current;
    if (!wrap || !tag || !text) return;

    const durationMs = line.priority >= 4 ? 4000 : line.priority >= 3 ? 3200 : 2700;
    tag.textContent = line.tag;
    tag.style.backgroundColor = line.accent;
    text.textContent = line.text;
    wrap.style.borderColor = `${line.accent}99`;
    if (bar) bar.style.backgroundColor = line.accent;
    wrap.classList.remove('tarkam-comm-hide');
    wrap.classList.add('tarkam-comm-show');

    if (commHideTimerRef.current !== null) window.clearTimeout(commHideTimerRef.current);
    commHideTimerRef.current = window.setTimeout(() => {
      const w = commWrapRef.current;
      if (w) {
        w.classList.remove('tarkam-comm-show');
        w.classList.add('tarkam-comm-hide');
      }
      commHideTimerRef.current = null;
    }, durationMs);
  };

  const setJoyThumbVisual = (dx: number, dy: number) => {
    const el = joyThumbRef.current;
    if (!el) return;
    el.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
    const active = Math.hypot(dx, dy) > 4;
    el.style.borderColor = active ? '#F2C14E' : 'rgba(255,255,255,0.6)';
    el.style.backgroundColor = active ? 'rgba(243,239,232,0.95)' : 'rgba(243,239,232,0.78)';
  };

  const setChargeUi = (ratio: number) => {
    const pct = Math.round(Math.max(0, Math.min(1, ratio)) * 100);
    if (pct === lastChargePctRef.current) return;
    lastChargePctRef.current = pct;
    const scale = pct / 100;
    if (chargeBarWrapRef.current) chargeBarWrapRef.current.style.opacity = pct > 0 ? '1' : '0';
    if (chargeFillRef.current) chargeFillRef.current.style.transform = `scaleX(${scale})`;
    if (shotFillRef.current) shotFillRef.current.style.transform = `scaleY(${scale})`;
    if (shotLabelRef.current) shotLabelRef.current.textContent = pct > 0 ? `${pct}%` : 'TEMBAK';
  };


  const flagsRef = useRef({
    phase: 'MENU' as MatchPhase,
    paused: false,
    showAiLabels: true,
    showGoalBoxes: false,
    timeOfDay: 'maghrib' as TimeOfDay,
    teamPreset: 'kampung' as TeamPreset,
    camPreset: 'broadcast' as CamPreset,
    matchDuration: 240 as 90 | 180 | 240 | 300,
    format: '5v5' as FormatPreset,
    difficulty: 1 as DifficultyLevel,
    controlMode: 'three' as 'three' | 'four',
  });

  const inputRef = useRef({
    joyX: 0,
    joyY: 0,
    keys: new Set<string>(),
    sprintBtn: false,
    pressBtn: false,
    matchUpSide: 0,
    matchUpTimer: 0,
    gamepadShootHeld: false,
    teamPressBtn: false,
    charging: false,
    chargeTime: 0,
    pendingPass: false,
    pendingPassLob: false,
    pendingOneTwo: false,
    pendingLowCross: false,
    passAimX: 0,
    passAimZ: 0,
    pendingThrough: false,
    pendingThroughLob: false,
    pendingThroughAccurate: false,
    throughMode: 'ground' as 'ground' | 'lob' | 'accurate',
    pendingSwitch: false,
    pendingTackle: false,
    pendingSkill: false,
    pendingSkillId: null as TarkamSkillId | null,
    switchAimX: 0,
    switchAimZ: 0,
    pendingKick: false,
    kickRatio: 0,
    shotMode: 'normal' as 'normal' | 'chip' | 'driven',
    shotAimX: 0,
    shotAimZ: 0,
    teamHasBall: false,
    command: '' as '' | 'START' | 'MENU' | 'RESTART',
  });

  const joyZoneRef = useRef<HTMLDivElement>(null);
  const joyPointerId = useRef<number | null>(null);
  const gamepadButtonsRef = useRef<boolean[]>([]);
  const passGestureRef = useRef<{ x: number; y: number } | null>(null);
  const throughGestureRef = useRef<{ x: number; y: number; startedAt: number } | null>(null);
  const throughModeLabelRef = useRef<HTMLSpanElement>(null);
  const pressGestureRef = useRef<{ x: number; y: number } | null>(null);
  const switchGestureRef = useRef<{ x: number; y: number } | null>(null);
  const skillGestureRef = useRef<{ x: number; y: number } | null>(null);

  const clearHeldInputs = () => {
    const inp = inputRef.current;
    inp.keys.clear();
    inp.joyX = 0;
    inp.joyY = 0;
    inp.sprintBtn = false;
    inp.pressBtn = false;
    inp.matchUpSide = 0;
    inp.matchUpTimer = 0;
    inp.teamPressBtn = false;
    inp.charging = false;
    inp.chargeTime = 0;
    inp.pendingPass = false;
    inp.pendingPassLob = false;
    inp.pendingOneTwo = false;
    inp.pendingLowCross = false;
    inp.passAimX = 0;
    inp.passAimZ = 0;
    inp.pendingThrough = false;
    inp.pendingThroughLob = false;
    inp.pendingThroughAccurate = false;
    inp.pendingSwitch = false;
    passGestureRef.current = null;
    throughGestureRef.current = null;
    pressGestureRef.current = null;
    switchGestureRef.current = null;
    skillGestureRef.current = null;
    inp.pendingTackle = false;
    inp.pendingSkill = false;
    inp.pendingSkillId = null;
    inp.switchAimX = 0;
    inp.switchAimZ = 0;
    inp.pendingKick = false;
    inp.kickRatio = 0;
    inp.shotMode = 'normal';
    inp.shotAimX = 0;
    inp.shotAimZ = 0;
    joyPointerId.current = null;
    setJoyThumbVisual(0, 0);
    setChargeUi(0);
    setSprintVisual(false);
    setPressVisual(false);
    setTeamPressVisual(false);
  };

  useEffect(() => {
    flagsRef.current.phase = phase;
    flagsRef.current.paused = paused;
    flagsRef.current.showAiLabels = showAiLabels;
    flagsRef.current.showGoalBoxes = showGoalBoxes;
    flagsRef.current.timeOfDay = timeOfDay;
    flagsRef.current.teamPreset = teamPreset;
    flagsRef.current.camPreset = camPreset;
    flagsRef.current.matchDuration = trainingDrill ? 90 : matchDuration;
    flagsRef.current.format = format;
    flagsRef.current.difficulty = difficulty;
    flagsRef.current.controlMode = controlMode;
  }, [phase, paused, showAiLabels, showGoalBoxes, timeOfDay, teamPreset, camPreset, matchDuration, trainingDrill, format, difficulty, controlMode]);

  useEffect(() => {
    if (paused || phase === 'MENU' || phase === 'ENDED') {
      clearHeldInputs();
      if (phase === 'MENU') hideCommentary();
    }
    if (phase !== 'MENU') {
      applyPossessionUi(Boolean(inputRef.current.teamHasBall), true);
      if (activeKidNameRef.current) {
        activeKidNameRef.current.textContent = activeKidNameTextRef.current;
      }
    }
  }, [paused, phase]);

  useEffect(() => {
    let timer = 0;
    let active = true;
    const poll = () => {
      if (!active) return;
      const pad = Array.from(navigator.getGamepads?.() ?? []).find((candidate) => candidate?.connected) ?? null;
      setGamepadConnected(Boolean(pad));
      const inp = inputRef.current;
      if (pad && flagsRef.current.phase !== 'MENU' && flagsRef.current.phase !== 'ENDED' && !flagsRef.current.paused) {
        const axis = (value: number) => Math.abs(value) < 0.16 ? 0 : value;
        inp.joyX = axis(pad.axes[0] ?? 0);
        inp.joyY = axis(pad.axes[1] ?? 0);
        const layout = gamepadLayout === 'classic'
          ? { pass: 2, shoot: 0, through: 3, skill: 1, switch: 4, sprint: 5, press: 6, tackle: 7 }
          : gamepadLayout === 'traditional'
            ? { pass: 0, shoot: 2, through: 1, skill: 3, switch: 4, sprint: 5, press: 6, tackle: 7 }
            : { pass: 0, shoot: 1, through: 2, skill: 3, switch: 4, sprint: 5, press: 6, tackle: 7 };
        const held = (index: number) => Boolean(pad.buttons[index]?.pressed);
        const pressed = (index: number) => held(index) && !gamepadButtonsRef.current[index];
        if (pressed(layout.pass)) inp.pendingPass = true;
        if (pressed(layout.through)) inp.pendingThrough = true;
        if (pressed(layout.skill) && inp.teamHasBall) inp.pendingSkill = true;
        inp.teamPressBtn = !inp.teamHasBall && held(layout.skill);
        if (pressed(layout.switch) && !inp.teamHasBall) inp.pendingSwitch = true;
        inp.sprintBtn = held(layout.sprint);
        inp.pressBtn = !inp.teamHasBall && held(layout.press);
        if (held(layout.shoot) && !inp.gamepadShootHeld && inp.teamHasBall) {
          inp.charging = true;
          inp.chargeTime = 0;
        } else if (!held(layout.shoot) && inp.gamepadShootHeld && inp.charging) {
          inp.pendingKick = true;
          inp.kickRatio = Math.min(1, inp.chargeTime / SHOT_MAX_CHARGE);
          inp.charging = false;
          inp.chargeTime = 0;
        }
        inp.gamepadShootHeld = held(layout.shoot);
        if (pressed(layout.tackle) && !inp.teamHasBall) inp.pendingTackle = true;
        gamepadButtonsRef.current = pad.buttons.map((button) => Boolean(button.pressed));
      } else {
        inp.joyX = 0; inp.joyY = 0; inp.sprintBtn = false; inp.pressBtn = false; inp.teamPressBtn = false;
        inp.gamepadShootHeld = false; gamepadButtonsRef.current = [];
      }
      timer = window.setTimeout(poll, 50);
    };
    poll();
    const onConnect = () => setGamepadConnected(true);
    const onDisconnect = () => { setGamepadConnected(false); gamepadButtonsRef.current = []; clearHeldInputs(); };
    window.addEventListener('gamepadconnected', onConnect);
    window.addEventListener('gamepaddisconnected', onDisconnect);
    return () => { active = false; window.clearTimeout(timer); window.removeEventListener('gamepadconnected', onConnect); window.removeEventListener('gamepaddisconnected', onDisconnect); };
  }, [gamepadLayout]);

  useEffect(() => {
    tarkamAudio.muted = muted;
    if (muted) {
      tarkamAudio.cancelGoalWhistle();
      tarkamCommentator.stopVoice();
    }
    tarkamCommentator.voiceEnabled = voiceCommentary && !muted;
  }, [muted, voiceCommentary]);

  useEffect(() => {
    tarkamCommentator.enabled = showCommentary;
    if (!showCommentary) hideCommentary();
  }, [showCommentary]);

  // Keyboard support mirroring Total Football dual-context Attack vs Defense buttons
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA')) {
        return;
      }

      const curPh = flagsRef.current.phase;
      if (e.code === 'KeyP' && !e.repeat) {
        if (curPh !== 'MENU' && curPh !== 'ENDED') {
          setPaused((v) => !v);
        }
        return;
      }
      if (e.code === 'KeyH' && !e.repeat) {
        setDockOpen((v) => !v);
        return;
      }

      if (curPh === 'MENU' || curPh === 'ENDED' || flagsRef.current.paused) {
        return;
      }

      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) {
        e.preventDefault();
      }
      tarkamAudio.unlock();
      inputRef.current.keys.add(e.code);
      const attacking = inputRef.current.teamHasBall;

      if (e.code === 'Space' || e.code === 'KeyJ') {
        if (attacking || curPh === 'OUT_EVENT') {
          if (!e.repeat) inputRef.current.pendingPass = true;
        } else {
          inputRef.current.pressBtn = true;
          setPressVisual(true);
        }
      } else if ((e.code === 'KeyQ' || e.code === 'KeyU' || e.code === 'Tab') && !e.repeat) {
        if (attacking) inputRef.current.pendingThrough = true;
        else inputRef.current.pendingSwitch = true;
      } else if (e.code === 'KeyK' && !e.repeat) {
        if (curPh === 'PLAYING') {
          if (attacking) {
            inputRef.current.charging = true;
            inputRef.current.chargeTime = 0;
          } else {
            inputRef.current.pendingTackle = true;
          }
        }
      } else if (e.code === 'KeyL' || e.code === 'KeyE') {
        if (attacking) {
          if (!e.repeat) inputRef.current.pendingSkill = true;
        } else {
          inputRef.current.teamPressBtn = true;
          setTeamPressVisual(true);
        }
      } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        setSprintVisual(true);
      } else if (e.code.startsWith('Digit') && !e.repeat && curPh === 'PLAYING') {
        const idx = Number(e.code.replace('Digit', '')) - 1;
        if (idx >= 0 && idx < TARKAM_SKILLS.length) {
          inputRef.current.pendingSkillId = TARKAM_SKILLS[idx].id;
          inputRef.current.pendingSkill = true;
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      inputRef.current.keys.delete(e.code);
      if (e.code === 'Space' || e.code === 'KeyJ') {
        inputRef.current.pressBtn = false;
        setPressVisual(false);
      } else if (e.code === 'KeyL' || e.code === 'KeyE') {
        inputRef.current.teamPressBtn = false;
        setTeamPressVisual(false);
      } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        if (!inputRef.current.sprintBtn) setSprintVisual(false);
      } else if (e.code === 'KeyK' && inputRef.current.charging) {
        if ((flagsRef.current.phase === 'PLAYING' || flagsRef.current.phase === 'OUT_EVENT') && !flagsRef.current.paused) {
          inputRef.current.pendingKick = true;
          inputRef.current.kickRatio = Math.min(1, inputRef.current.chargeTime / SHOT_MAX_CHARGE);
        }
        inputRef.current.charging = false;
        inputRef.current.chargeTime = 0;
        setChargeUi(0);
      }
    };
    const onWindowBlur = () => clearHeldInputs();
    const onUnlockAudio = () => tarkamAudio.unlock();
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);
    window.addEventListener('pointerdown', onUnlockAudio, { passive: true });
    window.addEventListener('touchstart', onUnlockAudio, { passive: true });
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
      window.removeEventListener('pointerdown', onUnlockAudio);
      window.removeEventListener('touchstart', onUnlockAudio);
    };
  }, []);

  // Main Three.js engine
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl && window.innerWidth >= 900,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    const isCompactViewport = window.innerWidth < 900 || window.matchMedia?.('(pointer: coarse)').matches;
    const maxPixelRatio = isSoftwareGl ? 0.9 : Math.min(window.devicePixelRatio || 1, isCompactViewport ? 1.3 : 1.75);
    // Keep mobile rendering at native CSS resolution; sub-1x adaptive DPR
    // made distant player silhouettes and fabric details visibly break up.
    const minPixelRatio = Math.min(isSoftwareGl ? 0.65 : 1.0, maxPixelRatio);
    let currentPixelRatio = maxPixelRatio;
    renderer.setPixelRatio(currentPixelRatio);
    // Crisp grounded contact shadow decals for every player & ball (sharp HD rendering without heavy shadow maps)
    renderer.shadowMap.enabled = false;
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    renderer.domElement.style.touchAction = 'none';
    mount.appendChild(renderer.domElement);

    // Optional low-overhead frame-time HUD for real-device performance checks.
    // Enable with ?perf=1; it is not created during normal gameplay.
    const perfHudEnabled = new URLSearchParams(window.location.search).get('perf') === '1';
    const perfHud = perfHudEnabled ? document.createElement('div') : null;
    if (perfHud) {
      Object.assign(perfHud.style, {
        position: 'fixed',
        top: '8px',
        left: '8px',
        zIndex: '9999',
        padding: '5px 8px',
        borderRadius: '6px',
        background: 'rgba(10, 16, 14, 0.78)',
        color: '#b9f6ca',
        font: '600 11px/1.4 monospace',
        letterSpacing: '0.1px',
        pointerEvents: 'none',
        whiteSpace: 'nowrap',
      });
      perfHud.textContent = 'FPS -- | FRAME -- | DPR --';
      mount.appendChild(perfHud);
    }

    const onContextLost = (e: Event) => e.preventDefault();
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const scene = new THREE.Scene();
    const skySoreColor = new THREE.Color(0xdfb282);
    const skyMaghribMid = new THREE.Color(0xc9663c);
    const skyMaghribEnd = new THREE.Color(0x412d4b);
    const skyWorking = new THREE.Color();
    const sunSoreColor = new THREE.Color(0xffdfa6);
    const sunMaghribEnd = new THREE.Color(0xff7e42);
    const hemiSkySore = new THREE.Color(0xc2dcf2);
    const hemiSkyDusk = new THREE.Color(0x705882);

    scene.background = skySoreColor;
    scene.fog = new THREE.FogExp2(0xdfb282, 0.0052);

    // Procedural Gradient Golden-Hour Sky Dome + Glowing Sun Disc
    const skyUniforms = {
      uTopColor: { value: new THREE.Color(0x3a6aa8) },
      uMidColor: { value: new THREE.Color(0xe59c67) },
      uBottomColor: { value: new THREE.Color(0xf6c98e) },
      uSunDir: { value: new THREE.Vector3(-0.62, 0.24, -0.74).normalize() },
      uSunColor: { value: new THREE.Color(0xffe6b0) },
    };
    const skyGeo = new THREE.SphereGeometry(165, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: skyUniforms,
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uMidColor;
        uniform vec3 uBottomColor;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        varying vec3 vWorldDir;
        void main() {
          float h = clamp(vWorldDir.y, 0.0, 1.0);
          vec3 col = mix(uBottomColor, uMidColor, smoothstep(0.0, 0.28, h));
          col = mix(col, uTopColor, smoothstep(0.24, 0.85, h));
          float sunDot = max(dot(normalize(vWorldDir), normalize(uSunDir)), 0.0);
          col += uSunColor * (pow(sunDot, 10.0) * 0.28 + pow(sunDot, 180.0) * 1.15);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    scene.add(skyDome);

    const camera = new THREE.PerspectiveCamera(42, mount.clientWidth / Math.max(1, mount.clientHeight), 0.2, 260);
    camera.position.set(0, 19.2, 34.5);
    camera.lookAt(0, 0.2, 0);
    // Drag on the open pitch to orbit the 3D scene through a full 360 degrees.
    let cameraOrbitYaw = 0;
    let cameraOrbitPitch = 0;
    let cameraOrbitPointerId: number | null = null;
    let cameraOrbitLastX = 0;
    let cameraOrbitLastY = 0;
    const onCameraOrbitDown = (event: PointerEvent) => {
      if (flagsRef.current.phase === 'MENU' || flagsRef.current.phase === 'ENDED' || event.button !== 0) return;
      cameraOrbitPointerId = event.pointerId;
      cameraOrbitLastX = event.clientX;
      cameraOrbitLastY = event.clientY;
      renderer.domElement.setPointerCapture(event.pointerId);
    };
    const onCameraOrbitMove = (event: PointerEvent) => {
      if (cameraOrbitPointerId !== event.pointerId) return;
      const dx = event.clientX - cameraOrbitLastX;
      const dy = event.clientY - cameraOrbitLastY;
      cameraOrbitLastX = event.clientX;
      cameraOrbitLastY = event.clientY;
      cameraOrbitYaw -= dx * 0.006;
      cameraOrbitPitch = THREE.MathUtils.clamp(cameraOrbitPitch + dy * 0.004, -0.38, 0.38);
      event.preventDefault();
    };
    const onCameraOrbitUp = (event: PointerEvent) => {
      if (cameraOrbitPointerId !== event.pointerId) return;
      cameraOrbitPointerId = null;
    };
    renderer.domElement.addEventListener('pointerdown', onCameraOrbitDown);
    renderer.domElement.addEventListener('pointermove', onCameraOrbitMove);
    renderer.domElement.addEventListener('pointerup', onCameraOrbitUp);
    renderer.domElement.addEventListener('pointercancel', onCameraOrbitUp);
    const applyCameraOrbit = (focus: THREE.Vector3, target: THREE.Vector3) => {
      const dx = target.x - focus.x;
      const dy = target.y - focus.y;
      const dz = target.z - focus.z;
      const radius = Math.max(0.1, Math.hypot(dx, dy, dz));
      const yaw = Math.atan2(dx, dz) + cameraOrbitYaw;
      const pitch = THREE.MathUtils.clamp(Math.atan2(dy, Math.hypot(dx, dz)) + cameraOrbitPitch, -0.05, 1.25);
      const horizontal = Math.cos(pitch) * radius;
      target.set(focus.x + Math.sin(yaw) * horizontal, focus.y + Math.sin(pitch) * radius, focus.z + Math.cos(yaw) * horizontal);
    };

    // Warm/Cool Golden-Hour Lighting Rig (vivid silhouette contrast without hazy washout)
    const hemiLight = new THREE.HemisphereLight(0xcce4fa, 0x6b5a3d, 1.28);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xffe1ad, 2.7);
    sunLight.position.set(-28, 30, 22);
    sunLight.castShadow = false;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0xaad0f5, 0.85);
    rimLight.position.set(22, 16, -22);
    scene.add(rimLight);

    // Procedural Textures
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const pitchTex = createRedEarthPitchTexture(maxAniso);
    const outerGrassTex = createOuterGrassTexture();
    const ballTex = createSoccerBallTexture(maxAniso);
    const shadowTex = createSoftShadowTexture();

    // Extended surrounding lush village grass
    const outerGround = new THREE.Mesh(
      new THREE.PlaneGeometry(290, 260),
      new THREE.MeshStandardMaterial({ map: outerGrassTex, roughness: 0.96 })
    );
    outerGround.rotation.x = -Math.PI / 2;
    outerGround.position.y = -0.04;
    outerGround.receiveShadow = true;
    scene.add(outerGround);

    // Distant rolling tropical village hills wrapping the horizon
    const distantHills = buildDistantHills();
    scene.add(distantHills);

    // Warm sunlit golden dust motes drifting across the field (single draw call!)
    const moteCount = 72;
    const motePositions = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePositions[i * 3] = (Math.random() - 0.5) * 66;
      motePositions[i * 3 + 1] = 0.8 + Math.random() * 5.4;
      motePositions[i * 3 + 2] = (Math.random() - 0.5) * 42;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
    const moteMat = new THREE.PointsMaterial({
      color: 0xffdf9a,
      size: 0.16,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    const dustMotes = new THREE.Points(moteGeo, moteMat);
    scene.add(dustMotes);

    // Semi-grass + worn red-earth playable kampung pitch
    const pitchMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(PITCH_HALF_L * 2 + 3.0, PITCH_HALF_W * 2 + 3.0),
      new THREE.MeshStandardMaterial({ map: pitchTex, roughness: 0.9, metalness: 0.02 })
    );
    pitchMesh.rotation.x = -Math.PI / 2;
    pitchMesh.position.y = 0;
    pitchMesh.receiveShadow = true;
    scene.add(pitchMesh);

    // Bamboo goals
    const goal0 = buildGoalModel(0, GOAL_HALF_W, GOAL_HEIGHT);
    goal0.group.position.set(-PITCH_HALF_L, 0, 0);
    scene.add(goal0.group);

    const goal1 = buildGoalModel(1, GOAL_HALF_W, GOAL_HEIGHT);
    goal1.group.rotation.y = Math.PI;
    goal1.group.position.set(PITCH_HALF_L, 0, 0);
    scene.add(goal1.group);

    // Corner flags
    const cornerCoords: [number, number, number][] = [
      [-PITCH_HALF_L, -PITCH_HALF_W, 0xc83e2b],
      [-PITCH_HALF_L, PITCH_HALF_W, 0xc83e2b],
      [PITCH_HALF_L, -PITCH_HALF_W, 0xf2c14e],
      [PITCH_HALF_L, PITCH_HALF_W, 0xf2c14e],
    ];
    cornerCoords.forEach(([x, z, col]) => {
      const f = buildCornerFlag(col);
      f.position.set(x, 0, z);
      scene.add(f);
    });

    // Bamboo fences + 17-an festival bunting flags along far sideline!
    const northFence = buildBambooFenceSegment(PITCH_HALF_L * 2 + 2.4);
    northFence.position.set(0, 0, -PITCH_HALF_W - 2.3);
    scene.add(northFence);
    const southFence = buildBambooFenceSegment(PITCH_HALF_L * 2 + 2.4);
    southFence.position.set(0, 0, PITCH_HALF_W + 2.4);
    scene.add(southFence);

    const poleMat = new THREE.MeshStandardMaterial({ color: 0x9b7e4e, roughness: 0.85 });
    for (const px of [-29, 0, 29]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.9, 6), poleMat);
      pole.position.set(px, 2.45, -PITCH_HALF_W - 2.35);
      scene.add(pole);
    }
    const buntingL = buildBuntingLine(29);
    buntingL.position.set(-14.5, 4.7, -PITCH_HALF_W - 2.35);
    const buntingR = buildBuntingLine(29);
    buntingR.position.set(14.5, 4.7, -PITCH_HALF_W - 2.35);
    const stringLightsL = buildStringLights(29);
    stringLightsL.group.position.set(-14.5, 4.42, -PITCH_HALF_W - 2.35);
    const stringLightsR = buildStringLights(29);
    stringLightsR.group.position.set(14.5, 4.42, -PITCH_HALF_W - 2.35);
    scene.add(buntingL, buntingR, stringLightsL.group, stringLightsR.group);

    // Spectator village kids cheering along far fence
    const spectators: { mesh: THREE.Group; baseY: number; phase: number }[] = [];
    const specColors = [0xe8a832, 0x3b82f6, 0xec4899, 0x22c55e, 0xf97316, 0xf3efe8, 0xef4444, 0x8b5cf6];
    for (let i = 0; i < 16; i++) {
      const sx = -27.5 + i * 3.65 + (i % 2 === 0 ? -0.35 : 0.35);
      const kid = buildSpectatorKid(specColors[i % specColors.length], i);
      kid.position.set(sx, 0, -PITCH_HALF_W - 3.15);
      scene.add(kid);
      spectators.push({ mesh: kid, baseY: 0, phase: i * 0.9 });
    }

    // Kampung houses & mango trees scaled cleanly around the wider 62x40m pitch
    const houseConfigs = [
      { x: -29.0, z: -29.2, rot: 0, wall: 0xe6dcc8, roof: 0xa44c33 },
      { x: -6.5, z: -30.2, rot: 0.04, wall: 0xd9cbb2, roof: 0x8f412e },
      { x: 16.5, z: -29.0, rot: -0.05, wall: 0xc8d2be, roof: 0x9b4831 },
      { x: -41.5, z: -8, rot: Math.PI / 2, wall: 0xe2d4ba, roof: 0xa24d34 },
      { x: 41.5, z: -6, rot: -Math.PI / 2, wall: 0xd5c9b6, roof: 0x914430 },
      { x: -49.5, z: -33.8, rot: 0.12, wall: 0xd8c8ae, roof: 0x87432f },
      { x: 48.5, z: -34.5, rot: -0.08, wall: 0xc9c6b8, roof: 0x9a4b35 },
    ];
    houseConfigs.forEach((h) => {
      const mesh = buildKampungHouse(h.wall, h.roof);
      mesh.position.set(h.x, -0.02, h.z);
      mesh.rotation.y = h.rot;
      scene.add(mesh);
    });

    // Village utility line on the distant skyline, with gently sagging cables.
    const utilityLine = buildKampungUtilityLine(68);
    utilityLine.position.set(0, 0, -39.5);
    scene.add(utilityLine);

    // Banana plants and low yard greenery break up the repeated tree silhouettes.
    const bananaYards: [number, number, number, number][] = [
      [-35.5, -31.5, 1.12, 0],
      [-22.8, -33.2, 0.92, 1],
      [8.8, -33.0, 1.04, 0],
      [25.8, -31.8, 1.16, 1],
      [-44.0, 3.8, 0.92, 1],
      [45.0, 4.2, 1.02, 0],
    ];
    bananaYards.forEach(([x, z, scale, tint]) => {
      const plant = buildBananaPlant(scale, tint);
      plant.position.set(x, -0.03, z);
      scene.add(plant);
    });

    const treePositions = [
      [-37.5, -25.8, 1.18, 0],
      [-17.5, -27.2, 1.04, 1],
      [4.5, -27.0, 1.26, 2],
      [27.5, -26.5, 1.1, 0],
      [38.5, -19.5, 1.2, 1],
      [-40.5, -6.5, 1.14, 2],
      [40.5, -5.8, 1.04, 2],
    ];
    treePositions.forEach(([x, z, s, t]) => {
      const tree = buildKampungTree(s, t);
      tree.position.set(x, -0.04, z);
      scene.add(tree);
    });

    // Warung Kampung & Pohon Kelapa (dari identitas dunia TARKAM SORE)
    const warung = buildWarungKampung();
    warung.group.position.set(31.0, -0.02, -26.6);
    warung.group.rotation.y = -0.32;
    scene.add(warung.group);

    const coconutTrees: { group: THREE.Group; phase: number }[] = [];
    const coconutCoords: [number, number, number, number][] = [
      [-32.5, -28.0, 1.12, 0.16],
      [-11.5, -28.8, 1.2, -0.14],
      [12.5, -28.5, 1.08, 0.12],
      [36.8, -26.0, 1.22, -0.18],
      [-40.2, -3.5, 1.1, 0.15],
      [40.4, -2.8, 1.08, -0.16],
    ];
    coconutCoords.forEach(([x, z, s, lean], idx) => {
      const ct = buildCoconutTree(s, lean);
      ct.position.set(x, -0.04, z);
      scene.add(ct);
      coconutTrees.push({ group: ct, phase: idx * 1.1 });
    });

    // Dense swaying bamboo groves kept strictly behind pitch & far flanks so camera stays unobstructed
    const bambooClumps: { group: THREE.Group; phase: number }[] = [];
    const bambooCoords: [number, number, number, number][] = [
      [-35.0, -24.2, 1.12, 1],
      [-23.0, -25.0, 1.22, 2],
      [-12.5, -25.2, 1.02, 3],
      [-0.5, -25.0, 1.18, 4],
      [11.0, -24.8, 1.12, 5],
      [22.5, -24.5, 1.24, 6],
      [33.8, -24.2, 1.15, 7],
      [-38.8, -16.2, 1.18, 8],
      [-39.8, -6.0, 1.06, 9],
      [38.8, -15.0, 1.18, 12],
      [39.8, -4.8, 1.06, 13],
    ];
    bambooCoords.forEach(([x, z, s, seed]) => {
      const clump = buildBambooClump(seed, s);
      clump.position.set(x, -0.04, z);
      scene.add(clump);
      bambooClumps.push({ group: clump, phase: seed * 0.73 });
    });

    // Ball + soft contact shadow (realistic match-ball proportions)
    const ballMesh = new THREE.Mesh(
      new THREE.SphereGeometry(BALL_RADIUS, 24, 18),
      new THREE.MeshStandardMaterial({ map: ballTex, roughness: 0.36, metalness: 0.04 })
    );
    ballMesh.castShadow = false;
    scene.add(ballMesh);

    const ballShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.68, 0.68),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.78 })
    );
    ballShadow.rotation.x = -Math.PI / 2;
    ballShadow.position.y = 0.022;
    scene.add(ballShadow);

    // Pooled dust puffs (behind sprints, kicks, slide tackles)
    const dustPool: DustPuff[] = [];
    const dustGeo = new THREE.DodecahedronGeometry(0.18, 0);
    for (let i = 0; i < 24; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xd49c74, transparent: true, opacity: 0, depthWrite: false });
      const mesh = new THREE.Mesh(dustGeo, mat);
      mesh.visible = false;
      scene.add(mesh);
      dustPool.push({ mesh, mat, active: false, age: 0, life: 0.45, vel: new THREE.Vector3() });
    }
    const spawnDust = (x: number, y: number, z: number, count = 2) => {
      let spawned = 0;
      for (const d of dustPool) {
        if (d.active) continue;
        d.active = true;
        d.age = 0;
        d.life = 0.34 + Math.random() * 0.22;
        d.mesh.visible = true;
        d.mesh.position.set(x + (Math.random() - 0.5) * 0.35, y + 0.12, z + (Math.random() - 0.5) * 0.35);
        d.mesh.scale.setScalar(0.6 + Math.random() * 0.5);
        d.vel.set((Math.random() - 0.5) * 1.4, 0.9 + Math.random() * 0.9, (Math.random() - 0.5) * 1.4);
        d.mat.opacity = 0.62;
        spawned++;
        if (spawned >= count) break;
      }
    };

    // Pooled SkillRing shockwave meshes
    const skillFxPool: SkillRingFx[] = [];
    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xf2c14e,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(new THREE.RingGeometry(0.7, 1.0, 32), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = 0.055;
      mesh.visible = false;
      scene.add(mesh);
      skillFxPool.push({ mesh, mat, active: false, age: 0, duration: 0.38 });
    }
    const spawnSkillFx = (x: number, z: number, teamId: 0 | 1) => {
      const fx = skillFxPool.find((f) => !f.active) ?? skillFxPool[0];
      fx.active = true;
      fx.age = 0;
      fx.mesh.visible = true;
      fx.mesh.position.set(x, 0.055, z);
      fx.mesh.scale.set(0.4, 0.4, 1);
      fx.mat.color.setHex(teamId === 0 ? 0xf2c14e : 0x74e3b0);
      fx.mat.opacity = 0.9;
    };

    // Visual pressing tether lines (yellow = TEKAN aktif, green = PRES 2 rekan bantu)
    const pressLineArr = new Float32Array(6);
    const pressLineGeo = new THREE.BufferGeometry();
    pressLineGeo.setAttribute('position', new THREE.BufferAttribute(pressLineArr, 3));
    const pressLineMat = new THREE.LineBasicMaterial({ color: 0xf2c14e, transparent: true, opacity: 0.85 });
    const pressLine = new THREE.Line(pressLineGeo, pressLineMat);
    pressLine.visible = false;
    pressLine.frustumCulled = false;
    scene.add(pressLine);

    const teamPressLineArr = new Float32Array(6);
    const teamPressLineGeo = new THREE.BufferGeometry();
    teamPressLineGeo.setAttribute('position', new THREE.BufferAttribute(teamPressLineArr, 3));
    const teamPressLineMat = new THREE.LineBasicMaterial({ color: 0x6ec5a0, transparent: true, opacity: 0.85 });
    const teamPressLine = new THREE.Line(teamPressLineGeo, teamPressLineMat);
    teamPressLine.visible = false;
    teamPressLine.frustumCulled = false;
    scene.add(teamPressLine);

    // Through-pass target ring on pitch
    const throughRingGeo = new THREE.RingGeometry(0.45, 0.72, 24);
    const throughRingMat = new THREE.MeshBasicMaterial({
      color: 0x8fe0b9,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const throughTargetRing = new THREE.Mesh(throughRingGeo, throughRingMat);
    throughTargetRing.rotation.x = -Math.PI / 2;
    throughTargetRing.position.y = 0.048;
    throughTargetRing.visible = false;
    scene.add(throughTargetRing);
    let throughRingAge = 1;
    const spawnThroughRing = (x: number, z: number) => {
      throughRingAge = 0;
      throughTargetRing.visible = true;
      throughTargetRing.position.set(x, 0.048, z);
      throughTargetRing.scale.setScalar(0.8);
      throughRingMat.opacity = 0.9;
    };

    // Live pass-lock indicator ring under locked target teammate (zero GC, single reused mesh)
    const passLockRingGeo = new THREE.RingGeometry(0.62, 0.84, 28);
    const passLockRingMat = new THREE.MeshBasicMaterial({
      color: 0x5ef2a8,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const passLockRing = new THREE.Mesh(passLockRingGeo, passLockRingMat);
    passLockRing.rotation.x = -Math.PI / 2;
    passLockRing.position.y = 0.044;
    passLockRing.visible = false;
    scene.add(passLockRing);

    // Pooled confetti burst for goal celebrations (zero GC)
    const confettiGeo = new THREE.PlaneGeometry(0.24, 0.14);
    const confettiColors = [0xf2c14e, 0xd95333, 0x6ec5a0, 0xf3efe8, 0x89b7e5];
    const confettiMats = confettiColors.map(
      (c) => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })
    );
    const confettiPool: ConfettiPiece[] = [];
    const confettiCount = isCompactViewport ? 24 : 40;
    for (let i = 0; i < confettiCount; i++) {
      const mesh = new THREE.Mesh(confettiGeo, confettiMats[i % confettiMats.length]);
      mesh.visible = false;
      scene.add(mesh);
      confettiPool.push({
        mesh,
        active: false,
        age: 0,
        life: 1.8,
        vel: new THREE.Vector3(),
        rotVel: new THREE.Vector3(),
      });
    }
    const spawnGoalConfetti = (ox: number, oy: number, oz: number) => {
      for (let i = 0; i < confettiPool.length; i++) {
        const cf = confettiPool[i];
        cf.active = true;
        cf.age = 0;
        cf.life = 1.6 + Math.random() * 0.9;
        cf.mesh.visible = true;
        cf.mesh.position.set(ox + (Math.random() - 0.5) * 3.0, oy + Math.random() * 1.4, oz + (Math.random() - 0.5) * 4.5);
        cf.vel.set(
          (Math.random() - 0.5) * 7.5 + (ox > 0 ? -2.2 : 2.2),
          5.5 + Math.random() * 5.2,
          (Math.random() - 0.5) * 7.5
        );
        cf.rotVel.set((Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12);
      }
    };

    // Pooled translucent ball trail spheres for rockets & curved Magnus shots (zero GC)
    const trailGeo = new THREE.SphereGeometry(BALL_RADIUS * 0.72, 10, 8);
    const trailPool: BallTrailDot[] = [];
    for (let i = 0; i < 16; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffefc2,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(trailGeo, mat);
      mesh.visible = false;
      scene.add(mesh);
      trailPool.push({ mesh, mat, active: false, age: 0, life: 0.28 });
    }
    const spawnTrailDot = (x: number, y: number, z: number, colorHex: number) => {
      for (const td of trailPool) {
        if (td.active) continue;
        td.active = true;
        td.age = 0;
        td.life = 0.24;
        td.mesh.visible = true;
        td.mesh.position.set(x, y, z);
        td.mesh.scale.setScalar(1.0);
        td.mat.color.setHex(colorHex);
        td.mat.opacity = 0.48;
        return;
      }
    };

    // Dynamic squad container (rebuilds cleanly when switching 3v3 <-> 5v5 or team preset)
    const playersGroup = new THREE.Group();
    scene.add(playersGroup);
    let players: PlayerEntity[] = [];
    let spawnedFormat: FormatPreset = '5v5';
    let spawnedTeamPreset: TeamPreset = 'kampung';

    // Formasi klasik bola tarkam 5v5: 1 Kiper, 2 Bek, 2 Penyerang (lapangan luas 62x40m)
    const getFormations = (fmt: FormatPreset): { role: Role; x: number; z: number }[] => {
      if (fmt === '5v5') {
        return [
          { role: 'KEEPER', x: -28.4, z: 0.0 },
          { role: 'DEFENDER', x: -17.0, z: -7.8 },
          { role: 'MIDFIELDER', x: -11.0, z: 1.5 },
          { role: 'WINGER', x: -7.2, z: -12.0 },
          { role: 'STRIKER', x: -5.6, z: 4.8 },
        ];
      }
      return [
        { role: 'KEEPER', x: -28.4, z: 0.0 },
        { role: 'DEFENDER', x: -15.5, z: 4.0 },
        { role: 'STRIKER', x: -5.2, z: -1.2 },
      ];
    };

    const ball = {
      pos: new THREE.Vector3(0, BALL_RADIUS + 0.3, 0),
      vel: new THREE.Vector3(),
      spin: new THREE.Vector3(),
      owner: null as PlayerEntity | null,
      lastOwner: null as PlayerEntity | null,
      passer: null as PlayerEntity | null,
      lastTeamTouch: 0 as 0 | 1,
      lockTimer: 0,
      knuckleTimer: 0,
      goalGuard: false,
    };

    let activePlayer: PlayerEntity | null = null;
    let curScore: [number, number] = [0, 0];
    let curTimeLeft: number = flagsRef.current.matchDuration;
    let curPhase: MatchPhase = 'MENU';
    let stateTimer = 0;
    let trauma = 0;
    let fovKick = 0;
    let actionToastTimer = 0;
    let passBufferTimer = 0;
    let passBufferType: 'ground' | 'through' = 'ground';
    let passBufferThroughLob = false;
    let passBufferThroughAccurate = false;
    let passBufferAimX = 0;
    let passBufferAimZ = 0;
    let switchGraceTimer = 0;
    let shotBufferTimer = 0;
    let shotBufferRatio = 0;
    let trailCooldown = 0;
    let noiseTime = 0;
    let lastHudSync = 0;
    let lastDisplayedSec = -1;
    let lastCountdownNum = 4;
    let matchStats: MatchStats = { shots: 0, passes: 0, tackles: 0, dribbleMeters: 0, lastScorer: '' };
    let lastDribblePosition = new THREE.Vector3();
    let lastDribblePlayerId = -1;
    let lastTrainingStatsSync = 0;
    let outEvent: {
      kind: OutEventKind;
      x: number;
      z: number;
      team: 0 | 1;
      taker: PlayerEntity;
      receiver: PlayerEntity;
      windup: number;
      released: boolean;
    } | null = null;
    let outGraceTimer = 0;
    let restartContactGraceTimer = 0;
    const possessionChallengeProgress = new Map<number, number>();
    let throwRecvTarget: PlayerEntity | null = null;
    let throwRecvTimer = 0;
    let passRecvTarget: PlayerEntity | null = null;
    let passRecvTimer = 0;
    let passLockTarget: PlayerEntity | null = null;
    let camLeadX = 0;
    let camLeadZ = 0;
    const camSmoothFocus = new THREE.Vector3(0, 0.25, 0);
    let dustCooldown = 0;
    let breezeTime = 0;
    let menuOrbitAngle = 0;
    let lastGoalTeam: 0 | 1 | -1 = -1;
    let lastGoalScorer: PlayerEntity | null = null;
    const replayFrames: ReplayFrame[] = [];
    let replayCaptureTimer = 0;
    let replayPlayback: { kind: 'GOAL' | 'FOUL'; frames: ReplayFrame[]; elapsed: number } | null = null;
    const startReplay = (kind: 'GOAL' | 'FOUL') => {
      if (replayFrames.length < 8) return;
      replayPlayback = { kind, frames: replayFrames.slice(-24), elapsed: 0 };
      showActionToast(kind === 'GOAL' ? 'ULANGAN GOL' : 'ULANGAN PELANGGARAN', '#F2C14E', 1.5);
    };
    let goalShake0 = 0;
    let goalShake1 = 0;
    let riggedGltfs = getLoadedRiggedGltfs();
    let needRiggedSwap = false;

    let labelUploadsLeft = 1;

    const showActionToast = (text: string, colorHex = '#FFE066', duration = 0.9) => {
      actionToastTimer = duration;
      const el = actionToastRef.current;
      if (el) {
        el.textContent = text;
        el.style.color = colorHex;
        el.style.opacity = '1';
        el.style.transform = 'translate3d(-50%, 0, 0) scale(1.05)';
      }
    };

    const clearPendingActions = () => {
      const inp = inputRef.current;
      inp.charging = false;
      inp.chargeTime = 0;
      inp.pendingPass = false;
      inp.passAimX = 0;
      inp.passAimZ = 0;
      inp.pendingThrough = false;
      inp.pendingSwitch = false;
      inp.pendingTackle = false;
      inp.pendingSkill = false;
      inp.pendingKick = false;
      setChargeUi(0);
    };

    const assignControlled = (p: PlayerEntity) => {
      players.forEach((pl) => {
        const isC = pl === p;
        pl.isControlled = isC;
        pl.activeRing.visible = isC;
        pl.aimArrow.visible = isC;
      });
      activePlayer = p;
      lastDribblePlayerId = p.id;
      lastDribblePosition.copy(p.pos);
      lastSkillPctRef.current = -1;
      const labelTxt = `${p.kidName} #${p.number}`;
      activeKidNameTextRef.current = labelTxt;
      if (activeKidNameRef.current) {
        activeKidNameRef.current.textContent = labelTxt;
      }
      const signature = TARKAM_SKILLS.find((s) => s.id === getCharacterSignatureSkill(p.kidName, p.role))?.shortLabel ?? 'JURUS';
      if (skillLabelRef.current) skillLabelRef.current.textContent = signature;
      if (defenseSkillLabelRef.current) defenseSkillLabelRef.current.textContent = signature;
    };

    const disposePlayerVisuals = () => {
      for (const pl of players) {
        pl.rigged?.dispose();
        const lMat = pl.labelSprite.material as THREE.SpriteMaterial;
        lMat.map?.dispose();
        lMat.dispose();
      }
    };

    const rebuildSquads = (fmt: FormatPreset, tPreset: TeamPreset, preserveState = false) => {
      const forms = getFormations(fmt);
      const canPreserve = preserveState && players.length === forms.length * 2;
      const prevOwnerIdx = canPreserve && ball.owner ? players.indexOf(ball.owner) : -1;
      const prevLastOwnerIdx = canPreserve && ball.lastOwner ? players.indexOf(ball.lastOwner) : -1;
      const prevCtrlIdx = canPreserve && activePlayer ? players.indexOf(activePlayer) : -1;
      const prevScorerIdx = canPreserve && lastGoalScorer ? players.indexOf(lastGoalScorer) : -1;
      const prevOutTakerIdx = canPreserve && outEvent ? players.indexOf(outEvent.taker) : -1;
      const prevOutRecvIdx = canPreserve && outEvent ? players.indexOf(outEvent.receiver) : -1;
      const snaps = canPreserve
        ? players.map((pl) => ({
            pos: pl.pos.clone(),
            vel: pl.vel.clone(),
            facing: pl.facing.clone(),
            knockback: pl.knockback.clone(),
            stunTimer: pl.stunTimer,
            slideTimer: pl.slideTimer,
            aiState: pl.aiState,
            aiKickCd: pl.aiKickCd,
            skillCd: pl.skillCd,
            tackleCd: pl.tackleCd,
            skillId: pl.skillId,
            skillTime: pl.skillTime,
            skillDuration: pl.skillDuration,
            skillContactFired: pl.skillContactFired,
            biteTimer: pl.biteTimer,
            biteTarget: pl.biteTarget.clone(),
            stamina: pl.stamina,
          }))
        : null;

      disposePlayerVisuals();
      while (playersGroup.children.length > 0) {
        playersGroup.remove(playersGroup.children[0]);
      }
      players = [];
      spawnedFormat = fmt;
      spawnedTeamPreset = tPreset;
      const codes = TEAM_PRESETS[tPreset].codes;
      let pid = 0;

      for (const teamId of [0, 1] as const) {
        const attackDir = teamId === 0 ? 1 : -1;
        const roster = TEAM_ROSTERS[teamId];
        for (let i = 0; i < forms.length; i++) {
          const f = forms[i];
          const careerRole = ({ KEEPER: 'Kiper', DEFENDER: 'Bek', MIDFIELDER: 'Gelandang', WINGER: 'Sayap', STRIKER: 'Penyerang' } as const)[f.role];
          const careerMember = teamId === 0 ? (careerSquad?.find(member => member.role === careerRole) ?? careerSquad?.[i]) : undefined;
          const rosterAppearance = roster[i % roster.length];
          const baseAppearance = careerMember ? { ...rosterAppearance, name: careerMember.name, number: String(i + 1) } : rosterAppearance;
          const skillRating = careerMember?.rating ?? ROSTER_SKILL_RATINGS[baseAppearance.name] ?? 70;
          const app = getSkillBasedAppearance(baseAppearance, skillRating);
          const attributeScale = careerMember ? THREE.MathUtils.clamp(careerMember.rating / 70, 0.75, 1.35) : 1;
          const startPos = new THREE.Vector3(f.x * attackDir, 0, f.z * (teamId === 0 ? 1 : -1));

          let visual: PlayerVisualRefs | undefined;
          let rigged: RiggedPlayerVisual | undefined;
          let rootObj: THREE.Group;
          let activeRing: THREE.Mesh;
          let aimArrow: THREE.Mesh;
          let stunGroup: THREE.Group;
          let restY = 0;

          if (riggedGltfs && riggedGltfs.length > 0) {
            const variantIdx = (teamId * 2 + i) % riggedGltfs.length;
            const targetH = f.role === 'KEEPER' ? 1.98 : 1.88;
            rigged = buildRiggedPlayerModel(riggedGltfs, variantIdx, teamId, f.role === 'KEEPER', shadowTex, app, targetH);
            rootObj = rigged.root;
            activeRing = rigged.activeRing;
            aimArrow = rigged.aimArrow;
            stunGroup = rigged.stunGroup;
            restY = rigged.restY;
          } else {
            visual = buildPlayerModel(teamId, f.role === 'KEEPER', shadowTex, app, codes[teamId]);
            rootObj = visual.root;
            activeRing = visual.activeRing;
            aimArrow = visual.aimArrow;
            stunGroup = visual.stunGroup;
          }

          rootObj.position.copy(startPos);
          playersGroup.add(rootObj);

          const st = getStateLabelStyle('SUPPORT_SPACE', false, app.name);
          const labelSprite = createLabelSprite(st.text, st.bg, st.fg);
          labelSprite.position.set(0, rigged ? 2.5 : 2.38, 0);
          labelSprite.visible = false;
          rootObj.add(labelSprite);

          const entity: PlayerEntity = {
            id: pid++,
            teamId,
            role: f.role,
            kidName: app.name,
            number: app.number,
            pos: startPos.clone(),
            vel: new THREE.Vector3(),
            facing: new THREE.Vector3(attackDir, 0, 0),
            homeAnchor: startPos.clone(),
            oneTwoReturnAnchor: startPos.clone(),
            oneTwoRunTimer: 0,
            knockback: new THREE.Vector3(),
            stunTimer: 0,
            slideTimer: 0,
            stealRecovery: 0,
            stealLeanTimer: 0,
            gkDiveTimer: 0,
            gkDiveDir: 0,
            gkDiveHeight: 0,
            gkRecoveryTimer: 0,
            gkCatchTimer: 0,
            gkSaveContactFired: false,
            visualDetailLevel: -1,
            headJumpTimer: 0,
            aiState: f.role === 'KEEPER' ? 'GK_TRACK' : 'SUPPORT_SPACE',
            aiKickCd: 0,
            skillCd: 0,
            tackleCd: 0,
            skillId: '',
            skillTime: 0,
            skillDuration: 0.6,
            skillContactFired: false,
            biteTimer: 0,
            biteTarget: new THREE.Vector3(),
            stamina: 1,
            attributes: {
              pace: ROLE_ATTRIBUTES[f.role].pace * attributeScale,
              endurance: ROLE_ATTRIBUTES[f.role].endurance * attributeScale,
              passing: ROLE_ATTRIBUTES[f.role].passing * attributeScale,
              tackling: ROLE_ATTRIBUTES[f.role].tackling * attributeScale,
              finishing: ROLE_ATTRIBUTES[f.role].finishing * attributeScale,
            },
            isControlled: false,
            animPhase: Math.random() * 6,
            visual,
            rigged,
            rootObj,
            activeRing,
            aimArrow,
            stunGroup,
            restY,
            labelSprite,
            lastLabelKey: '',
          };

          if (snaps) {
            const sn = snaps[entity.id];
            entity.pos.copy(sn.pos);
            entity.vel.copy(sn.vel);
            entity.facing.copy(sn.facing);
            entity.knockback.copy(sn.knockback);
            entity.stunTimer = sn.stunTimer;
            entity.slideTimer = sn.slideTimer;
            entity.aiState = sn.aiState;
            entity.aiKickCd = sn.aiKickCd;
            entity.skillCd = sn.skillCd;
            entity.tackleCd = sn.tackleCd;
            entity.skillId = sn.skillId;
            entity.skillTime = sn.skillTime;
            entity.skillDuration = sn.skillDuration;
            entity.skillContactFired = sn.skillContactFired;
            entity.biteTimer = sn.biteTimer;
            entity.biteTarget.copy(sn.biteTarget);
            entity.stamina = sn.stamina;
            entity.rootObj.position.copy(entity.pos);
            entity.rootObj.rotation.y = Math.atan2(entity.facing.x, entity.facing.z);
            entity.stunGroup.visible = entity.stunTimer > 0;
          }

          players.push(entity);
        }
      }

      if (canPreserve) {
        if (prevOwnerIdx >= 0 && players[prevOwnerIdx]) ball.owner = players[prevOwnerIdx];
        if (prevLastOwnerIdx >= 0 && players[prevLastOwnerIdx]) ball.lastOwner = players[prevLastOwnerIdx];
        lastGoalScorer = prevScorerIdx >= 0 && players[prevScorerIdx] ? players[prevScorerIdx] : null;
        if (outEvent) {
          if (prevOutTakerIdx >= 0 && players[prevOutTakerIdx] && prevOutRecvIdx >= 0 && players[prevOutRecvIdx]) {
            outEvent.taker = players[prevOutTakerIdx];
            outEvent.receiver = players[prevOutRecvIdx];
          } else {
            outEvent = null;
          }
        }
        throwRecvTarget = null;
        throwRecvTimer = 0;
        const nextCtrl = prevCtrlIdx >= 0 && players[prevCtrlIdx]
          ? players[prevCtrlIdx]
          : players.find((p) => p.teamId === 0 && p.role === 'STRIKER') ?? players[0];
        assignControlled(nextCtrl);
      } else {
        lastGoalScorer = null;
        outEvent = null;
        const defaultStriker = players.find((p) => p.teamId === 0 && p.role === 'STRIKER') ?? players[0];
        assignControlled(defaultStriker);
      }
    };

    const resetPositions = () => {
      const forms = getFormations(spawnedFormat);
      let idx = 0;
      for (const teamId of [0, 1] as const) {
        const attackDir = teamId === 0 ? 1 : -1;
        for (const f of forms) {
          const p = players[idx++];
          if (!p) continue;
          p.pos.set(f.x * attackDir, 0, f.z * (teamId === 0 ? 1 : -1));
          p.homeAnchor.copy(p.pos);
          p.oneTwoReturnAnchor.copy(p.pos);
          p.oneTwoRunTimer = 0;
          p.vel.set(0, 0, 0);
          p.knockback.set(0, 0, 0);
          p.facing.set(attackDir, 0, 0);
          p.stunTimer = 0;
          p.slideTimer = 0;
          p.stealRecovery = 0;
          p.stealLeanTimer = 0;
          p.gkDiveTimer = 0;
          p.gkDiveDir = 0;
          p.gkDiveHeight = 0;
          p.gkRecoveryTimer = 0;
          p.gkCatchTimer = 0;
          p.gkSaveContactFired = false;
          p.aiKickCd = 0;
          p.skillCd = 0;
          p.tackleCd = 0;
          p.skillId = '';
          p.skillTime = 0;
          p.skillContactFired = false;
          p.biteTimer = 0;
          p.stamina = 1;
          p.aiState = p.role === 'KEEPER' ? 'GK_TRACK' : 'SUPPORT_SPACE';
          p.stunGroup.visible = false;
          p.rootObj.position.copy(p.pos);
          p.rootObj.rotation.y = Math.atan2(p.facing.x, p.facing.z);
          if (p.rigged) {
            p.rigged.oneShotTimer = 0;
            p.rigged.modelWrap.position.y = p.restY;
            p.rigged.modelWrap.rotation.set(0, 0, 0);
            playRiggedAnim(p.rigged, 'idle', 1.0, 0.1);
          } else if (p.visual) {
            p.visual.headGroup.rotation.set(0, 0, 0);
            p.visual.bodyTilt.rotation.set(0, 0, 0);
            p.visual.bodyTilt.position.y = 0;
          }
        }
      }
      ball.pos.set(0, BALL_RADIUS + 0.3, 0);
      ball.vel.set(0, 0, 0);
      ball.spin.set(0, 0, 0);
      ball.owner = null;
      ball.lastOwner = null;
      ball.passer = null;
      ball.lockTimer = 0;
      ball.knuckleTimer = 0;
      ball.goalGuard = false;
      fovKick = 0;
      passBufferTimer = 0;
      passBufferType = 'ground';
      passBufferAimX = 0;
      passBufferAimZ = 0;
      switchGraceTimer = 0;
      shotBufferTimer = 0;
      actionToastTimer = 0;
      if (actionToastRef.current) actionToastRef.current.style.opacity = '0';
      for (const td of trailPool) {
        td.active = false;
        td.mesh.visible = false;
      }
      outEvent = null;
      outGraceTimer = 0;
      restartContactGraceTimer = 0;
      possessionChallengeProgress.clear();
      throwRecvTarget = null;
      throwRecvTimer = 0;
      passRecvTarget = null;
      passRecvTimer = 0;
      passLockTarget = null;


      teamPressLine.visible = false;
      throughTargetRing.visible = false;
      passLockRing.visible = false;
      lastGoalScorer = null;
      lastGoalTeam = -1;
      goalShake0 = 0;
      goalShake1 = 0;
      goal0.backNet.position.x = -1.65;
      goal1.backNet.position.x = -1.65;
      tarkamAudio.cancelGoalWhistle();
      clearPendingActions();
      const defaultStriker = players.find((p) => p.teamId === 0 && p.role === 'STRIKER') ?? players[0];
      assignControlled(defaultStriker);
    };

    // A deterministic restart shape prevents both teams from chasing a loose centre ball.
    const prepareKickoff = (kickoffTeam: 0 | 1) => {
      const teamPlayers = players.filter((p) => p.teamId === kickoffTeam);
      const taker = teamPlayers.find((p) => p.role === 'STRIKER')
        ?? teamPlayers.find((p) => p.role !== 'KEEPER')
        ?? teamPlayers[0];
      if (!taker) return;
      const receiver = teamPlayers.find((p) => p !== taker && p.role !== 'KEEPER')
        ?? teamPlayers.find((p) => p !== taker);
      const takerPoint = getKickoffTakerPosition(kickoffTeam);
      const receiverPoint = getKickoffReceiverPosition(kickoffTeam);
      taker.pos.set(takerPoint.x, 0, takerPoint.z);
      taker.facing.set(kickoffTeam === 0 ? 1 : -1, 0, 0);
      if (receiver) {
        receiver.pos.set(receiverPoint.x, 0, receiverPoint.z);
        receiver.facing.set(kickoffTeam === 0 ? 1 : -1, 0, 0);
      }
      let supportLane = 0;
      for (const mate of teamPlayers) {
        if (mate === taker || mate === receiver) continue;
        if (Math.hypot(mate.pos.x, mate.pos.z) < 5.0) {
          const side = supportLane % 2 === 0 ? 1 : -1;
          mate.pos.set((kickoffTeam === 0 ? 1 : -1) * (5.3 + Math.floor(supportLane / 2) * 1.6), 0, side * (3.0 + Math.floor(supportLane / 2) * 1.2));
          supportLane++;
        }
      }
      for (const opponent of players) {
        if (opponent.teamId === kickoffTeam) continue;
        const outside = moveKickoffOpponentOutsideCircle(opponent.pos.x, opponent.pos.z, kickoffTeam);
        opponent.pos.set(outside.x, 0, outside.z);
      }
      for (const p of players) {
        p.vel.set(0, 0, 0);
        p.knockback.set(0, 0, 0);
        p.homeAnchor.copy(p.pos);
        p.oneTwoReturnAnchor.copy(p.pos);
        p.aiState = p.role === 'KEEPER' ? 'GK_TRACK' : 'WAIT_RESTART';
        if (p !== taker && p !== receiver) p.facing.set(-p.pos.x, 0, -p.pos.z).normalize();
        p.rootObj.position.copy(p.pos);
        p.rootObj.rotation.y = Math.atan2(p.facing.x, p.facing.z);
      }
      ball.pos.set(0, BALL_RADIUS, 0);
      ball.vel.set(0, 0, 0);
      ball.spin.set(0, 0, 0);
      ball.owner = taker;
      ball.lastOwner = taker;
      ball.lastTeamTouch = kickoffTeam;
      ball.passer = null;
      ball.lockTimer = 0;
      possessionChallengeProgress.clear();
      if (kickoffTeam === 0) assignControlled(taker);
    };


    let currentHalf: 1 | 2 = 1;
    let halfDuration = flagsRef.current.matchDuration / 2;

    const startNewMatch = () => {
      if (spawnedFormat !== flagsRef.current.format || spawnedTeamPreset !== flagsRef.current.teamPreset) {
        rebuildSquads(flagsRef.current.format, flagsRef.current.teamPreset);
      }
      curScore = [0, 0];
      setPenaltyScore([0, 0]);
      setPenaltyTurn(0);
      lastGoalTeam = -1;
      lastGoalScorer = null;
      currentHalf = 1;
      halfDuration = Math.max(20, Math.round(flagsRef.current.matchDuration / 2));
      curTimeLeft = flagsRef.current.matchDuration;
      matchStats = { shots: 0, passes: 0, tackles: 0, dribbleMeters: 0, lastScorer: '' };
      lastDribblePosition.set(0, 0, 0);
      setMatchHalf(1);
      setScore([0, 0]);
      lastDisplayedSec = Math.ceil(curTimeLeft);
      if (clockTextRef.current) {
        clockTextRef.current.textContent = formatTimer(lastDisplayedSec);
      }
      setStats({ ...matchStats });
      setPaused(false);
      resetPositions();
      prepareKickoff(0);
      curPhase = 'KICKOFF';
      stateTimer = 2.4;
      lastCountdownNum = 4;
      setPhase('KICKOFF');
      setBannerText(derbyMode ? 'DERBY KAMPUNG' : 'BABAK 1 · KICKOFF');
      setBannerSub(derbyMode ? 'GENGSI KAMPUNG DIPERTARUHKAN' : '3');
      tarkamCommentator.reset();
      hideCommentary();
      lastAppliedPossessionRef.current = null;
      applyPossessionUi(false, true);
      tarkamAudio.unlock();
      tarkamAudio.playWhistle(false);
      tarkamCommentator.prefetchEssentials();
    };

    const kickBall = (
      dir: THREE.Vector3,
      speed: number,
      lift: number,
      kicker: PlayerEntity,
      useGoalAssist: boolean,
      isShot = false,
      curveAmount = 0
    ) => {
      possessionChallengeProgress.clear();
      passRecvTarget = null;
      passRecvTimer = 0;
      throwRecvTarget = null;
      throwRecvTimer = 0;
      ball.passer = null;
      const flat = _vA.set(dir.x, 0, dir.z);
      if (flat.lengthSq() < 0.001) flat.set(kicker.teamId === 0 ? 1 : -1, 0, 0);
      flat.normalize();

      let autoCurve = curveAmount;
      if (useGoalAssist) {
        const goalX = kicker.teamId === 0 ? PITCH_HALF_L + 0.3 : -PITCH_HALF_L - 0.3;
        // Aim gently toward open corner away from opposing keeper
        const oppKeeper = players.find((p) => p.teamId !== kicker.teamId && p.role === 'KEEPER');
        const cornerZ = oppKeeper ? (oppKeeper.pos.z > 0 ? -2.75 : 2.75) : 0;
        const toGoal = _vB.set(goalX - ball.pos.x, 0, cornerZ - ball.pos.z).normalize();
        if (flat.dot(toGoal) > Math.cos((32 * Math.PI) / 180)) {
          flat.lerp(toGoal, 0.48).normalize();
        }
        // Derive subtle authentic Magnus bend from kicker lateral movement across the ball
        if (Math.abs(autoCurve) < 0.1) {
          const lateral = -flat.z * kicker.vel.x + flat.x * kicker.vel.z;
          autoCurve = THREE.MathUtils.clamp(lateral * 0.72, -6.5, 6.5);
        }
      }

      const clamped = Math.min(MAX_BALL_SPEED, Math.max(4, speed));
      ball.owner = null;
      ball.lastOwner = kicker;
      ball.lastTeamTouch = kicker.teamId;
      ball.lockTimer = 0.28;
      ball.vel.set(flat.x * clamped, lift, flat.z * clamped);

      // Determine shot profile: Long-range rocket, Knuckleball, Curling Finesse, or Standard strike
      const goalXForShot = kicker.teamId === 0 ? PITCH_HALF_L : -PITCH_HALF_L;
      const distToGoal = Math.hypot(goalXForShot - ball.pos.x, -ball.pos.z);
      const isLongShot = isShot && distToGoal >= 14.5 && clamped >= 22.0;
      const isKnuckle = isLongShot && Math.abs(autoCurve) < 1.8 && clamped >= 24.8;
      ball.knuckleTimer = isKnuckle ? 0.95 : 0;

      // Impart realistic angular spin (Y = sidespin Magnus curve, horiz perpendicular = topspin dip!)
      const topSpin = isLongShot
        ? isKnuckle
          ? 1.5
          : Math.min(13.5, (clamped / MAX_BALL_SPEED) * 12.8)
        : isShot
          ? Math.min(9.5, (clamped / MAX_BALL_SPEED) * 8.5)
          : 2.0;
      ball.spin.set(-flat.z * topSpin, isKnuckle ? 0 : autoCurve, flat.x * topSpin);

      const powerRatio = THREE.MathUtils.clamp((clamped - SHOT_MIN_SPEED) / (SHOT_MAX_SPEED - SHOT_MIN_SPEED), 0, 1);
      spawnDust(ball.pos.x, 0, ball.pos.z, isShot ? 6 : 2);
      trauma = Math.min(1, trauma + (isShot ? 0.18 + powerRatio * 0.26 : 0.08));
      if (isLongShot) {
        fovKick = Math.max(fovKick, 3.2);
        if (kicker.teamId === 0) showActionToast(isKnuckle ? 'JARAK JAUH!' : 'ROKET!', '#FF7B54', 0.95);
        emitCommentary('longshot', kicker.kidName);
      } else if (isShot && clamped >= 23.0) {
        fovKick = Math.max(fovKick, 2.6);
        if (Math.abs(autoCurve) > 3.6) {
          if (kicker.teamId === 0) showActionToast('MELENGKUNG!', '#F2C14E', 0.8);
          emitCommentary('curve', kicker.kidName);
        } else {
          emitCommentary('shot', kicker.kidName);
        }
      } else if (isShot) {
        emitCommentary('shot', kicker.kidName);
      }
      if (isShot && kicker.teamId === 0) {
        matchStats.shots++;
      }
      if (kicker.rigged) {
        playRiggedAnim(kicker.rigged, isShot ? 'kickR' : 'kickL', isShot ? 1.48 : 1.6, 0.08);
      }
      tarkamAudio.playKick(powerRatio);
    };

    // Ground ball drag is exponential (v(t) = v0 * exp(-1.28t)).
    // Choose launch speed so the ball covers the requested distance in ~0.62s,
    // instead of using a linear speed estimate that would stop short.
    const GROUND_BALL_DRAG = 1.28;
    const getGroundPassSpeed = (distance: number): number => {
      const safeDistance = Math.max(0.1, distance);
      const targetTravelTime = 0.62;
      const calibrated = (GROUND_BALL_DRAG * safeDistance) /
        (1 - Math.exp(-GROUND_BALL_DRAG * targetTravelTime));
      return THREE.MathUtils.clamp(calibrated, 1.8, 30.5);
    };
    const getGroundPassFlightTime = (
      distance: number,
      initialSpeed: number,
      dirX: number,
      dirZ: number
    ): number => predictGroundBallFlightTime(
      ball.pos.x,
      ball.pos.z,
      dirX,
      dirZ,
      initialSpeed,
      distance
    );

    // Helper: check if an opposing defender blocks the straight passing lane between A and B
    const isLaneBlocked = (teamId: 0 | 1, ax: number, az: number, bx: number, bz: number): boolean => {
      const abx = bx - ax;
      const abz = bz - az;
      const lenSq = abx * abx + abz * abz;
      if (lenSq < 1) return false;
      for (const opp of players) {
        if (opp.teamId === teamId || opp.stunTimer > 0) continue;
        const t = THREE.MathUtils.clamp(((opp.pos.x - ax) * abx + (opp.pos.z - az) * abz) / lenSq, 0.08, 0.92);
        const px = ax + abx * t;
        const pz = az + abz * t;
        if (Math.hypot(opp.pos.x - px, opp.pos.z - pz) < 1.35) return true;
      }
      return false;
    };

    // Helper: aerial header (shoot downward into open corner OR flick-on pass to teammate!)
    const performHeader = (p: PlayerEntity, mode: 'shot' | 'pass', aimX?: number, aimZ?: number): boolean => {
      if (ball.owner || p.stunTimer > 0) return false;
      if (ball.pos.y < 1.05 || ball.pos.y > 3.15) return false;
      if (Math.hypot(p.pos.x - ball.pos.x, p.pos.z - ball.pos.z) > 2.35) return false;

      p.headJumpTimer = 0.42;
      p.aiKickCd = 0.45;
      ball.lastOwner = p;
      ball.lastTeamTouch = p.teamId;
      ball.lockTimer = 0.28;
      ball.knuckleTimer = 0;

      if (mode === 'shot') {
        const goalX = p.teamId === 0 ? PITCH_HALF_L + 0.3 : -PITCH_HALF_L - 0.3;
        const oppKeeper = players.find((pl) => pl.teamId !== p.teamId && pl.role === 'KEEPER');
        const targetZ = oppKeeper ? (oppKeeper.pos.z > 0 ? -2.7 : 2.7) : 0;
        const dir = _vA.set(goalX - ball.pos.x, 0, targetZ - ball.pos.z).normalize();
        const incomingBonus = Math.min(4.5, ball.vel.length() * 0.25);
        const spd = THREE.MathUtils.clamp(16.5 + incomingBonus, 16.5, 23.0);
        // Classic bouncing downward header!
        ball.vel.set(dir.x * spd, -1.1, dir.z * spd);
        ball.spin.set(-dir.z * 6.5, 0, dir.x * 6.5);
        if (p.teamId === 0) {
          matchStats.shots++;
          showActionToast('SUNDULAN!', '#FFE066', 0.95);
        }
        spawnDust(p.pos.x, 0.05, p.pos.z, 3);
        trauma = Math.min(1, trauma + 0.24);
        tarkamAudio.playKick(0.55);
        emitCommentary('header', p.kidName);
      } else {
        const hasAim = aimX !== undefined && aimZ !== undefined && Math.hypot(aimX, aimZ) > 0.2;
        const dxA = hasAim ? aimX! / Math.hypot(aimX!, aimZ!) : p.facing.x;
        const dzA = hasAim ? aimZ! / Math.hypot(aimX!, aimZ!) : p.facing.z;
        passRecvTarget = null;
        passRecvTimer = 0;
        throwRecvTarget = null;
        throwRecvTimer = 0;
        ball.passer = p;
        let mate: PlayerEntity | null = null;
        let mateTargetX = 0;
        let mateTargetZ = 0;
        let bestSc = -Infinity;
        for (const m of players) {
          if (m.teamId !== p.teamId || m === p || !isAvailableToReceive(m.stunTimer, m.slideTimer) || m.role === 'KEEPER') continue;
          const leadX = THREE.MathUtils.clamp(m.pos.x + m.vel.x * 0.28, -PITCH_HALF_L + 1, PITCH_HALF_L - 1);
          const leadZ = THREE.MathUtils.clamp(m.pos.z + m.vel.z * 0.28, -PITCH_HALF_W + 1, PITCH_HALF_W - 1);
          const dx = leadX - p.pos.x;
          const dz = leadZ - p.pos.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 2.2 || dist > 20) continue;
          const align = (dx * dxA + dz * dzA) / dist;
          // Header passes use the same directional discipline as ground passes.
          if (!isPassTargetInAimCone(align)) continue;
          let minOppDist = 12;
          for (const opp of players) {
            if (opp.teamId === p.teamId) continue;
            const od = Math.hypot(opp.pos.x - leadX, opp.pos.z - leadZ);
            if (od < minOppDist) minOppDist = od;
          }
          if (minOppDist < 1.8) continue;
          const lanePenalty = isLaneBlocked(p.teamId, ball.pos.x, ball.pos.z, leadX, leadZ) ? 0.85 : 0;
          const score = align * 2.2 + Math.min(7, minOppDist) * 0.22 - dist * 0.035 - lanePenalty;
          if (score > bestSc) {
            bestSc = score;
            mate = m;
            mateTargetX = leadX;
            mateTargetZ = leadZ;
          }
        }
        if (mate) {
          // Send the ball toward the same predicted lead point used to select the
          // receiver, not their old position at the instant of the header.
          const dir = _vA.set(mateTargetX - ball.pos.x, 0, mateTargetZ - ball.pos.z);
          const d = dir.length();
          dir.normalize();
          const spd = THREE.MathUtils.clamp(Math.sqrt(18 + 2 * 4.8 * d), 9.0, 16.5);
          ball.vel.set(dir.x * spd, 1.4, dir.z * spd);
          ball.passer = p;
          passRecvTarget = mate;
          passRecvTimer = Math.max(1.0, d / spd + 0.65);

        } else {
          ball.vel.set(dxA * 10.5, 1.6, dzA * 10.5);
        }
        if (p.teamId === 0) showActionToast('SUNDULAN!', '#74E3B0', 0.8);
        tarkamAudio.playPass();
        emitCommentary('header', p.kidName);
      }
      return true;
    };

    // Utility-based AI passing lane evaluator (inspired by open-clutch-xi & fifacher)
    const findOpenPassTarget = (p: PlayerEntity): PlayerEntity | null => {
      const attackDir = p.teamId === 0 ? 1 : -1;
      let best: PlayerEntity | null = null;
      let bestScore = -Infinity;
      for (const m of players) {
        if (m.teamId !== p.teamId || m === p || m.role === 'KEEPER' || !isAvailableToReceive(m.stunTimer, m.slideTimer)) continue;
        // Evaluate where a moving teammate is likely to arrive, not only their current feet.
        const leadT = 0.32;
        const targetX = THREE.MathUtils.clamp(m.pos.x + m.vel.x * leadT, -PITCH_HALF_L + 1.0, PITCH_HALF_L - 1.0);
        const targetZ = THREE.MathUtils.clamp(m.pos.z + m.vel.z * leadT, -PITCH_HALF_W + 1.0, PITCH_HALF_W - 1.0);
        const dx = targetX - p.pos.x;
        const dz = targetZ - p.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 3.8 || dist > 23.5) continue;
        const forwardGain = dx * attackDir;
        if (forwardGain < -1.5) continue;
        // Measure opponent pressure and passing-lane safety at the predicted arrival point.
        let minOppDist = 12;
        for (const opp of players) {
          if (opp.teamId === p.teamId) continue;
          const od = Math.hypot(opp.pos.x - targetX, opp.pos.z - targetZ);
          if (od < minOppDist) minOppDist = od;
        }
        const lanePenalty = isLaneBlocked(p.teamId, ball.pos.x, ball.pos.z, targetX, targetZ) ? 1.35 : 0;
        const score = forwardGain * 0.48 + Math.min(7.5, minOppDist) * 1.05 - dist * 0.28 - lanePenalty;
        if (score > bestScore && minOppDist > 2.4) {
          bestScore = score;
          best = m;
        }
      }
      return bestScore > 2.8 ? best : null;
    };

    // Shared pass-target selector (angle cone + lane clearance + distance + keeper penalty)
    const findBestPassMate = (p: PlayerEntity, dirX: number, dirZ: number, forThrough = false): PlayerEntity | null => {
      let bestMate: PlayerEntity | null = null;
      let bestScore = -Infinity;
      const attackDir = p.teamId === 0 ? 1 : -1;
      // Assisted receiver selection must stay close to the user's requested lane.
      for (const m of players) {
        if (m.teamId !== p.teamId || m === p || !isAvailableToReceive(m.stunTimer, m.slideTimer)) continue;
        // Keepers use their own goal-line tracking AI and cannot honor a field-player receive run.
        if (m.role === 'KEEPER') continue;
        // Score the teammate's likely receiving position, not a stale snapshot of their feet.
        const leadT = forThrough ? 0.38 : 0.3;
        const targetX = THREE.MathUtils.clamp(m.pos.x + m.vel.x * leadT, -PITCH_HALF_L + 1, PITCH_HALF_L - 1);
        const targetZ = THREE.MathUtils.clamp(m.pos.z + m.vel.z * leadT, -PITCH_HALF_W + 1, PITCH_HALF_W - 1);
        const dx = targetX - p.pos.x;
        const dz = targetZ - p.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < (forThrough ? 2.8 : 2.1) || dist > (forThrough ? 33.0 : 24.0)) continue;
        const align = (dx * dirX + dz * dirZ) / dist;
        // Respect the intended pass cone. A teammate outside this cone must not
        // hijack a deliberate swipe and redirect the ball sideways or backwards.
        if (!isPassTargetInAimCone(align, forThrough)) continue;
        let minOppDist = 12;
        for (const opp of players) {
          if (opp.teamId === p.teamId) continue;
          const od = Math.hypot(opp.pos.x - targetX, opp.pos.z - targetZ);
          if (od < minOppDist) minOppDist = od;
        }
        if (minOppDist < (forThrough ? 1.65 : 1.35)) continue;
        const laneBlocked = isLaneBlocked(p.teamId, ball.pos.x, ball.pos.z, targetX, targetZ);
        if (forThrough) {
          const forwardBonus = dx * attackDir > 0.4 ? 1.85 : -0.95;
          const coneBonus = 0.9;
          const openPenalty = laneBlocked ? -0.45 : 0.35;
          const pressureBonus = Math.min(6, minOppDist) * 0.12;
          const sc = align * 2.4 + forwardBonus + coneBonus + openPenalty + pressureBonus - dist / 34;
          if (sc > bestScore) {
            bestScore = sc;
            bestMate = m;
          }
        } else {
          const blockedPenalty = laneBlocked ? -0.85 : 0.42;
          const coneBonus = 1.15;
          const distBonus = dist >= 3.8 && dist <= 18.5 ? 0.55 : -dist / 36;
          const pressureBonus = Math.min(6, minOppDist) * 0.1;
          const sc = align * 3.15 + coneBonus + blockedPenalty + distBonus + pressureBonus;
          if (sc > bestScore) {
            bestScore = sc;
            bestMate = m;
          }
        }
      }
      return bestMate;
    };

    const switchToBestDefender = (p: PlayerEntity, aimX = 0, aimZ = 0) => {
      let best: PlayerEntity | null = null;
      let bestScore = -Infinity;
      const predX = THREE.MathUtils.clamp(ball.pos.x + ball.vel.x * 0.22, -PITCH_HALF_L + 1, PITCH_HALF_L - 1);
      const predZ = THREE.MathUtils.clamp(ball.pos.z + ball.vel.z * 0.22, -PITCH_HALF_W + 1, PITCH_HALF_W - 1);
      const inOwnDefensiveThird = predX < -PITCH_HALF_L * 0.28;
      const keeperEmergency = predX < -PITCH_HALF_L + 10.5 && Math.abs(predZ) < GOAL_HALF_W + 5.0;
      for (const m of players) {
        if (m.teamId !== 0 || m === p || !isAvailableToReceive(m.stunTimer, m.slideTimer)) continue;
        const d = Math.hypot(m.pos.x - predX, m.pos.z - predZ);
        // Keep the keeper out of routine field-player switching, but allow an emergency box intervention.
        const keeperPenalty = m.role === 'KEEPER' ? (keeperEmergency ? 1.6 : 9.0) : 0;
        const roleFit = m.role === 'DEFENDER'
          ? inOwnDefensiveThird ? 1.8 : 0.25
          : m.role === 'MIDFIELDER'
            ? inOwnDefensiveThird ? 0.45 : 0.9
            : m.role === 'STRIKER' && inOwnDefensiveThird ? -0.85 : 0;
        const hysteresisBonus = m === passRecvTarget && passRecvTimer > 0 ? 1.65 : 0;
        const moveToBall =
          (m.vel.x * (predX - m.pos.x) + m.vel.z * (predZ - m.pos.z)) / Math.max(1, d * 8);
        const candidateLen = Math.hypot(m.pos.x - p.pos.x, m.pos.z - p.pos.z) || 1;
        const directionalFit = aimX || aimZ
          ? ((m.pos.x - p.pos.x) / candidateLen) * aimX + ((m.pos.z - p.pos.z) / candidateLen) * aimZ
          : 0;
        const sc =
          -d -
          keeperPenalty +
          directionalFit * 4.2 +
          roleFit +
          hysteresisBonus +
          THREE.MathUtils.clamp(moveToBall, -0.5, 0.8);
        if (sc > bestScore) {
          bestScore = sc;
          best = m;
        }
      }
      if (best) {
        assignControlled(best);
        switchGraceTimer = 0.28;
      }
    };

    // Physics-calibrated real soccer passing (drag-matched speed + lane check + auto-loft + receiver lock!)
    const performPass = (p: PlayerEntity, aimX?: number, aimZ?: number, forceLob = false, forceLow = false, oneTwo = false) => {
      if (p.stunTimer > 0 || curPhase !== 'PLAYING') return;
      if (performHeader(p, 'pass', aimX, aimZ)) return;
      const canKickLoose = !ball.owner && ball.pos.y <= 1.65 && p.pos.distanceTo(ball.pos) < 2.45;
      if (ball.owner === p || canKickLoose) {
        const hasAim = aimX !== undefined && aimZ !== undefined && Math.hypot(aimX, aimZ) > 0.2;
        const aimLen = hasAim ? Math.hypot(aimX!, aimZ!) : 1;
        const dirX = hasAim ? aimX! / aimLen : p.facing.x;
        const dirZ = hasAim ? aimZ! / aimLen : p.facing.z;

        // A deliberate pass aimed out over a nearby touchline is a clearance,
        // not an assisted pass redirected toward an infield teammate.
        const sendOutForThrowIn =
          hasAim && Math.abs(p.pos.z) >= PITCH_HALF_W - 8.0 && dirZ * p.pos.z > 0.35;
        // A deliberate stick/gesture direction is authoritative. Never replace it
        // with an unrelated "open" teammate when no safe receiver exists in that lane.
        // With no directional input, prefer the safest open teammate as before.
        const bestMate = sendOutForThrowIn
          ? null
          : hasAim
            ? findBestPassMate(p, dirX, dirZ, false)
            : (findOpenPassTarget(p) ?? findBestPassMate(p, dirX, dirZ, false));
        // A new kick replaces any previous receiver commitment, including open-space passes.
        passRecvTarget = null;
        passRecvTimer = 0;
        if (bestMate) {
          const rawDist = Math.hypot(bestMate.pos.x - ball.pos.x, bestMate.pos.z - ball.pos.z);
          const blocked = isLaneBlocked(p.teamId, ball.pos.x, ball.pos.z, bestMate.pos.x, bestMate.pos.z);
          const loftPass = !forceLow && (forceLob || rawDist > 20.5 || blocked);
          // Pass power is calibrated for the actual ground-friction and air-drag integrator.
          // Keep ordinary passes low; use a controlled loft only for long or blocked lanes.
          const groundV0 = getGroundPassSpeed(rawDist);
          const passSpd = loftPass ? THREE.MathUtils.clamp(8.2 + rawDist * 0.92, 15.0, 30.5) : groundV0;
          const avgSpd = passSpd * (loftPass ? 0.78 : 0.72);
          const flightT = loftPass
            ? THREE.MathUtils.clamp(rawDist / Math.max(7.0, avgSpd), 0.18, 1.25)
            : getGroundPassFlightTime(
                rawDist,
                passSpd,
                (bestMate.pos.x - ball.pos.x) / Math.max(0.1, rawDist),
                (bestMate.pos.z - ball.pos.z) / Math.max(0.1, rawDist)
              );
          // Lead the receiver farther when they are already moving into space.
          // This targets the teammate's likely arrival point rather than their current feet.
          const leadFactor = loftPass ? 0.52 : 0.46;
          const leadTime = flightT * leadFactor;
          const receiverLeadX = bestMate.vel.x * leadTime;
          const receiverLeadZ = bestMate.vel.z * leadTime;
          const receiverLeadLen = Math.hypot(receiverLeadX, receiverLeadZ);
          const leadScale = receiverLeadLen > 4.2 ? 4.2 / receiverLeadLen : 1;
          const leadX = THREE.MathUtils.clamp(
            bestMate.pos.x + receiverLeadX * leadScale,
            -PITCH_HALF_L + 1.0,
            PITCH_HALF_L - 1.0
          );
          const leadZ = THREE.MathUtils.clamp(
            bestMate.pos.z + receiverLeadZ * leadScale,
            -PITCH_HALF_W + 1.0,
            PITCH_HALF_W - 1.0
          );
          const toMate = _vA.set(leadX - ball.pos.x, 0, leadZ - ball.pos.z);
          const dist = toMate.length();
          if (dist > 0.1) toMate.normalize();
          else toMate.set(dirX, 0, dirZ);

          const targetDist = Math.max(0.1, dist);
          const tunedPassSpd = loftPass
            ? THREE.MathUtils.clamp(8.2 + targetDist * 0.92, 15.0, 30.5)
            : getGroundPassSpeed(targetDist);
          const tunedFlightT = loftPass
            ? THREE.MathUtils.clamp(targetDist / Math.max(7.0, tunedPassSpd * 0.78), 0.18, 1.25)
            : getGroundPassFlightTime(targetDist, tunedPassSpd, toMate.x, toMate.z);
          const lift = loftPass ? THREE.MathUtils.clamp(1.8 + targetDist * 0.10, 2.4, 4.8) : 0.12;
          kickBall(toMate, tunedPassSpd, lift, p, false, false);
          spawnThroughRing(leadX, leadZ);
          ball.passer = p;
          p.aiKickCd = Math.max(p.aiKickCd, 0.72);
          passRecvTarget = bestMate;
          passRecvTimer = Math.max(1.7, tunedFlightT + 1.15);
          if (oneTwo) {
            p.oneTwoReturnAnchor.copy(p.homeAnchor);
            p.homeAnchor.set(
              THREE.MathUtils.clamp(p.pos.x + (p.teamId === 0 ? 1 : -1) * 7.5, -PITCH_HALF_L + 2, PITCH_HALF_L - 2),
              0,
              THREE.MathUtils.clamp(p.pos.z + (p.pos.z >= 0 ? -2.8 : 2.8), -PITCH_HALF_W + 1.5, PITCH_HALF_W - 1.5)
            );
            p.oneTwoRunTimer = 1.8;
          }
          if (p.teamId === 0) {
            matchStats.passes++;
          }
        } else {
          // Give an intentional touchline clearance enough pace to cross the
          // whole ball beyond the line and award the opponent a throw-in.
          kickBall(_vA.set(dirX, 0, dirZ), sendOutForThrowIn ? 18.0 : 12.2, 0.18, p, false, false);
          ball.passer = p;
          p.aiKickCd = Math.max(p.aiKickCd, 0.55);
        }
        tarkamAudio.playPass();
        emitCommentary('pass', p.kidName);
      } else if (p.teamId === 0 && switchGraceTimer <= 0) {
        switchToBestDefender(p);
      }
    };

    // Real space-targeting through ball: picks safest left/right gap away from defenders, lofts when blocked!
    const performThroughPass = (p: PlayerEntity, aimX?: number, aimZ?: number, forceLob = false, accurate = false) => {
      if (p.stunTimer > 0 || curPhase !== 'PLAYING') return;
      const attackDir = p.teamId === 0 ? 1 : -1;
      const canKickLoose = !ball.owner && ball.pos.y <= 1.65 && p.pos.distanceTo(ball.pos) < 2.45;
      if (ball.owner === p || canKickLoose) {
        const hasAim = aimX !== undefined && aimZ !== undefined && Math.hypot(aimX, aimZ) > 0.2;
        const aimLen = hasAim ? Math.hypot(aimX!, aimZ!) : 1;
        const dirX = hasAim ? aimX! / aimLen : p.facing.x;
        const dirZ = hasAim ? aimZ! / aimLen : p.facing.z;

        const bestMate = findBestPassMate(p, dirX, dirZ, true);
        // Do not let an older pass receiver stay locked when this ball is sent into open space.
        passRecvTarget = null;
        passRecvTimer = 0;

        // Lead the receiver along the chosen pass direction, not always toward the goal.
        // This preserves deliberate diagonal/wide through-ball gestures.
        const leadDistance = bestMate
          ? accurate
            ? THREE.MathUtils.clamp(1.25 + bestMate.pos.distanceTo(p.pos) * 0.045, 1.8, 3.2)
            : THREE.MathUtils.clamp(3.2 + bestMate.pos.distanceTo(p.pos) * 0.12, 3.2, 6.8)
          : 9.0;
        let leadX = bestMate
          ? bestMate.pos.x + dirX * leadDistance + bestMate.vel.x * 0.38
          : p.pos.x + dirX * leadDistance;
        let leadZ = bestMate
          ? bestMate.pos.z + dirZ * leadDistance + bestMate.vel.z * 0.38
          : p.pos.z + dirZ * leadDistance;

        // Evaluate center, left-shifted, and right-shifted lanes and pick maximum defender clearance!
        if (bestMate && !accurate) {
          const offsets = [0, 2.2, -2.2];
          let bestClear = -1;
          let chosenZ = leadZ;
          for (const off of offsets) {
            const cz = THREE.MathUtils.clamp(leadZ + off, -PITCH_HALF_W + 1.3, PITCH_HALF_W - 1.3);
            let minOpp = 12;
            for (const opp of players) {
              if (opp.teamId === p.teamId) continue;
              const od = Math.hypot(opp.pos.x - leadX, opp.pos.z - cz);
              if (od < minOpp) minOpp = od;
            }
            const clearScore = minOpp - (off === 0 ? 0 : 0.35);
            if (clearScore > bestClear) {
              bestClear = clearScore;
              chosenZ = cz;
            }
          }
          leadZ = chosenZ;
        }

        const tx = THREE.MathUtils.clamp(leadX, -PITCH_HALF_L + 1.5, PITCH_HALF_L - 1.5);
        const tz = THREE.MathUtils.clamp(leadZ, -PITCH_HALF_W + 1.2, PITCH_HALF_W - 1.2);
        const toSpace = _vA.set(tx - ball.pos.x, 0, tz - ball.pos.z);
        const dist = toSpace.length();
        if (dist > 0.1) toSpace.normalize();
        else toSpace.set(dirX, 0, dirZ);

        const loftThrough = forceLob;
        const thruSpd = loftThrough
          ? THREE.MathUtils.clamp(dist * 0.88 + 4.8, 11.2, 21.2)
          : accurate
            ? THREE.MathUtils.clamp(7.0 + dist * 1.12, 10.5, 22.0)
            : THREE.MathUtils.clamp(5.2 + dist * 1.08, 9.8, 21.4);
        const lift = loftThrough ? THREE.MathUtils.clamp(2.8 + dist * 0.13, 3.4, 5.5) : 0.2;
        const flightT = loftThrough
          ? THREE.MathUtils.clamp(dist / Math.max(7.2, thruSpd * 0.82), 0.22, 1.15)
          : getGroundPassFlightTime(dist, thruSpd, toSpace.x, toSpace.z);
        kickBall(toSpace, thruSpd, lift, p, false, false);
        spawnThroughRing(tx, tz);
        ball.passer = p;
        p.aiKickCd = Math.max(p.aiKickCd, 0.78);
        if (bestMate) {
          passRecvTarget = bestMate;
          passRecvTimer = Math.max(1.7, flightT + 1.15);
        }
        if (p.teamId === 0) {
          matchStats.passes++;
        }
        tarkamAudio.playPass();
        emitCommentary('through', p.kidName);
      } else if (p.teamId === 0 && switchGraceTimer <= 0) {
        switchToBestDefender(p);
      }
    };

    const winBallCleanly = (winner: PlayerEntity, loser: PlayerEntity | null, dustCount = 3) => {
      possessionChallengeProgress.clear();
      winner.stealRecovery = Math.max(winner.stealRecovery, 0.18);
      if (loser) {
        loser.stealRecovery = 0.48;
        const dx = loser.pos.x - winner.pos.x;
        const dz = loser.pos.z - winner.pos.z;
        const d = Math.hypot(dx, dz) || 1;
        // Gentle athletic shoulder nudge (no exaggerated flying knockback!)
        loser.knockback.set((dx / d) * 1.9, 0, (dz / d) * 1.9);
      }
      ball.owner = winner;
      passRecvTarget = null;
      passRecvTimer = 0;
      throwRecvTarget = null;
      throwRecvTimer = 0;
      ball.passer = null;
      ball.lastOwner = winner;
      ball.lastTeamTouch = winner.teamId;
      ball.lockTimer = 0.36;
      // Keep winner smoothly in natural running/dribbling stride with brief shoulder lean (NO awkward lunging kickL!)
      winner.stealLeanTimer = 0.22;
      spawnDust(ball.pos.x, 0, ball.pos.z, dustCount);
      trauma = Math.min(1, trauma + 0.08);
      tarkamAudio.playSteal();
      emitCommentary('steal', winner.kidName);
      if (winner.teamId === 0) {
        matchStats.tackles++;
        if (!winner.isControlled) assignControlled(winner);
      }
    };

    const tryWinBallByContact = (challenger: PlayerEntity, carrier: PlayerEntity, dt: number): boolean => {
      const dx = carrier.pos.x - challenger.pos.x;
      const dz = carrier.pos.z - challenger.pos.z;
      const distance = Math.hypot(dx, dz);
      const facingDot = distance > 0.001 ? challenger.facing.x * (dx / distance) + challenger.facing.z * (dz / distance) : 1;
      const eligible = challenger.stunTimer <= 0 && challenger.stealRecovery <= 0 &&
        canChallengeForPossession(distance, facingDot, ball.lockTimer);
      const progress = advancePossessionChallenge(possessionChallengeProgress.get(challenger.id) ?? 0, dt, eligible);
      if (progress >= POSSESSION_CHALLENGE_TIME) {
        possessionChallengeProgress.delete(challenger.id);
        winBallCleanly(challenger, carrier, 3);
        return true;
      }
      if (progress > 0) possessionChallengeProgress.set(challenger.id, progress);
      else possessionChallengeProgress.delete(challenger.id);
      return false;
    };

    const performSlideTackle = (caster: PlayerEntity) => {
      if (caster.tackleCd > 0 || caster.stunTimer > 0) return;
      caster.tackleCd = TACKLE_COOLDOWN;
      caster.slideTimer = 0.38;
      caster.skillId = '';
      caster.skillTime = 0;
      caster.knockback.copy(caster.facing).multiplyScalar(TACKLE_LUNGE_SPEED);
      if (caster.rigged) {
        // Bent-knee low running frame looks way more athletic than a stiff upright plank!
        playRiggedAnim(caster.rigged, 'run', 0.25, 0.08);
      }
      spawnDust(caster.pos.x, 0, caster.pos.z, 5);
      tarkamAudio.playSlideScrape();
      emitCommentary('tackle', caster.kidName);
    };

    // 9 Skill Tarkam Sore + action-timeline contact marker (42%) + defender bite
    const performTarkamSkill = (caster: PlayerEntity, forcedId?: TarkamSkillId) => {
      if (caster.skillCd > 0 || caster.stunTimer > 0 || caster.skillId) return;
      const spec = TARKAM_SKILLS.find((s) => s.id === (forcedId ?? getCharacterSignatureSkill(caster.kidName, caster.role))) ?? TARKAM_SKILLS[0];
      if (spec.id === 'bicycle_kick' && !canPerformBicycleKick(ball.pos.y, caster.pos.distanceTo(ball.pos))) {
        showActionToast('SALTO BUTUH BOLA LAMBUNG', '#F2C14E', 0.9);
        return;
      }
      caster.skillCd = spec.cooldown;
      caster.skillId = spec.id;
      caster.skillTime = 0;
      caster.skillDuration = spec.duration;
      caster.skillContactFired = false;

      if (caster.rigged) {
        if (spec.id === 'roulette') {
          playRiggedAnim(caster.rigged, 'walk', 1.4, 0.08);
        } else if (spec.id === 'bicycle_kick' || spec.id === 'power_shot' || spec.id === 'keeper_distribution' || spec.id === 'heel_flick' || spec.id === 'rainbow_flick') {
          playRiggedAnim(caster.rigged, 'kickR', 1.35, 0.08, true);
        } else if (spec.id === 'step_over' || spec.id === 'elastico' || spec.id === 'nutmeg') {
          playRiggedAnim(caster.rigged, 'kickL', 1.35, 0.08, true);
        } else if (spec.id === 'body_feint') {
          playRiggedAnim(caster.rigged, 'hit', 1.25, 0.08, true);
        }
      }

      spawnSkillFx(caster.pos.x, caster.pos.z, caster.teamId);
      spawnDust(caster.pos.x, 0, caster.pos.z, 5);
      tarkamAudio.playSkillRing();
      emitCommentary('skill', caster.kidName);

      // Defender bite: lawan terdekat terpancing gerakan tipu (port dari skill_controller.gd)
      if (['step_over', 'body_feint', 'roulette', 'elastico', 'nutmeg'].includes(spec.id)) {
        let nearest: PlayerEntity | null = null;
        let bestD = 3.6;
        for (const opp of players) {
          if (opp.teamId === caster.teamId || opp.stunTimer > 0) continue;
          const d = opp.pos.distanceTo(caster.pos);
          if (d < bestD) {
            bestD = d;
            nearest = opp;
          }
        }
        if (nearest) {
          const rightX = -caster.facing.z;
          const rightZ = caster.facing.x;
          const relX = nearest.pos.x - caster.pos.x;
          const relZ = nearest.pos.z - caster.pos.z;
          const sideSign = rightX * relX + rightZ * relZ >= 0 ? 1 : -1;
          nearest.biteTimer = spec.id === 'body_feint' ? 0.34 : 0.28;
          const fakeX = spec.id === 'roulette' ? -caster.facing.x : spec.id === 'nutmeg' ? caster.facing.x : rightX * sideSign;
          const fakeZ = spec.id === 'roulette' ? -caster.facing.z : spec.id === 'nutmeg' ? caster.facing.z : rightZ * sideSign;
          const feintDistance = spec.id === 'nutmeg' ? 1.45 : spec.id === 'roulette' ? 1.25 : 1.35;
          nearest.biteTarget.set(
            caster.pos.x + fakeX * feintDistance + caster.facing.x * 0.25,
            0,
            caster.pos.z + fakeZ * feintDistance + caster.facing.z * 0.25
          );
        }
      }
    };

    const applySkillContactImpulse = (caster: PlayerEntity, sid: TarkamSkillId) => {
      const f = caster.facing;
      if (ball.owner === caster || caster.pos.distanceTo(ball.pos) < 2.1) {
        if (sid === 'rainbow_flick') {
          kickBall(f, 11.5, 5.8, caster, false, false);
          caster.knockback.set(f.x * 4.5, 0, f.z * 4.5);
        } else if (sid === 'heel_flick') {
          kickBall(f, 10.2, 3.2, caster, false, false);
        } else if (sid === 'bicycle_kick') {
          kickBall(f, 25.5, 4.9, caster, true, true, 4.2);
          trauma = Math.min(1, trauma + 0.38);
          fovKick = Math.max(fovKick, 4.0);
          showActionToast('SALTO!', '#FFE066', 0.9);
          spawnDust(caster.pos.x, 0, caster.pos.z, 7);
        } else if (sid === 'keeper_distribution') {
          kickBall(f, 18.5, 4.6, caster, true, true);
          showActionToast('UMPAN JAUH!', '#89B7E5', 0.9);
          spawnDust(caster.pos.x, 0, caster.pos.z, 6);
        } else if (sid === 'power_shot') {
          kickBall(f, MAX_BALL_SPEED, 3.4, caster, true, true, (Math.random() > 0.5 ? 1 : -1) * 5.2);
          trauma = Math.min(1, trauma + 0.42);
          fovKick = Math.max(fovKick, 4.6);
          showActionToast('ROKET!', '#F59B82', 0.9);
          spawnDust(caster.pos.x, 0, caster.pos.z, 8);
        } else if (sid === 'nutmeg') {
          kickBall(f, 13.5, 0.35, caster, false, false);
        } else if (sid === 'roulette') {
          caster.knockback.set(f.x * 6.4, 0, f.z * 6.4);
          spawnDust(caster.pos.x, 0, caster.pos.z, 4);
        } else {
          // step_over / body_feint / elastico: dorong bola dikit + burst melewati lawan
          caster.knockback.set(f.x * 4.2, 0, f.z * 4.2);
          spawnDust(caster.pos.x, 0, caster.pos.z, 4);
        }
      }
    };

    const isClosestChaser = (p: PlayerEntity): boolean => {
      if (p.stunTimer > 0 || p.slideTimer > 0) return false;
      if (throwRecvTimer > 0 && throwRecvTarget && p.teamId === throwRecvTarget.teamId &&
        isAvailableToReceive(throwRecvTarget.stunTimer, throwRecvTarget.slideTimer)) {
        return p === throwRecvTarget;
      }
      if (passRecvTimer > 0 && passRecvTarget && p.teamId === passRecvTarget.teamId &&
        isAvailableToReceive(passRecvTarget.stunTimer, passRecvTarget.slideTimer)) {
        return p === passRecvTarget;
      }
      if (passRecvTimer > 0 && ball.passer === p) {
        return false;
      }
      const myD = p.pos.distanceTo(ball.pos);
      for (const m of players) {
        if (m.teamId !== p.teamId || m === p || m.role === 'KEEPER' || m.stunTimer > 0 || m.slideTimer > 0) {
          continue;
        }
        if (passRecvTimer > 0 && ball.passer === m) continue;
        if (m.pos.distanceTo(ball.pos) < myD - 0.35) return false;
      }
      return true;
    };

    // The nearest outfield player presses; the second nearest becomes a cover defender.
    // This keeps the whole team from collapsing onto the ball carrier.
    const isSecondPressCover = (p: PlayerEntity): boolean => {
      if (!ball.owner || ball.owner.teamId === p.teamId || p.role === 'KEEPER') return false;
      let nearest = Infinity;
      let second = Infinity;
      let nearestPlayer: PlayerEntity | null = null;
      let secondPlayer: PlayerEntity | null = null;
      for (const mate of players) {
        if (mate.teamId !== p.teamId || mate.role === 'KEEPER' || mate.stunTimer > 0 || mate.slideTimer > 0) continue;
        const d = mate.pos.distanceTo(ball.owner.pos);
        if (d < nearest) {
          second = nearest;
          secondPlayer = nearestPlayer;
          nearest = d;
          nearestPlayer = mate;
        } else if (d < second) {
          second = d;
          secondPlayer = mate;
        }
      }
      return secondPlayer === p;
    };

    const updateLabelSprite = (p: PlayerEntity) => {
      const show = flagsRef.current.showAiLabels && curPhase !== 'MENU';
      p.labelSprite.visible = show;
      if (!show) return;
      const key = `${p.aiState}_${p.isControlled}_${p.kidName}`;
      if (key === p.lastLabelKey) return;
      if (labelUploadsLeft <= 0) return;
      labelUploadsLeft--;
      p.lastLabelKey = key;
      const cfg = getStateLabelStyle(p.aiState, p.isControlled, p.kidName);
      updateLabelSpriteInPlace(p.labelSprite, cfg.text, cfg.bg, cfg.fg);
    };

    const triggerOutRestart = (
      outKind: OutEventKind,
      title: string,
      sub: string,
      rx: number,
      rz: number,
      team: 0 | 1
    ) => {
      curPhase = 'OUT_EVENT';
      if (outKind === 'FREE_KICK' || outKind === 'PENALTY') startReplay('FOUL');
      restartContactGraceTimer = 0;
      possessionChallengeProgress.clear();
      passRecvTarget = null;
      passRecvTimer = 0;
      throwRecvTarget = null;
      throwRecvTimer = 0;
      ball.passer = null;
      clearPendingActions();
      ball.owner = null;
      ball.vel.set(0, 0, 0);

      for (const pl of players) {
        pl.skillId = '';
        pl.skillTime = 0;
        pl.slideTimer = 0;
        pl.stunTimer = 0;
        pl.gkDiveTimer = 0;
        pl.gkDiveDir = 0;
        pl.gkDiveHeight = 0;
        pl.gkRecoveryTimer = 0;
        pl.gkCatchTimer = 0;
        pl.biteTimer = 0;
        pl.knockback.set(0, 0, 0);
        pl.stunGroup.visible = false;
        pl.vel.set(0, 0, 0);
        pl.aiState = 'WAIT_RESTART';
        if (pl.rigged) {
          pl.rigged.oneShotTimer = 0;
          pl.rigged.modelWrap.rotation.set(0, 0, 0);
          playRiggedAnim(pl.rigged, 'idle', 1.0, 0.1);
        } else if (pl.visual) {
          pl.visual.bodyTilt.rotation.set(0, 0, 0);
          pl.visual.bodyTilt.position.y = 0;
        }
      }

      const teamPlayers = players.filter((p) => p.teamId === team);
      let taker: PlayerEntity;
      if (outKind === 'GOAL_KICK') {
        taker = teamPlayers.find((p) => p.role === 'KEEPER') ?? teamPlayers[0];
      } else {
        const outfield = teamPlayers.filter((p) => p.role !== 'KEEPER');
        const pool = outfield.length > 0 ? outfield : teamPlayers;
        const restartTarget = outKind === 'PENALTY' ? getPenaltySpot(team, PITCH_HALF_L) : { x: rx, z: rz };
        taker =
          [...pool].sort(
            (a, b) => Math.hypot(a.pos.x - restartTarget.x, a.pos.z - restartTarget.z) - Math.hypot(b.pos.x - restartTarget.x, b.pos.z - restartTarget.z)
          )[0] ?? players[0];
      }

      const outfieldMates = teamPlayers.filter((p) => p !== taker && p.role !== 'KEEPER');
      const recvPool = outfieldMates.length > 0 ? outfieldMates : teamPlayers.filter((p) => p !== taker);
      const receiver =
        [...recvPool].sort(
          (a, b) => Math.hypot(a.pos.x - rx, a.pos.z - rz) - Math.hypot(b.pos.x - rx, b.pos.z - rz)
        )[0] ?? taker;

      taker.aiState = 'THROW_TAKE';
      if (receiver !== taker) receiver.aiState = 'THROW_RECV';
      throwRecvTarget = null;
      throwRecvTimer = 0;

      if (outKind === 'THROW_IN') {
        const sideSign = Math.sign(rz || 1);
        const clampedX = THREE.MathUtils.clamp(rx, -PITCH_HALF_L + 3.0, PITCH_HALF_L - 3.0);
        // Stand OUTSIDE the touchline holding ball overhead!
        taker.pos.set(clampedX, 0, sideSign * (PITCH_HALF_W + 0.58));
        taker.facing.set(0, 0, -sideSign);
        ball.pos.set(taker.pos.x, 2.08, taker.pos.z);

        // Position receiver open inside the pitch facing taker
        receiver.pos.set(
          THREE.MathUtils.clamp(clampedX + (team === 0 ? 1.8 : -1.8), -PITCH_HALF_L + 3.5, PITCH_HALF_L - 3.5),
          0,
          sideSign * (PITCH_HALF_W - 5.2)
        );
        receiver.facing.set(taker.pos.x - receiver.pos.x, 0, taker.pos.z - receiver.pos.z).normalize();

        // Push opposing players respectfully away from throw-in zone
        for (const opp of players) {
          if (opp.teamId === team) continue;
          const dist = Math.hypot(opp.pos.x - taker.pos.x, opp.pos.z - taker.pos.z);
          if (dist < 4.5) {
            opp.pos.z = sideSign * (PITCH_HALF_W - 6.6);
          }
        }
        if (taker.rigged) {
          taker.rigged.modelWrap.rotation.set(0, 0, 0);
          playRiggedAnim(taker.rigged, 'interact', 0.85, 0.08, true);
        }
      } else if (outKind === 'FREE_KICK') {
        const spot = {
          x: THREE.MathUtils.clamp(rx, -PITCH_HALF_L + 2.0, PITCH_HALF_L - 2.0),
          z: THREE.MathUtils.clamp(rz, -PITCH_HALF_W + 2.0, PITCH_HALF_W - 2.0),
        };
        const goalVector = _vA.set((team === 0 ? PITCH_HALF_L : -PITCH_HALF_L) - spot.x, 0, -spot.z);
        if (goalVector.lengthSq() < 0.001) goalVector.set(team === 0 ? 1 : -1, 0, 0);
        goalVector.normalize();
        const goalDirection = { x: goalVector.x, z: goalVector.z };
        const takerPoint = getFreeKickTakerPosition(spot, goalDirection, PITCH_HALF_L, PITCH_HALF_W);
        const receiverPoint = getFreeKickReceiverPosition(spot, goalDirection, PITCH_HALF_L, PITCH_HALF_W);
        taker.pos.set(takerPoint.x, 0, takerPoint.z);
        taker.facing.set(goalDirection.x, 0, goalDirection.z);
        ball.pos.set(spot.x, BALL_RADIUS, spot.z);
        receiver.pos.set(receiverPoint.x, 0, receiverPoint.z);
        receiver.facing.set(spot.x - receiver.pos.x, 0, spot.z - receiver.pos.z).normalize();

        // Reposition the defending side into a visible 9.15 m wall and spread the rest as markers.
        const defendingKeeper = players.find((p) => p.teamId !== team && p.role === 'KEEPER');
        if (defendingKeeper) {
          const ownGoalX = team === 0 ? PITCH_HALF_L - 1.15 : -PITCH_HALF_L + 1.15;
          defendingKeeper.pos.set(ownGoalX, 0, THREE.MathUtils.clamp(spot.z * 0.2, -GOAL_HALF_W * 0.55, GOAL_HALF_W * 0.55));
          defendingKeeper.facing.set(spot.x - defendingKeeper.pos.x, 0, spot.z - defendingKeeper.pos.z).normalize();
        }
        const defenders = players.filter((p) => p.teamId !== team && p.role !== 'KEEPER').sort(
          (a, b) => a.pos.distanceTo(ball.pos) - b.pos.distanceTo(ball.pos)
        );
        const wallPositions = getFreeKickWallPositions(spot, goalDirection, Math.min(3, defenders.length), PITCH_HALF_L, PITCH_HALF_W);
        defenders.forEach((defender, index) => {
          const point = index < wallPositions.length
            ? wallPositions[index]
            : getFreeKickMarkingPosition(spot, goalDirection, index - wallPositions.length, PITCH_HALF_L, PITCH_HALF_W);
          defender.pos.set(point.x, 0, point.z);
          defender.facing.set(spot.x - point.x, 0, spot.z - point.z).normalize();
        });
        const supportMates = teamPlayers.filter((p) => p !== taker && p !== receiver);
        supportMates.forEach((mate, index) => {
          const point = getFreeKickSupportPosition(spot, goalDirection, index, PITCH_HALF_L, PITCH_HALF_W);
          mate.pos.set(point.x, 0, point.z);
          mate.facing.set(spot.x - point.x, 0, spot.z - point.z).normalize();
        });
      } else if (outKind === 'PENALTY') {
        const spot = getPenaltySpot(team, PITCH_HALF_L);
        const attackDir = team === 0 ? 1 : -1;
        taker.pos.set(spot.x - attackDir * 1.55, 0, 0);
        taker.facing.set(attackDir, 0, 0);
        ball.pos.set(spot.x, BALL_RADIUS, 0);
        receiver.pos.set(spot.x - attackDir * 10.4, 0, 4.2);
        receiver.facing.set(attackDir, 0, 0);
        const defendingKeeper = players.find((p) => p.teamId !== team && p.role === 'KEEPER');
        if (defendingKeeper) {
          defendingKeeper.pos.set(attackDir * (PITCH_HALF_L - 0.8), 0, 0);
          defendingKeeper.facing.set(-attackDir, 0, 0);
        }
        const attackingSupport = teamPlayers.filter((p) => p !== taker && p !== receiver);
        attackingSupport.forEach((mate, index) => {
          const lane = index % 2 === 0 ? -1 : 1;
          const point = { x: spot.x - attackDir * 10.4, z: lane * (3.0 + Math.floor(index / 2) * 3.2) };
          mate.pos.set(point.x, 0, point.z);
          mate.facing.set(attackDir, 0, 0);
        });
        const defenders = players.filter((p) => p.teamId !== team && p.role !== 'KEEPER');
        defenders.forEach((defender, index) => {
          const lane = index % 2 === 0 ? -1 : 1;
          const point = { x: spot.x - attackDir * 12.0, z: lane * (4.0 + Math.floor(index / 2) * 3.0) };
          defender.pos.set(point.x, 0, point.z);
          defender.facing.set(attackDir, 0, 0);
        });
      } else if (outKind === 'CORNER') {
        const sideZ: -1 | 1 = rz < 0 ? -1 : 1;
        const setup = getCornerRestartSetup(
          team,
          sideZ,
          PITCH_HALF_L,
          PITCH_HALF_W,
          Math.max(0, teamPlayers.length - 2),
          players.filter((p) => p.teamId !== team && p.role !== 'KEEPER').length,
        );
        taker.pos.set(setup.taker.x, 0, setup.taker.z);
        taker.facing.set(- (team === 0 ? 1 : -1), 0, -sideZ * 0.45).normalize();
        ball.pos.set(setup.ball.x, BALL_RADIUS, setup.ball.z);
        receiver.pos.set(setup.receiver.x, 0, setup.receiver.z);
        receiver.facing.set(taker.pos.x - receiver.pos.x, 0, taker.pos.z - receiver.pos.z).normalize();

        const support = teamPlayers.filter((p) => p !== taker && p !== receiver);
        support.forEach((mate, index) => {
          const point = setup.attackingSupport[index];
          if (!point) return;
          mate.pos.set(point.x, 0, point.z);
          mate.facing.set(ball.pos.x - point.x, 0, ball.pos.z - point.z).normalize();
        });
        const defendingKeeper = players.find((p) => p.teamId !== team && p.role === 'KEEPER');
        if (defendingKeeper) {
          defendingKeeper.pos.set(setup.goalkeeper.x, 0, setup.goalkeeper.z);
          defendingKeeper.facing.set(ball.pos.x - defendingKeeper.pos.x, 0, ball.pos.z - defendingKeeper.pos.z).normalize();
        }
        const defenders = players.filter((p) => p.teamId !== team && p.role !== 'KEEPER');
        defenders.forEach((defender, index) => {
          const point = setup.defendingOutfield[index];
          if (!point) return;
          defender.pos.set(point.x, 0, point.z);
          defender.facing.set(ball.pos.x - point.x, 0, ball.pos.z - point.z).normalize();
        });
      } else {
        const sideX = Math.sign(rx || -1);
        taker.pos.set(sideX * (PITCH_HALF_L - 2.6), 0, 0);
        taker.facing.set(-sideX, 0, 0);
        ball.pos.set(taker.pos.x - sideX * 0.65, BALL_RADIUS, 0);
        receiver.pos.set(sideX * (PITCH_HALF_L - 10.5), 0, team === 0 ? 3.5 : -3.5);
        receiver.facing.set(taker.pos.x - receiver.pos.x, 0, taker.pos.z - receiver.pos.z).normalize();
      }

      // Freeze every restart participant at a deterministic, non-overlapping setup.
      for (const pl of players) {
        pl.vel.set(0, 0, 0);
        pl.knockback.set(0, 0, 0);
        pl.homeAnchor.copy(pl.pos);
        pl.aiState = pl.role === 'KEEPER' ? 'GK_TRACK' : 'WAIT_RESTART';
      }
      // Have all other players look toward the ball during the restart
      for (const pl of players) {
        if (pl === taker || pl === receiver) continue;
        const dx = ball.pos.x - pl.pos.x;
        const dz = ball.pos.z - pl.pos.z;
        if (Math.hypot(dx, dz) > 0.2) pl.facing.set(dx, 0, dz).normalize();
      }

      if (taker.teamId === 0) {
        assignControlled(taker);
        inputRef.current.teamHasBall = true;
        applyPossessionUi(true, true);
      }
      outEvent = { kind: outKind, x: rx, z: rz, team, taker, receiver, windup: 1.25, released: false };
      stateTimer = 1.25;
      setPhase('OUT_EVENT');
      setBannerText(title);
      const who = `${taker.kidName} #${taker.number} → ${receiver.kidName} #${receiver.number}`;
      setBannerSub(
        outKind === 'PENALTY' && team === 0
          ? `Penalti · ${taker.kidName} #${taker.number} · Tahan TEMBAK untuk menendang`
          : outKind === 'THROW_IN' && team === 0
            ? `${who} · Tekan OPER`
            : outKind === 'THROW_IN' ? who : sub
      );
      tarkamAudio.playWhistle(false);
      emitCommentary(
        outKind === 'THROW_IN'
          ? 'throwIn'
          : outKind === 'CORNER'
            ? 'corner'
            : outKind === 'FREE_KICK' || outKind === 'PENALTY'
              ? 'foul'
              : 'goalKick',
        taker.kidName
      );
    };

    let appliedTimeOfDay: TimeOfDay | null = null;
    let lastMaghribProgress = -1;
    const updateTimeOfDay = (progress: number) => {
      const mode = flagsRef.current.timeOfDay;
      if (mode === 'maghrib') {
        if (appliedTimeOfDay === mode && Math.abs(progress - lastMaghribProgress) < 0.02) return;
        appliedTimeOfDay = mode;
        lastMaghribProgress = progress;
        if (progress < 0.6) {
          skyWorking.copy(skySoreColor).lerp(skyMaghribMid, progress / 0.6);
        } else {
          skyWorking.copy(skyMaghribMid).lerp(skyMaghribEnd, (progress - 0.6) / 0.4);
        }
        skyUniforms.uTopColor.value.setHex(progress < 0.5 ? 0x365b8d : 0x241e44);
        skyUniforms.uMidColor.value.copy(skyWorking);
        skyUniforms.uBottomColor.value.setHex(progress < 0.6 ? 0xf6bc74 : 0xe87b48);
        skyUniforms.uSunDir.value.set(-0.62, Math.max(0.05, 0.28 - progress * 0.2), -0.74).normalize();
        skyUniforms.uSunColor.value.setHex(progress < 0.6 ? 0xffe29c : 0xff9b54);
        if (scene.fog instanceof THREE.FogExp2) {
          scene.fog.color.copy(skyWorking);
          scene.fog.density = 0.0052 + progress * 0.0028;
        }
        sunLight.color.copy(sunSoreColor).lerp(sunMaghribEnd, progress);
        sunLight.intensity = 2.7 - progress * 0.72;
        sunLight.position.set(-22 - progress * 8, 26 - progress * 14, 18);
        hemiLight.color.copy(hemiSkySore).lerp(hemiSkyDusk, progress);
        hemiLight.groundColor.setHex(0x634f36);
        warung.lanternGlow.color.setHex(progress > 0.35 ? 0xffe8a3 : 0xdcb46c);
        stringLightsL.bulbMat.color.setHex(progress > 0.25 ? 0xffeb9c : 0xc9b48a);
        stringLightsR.bulbMat.color.setHex(progress > 0.25 ? 0xffeb9c : 0xc9b48a);
        moteMat.opacity = 0.45;
        return;
      }
      if (appliedTimeOfDay === mode) return;
      appliedTimeOfDay = mode;
      if (mode === 'siang') {
        skyUniforms.uTopColor.value.setHex(0x3a82c9);
        skyUniforms.uMidColor.value.setHex(0x88c2ed);
        skyUniforms.uBottomColor.value.setHex(0xd4eaf8);
        skyUniforms.uSunDir.value.set(0.35, 0.68, -0.58).normalize();
        skyUniforms.uSunColor.value.setHex(0xfffbe8);
        if (scene.fog instanceof THREE.FogExp2) {
          scene.fog.color.setHex(0xbcdaf0);
          scene.fog.density = 0.0036;
        }
        sunLight.color.setHex(0xfff8e6);
        sunLight.intensity = 2.8;
        sunLight.position.set(16, 36, 18);
        hemiLight.color.setHex(0xd8eeff);
        hemiLight.groundColor.setHex(0x667048);
        warung.lanternGlow.color.setHex(0x887050);
        stringLightsL.bulbMat.color.setHex(0x9a9285);
        stringLightsR.bulbMat.color.setHex(0x9a9285);
        moteMat.opacity = 0.16;
      } else {
        skyUniforms.uTopColor.value.setHex(0x4a7fb5);
        skyUniforms.uMidColor.value.setHex(0xdfb282);
        skyUniforms.uBottomColor.value.setHex(0xf8d49f);
        skyUniforms.uSunDir.value.set(-0.62, 0.3, -0.72).normalize();
        skyUniforms.uSunColor.value.setHex(0xffe6b2);
        if (scene.fog instanceof THREE.FogExp2) {
          scene.fog.color.setHex(0xe5be8f);
          scene.fog.density = 0.0048;
        }
        sunLight.color.setHex(0xffe2b4);
        sunLight.intensity = 2.68;
        sunLight.position.set(-22, 26, 18);
        hemiLight.color.setHex(0xc8e0f5);
        hemiLight.groundColor.setHex(0x6e5a3b);
        warung.lanternGlow.color.setHex(0xa88a5c);
        stringLightsL.bulbMat.color.setHex(0xd9c28a);
        stringLightsR.bulbMat.color.setHex(0xd9c28a);
        moteMat.opacity = 0.42;
      }
    };

    rebuildSquads(flagsRef.current.format, flagsRef.current.teamPreset);
    resetPositions();

    if (!isSoftwareGl) renderer.compile(scene, camera);

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    preloadRiggedCharacters()
      .then((gltfs) => {
        if (disposed) return;
        riggedGltfs = gltfs;
        needRiggedSwap = true;
        setModelsReady(true);
      })
      .catch(() => {});

    let radarAccum = 0;
    let perfWindowStartMs = performance.now();
    let perfFrameCount = 0;
    let perfFrameMsTotal = 0;
    let perfFrameMsMax = 0;
    let previousPerfFrameMs = 0;
    let previousFrameMs = 0;
    let slowFrameStreak = 0;
    let fastFrameStreak = 0;
    const tick = () => {
      if (disposed) return;
      const rawDt = Math.min(0.04, clock.getDelta());
      // Use measured frame time directly; smoothing the simulation clock
      // made motion lag behind rendered frames after short device stalls.
      const dt = Math.min(1 / 30, rawDt);
      const nowMs = performance.now();
      if (perfHud && previousPerfFrameMs > 0) {
        const frameMs = nowMs - previousPerfFrameMs;
        perfFrameCount++;
        perfFrameMsTotal += frameMs;
        perfFrameMsMax = Math.max(perfFrameMsMax, frameMs);
        if (nowMs - perfWindowStartMs >= 1000) {
          const elapsedMs = nowMs - perfWindowStartMs;
          const fps = (perfFrameCount * 1000) / elapsedMs;
          const averageFrameMs = perfFrameMsTotal / perfFrameCount;
          perfHud.textContent = `FPS ${fps.toFixed(0)} | FRAME ${averageFrameMs.toFixed(1)}ms avg / ${perfFrameMsMax.toFixed(1)}ms max | DPR ${renderer.getPixelRatio().toFixed(2)}`;
          perfWindowStartMs = nowMs;
          perfFrameCount = 0;
          perfFrameMsTotal = 0;
          perfFrameMsMax = 0;
        }
      }
      previousPerfFrameMs = nowMs;

      // Dynamic resolution scaling protects the 60 FPS frame budget on mobile.
      // It changes render resolution only: player rigs, animation mixers, effects,
      // simulation timing, and animation quality remain untouched.
      if (previousFrameMs > 0) {
        const frameMs = nowMs - previousFrameMs;
        if (frameMs > 18) {
          slowFrameStreak++;
          fastFrameStreak = 0;
        } else if (frameMs < 13.5) {
          fastFrameStreak++;
          slowFrameStreak = 0;
        } else {
          slowFrameStreak = 0;
          fastFrameStreak = 0;
        }

        if (slowFrameStreak >= 8 && currentPixelRatio > minPixelRatio) {
          currentPixelRatio = Math.max(minPixelRatio, currentPixelRatio - 0.1);
          renderer.setPixelRatio(currentPixelRatio);
          slowFrameStreak = 0;
          fastFrameStreak = 0;
        } else if (fastFrameStreak >= 120 && currentPixelRatio < maxPixelRatio) {
          currentPixelRatio = Math.min(maxPixelRatio, currentPixelRatio + 0.05);
          renderer.setPixelRatio(currentPixelRatio);
          slowFrameStreak = 0;
          fastFrameStreak = 0;
        }
      }
      previousFrameMs = nowMs;
      labelUploadsLeft = 1;

      // Hot-swap into real rigged 62-bone GLBs the moment they finish loading
      if (needRiggedSwap && riggedGltfs) {
        needRiggedSwap = false;
        rebuildSquads(spawnedFormat, spawnedTeamPreset, true);
      }

      // Handle live squad rebuild when toggling format/team in Menu
      if (
        curPhase === 'MENU' &&
        (spawnedFormat !== flagsRef.current.format || spawnedTeamPreset !== flagsRef.current.teamPreset)
      ) {
        rebuildSquads(flagsRef.current.format, flagsRef.current.teamPreset);
        resetPositions();
      }

      // Handle UI commands
      if (inputRef.current.command) {
        const cmd = inputRef.current.command;
        inputRef.current.command = '';
        if (cmd === 'START' || cmd === 'RESTART') {
          startNewMatch();
        } else if (cmd === 'MENU') {
          setPaused(false);
          tarkamCommentator.reset();
          hideCommentary();
          resetPositions();
          curPhase = 'MENU';
          setPhase('MENU');
          setBannerText('');
          setBannerSub('');
        }
      }

      const progress =
        curPhase === 'MENU'
          ? 0.28
          : Math.min(1, Math.max(0, 1 - curTimeLeft / Math.max(1, flagsRef.current.matchDuration)));
      updateTimeOfDay(progress);

      // Gentle bamboo & coconut frond sway + spectator idle/goal bounce
      breezeTime += dt * 1.2;
      for (const bc of bambooClumps) {
        bc.group.rotation.z = Math.sin(breezeTime + bc.phase) * 0.018;
      }
      for (const ct of coconutTrees) {
        ct.group.rotation.z = Math.sin(breezeTime * 0.9 + ct.phase) * 0.014;
      }
      const cheerSpeed = curPhase === 'GOAL' ? 12.0 : 2.8;
      const cheerAmp = curPhase === 'GOAL' ? 0.34 : 0.04;
      for (const sp of spectators) {
        sp.mesh.position.y = sp.baseY + Math.abs(Math.sin(breezeTime * (cheerSpeed * 0.6) + sp.phase)) * cheerAmp;
      }

      goal0.triggerBox.visible = flagsRef.current.showGoalBoxes;
      goal1.triggerBox.visible = flagsRef.current.showGoalBoxes;

      if (!flagsRef.current.paused && curPhase !== 'MENU') {
        if (actionToastTimer > 0) {
          actionToastTimer = Math.max(0, actionToastTimer - dt);
          if (actionToastTimer <= 0 && actionToastRef.current) {
            actionToastRef.current.style.opacity = '0';
          }
        }
        dustCooldown = Math.max(0, dustCooldown - dt);
        trailCooldown = Math.max(0, trailCooldown - dt);
        outGraceTimer = Math.max(0, outGraceTimer - dt);
        passBufferTimer = Math.max(0, passBufferTimer - dt);
        switchGraceTimer = Math.max(0, switchGraceTimer - dt);
        shotBufferTimer = Math.max(0, shotBufferTimer - dt);
        if (throwRecvTimer > 0) {
          throwRecvTimer = Math.max(0, throwRecvTimer - dt);
          if (throwRecvTimer <= 0 || ball.owner) throwRecvTarget = null;
        }
        if (passRecvTimer > 0) {
          passRecvTimer = Math.max(0, passRecvTimer - dt);
          const ballSlow = Math.hypot(ball.vel.x, ball.vel.z) < 3.2;
          const recvFar =
            passRecvTarget !== null && passRecvTarget.pos.distanceTo(ball.pos) > 5.5;
          // Keep the intended receiver committed while the ball is slowing or settling.
          // Only release the target near the end of its grace window if it is still far away.
          if (passRecvTimer <= 0 || ball.owner || (ballSlow && recvFar && passRecvTimer < 0.28)) {
            passRecvTarget = null;
            ball.passer = null;
          }
        }

        restartContactGraceTimer = Math.max(0, restartContactGraceTimer - dt);
        if (curPhase === 'KICKOFF') {
          stateTimer -= dt;
          const count = Math.ceil(Math.max(0, stateTimer));
          if (count !== lastCountdownNum && count > 0) {
            lastCountdownNum = count;
            setBannerSub(String(count));
          }
          if (stateTimer <= 0) {
            for (const player of players) player.aiState = player.role === 'KEEPER' ? 'GK_TRACK' : 'SUPPORT_SPACE';
            restartContactGraceTimer = 0.7;
            curPhase = 'PLAYING';
            setPhase('PLAYING');
            setBannerText('');
            setBannerSub('');
            tarkamAudio.playWhistle(false);
            emitCommentary('kickoff');
          }
        } else if (curPhase === 'OUT_EVENT' && outEvent) {
          if (inputRef.current.charging) {
            inputRef.current.chargeTime = Math.min(SHOT_MAX_CHARGE, inputRef.current.chargeTime + dt);
          }
          const ev = outEvent;
          ev.windup -= dt;
          stateTimer -= dt;

          // Keep taker posed properly during overhead throw-in / set piece windup
          ev.taker.rootObj.position.copy(ev.taker.pos);
          ev.taker.rootObj.rotation.y = Math.atan2(ev.taker.facing.x, ev.taker.facing.z);
          ev.receiver.rootObj.position.copy(ev.receiver.pos);
          ev.receiver.rootObj.rotation.y = Math.atan2(ev.receiver.facing.x, ev.receiver.facing.z);
          if (ev.kind === 'THROW_IN') {
            ball.pos.set(ev.taker.pos.x, 2.08 + Math.sin(ev.windup * 6) * 0.04, ev.taker.pos.z);
          }

          // Clear visual guide line + pulsing ring so players instantly know WHO throws & WHO receives!
          teamPressLineArr[0] = ev.taker.pos.x;
          teamPressLineArr[1] = ev.kind === 'THROW_IN' ? 1.35 : 0.25;
          teamPressLineArr[2] = ev.taker.pos.z;
          teamPressLineArr[3] = ev.receiver.pos.x;
          teamPressLineArr[4] = 0.25;
          teamPressLineArr[5] = ev.receiver.pos.z;
          teamPressLineGeo.attributes.position.needsUpdate = true;
          teamPressLine.visible = true;
          pressLine.visible = false;

          throughRingAge = 0;
          throughTargetRing.visible = true;
          throughTargetRing.position.set(ev.receiver.pos.x, 0.055, ev.receiver.pos.z);
          throughTargetRing.scale.setScalar(1.15 + Math.sin(breezeTime * 8) * 0.22);
          throughRingMat.opacity = 0.92;

          const earlyReleaseInput = ev.kind === 'PENALTY'
            ? inputRef.current.pendingKick
            : inputRef.current.pendingPass || inputRef.current.pendingThrough || (ev.kind === 'FREE_KICK' && inputRef.current.pendingKick);
          const earlyRelease = ev.team === 0 && ev.windup < 0.9 && earlyReleaseInput;
          if ((ev.windup <= 0 || earlyRelease) && !ev.released) {
            ev.released = true;
            inputRef.current.pendingPass = false;
            inputRef.current.pendingThrough = false;

            const toRecv = _vA.set(ev.receiver.pos.x - ball.pos.x, 0, ev.receiver.pos.z - ball.pos.z);
            const dist = Math.max(1.8, toRecv.length());
            toRecv.normalize();
            ev.taker.facing.copy(toRecv);

            if (ev.kind === 'THROW_IN') {
              // Exact ballistic parabolic throw-in so ball lands directly at receiver's feet!
              const sideSign = Math.sign(ev.taker.pos.z || 1);
              const startX = ev.taker.pos.x;
              const startZ = sideSign * (PITCH_HALF_W - 0.34);
              ball.pos.set(startX, 2.02, startZ);
              const dx = ev.receiver.pos.x - startX;
              const dz = ev.receiver.pos.z - startZ;
              const actualDist = Math.max(1.5, Math.hypot(dx, dz));
              const vy = 3.9;
              const flightT = getBallTimeToHeight(2.02, vy, 0.45) ?? 1.1;
              const horizSpd = THREE.MathUtils.clamp(actualDist / Math.max(0.4, flightT), 5.5, 11.5);
              ball.lastOwner = ev.taker;
              ball.lastTeamTouch = ev.team;
              ball.lockTimer = 0.42;
              ball.vel.set((dx / actualDist) * horizSpd, vy, (dz / actualDist) * horizSpd);
              // Step taker back onto the pitch after releasing the throw
              ev.taker.pos.z = sideSign * (PITCH_HALF_W - 0.65);
              if (ev.taker.rigged) {
                ev.taker.rigged.oneShotTimer = 0;
                playRiggedAnim(ev.taker.rigged, 'idle', 1.0, 0.12);
              }
              tarkamAudio.playThrowIn();
            } else if (ev.kind === 'PENALTY' || (ev.kind === 'FREE_KICK' && inputRef.current.pendingKick)) {
              const aim = _vA.set(inputRef.current.shotAimX, 0, inputRef.current.shotAimZ);
              const shotDirection = aim.lengthSq() > 0.04 ? aim.normalize() : _vA.set(ev.team === 0 ? 1 : -1, 0, 0);
              const ratio = Math.max(0.45, inputRef.current.kickRatio);
              kickBall(shotDirection, 22.5 + ratio * 6.5, 2.0 + ratio * 2.0, ev.taker, true, true);
              inputRef.current.shotAimX = 0;
              inputRef.current.shotAimZ = 0;
              inputRef.current.shotMode = 'normal';
            } else if (ev.kind === 'CORNER') {
              const vy = 5.4;
              const flightT = getBallTimeToHeight(BALL_RADIUS, vy, BALL_RADIUS) ?? 0.9;
              kickBall(toRecv, THREE.MathUtils.clamp(dist / Math.max(0.55, flightT), 5.5, 17.5), vy, ev.taker, false, false);
            } else {
              const vy = 4.4;
              const flightT = getBallTimeToHeight(BALL_RADIUS, vy, BALL_RADIUS) ?? 0.9;
              kickBall(toRecv, THREE.MathUtils.clamp(dist / Math.max(0.5, flightT), 5.5, 16.5), vy, ev.taker, false, false);
            }

            for (const pl of players) {
              pl.aiState = pl.role === 'KEEPER' ? 'GK_TRACK' : 'SUPPORT_SPACE';
            }
            teamPressLine.visible = false;
            throughTargetRing.visible = false;
            throwRecvTarget = ev.kind === 'PENALTY' ? null : ev.receiver;
            throwRecvTimer = ev.kind === 'PENALTY' ? 0 : 0.95;

            if (ev.team === 0) assignControlled(ev.kind === 'PENALTY' || (ev.kind === 'FREE_KICK' && inputRef.current.pendingKick) ? ev.taker : ev.receiver);
            inputRef.current.teamHasBall = false;
            applyPossessionUi(false, true);
            outEvent = null;
            outGraceTimer = 0.5;
            restartContactGraceTimer = 0.55;
            possessionChallengeProgress.clear();
            clearPendingActions();
            curPhase = 'PLAYING';
            setPhase('PLAYING');
            setBannerText('');
            setBannerSub('');
          }
        } else if (curPhase === 'GOAL') {
          stateTimer -= dt;
          if (stateTimer <= 0) {
            const nextKickoffTeam: 0 | 1 = lastGoalTeam === 0 ? 1 : 0;
            resetPositions();
            prepareKickoff(nextKickoffTeam);
            curPhase = 'KICKOFF';
            stateTimer = 1.6;
            lastCountdownNum = 4;
            setPhase('KICKOFF');
            setBannerText('KICKOFF');
            setBannerSub('SIAP');
            tarkamAudio.playWhistle(false);
          }
        } else if (curPhase === 'HALFTIME') {
          stateTimer -= dt;
          if (stateTimer <= 0) {
            currentHalf = 2;
            setMatchHalf(2);
            resetPositions();
            prepareKickoff(1);
            curPhase = 'KICKOFF';
            stateTimer = 1.8;
            lastCountdownNum = 4;
            setPhase('KICKOFF');
            setBannerText('BABAK 2 · KICKOFF');
            setBannerSub('GAS TERUS!');
            tarkamAudio.playWhistle(false);
          }
        } else if (curPhase === 'PLAYING') {
          curTimeLeft = Math.max(0, curTimeLeft - dt);
          if (!trainingDrill && currentHalf === 1 && curTimeLeft <= halfDuration) {
            curPhase = 'HALFTIME';
            stateTimer = 2.0;
            ball.owner = null;
            ball.vel.set(0, 0, 0);
            clearPendingActions();
            setPhase('HALFTIME');
            setBannerText('TURUN MINUM');
            setBannerSub(`Skor Babak 1: ${curScore[0]} — ${curScore[1]}`);
            tarkamAudio.playWhistle(false);
            emitCommentary('halftime');
          } else if (curTimeLeft <= 0) {
            ball.owner = null;
            clearPendingActions();
            setStats({ ...matchStats });
            const names = teamInfo.names;
            if (knockoutMode && curScore[0] === curScore[1]) {
              curPhase = 'PENALTIES';
              setPenaltyScore([0, 0]);
              setPenaltyTurn(0);
              setPenaltyShotDirection(null);
              setPhase('PENALTIES');
              setBannerText('ADU PENALTI');
              setBannerSub('Tentukan arah tendangan dan tebakan kiper!');
              tarkamAudio.playWhistle(true);
            } else {
              curPhase = 'ENDED';
              setPhase('ENDED');
              setBannerText(flagsRef.current.timeOfDay === 'maghrib' ? 'WAKTU MAGHRIB!' : 'PELUIT PANJANG!');
              setBannerSub(
                curScore[0] > curScore[1]
                  ? `${names[0]} MENANG`
                  : curScore[1] > curScore[0]
                    ? `${names[1]} MENANG`
                    : 'PERTANDINGAN SERI'
              );
              tarkamAudio.playWhistle(true);
              emitCommentary('fulltime');
            }
          }

          const movementKeys = inputRef.current.keys;
          const keyboardMoving = movementKeys.has('KeyW') || movementKeys.has('KeyA') || movementKeys.has('KeyS') || movementKeys.has('KeyD') || movementKeys.has('ArrowUp') || movementKeys.has('ArrowDown') || movementKeys.has('ArrowLeft') || movementKeys.has('ArrowRight');
          if (activePlayer) {
            const isActivelyDribbling = curPhase === 'PLAYING' && ball.owner === activePlayer &&
              (Math.hypot(inputRef.current.joyX, inputRef.current.joyY) > 0.18 || keyboardMoving);
            matchStats.dribbleMeters += getDribbleDistanceDelta(
              lastDribblePlayerId,
              activePlayer.id,
              lastDribblePosition.x,
              lastDribblePosition.z,
              activePlayer.pos.x,
              activePlayer.pos.z,
              isActivelyDribbling,
            );
            lastDribblePosition.copy(activePlayer.pos);
            lastDribblePlayerId = activePlayer.id;
          } else {
            lastDribblePlayerId = -1;
          }

      // Always ensure user controls whichever teammate currently holds the ball!
          if (ball.owner && ball.owner.teamId === 0 && !ball.owner.isControlled && ball.owner.stunTimer <= 0) {
            assignControlled(ball.owner);
            switchGraceTimer = 0.25;
          }

          // Gather live aim direction early so PASS / THROUGH & pass-lock ring match player stick!
          let earlyInX = inputRef.current.joyX;
          let earlyInY = inputRef.current.joyY;
          const eKs = inputRef.current.keys;
          if (eKs.has('KeyA') || eKs.has('ArrowLeft')) earlyInX -= 1;
          if (eKs.has('KeyD') || eKs.has('ArrowRight')) earlyInX += 1;
          if (eKs.has('KeyW') || eKs.has('ArrowUp')) earlyInY -= 1;
          if (eKs.has('KeyS') || eKs.has('ArrowDown')) earlyInY += 1;
          const hasEarlyAim = Math.hypot(earlyInX, earlyInY) > 0.2;
          const earlyAim = hasEarlyAim
            ? screenSwipeToPitchAim(earlyInX, earlyInY, passAimBasisRef.current)
            : { x: 0, z: 0 };

          // Update live pass-lock receiver highlight while user holds the ball or during incoming pass
          if (activePlayer && ball.owner === activePlayer && activePlayer.stunTimer <= 0) {
            const pDirX = hasEarlyAim ? earlyAim.x : activePlayer.facing.x;
            const pDirZ = hasEarlyAim ? earlyAim.z : activePlayer.facing.z;
            // Keep the preview consistent with the actual kick: an aimed pass
            // only locks a teammate who is genuinely in the requested passing lane.
            passLockTarget = hasEarlyAim
              ? findBestPassMate(activePlayer, pDirX, pDirZ, false)
              : (findOpenPassTarget(activePlayer) ?? findBestPassMate(activePlayer, pDirX, pDirZ, false));
          } else if (passRecvTimer > 0 && passRecvTarget && passRecvTarget.teamId === 0 && !ball.owner) {
            passLockTarget = passRecvTarget;
          } else {
            passLockTarget = null;
          }

          // Process active player inputs (full 0.20s buffer for BOTH ground & through pass!)
          inputRef.current.teamHasBall = ball.owner?.teamId === 0;
          if (activePlayer) {
            if (inputRef.current.pendingPass) {
              inputRef.current.pendingPass = false;
              const passAsLob = inputRef.current.pendingPassLob;
              const passAsOneTwo = inputRef.current.pendingOneTwo;
              const passAsLowCross = inputRef.current.pendingLowCross;
              const gestureAimX = inputRef.current.passAimX;
              const gestureAimZ = inputRef.current.passAimZ;
              inputRef.current.passAimX = 0;
              inputRef.current.passAimZ = 0;
              inputRef.current.pendingPassLob = false;
              inputRef.current.pendingOneTwo = false;
              inputRef.current.pendingLowCross = false;
              const dBall = activePlayer.pos.distanceTo(ball.pos);
              if (ball.owner === activePlayer || (!ball.owner && ball.pos.y <= 1.65 && dBall < 2.45)) {
                passBufferTimer = 0;
                const aimX = Math.hypot(gestureAimX, gestureAimZ) > 0.2 ? gestureAimX : earlyAim.x;
                const aimZ = Math.hypot(gestureAimX, gestureAimZ) > 0.2 ? gestureAimZ : earlyAim.z;
                performPass(activePlayer, aimX, aimZ, passAsLob, passAsLowCross, passAsOneTwo);
              } else if (!ball.owner && dBall < 4.6) {
                passBufferTimer = 0.22;
                passBufferType = 'ground';
                passBufferAimX = Math.hypot(gestureAimX, gestureAimZ) > 0.2 ? gestureAimX : earlyAim.x;
                passBufferAimZ = Math.hypot(gestureAimX, gestureAimZ) > 0.2 ? gestureAimZ : earlyAim.z;
              } else if (switchGraceTimer <= 0) {
                switchToBestDefender(activePlayer);
              }
            }
            if (inputRef.current.pendingThrough) {
              inputRef.current.pendingThrough = false;
              const throughAsLob = inputRef.current.pendingThroughLob || inputRef.current.throughMode === 'lob';
              const throughAsAccurate = inputRef.current.pendingThroughAccurate || inputRef.current.throughMode === 'accurate';
              const gestureAimX = inputRef.current.passAimX;
              const gestureAimZ = inputRef.current.passAimZ;
              inputRef.current.passAimX = 0;
              inputRef.current.passAimZ = 0;
              inputRef.current.pendingThroughLob = false;
              inputRef.current.pendingThroughAccurate = false;
              const dBall = activePlayer.pos.distanceTo(ball.pos);
              if (ball.owner === activePlayer || (!ball.owner && ball.pos.y <= 1.65 && dBall < 2.45)) {
                passBufferTimer = 0;
                const aimX = Math.hypot(gestureAimX, gestureAimZ) > 0.2 ? gestureAimX : earlyAim.x;
                const aimZ = Math.hypot(gestureAimX, gestureAimZ) > 0.2 ? gestureAimZ : earlyAim.z;
                performThroughPass(activePlayer, aimX, aimZ, throughAsLob, throughAsAccurate);
              } else if (!ball.owner && dBall < 4.6) {
                passBufferTimer = 0.22;
                passBufferType = 'through';
                passBufferThroughLob = throughAsLob;
                passBufferThroughAccurate = throughAsAccurate;
                passBufferAimX = Math.hypot(gestureAimX, gestureAimZ) > 0.2 ? gestureAimX : earlyAim.x;
                passBufferAimZ = Math.hypot(gestureAimX, gestureAimZ) > 0.2 ? gestureAimZ : earlyAim.z;
              } else if (switchGraceTimer <= 0) {
                switchToBestDefender(activePlayer);
              }
            }
            if (
              passBufferTimer > 0 &&
              activePlayer.stunTimer <= 0 &&
              (ball.owner === activePlayer ||
                (!ball.owner && ball.pos.y <= 1.65 && activePlayer.pos.distanceTo(ball.pos) < 2.2))
            ) {
              const bType = passBufferType;
              const bx = hasEarlyAim ? earlyAim.x : passBufferAimX;
              const bz = hasEarlyAim ? earlyAim.z : passBufferAimZ;
              passBufferTimer = 0;
              if (bType === 'through') performThroughPass(activePlayer, bx, bz, passBufferThroughLob, passBufferThroughAccurate);
              else performPass(activePlayer, bx, bz);
              passBufferThroughLob = false;
              passBufferThroughAccurate = false;
            }
            if (inputRef.current.pendingSwitch) {
              inputRef.current.pendingSwitch = false;
              const switchX = inputRef.current.switchAimX;
              const switchZ = inputRef.current.switchAimZ;
              inputRef.current.switchAimX = 0;
              inputRef.current.switchAimZ = 0;
              switchToBestDefender(activePlayer, switchX, switchZ);
            }
            if (inputRef.current.pendingTackle) {
              inputRef.current.pendingTackle = false;
              performSlideTackle(activePlayer);
            }
            if (inputRef.current.pendingSkill) {
              inputRef.current.pendingSkill = false;
              const gestureSkill = inputRef.current.pendingSkillId;
              inputRef.current.pendingSkillId = null;
              if (ball.owner === activePlayer || activePlayer.pos.distanceTo(ball.pos) < 2.2) {
                performTarkamSkill(activePlayer, gestureSkill ?? undefined);
              } else {
                performSlideTackle(activePlayer);
              }
            }
            if (inputRef.current.charging) {
              inputRef.current.chargeTime = Math.min(SHOT_MAX_CHARGE, inputRef.current.chargeTime + dt);
            }
            if (inputRef.current.pendingKick) {
              inputRef.current.pendingKick = false;
              if (activePlayer.stunTimer <= 0) {
                const headerAimX = Math.hypot(inputRef.current.shotAimX, inputRef.current.shotAimZ) > 0.2
                  ? inputRef.current.shotAimX
                  : earlyAim.x;
                const headerAimZ = Math.hypot(inputRef.current.shotAimX, inputRef.current.shotAimZ) > 0.2
                  ? inputRef.current.shotAimZ
                  : earlyAim.z;
                if (performHeader(activePlayer, 'shot', headerAimX, headerAimZ)) {
                  shotBufferTimer = 0;
                  inputRef.current.shotAimX = 0;
                  inputRef.current.shotAimZ = 0;
                  inputRef.current.shotMode = 'normal';
                } else {
                  const d = activePlayer.pos.distanceTo(ball.pos);
                  if (ball.owner === activePlayer || d <= 2.3) {
                    const goalX = activePlayer.teamId === 0 ? PITCH_HALF_L : -PITCH_HALF_L;
                    const dGoal = Math.hypot(goalX - ball.pos.x, -ball.pos.z);
                    const isLongAttempt = dGoal >= 14.5 && inputRef.current.kickRatio >= 0.55;
                    const maxSpd = isLongAttempt ? 31.0 : SHOT_MAX_SPEED;
                    const shotMode = inputRef.current.shotMode;
                    const spd = SHOT_MIN_SPEED + inputRef.current.kickRatio * (maxSpd - SHOT_MIN_SPEED)
                      + (shotMode === 'driven' ? 2.2 : 0);
                    const lift = shotMode === 'chip'
                      ? 6.4 + inputRef.current.kickRatio * 2.0
                      : shotMode === 'driven'
                        ? 0.55 + inputRef.current.kickRatio * 0.45
                        : isLongAttempt
                          ? 3.8 + inputRef.current.kickRatio * 3.0
                          : 1.8 + inputRef.current.kickRatio * 3.8;
                    const shotAim = _vB.set(inputRef.current.shotAimX, 0, inputRef.current.shotAimZ);
                    const shotDirection = shotAim.lengthSq() > 0.04 ? shotAim.normalize() : activePlayer.facing;
                    kickBall(shotDirection, spd, lift, activePlayer, true, true);
                    inputRef.current.shotMode = 'normal';
                    inputRef.current.shotAimX = 0;
                    inputRef.current.shotAimZ = 0;
                    activePlayer.aiKickCd = 0.35;
                    shotBufferTimer = 0;
                  } else {
                    shotBufferTimer = 0.22;
                    shotBufferRatio = inputRef.current.kickRatio;
                  }
                }
              }
            } else if (shotBufferTimer > 0 && ball.owner === activePlayer && activePlayer.stunTimer <= 0) {
              shotBufferTimer = 0;
              const goalX = activePlayer.teamId === 0 ? PITCH_HALF_L : -PITCH_HALF_L;
              const dGoal = Math.hypot(goalX - ball.pos.x, -ball.pos.z);
              const isLongAttempt = dGoal >= 14.5 && shotBufferRatio >= 0.55;
              const maxSpd = isLongAttempt ? 31.0 : SHOT_MAX_SPEED;
              const shotMode = inputRef.current.shotMode;
              const spd = SHOT_MIN_SPEED + shotBufferRatio * (maxSpd - SHOT_MIN_SPEED)
                + (shotMode === 'driven' ? 2.2 : 0);
              const lift = shotMode === 'chip'
                ? 6.4 + shotBufferRatio * 2.0
                : shotMode === 'driven'
                  ? 0.55 + shotBufferRatio * 0.45
                  : isLongAttempt ? 3.8 + shotBufferRatio * 3.0 : 1.8 + shotBufferRatio * 3.8;
              const shotAim = _vB.set(inputRef.current.shotAimX, 0, inputRef.current.shotAimZ);
              const shotDirection = shotAim.lengthSq() > 0.04 ? shotAim.normalize() : activePlayer.facing;
              kickBall(shotDirection, spd, lift, activePlayer, true, true);
              inputRef.current.shotMode = 'normal';
              inputRef.current.shotAimX = 0;
              inputRef.current.shotAimZ = 0;
              activePlayer.aiKickCd = 0.35;
            }
          }
        }

        // Gather user move vector
        let inX = inputRef.current.joyX;
        let inY = inputRef.current.joyY;
        const ks = inputRef.current.keys;
        if (ks.has('KeyA') || ks.has('ArrowLeft')) inX -= 1;
        if (ks.has('KeyD') || ks.has('ArrowRight')) inX += 1;
        if (ks.has('KeyW') || ks.has('ArrowUp')) inY -= 1;
        if (ks.has('KeyS') || ks.has('ArrowDown')) inY += 1;
        inputRef.current.matchUpTimer = Math.max(0, inputRef.current.matchUpTimer - dt);
        const rawInputLength = Math.hypot(inX, inY);
        const inLen = Math.min(1, rawInputLength);
        if (rawInputLength > 0.001) {
          const moveAim = screenSwipeToPitchAim(inX, inY, passAimBasisRef.current);
          inX = moveAim.x * inLen;
          inY = moveAim.z * inLen;
        } else {
          inX = 0;
          inY = 0;
        }
        const wantSprintBtn =
          inputRef.current.sprintBtn || ks.has('ShiftLeft') || ks.has('ShiftRight') || (flagsRef.current.controlMode === 'three' && inLen >= 0.92);

        // Determine defending pressing states & 2nd-defender presser (PRES 2)
        const curTeamHasBall = ball.owner?.teamId === 0;
        inputRef.current.teamHasBall = curTeamHasBall;
        const activePressing = curPhase === 'PLAYING' && !curTeamHasBall && inputRef.current.pressBtn;
        const teamPressing = curPhase === 'PLAYING' && !curTeamHasBall && inputRef.current.teamPressBtn;
        let secondPresser: PlayerEntity | null = null;
        if (teamPressing) {
          let bestScore = Infinity;
          const pressTarget = ball.owner ? ball.owner.pos : ball.pos;
          const inOwnDefensiveThird = pressTarget.x < -PITCH_HALF_L * 0.28;
          const inAttackingThird = pressTarget.x > PITCH_HALF_L * 0.28;
          const inWideLane = Math.abs(pressTarget.z) > PITCH_HALF_W * 0.38;
          for (const m of players) {
            if (m.teamId !== 0 || m.role === 'KEEPER' || m.isControlled || m.stunTimer > 0 || m.slideTimer > 0) continue;
            const d = m.pos.distanceTo(pressTarget);
            // Keep distance as the main factor, but let the role suited to the ball zone
            // become the supporting presser when candidates are reasonably close.
            const roleBonus = m.role === 'MIDFIELDER'
              ? 1.25
              : m.role === 'DEFENDER'
                ? inOwnDefensiveThird ? 1.0 : 0
                : m.role === 'WINGER'
                  ? inWideLane ? 0.75 : 0
                  : m.role === 'STRIKER' && inAttackingThird ? 0.65 : 0;
            const score = d - roleBonus;
            if (score < bestScore) {
              bestScore = score;
              secondPresser = m;
            }
          }
        }

        // Update 3D pressing tether visuals
        const pressTarget = ball.owner ? ball.owner.pos : ball.pos;
        if (activePressing && activePlayer && activePlayer.stunTimer <= 0) {
          pressLineArr[0] = activePlayer.pos.x;
          pressLineArr[1] = 0.22;
          pressLineArr[2] = activePlayer.pos.z;
          pressLineArr[3] = pressTarget.x;
          pressLineArr[4] = 0.22;
          pressLineArr[5] = pressTarget.z;
          pressLineGeo.attributes.position.needsUpdate = true;
          pressLine.visible = true;
        } else {
          pressLine.visible = false;
        }

        let secondPressTargetX = pressTarget.x;
        let secondPressTargetZ = pressTarget.z;
        if (teamPressing && secondPresser && ball.owner && ball.owner.teamId !== 0) {
          // The second presser screens the route toward our goal instead of
          // following the first presser into the exact same tackle lane.
          const goalSideX = -1;
          const roleLaneOffset = secondPresser.role === 'WINGER'
            ? Math.sign(secondPresser.pos.z || pressTarget.z || 1) * 1.15
            : secondPresser.role === 'DEFENDER'
              ? -Math.sign(pressTarget.z || 1) * 0.65
              : 0;
          secondPressTargetX = THREE.MathUtils.clamp(
            pressTarget.x + goalSideX * 2.6,
            -PITCH_HALF_L + 1.5,
            PITCH_HALF_L - 1.5
          );
          secondPressTargetZ = THREE.MathUtils.clamp(
            pressTarget.z + roleLaneOffset,
            -PITCH_HALF_W + 1.5,
            PITCH_HALF_W - 1.5
          );
        }
        if (teamPressing && secondPresser) {
          teamPressLineArr[0] = secondPresser.pos.x;
          teamPressLineArr[1] = 0.22;
          teamPressLineArr[2] = secondPresser.pos.z;
          teamPressLineArr[3] = secondPressTargetX;
          teamPressLineArr[4] = 0.22;
          teamPressLineArr[5] = secondPressTargetZ;
          teamPressLineGeo.attributes.position.needsUpdate = true;
          teamPressLine.visible = true;
        } else {
          teamPressLine.visible = false;
        }

        // Update all players
        for (const p of players) {
          p.aiKickCd = Math.max(0, p.aiKickCd - dt);
          if (p.oneTwoRunTimer > 0) {
            p.oneTwoRunTimer = Math.max(0, p.oneTwoRunTimer - dt);
            if (p.oneTwoRunTimer === 0) p.homeAnchor.copy(p.oneTwoReturnAnchor);
          }
          p.skillCd = Math.max(0, p.skillCd - dt);
          p.tackleCd = Math.max(0, p.tackleCd - dt);
          p.stealRecovery = Math.max(0, p.stealRecovery - dt);

          // Freeze the kickoff formation during the countdown. Previously the AI
          // movement loop still ran in KICKOFF and immediately moved players away
          // from the positions assigned by prepareKickoff().
          if (curPhase === 'KICKOFF') {
            p.vel.set(0, 0, 0);
            p.knockback.set(0, 0, 0);
            p.rootObj.position.copy(p.pos);
            p.rootObj.rotation.y = Math.atan2(p.facing.x, p.facing.z);
            p.stunGroup.visible = false;
            updateLabelSprite(p);
            continue;
          }

          if (p.stunTimer > 0) {
            p.stunTimer -= dt;
            p.knockback.multiplyScalar(Math.exp(-5.8 * dt));
            p.pos.addScaledVector(p.knockback, dt);
            p.pos.x = THREE.MathUtils.clamp(p.pos.x, -PITCH_HALF_L + 0.6, PITCH_HALF_L - 0.6);
            p.pos.z = THREE.MathUtils.clamp(p.pos.z, -PITCH_HALF_W - 2.0, PITCH_HALF_W + 2.0);
            p.stunGroup.visible = true;
            p.stunGroup.rotation.y += dt * 7;
            if (p.rigged) {
              playRiggedAnim(p.rigged, 'fall', 1.25, 0.1);
            } else if (p.visual) {
              p.visual.bodyTilt.rotation.x = -0.35;
            }
            p.aiState = 'STUNNED';
            if (p.stunTimer <= 0) {
              p.stunGroup.visible = false;
              if (p.rigged) {
                playRiggedAnim(p.rigged, 'idle', 1.0, 0.14);
              } else if (p.visual) {
                p.visual.bodyTilt.rotation.x = 0;
              }
              p.aiState = p.role === 'KEEPER' ? 'GK_TRACK' : 'SUPPORT_SPACE';
            }
          } else if (p.slideTimer > 0) {
            p.slideTimer -= dt;
            p.pos.addScaledVector(p.knockback, dt);
            p.knockback.multiplyScalar(Math.exp(-3.4 * dt));
            p.pos.x = THREE.MathUtils.clamp(p.pos.x, -PITCH_HALF_L + 0.55, PITCH_HALF_L - 0.55);
            p.pos.z = THREE.MathUtils.clamp(p.pos.z, -PITCH_HALF_W - 2.0, PITCH_HALF_W + 2.0);
            if (!p.rigged && p.visual) {
              p.visual.bodyTilt.rotation.x = -0.78;
            }
            if (dustCooldown <= 0) {
              spawnDust(p.pos.x, 0, p.pos.z, 1);
              dustCooldown = 0.08;
            }
            // Continuous slide-tackle sweep hitbox throughout active slide!
            if (curPhase === 'PLAYING' && p.slideTimer > 0.06) {
              for (const target of players) {
                if (target.teamId === p.teamId || target.stunTimer > 0) continue;
                if (target.pos.distanceTo(p.pos) <= TACKLE_REACH * 0.92) {
                  // Only a fast rearward slide that catches a player contesting the ball is a foul;
                  // ordinary body contact and front/side ball-winning challenges remain playable.
                  if (restartContactGraceTimer <= 0) {
                    const fromTargetX = p.pos.x - target.pos.x;
                    const fromTargetZ = p.pos.z - target.pos.z;
                    const behindDot = Math.hypot(fromTargetX, fromTargetZ) > 0.001
                      ? (fromTargetX * target.facing.x + fromTargetZ * target.facing.z) / Math.hypot(fromTargetX, fromTargetZ)
                      : 1;
                    const recklessContact = isRecklessSlideFoul(
                      behindDot,
                      p.knockback.length(),
                      ball.owner === target,
                      target.pos.distanceTo(ball.pos)
                    );
                    if (recklessContact) {
                      const foulX = target.pos.x;
                      const foulZ = target.pos.z;
                      p.slideTimer = 0;
                      p.knockback.set(0, 0, 0);
                      const penaltyAwarded = isPenaltyAreaFoul(target.teamId, foulX, foulZ, PITCH_HALF_L);
                      triggerOutRestart(
                        penaltyAwarded ? 'PENALTY' : 'FREE_KICK',
                        penaltyAwarded ? 'PELANGGARAN · TENDANGAN PENALTI' : 'PELANGGARAN · TENDANGAN BEBAS',
                        penaltyAwarded
                          ? `Penalti untuk ${TEAM_PRESETS[flagsRef.current.teamPreset].names[target.teamId]}`
                          : `Tendangan bebas untuk ${TEAM_PRESETS[flagsRef.current.teamPreset].names[target.teamId]}`,
                        foulX,
                        foulZ,
                        target.teamId
                      );
                      break;
                    }
                  }
                  target.stunTimer = 0.88;
                  target.stealRecovery = 0.9;
                  target.skillId = '';
                  target.skillTime = 0;
                  target.skillContactFired = false;
                  target.knockback.set(p.facing.x * 7.2, 0, p.facing.z * 7.2);
                  target.aiState = 'STUNNED';
                  target.stunGroup.visible = true;
                  if (ball.owner === target) {
                    winBallCleanly(p, target, 6);
                  }
                  break;
                }
              }
              if (!ball.owner && ball.pos.y < 1.15 && p.pos.distanceTo(ball.pos) <= TACKLE_REACH * 0.9) {
                winBallCleanly(p, null, 4);
              }
            }
          } else if (curPhase === 'PLAYING') {
            let dirX = 0;
            let dirZ = 0;
            let sprinting = false;
            const attackDir = p.teamId === 0 ? 1 : -1;

            // Detect shot threats for every keeper, even when the keeper is selected.
            // This keeps manual control from disabling the goalkeeper's save reaction.
            if (
              p.role === 'KEEPER' &&
              p.gkDiveTimer <= 0 &&
              p.gkCatchTimer <= 0 &&
              p.gkRecoveryTimer <= 0 &&
              !ball.owner &&
              ball.vel.x * attackDir < -8.5 &&
              Math.abs(ball.pos.x - (-attackDir * (PITCH_HALF_L - 1.25))) < 12.5 &&
              Math.abs(ball.pos.z) < GOAL_HALF_W + 2.2
            ) {
              const goalLineX = -attackDir * (PITCH_HALF_L - 1.25);
              const timeToLine = Math.abs(
                (goalLineX - ball.pos.x) / Math.min(-1, ball.vel.x * attackDir)
              );
              const planarSpeed = Math.hypot(ball.vel.x, ball.vel.z);
              const dragRate = ball.pos.y <= 0.48
                ? getSurfaceGroundDrag(ball.pos.x, ball.pos.z)
                : THREE.MathUtils.clamp(0.02 * planarSpeed, 0.18, 0.72);
              const lateralTravel = (1 - Math.exp(-dragRate * timeToLine)) / dragRate;
              const projectedZ = ball.pos.z + ball.vel.z * lateralTravel;
              const projectedHeight = Math.max(
                BALL_RADIUS,
                getBallHeightAtTime(ball.pos.y, ball.vel.y, timeToLine) ?? ball.pos.y
              );
              const lateralOffset = projectedZ - p.pos.z;
              if (shouldGoalkeeperDiveAtShot({
                timeToGoalLine: timeToLine,
                lateralOffset,
                ballHeight: projectedHeight,
                planarSpeed,
              })) {
                p.gkCatchTimer = 0;
                p.gkRecoveryTimer = 0;
                p.gkDiveTimer = 0.42;
                p.gkDiveDir = Math.sign(lateralOffset || ball.pos.z - p.pos.z || 1);
                p.gkDiveHeight = THREE.MathUtils.clamp(projectedHeight / GOAL_HEIGHT, 0, 1);
                p.gkSaveContactFired = false;
                spawnDust(p.pos.x, 0, p.pos.z, 3);
                if (p.rigged) playRiggedAnim(p.rigged, 'save', 1.0, 0.08, true);
              }
            }

            if (p.isControlled && (
              p.role !== 'KEEPER' ||
              (inLen >= 0.2 && p.gkDiveTimer <= 0 && p.gkRecoveryTimer <= 0 && p.gkCatchTimer <= 0)
            )) {
              if (activePressing && inputRef.current.matchUpTimer > 0 && inputRef.current.matchUpSide !== 0) {
                const dx = pressTarget.x - p.pos.x;
                const dz = pressTarget.z - p.pos.z;
                const distance = Math.hypot(dx, dz) || 1;
                dirX = (-dz / distance) * inputRef.current.matchUpSide;
                dirZ = (dx / distance) * inputRef.current.matchUpSide;
                sprinting = false;
              } else if (activePressing && inLen < 0.35) {
                // TEKAN aktif: otomatis kejar pembawa bola lawan dengan sprint agresif
                const dx = pressTarget.x - p.pos.x;
                const dz = pressTarget.z - p.pos.z;
                const d = Math.hypot(dx, dz);
                if (d > 0.35) {
                  dirX = dx / d;
                  dirZ = dz / d;
                  sprinting = p.stamina > 0.05;
                }
              } else if (
                !ball.owner &&
                inLen < 0.2 &&
                ((passRecvTimer > 0 && passRecvTarget === p) || isClosestChaser(p))
              ) {
                // Auto-receive a pass, then keep chasing if it misses or becomes a loose ball.
                const ballPlanarSpeed = Math.hypot(ball.vel.x, ball.vel.z);
                const intendedReceiver = passRecvTimer > 0 && passRecvTarget === p;
                const catchHeight = intendedReceiver ? 1.65 : 1.45;
                const approachT = THREE.MathUtils.clamp(p.pos.distanceTo(ball.pos) / 9.5, 0.08, 0.58);
                const descendT = ball.pos.y > catchHeight
                  ? getBallTimeToHeight(ball.pos.y, ball.vel.y, catchHeight) ?? approachT
                  : approachT;
                const interceptT = THREE.MathUtils.clamp(descendT, 0.08, 0.72);
                // Predict horizontal travel with drag, timed to the receiver's reachable ball height.
                const dragRate = ball.pos.y <= 0.48 ? getSurfaceGroundDrag(ball.pos.x, ball.pos.z) : THREE.MathUtils.clamp(0.02 * ballPlanarSpeed, 0.18, 0.72);
                const travelTime = (1 - Math.exp(-dragRate * interceptT)) / dragRate;
                // Keep the controlled receiver's interception point inside the playable pitch,
                // matching the boundary handling used by the AI teammate chase path.
                const rx = THREE.MathUtils.clamp(
                  ball.pos.x + ball.vel.x * travelTime,
                  -PITCH_HALF_L + 1.0,
                  PITCH_HALF_L - 1.0
                );
                const rz = THREE.MathUtils.clamp(
                  ball.pos.z + ball.vel.z * travelTime,
                  -PITCH_HALF_W + 1.0,
                  PITCH_HALF_W - 1.0
                );
                const dx = rx - p.pos.x;
                const dz = rz - p.pos.z;
                const d = Math.hypot(dx, dz);
                if (d > 0.35) {
                  dirX = dx / d;
                  dirZ = dz / d;
                  sprinting = d > 2.2;
                }
              } else {
                dirX = inX;
                dirZ = inY;
                sprinting = wantSprintBtn && inLen > 0.2 && p.stamina > 0.05;
              }
              p.aiState = 'CHASE_BALL';

            } else if (p === secondPresser) {
              // PRES 2: rekan AI terdekat membantu double-team pembawa bola
              p.aiState = 'CHASE_BALL';
              const dx = secondPressTargetX - p.pos.x;
              const dz = secondPressTargetZ - p.pos.z;
              const d = Math.hypot(dx, dz);
              if (d > 0.35) {
                dirX = dx / d;
                dirZ = dz / d;
                sprinting = true;
              }

            } else if (p.role === 'KEEPER') {
              p.gkCatchTimer = Math.max(0, p.gkCatchTimer - dt);
              // Recover faster when a parried ball drops nearby: the keeper
              // should not stay grounded while a rebound is still playable.
              const reboundDistance = Math.hypot(ball.pos.x - p.pos.x, ball.pos.z - p.pos.z);
              const recoveryUrgency = 1 + 0.55 * (1 - THREE.MathUtils.clamp(reboundDistance / 5, 0, 1));
              p.gkRecoveryTimer = Math.max(0, p.gkRecoveryTimer - dt * recoveryUrgency);
              p.aiState = 'GK_TRACK';
              const goalX = -attackDir * (PITCH_HALF_L - 1.25);
              let tx = goalX;
              let tz = THREE.MathUtils.clamp(ball.pos.z, -GOAL_HALF_W + 0.55, GOAL_HALF_W - 0.55);

              // Shade toward the ball's projected goal-line crossing instead of
              // tracking its current lateral position on fast incoming attacks.
              if (!ball.owner && ball.vel.x * attackDir < -1.5) {
                const timeToLine = (goalX - ball.pos.x) / ball.vel.x;
                if (timeToLine > 0 && timeToLine < 1.6) {
                  const planarSpeed = Math.hypot(ball.vel.x, ball.vel.z);
                  const dragRate = ball.pos.y <= 0.48
                    ? getSurfaceGroundDrag(ball.pos.x, ball.pos.z)
                    : THREE.MathUtils.clamp(0.02 * planarSpeed, 0.18, 0.72);
                  const lateralTravel = (1 - Math.exp(-dragRate * timeToLine)) / dragRate;
                  const projectedZ = ball.pos.z + ball.vel.z * lateralTravel;
                  tz = THREE.MathUtils.clamp(
                    projectedZ,
                    -GOAL_HALF_W + 0.55,
                    GOAL_HALF_W - 0.55
                  );
                }
              }

              // Acrobatic goalkeeper dive & fingertip parry on fast incoming shots!
              if (p.gkDiveTimer > 0) {
                p.gkDiveTimer = Math.max(0, p.gkDiveTimer - dt);
                if (p.gkDiveTimer === 0) p.gkRecoveryTimer = Math.max(p.gkRecoveryTimer, 0.48);
                dirX = 0;
                // A save is a short lateral push, not a full-speed run across the goalmouth.
                dirZ = p.gkDiveDir * 0.42;
                sprinting = true;
                if (
                  !p.gkSaveContactFired &&
                  !ball.owner &&
                  ball.lockTimer <= 0 &&
                  ball.vel.x * attackDir < -2.5 &&
                  ball.pos.y < GOAL_HEIGHT + 0.25 &&
                  Math.hypot(ball.pos.x - p.pos.x, ball.pos.z - p.pos.z) < 1.9 &&
                  Math.abs(ball.vel.x) > 3.5
                ) {
                  ball.vel.x = attackDir * Math.max(7.0, Math.abs(ball.vel.x) * 0.48);
                  ball.vel.y = Math.max(3.2, ball.vel.y * 0.5 + 2.4);
                  ball.vel.z += p.gkDiveDir * 5.8;
                  ball.spin.set(0, p.gkDiveDir * 3.0, 0);
                  ball.lastOwner = p;
                  ball.lastTeamTouch = p.teamId;
                  ball.lockTimer = 0.35;
                  p.gkSaveContactFired = true;
                  spawnDust(ball.pos.x, 0, ball.pos.z, 5);
                  trauma = Math.min(1, trauma + 0.28);
                  fovKick = Math.max(fovKick, 2.2);
                  tarkamAudio.playSaveParry();
                  showActionToast('TEPIS!', '#74E3B0', 0.95);
                  emitCommentary('save', p.kidName);
                }
              }

              if (ball.owner === p && p.aiKickCd <= 0) {
                passRecvTarget = null;
                passRecvTimer = 0;
                const openMate = findOpenPassTarget(p);
                if (openMate) {
                  const rawD = Math.hypot(openMate.pos.x - ball.pos.x, openMate.pos.z - ball.pos.z);
                  const kSpd = getGroundPassSpeed(rawD);
                  const flightT = getGroundPassFlightTime(
                    rawD,
                    kSpd,
                    (openMate.pos.x - ball.pos.x) / Math.max(0.1, rawD),
                    (openMate.pos.z - ball.pos.z) / Math.max(0.1, rawD)
                  );
                  const leadX = openMate.vel.x * (flightT * 0.42);
                  const leadZ = openMate.vel.z * (flightT * 0.42);
                  const leadLen = Math.hypot(leadX, leadZ);
                  const leadScale = leadLen > 4.2 ? 4.2 / leadLen : 1;
                  const toM = _vA.set(
                    openMate.pos.x + leadX * leadScale - ball.pos.x,
                    0,
                    openMate.pos.z + leadZ * leadScale - ball.pos.z
                  ).normalize();
                  kickBall(toM, kSpd, 0.5, p, false, false);
                  ball.passer = p;
                  passRecvTarget = openMate;
                  // Keep the keeper's intended receiver committed for the full aerial/ground pass window.
                  passRecvTimer = Math.max(1.25, flightT + 0.9);

                } else {
                  kickBall(_vA.set(attackDir, 0, (Math.random() - 0.5) * 0.5), 17.5, 2.8, p, false, false);
                  ball.passer = p;
                }
                p.aiKickCd = p.teamId === 1 ? 0.95 : 0.65;
              } else if (p.gkDiveTimer <= 0 && p.pos.distanceTo(ball.pos) < (p.teamId === 1 ? 2.6 : 3.8) && ball.pos.x * attackDir < -PITCH_HALF_L + 5.8) {
                tx = ball.pos.x;
                tz = ball.pos.z;
              }
              if (p.gkDiveTimer <= 0 && p.gkRecoveryTimer > 0 && !ball.owner) {
                // Let the keeper make a small grounded adjustment toward a nearby
                // rebound instead of looking frozen until the get-up pose finishes.
                const reboundD = Math.hypot(ball.pos.x - p.pos.x, ball.pos.z - p.pos.z);
                if (reboundD < 4.6) {
                  dirX = ((ball.pos.x - p.pos.x) / Math.max(0.01, reboundD)) * 0.42;
                  dirZ = ((ball.pos.z - p.pos.z) / Math.max(0.01, reboundD)) * 0.42;
                  sprinting = false;
                }
              } else if (p.gkDiveTimer <= 0 && p.gkRecoveryTimer <= 0) {
                const dx = tx - p.pos.x;
                const dz = tz - p.pos.z;
                const d = Math.hypot(dx, dz);
                if (d > (p.teamId === 1 ? 0.5 : 0.3)) {
                  dirX = dx / d;
                  dirZ = dz / d;
                  sprinting = d > (p.teamId === 1 ? 2.8 : 1.7);
                }
              }
            } else if (ball.owner === p) {
              p.aiState = 'CHASE_BALL';
              const gx = attackDir * PITCH_HALF_L;
              const dx = gx - p.pos.x;
              const dz = -p.pos.z * 0.65;
              const d = Math.hypot(dx, dz);
              const diff = flagsRef.current.difficulty;
              const isEnemy = p.teamId === 1;

              // Evaluate short dribble lanes instead of always running straight
              // into a defender or a crowded central channel.
              let dribbleX = d > 0.01 ? dx / d : attackDir;
              let dribbleZ = d > 0.01 ? dz / d : 0;
              let bestDribbleScore = -Infinity;
              for (const angle of [0, -0.58, 0.58]) {
                const c = Math.cos(angle);
                const sn = Math.sin(angle);
                const candidateX = dribbleX * c - dribbleZ * sn;
                const candidateZ = dribbleX * sn + dribbleZ * c;
                const lookX = p.pos.x + candidateX * 4.8;
                const lookZ = p.pos.z + candidateZ * 4.8;
                if (Math.abs(lookZ) > PITCH_HALF_W - 1.0 || Math.abs(lookX) > PITCH_HALF_L - 1.0) continue;
                let nearestLaneGap = 12;
                for (const opp of players) {
                  if (opp.teamId === p.teamId) continue;
                  const relX = opp.pos.x - p.pos.x;
                  const relZ = opp.pos.z - p.pos.z;
                  const along = THREE.MathUtils.clamp((relX * candidateX + relZ * candidateZ) / 4.8, 0, 1);
                  const gap = Math.hypot(relX - candidateX * along * 4.8, relZ - candidateZ * along * 4.8);
                  nearestLaneGap = Math.min(nearestLaneGap, gap);
                }
                const score = candidateX * attackDir * 2.2 + Math.min(5.5, nearestLaneGap) * 1.15
                  + Math.min(4.0, PITCH_HALF_W - Math.abs(lookZ)) * 0.12;
                if (score > bestDribbleScore) {
                  bestDribbleScore = score;
                  dribbleX = candidateX;
                  dribbleZ = candidateZ;
                }
              }

              const shotDist = isEnemy ? (diff === 1 ? 8.8 : diff === 2 ? 10.2 : 12.0) : 12.2;
              const shotSpd = (isEnemy ? (diff === 1 ? 15.0 : diff === 2 ? 17.6 : 20.5) : 21.0) * p.attributes.finishing;
              const shotCd = isEnemy ? (diff === 1 ? 2.1 : diff === 2 ? 1.55 : 1.15) : 1.05;
              const useAssist = isEnemy ? diff >= 2 : true;

              // Check nearest opponent pressure — pass to open teammate when pressed!
              let nearestOppD = 10;
              for (const opp of players) {
                if (opp.teamId === p.teamId) continue;
                const od = opp.pos.distanceTo(p.pos);
                if (od < nearestOppD) nearestOppD = od;
              }

              // Avoid shooting straight through a packed defensive line.
              // A very close chance may still be taken even with a defender nearby.
              let shotLaneBlocked = false;
              if (d >= 6.8) {
                const shotLenSq = dx * dx + dz * dz;
                for (const defender of players) {
                  if (defender.teamId === p.teamId || defender.role === 'KEEPER') continue;
                  const relX = defender.pos.x - p.pos.x;
                  const relZ = defender.pos.z - p.pos.z;
                  const along = THREE.MathUtils.clamp((relX * dx + relZ * dz) / Math.max(0.001, shotLenSq), 0.08, 0.92);
                  const nearX = p.pos.x + dx * along;
                  const nearZ = p.pos.z + dz * along;
                  if (Math.hypot(defender.pos.x - nearX, defender.pos.z - nearZ) < 1.65) {
                    shotLaneBlocked = true;
                    break;
                  }
                }
              }
              const shouldShoot = d < shotDist && (!shotLaneBlocked || d < 6.8);

              if (shouldShoot && p.aiKickCd <= 0) {
                passRecvTarget = null;
                passRecvTimer = 0;
                kickBall(_vA.set(dx, 0, dz), shotSpd, 2.8, p, useAssist, true);
                p.aiKickCd = shotCd;
              } else if (p.aiKickCd <= 0 && (nearestOppD < 3.1 || Math.random() < (
                // Preserve the original 60 FPS decision rate while making AI passing
                // consistent on devices running at different frame rates.
                1 - Math.pow(
                  1 - (isEnemy ? 0.004 * diff : 0.012) * p.attributes.passing,
                  Math.max(0, dt) * 60
                )
              ))) {
                passRecvTarget = null;
                passRecvTimer = 0;
                const mate = findOpenPassTarget(p);
                if (mate) {
                  const rawD = Math.hypot(mate.pos.x - ball.pos.x, mate.pos.z - ball.pos.z);
                  const aiSpd = getGroundPassSpeed(rawD);
                  const fT = getGroundPassFlightTime(
                    rawD,
                    aiSpd,
                    (mate.pos.x - ball.pos.x) / Math.max(0.1, rawD),
                    (mate.pos.z - ball.pos.z) / Math.max(0.1, rawD)
                  );
                  const toM = _vA.set(
                    mate.pos.x + mate.vel.x * (fT * 0.42) - ball.pos.x,
                    0,
                    mate.pos.z + mate.vel.z * (fT * 0.42) - ball.pos.z
                  ).normalize();
                  kickBall(toM, aiSpd, rawD > 13 ? 0.45 : 0.18, p, false, false);
                  ball.passer = p;
                  passRecvTarget = mate;
                  passRecvTimer = Math.max(1.7, fT + 1.15);

                  p.aiKickCd = isEnemy ? 1.35 : 0.85;
                  tarkamAudio.playPass();
                } else if (d > 0.4) {
                  dirX = dribbleX;
                  dirZ = dribbleZ;
                  sprinting = !isEnemy || diff >= 2 || d > 7.5;
                }
              } else if (d > 0.4) {
                dirX = dribbleX;
                dirZ = dribbleZ;
                sprinting = !isEnemy || diff >= 2 || d > 7.5;
              }
            } else if (!ball.owner && passRecvTimer > 0 && passRecvTarget === p) {
              // A committed pass receiver has priority over generic ball-chaser selection.
              // Keep the intended teammate moving toward the predicted interception point.
              p.aiState = 'CHASE_BALL';
              const ballPlanarSpeed = Math.hypot(ball.vel.x, ball.vel.z);
              const catchHeight = 1.65;
              const approachT = THREE.MathUtils.clamp(p.pos.distanceTo(ball.pos) / 9.5, 0.08, 0.58);
              const descendT = ball.pos.y > catchHeight
                ? getBallTimeToHeight(ball.pos.y, ball.vel.y, catchHeight) ?? approachT
                : approachT;
              const interceptT = THREE.MathUtils.clamp(descendT, 0.08, 0.72);
              const dragRate = ball.pos.y <= 0.48 ? getSurfaceGroundDrag(ball.pos.x, ball.pos.z) : THREE.MathUtils.clamp(0.02 * ballPlanarSpeed, 0.18, 0.72);
              const groundIntercept = ball.pos.y <= 0.48
                ? predictGroundBallPosition(ball.pos.x, ball.pos.z, ball.vel.x, ball.vel.z, interceptT)
                : null;
              const travelTime = (1 - Math.exp(-dragRate * interceptT)) / dragRate;
              const targetX = THREE.MathUtils.clamp(
                groundIntercept?.x ?? (ball.pos.x + ball.vel.x * travelTime),
                -PITCH_HALF_L + 1.0,
                PITCH_HALF_L - 1.0
              );
              const targetZ = THREE.MathUtils.clamp(
                groundIntercept?.z ?? (ball.pos.z + ball.vel.z * travelTime),
                -PITCH_HALF_W + 1.0,
                PITCH_HALF_W - 1.0
              );
              const dx = targetX - p.pos.x;
              const dz = targetZ - p.pos.z;
              const d = Math.hypot(dx, dz);
              if (d > 0.28) {
                dirX = dx / d;
                dirZ = dz / d;
                sprinting = d > 3.0 && p.stamina > 0.05;
              }
            } else if (isClosestChaser(p) && (!ball.owner || ball.owner.teamId !== p.teamId)) {
              p.aiState = 'CHASE_BALL';
              // Predictive ball interception (chases where fast moving ball WILL be!)
              const ballPlanarSpeed = Math.hypot(ball.vel.x, ball.vel.z);
              const approachT = ball.owner ? 0.08 : THREE.MathUtils.clamp(p.pos.distanceTo(ball.pos) / 9.5, 0.08, 0.58);
              const catchHeight = passRecvTimer > 0 && passRecvTarget === p ? 1.65 : 1.45;
              const descendT = ball.pos.y > catchHeight
                  ? getBallTimeToHeight(ball.pos.y, ball.vel.y, catchHeight) ?? approachT
                  : approachT;
              const leadT = ball.owner
                ? 0.08
                : THREE.MathUtils.clamp(descendT, 0.08, 0.72);
              // Predict the reachable point after ground friction / air drag slows the ball.
              const dragRate = ball.pos.y <= 0.48 ? getSurfaceGroundDrag(ball.pos.x, ball.pos.z) : THREE.MathUtils.clamp(0.02 * ballPlanarSpeed, 0.18, 0.72);
              const travelTime = (1 - Math.exp(-dragRate * leadT)) / dragRate;
              const targetX = THREE.MathUtils.clamp(ball.pos.x + ball.vel.x * travelTime, -PITCH_HALF_L + 1.0, PITCH_HALF_L - 1.0);
              const targetZ = THREE.MathUtils.clamp(ball.pos.z + ball.vel.z * travelTime, -PITCH_HALF_W + 1.0, PITCH_HALF_W - 1.0);
              const dx = targetX - p.pos.x;
              const dz = targetZ - p.pos.z;
              const d = Math.hypot(dx, dz);
              const diff = flagsRef.current.difficulty;
              const isEnemy = p.teamId === 1;
              if (d > (isEnemy ? 0.65 : 0.4)) {
                dirX = dx / d;
                dirZ = dz / d;
                sprinting = isEnemy ? (diff === 3 ? d > 2.5 : diff === 2 ? d > 4.2 : d > 6.5) : d > 2.4;
              }
              const tackleChance = (isEnemy ? (diff === 1 ? 0.004 : diff === 2 ? 0.009 : 0.016) : 0.018) * p.attributes.tackling;
              if (
                ball.owner &&
                ball.owner.teamId !== p.teamId &&
                p.tackleCd <= 0 &&
                p.pos.distanceTo(ball.owner.pos) < 2.05 &&
                Math.random() < tackleChance
              ) {
                performSlideTackle(p);
              }
            } else {
              p.aiState = 'SUPPORT_SPACE';
              const teamAttacking = Boolean(ball.owner && ball.owner.teamId === p.teamId);
              // Role-aware shape: defenders protect the space behind the ball;
              // strikers stay higher as an outlet instead of collapsing into midfield.
              const isDefender = p.role === 'DEFENDER';
              const isMidfielder = p.role === 'MIDFIELDER';
              const isWinger = p.role === 'WINGER';
              const bias = isDefender
                ? teamAttacking ? 1.8 : -4.6
                : isMidfielder
                  ? teamAttacking ? 3.6 : -1.2
                  : isWinger
                    ? teamAttacking ? 5.0 : 1.2
                    : teamAttacking ? 8.5 : 0.4;
              const ballFollowX = isDefender
                ? teamAttacking ? 0.2 : 0.16
                : isMidfielder
                  ? teamAttacking ? 0.34 : 0.28
                  : isWinger
                    ? teamAttacking ? 0.3 : 0.18
                    : teamAttacking ? 0.38 : 0.2;
              const ballFollowZ = isDefender ? 0.22 : isMidfielder ? 0.28 : isWinger ? 0.1 : 0.16;

              let tx = p.homeAnchor.x + attackDir * bias + ball.pos.x * ballFollowX;
              // Wingers hold a genuine wide lane; only drift inward slightly when the ball changes flank.
              const wingSide = Math.sign(p.homeAnchor.z) || 1;
              const wingWidth = Math.max(8.5, Math.abs(p.homeAnchor.z) - Math.min(2.0, Math.abs(ball.pos.z - p.homeAnchor.z) * 0.08));
              let tz = isWinger
                ? wingSide * wingWidth + (ball.pos.z - p.homeAnchor.z) * 0.06
                : p.homeAnchor.z + (ball.pos.z - p.homeAnchor.z) * ballFollowZ;

              // Give the attack a few distinct forward outlets instead of making
              // every teammate converge on the ball carrier.
              if (teamAttacking && ball.owner) {
                if (isDefender) {
                  // Centre-backs and full-backs provide a safe recycle outlet instead
                  // of running beyond the carrier and leaving the counter-attack lane open.
                  const coverTarget = ball.owner.pos.x - attackDir * 3.8;
                  tx = THREE.MathUtils.lerp(tx, coverTarget, 0.58);
                  tz = THREE.MathUtils.lerp(
                    tz,
                    ball.owner.pos.z * 0.35 + p.homeAnchor.z * 0.65,
                    0.18
                  );
                } else if (p.role === 'STRIKER') {
                  const runTarget = ball.owner.pos.x + attackDir * 7.0;
                  tx = Math.max(tx * attackDir, runTarget * attackDir) * attackDir;
                } else if (isWinger) {
                  const runTarget = ball.owner.pos.x + attackDir * 4.2;
                  tx = Math.max(tx * attackDir, runTarget * attackDir) * attackDir;
                } else if (isMidfielder) {
                  const supportTarget = ball.owner.pos.x + attackDir * 2.8;
                  tx = THREE.MathUtils.lerp(tx, supportTarget, 0.32);
                  tz = THREE.MathUtils.lerp(tz, ball.owner.pos.z * 0.55 + p.homeAnchor.z * 0.45, 0.28);
                }
              }

              // The second closest teammate protects the route behind the press,
              // instead of joining the chase and leaving the middle of the pitch open.
              if (!teamAttacking && ball.owner && ball.owner.teamId !== p.teamId && isSecondPressCover(p)) {
                tx = ball.owner.pos.x - attackDir * 4.2;
                tz = ball.owner.pos.z * 0.62 + p.homeAnchor.z * 0.38;
              }

              // Local teammate separation prevents support players stacking on one point.
              // The force fades smoothly with distance and never affects the controlled player.
              let separateX = 0;
              let separateZ = 0;
              for (const mate of players) {
                if (mate.teamId !== p.teamId || mate === p || mate.stunTimer > 0) continue;
                const sx = p.pos.x - mate.pos.x;
                const sz = p.pos.z - mate.pos.z;
                const sd = Math.hypot(sx, sz);
                if (sd > 0.01 && sd < 5.2) {
                  const force = ((5.2 - sd) / 5.2) * 2.6;
                  separateX += (sx / sd) * force;
                  separateZ += (sz / sd) * force;
                }
              }
              tx = THREE.MathUtils.clamp(
                tx + separateX,
                -PITCH_HALF_L + 2.8,
                PITCH_HALF_L - 2.8
              );
              tz = THREE.MathUtils.clamp(
                tz + separateZ,
                -PITCH_HALF_W + 1.8,
                PITCH_HALF_W - 1.8
              );
              const dx = tx - p.pos.x;
              const dz = tz - p.pos.z;
              const d = Math.hypot(dx, dz);
              if (d > 0.55) {
                dirX = dx / d;
                dirZ = dz / d;
                sprinting = teamAttacking && (p.role === 'STRIKER' || p.role === 'WINGER') && d > 5.0;
              }
            }

            const diffLevel = flagsRef.current.difficulty;
            const aiDiffMult =
              p.teamId === 1
                ? p.role === 'KEEPER'
                  ? diffLevel === 1
                    ? 0.7
                    : diffLevel === 2
                      ? 0.82
                      : 0.94
                  : diffLevel === 1
                    ? 0.62
                    : diffLevel === 2
                      ? 0.76
                      : 0.9
                : 1.0;

            // Defender bite override ketika lawan kena tipu skill feint!
            if (p.biteTimer > 0) {
              p.biteTimer -= dt;
              const bdx = p.biteTarget.x - p.pos.x;
              const bdz = p.biteTarget.z - p.pos.z;
              const bd = Math.hypot(bdx, bdz);
              if (bd > 0.25) {
                dirX = bdx / bd;
                dirZ = bdz / bd;
                sprinting = true;
              }
            }

            // Skill timeline tick + 42% contact marker
            if (p.skillId) {
              p.skillTime += dt;
              if (!p.skillContactFired && p.skillTime >= p.skillDuration * 0.42) {
                p.skillContactFired = true;
                applySkillContactImpulse(p, p.skillId);
              }
              if (p.skillTime >= p.skillDuration) {
                p.skillId = '';
                p.skillTime = 0;
                p.skillContactFired = false;
                if (p.rigged) {
                  p.rigged.modelWrap.position.y = p.restY;
                  p.rigged.modelWrap.rotation.set(0, 0, 0);
                } else if (p.visual) {
                  p.visual.bodyTilt.rotation.set(0, 0, 0);
                  p.visual.bodyTilt.position.y = 0;
                }
              }
            }

            // Stamina is shared by human and AI players: repeated sprints have a visible cost,
            // while jogging/standing lets every player recover. Endurance changes recovery rate.
            p.stamina = advancePlayerStamina(p.stamina, sprinting, dt, p.attributes.endurance);
            const fatigueMult = 0.74 + p.stamina * 0.26;
            const speedMult = (ball.owner === p ? 0.9 : 1.0) * p.attributes.pace * fatigueMult;
            const chargeMult = p.isControlled && inputRef.current.charging ? 0.68 : 1.0;
            const targetSpd = (sprinting ? 8.0 : 5.9) * speedMult * chargeMult * aiDiffMult;
            const damping = dirX !== 0 || dirZ !== 0 ? 9.2 : 7.5;
            const velAlpha = 1 - Math.exp(-damping * dt);
            p.vel.x = THREE.MathUtils.lerp(p.vel.x, dirX * targetSpd, velAlpha);
            p.vel.z = THREE.MathUtils.lerp(p.vel.z, dirZ * targetSpd, velAlpha);
            p.knockback.multiplyScalar(Math.exp(-7.5 * dt));
            p.pos.x += (p.vel.x + p.knockback.x) * dt;
            p.pos.z += (p.vel.z + p.knockback.z) * dt;
            // A keeper carrying the ball may retreat fully across their own goal line.
            const keeperOwnGoalX = p.teamId === 0 ? -PITCH_HALF_L - 1.35 : PITCH_HALF_L + 1.35;
            const canCarryIntoOwnGoal = p.role === 'KEEPER' && ball.owner === p;
            p.pos.x = canCarryIntoOwnGoal
              ? THREE.MathUtils.clamp(p.pos.x, p.teamId === 0 ? keeperOwnGoalX : -PITCH_HALF_L + 0.55, p.teamId === 1 ? keeperOwnGoalX : PITCH_HALF_L - 0.55)
              : THREE.MathUtils.clamp(p.pos.x, -PITCH_HALF_L + 0.55, PITCH_HALF_L - 0.55);
            p.pos.z = canCarryIntoOwnGoal
              ? THREE.MathUtils.clamp(p.pos.z, -GOAL_HALF_W + 0.2, GOAL_HALF_W - 0.2)
              : THREE.MathUtils.clamp(p.pos.z, -PITCH_HALF_W - 2.0, PITCH_HALF_W + 2.0);

            const moveSpd = Math.hypot(p.vel.x, p.vel.z);
            if (sprinting && dustCooldown <= 0 && moveSpd > 7.2) {
              spawnDust(p.pos.x, 0, p.pos.z, 1);
              dustCooldown = 0.14;
            }
            if (p.isControlled && moveSpd > 7.6 && sprinting) {
              emitCommentary('sprint', p.kidName);
            } else if (ball.owner === p && moveSpd > 2.6) {
              emitCommentary('dribble', p.kidName);
            }

            if (Math.hypot(dirX, dirZ) > 0.1) {
              _vA.set(dirX, 0, dirZ).normalize();
              p.facing.lerp(_vA, 1 - Math.exp(-15 * dt)).normalize();
            }

            // Crisp loose-ball trap & fair body-duel steal (passer never steals back their own pass!)
            const isIntendedRecv = p === passRecvTarget && passRecvTimer > 0;
            const blockedByThrowRecv =
              throwRecvTimer > 0 && throwRecvTarget && p.teamId === throwRecvTarget.teamId && p !== throwRecvTarget;
            const passStillFast = Math.hypot(ball.vel.x, ball.vel.z) >= 3.2;
            const blockedByPassRecv =
              passRecvTimer > 0 &&
              passRecvTarget &&
              p.teamId === passRecvTarget.teamId &&
              (p === ball.passer || (p !== passRecvTarget && passStillFast));
            const maxTrapHeight = isIntendedRecv ? 1.65 : 1.45;
            if (
              !blockedByThrowRecv &&
              !blockedByPassRecv &&
              p.aiKickCd <= 0 &&
              p.stealRecovery <= 0 &&
              ball.pos.y <= maxTrapHeight &&
              !(ball.lockTimer > 0 && ball.lastOwner === p)
            ) {
              const bd = Math.hypot(p.pos.x - ball.pos.x, p.pos.z - ball.pos.z);
              const facingBallDot = bd > 0.001
                ? p.facing.x * ((ball.pos.x - p.pos.x) / bd) + p.facing.z * ((ball.pos.z - p.pos.z) / bd)
                : 1;
              const trapDist = getBallTrapRadius(isIntendedRecv, passStillFast);
              // Fast passes are intercepted only by the committed receiver or a player
              // who has actually turned toward and can read the incoming ball.
              if (!ball.owner && canTrapBall(bd, trapDist, passStillFast, facingBallDot, isIntendedRecv)) {
                possessionChallengeProgress.clear();
                ball.owner = p;
                throwRecvTarget = null;
                throwRecvTimer = 0;
                ball.lastOwner = p;
                ball.passer = null;
                ball.lastTeamTouch = p.teamId;
                ball.lockTimer = 0.34;
                if (p.role === 'KEEPER') {
                  p.gkCatchTimer = 0.62;
                  p.gkSaveContactFired = false;
                  // Secure the catch before the keeper looks for a distribution pass.
                  p.aiKickCd = Math.max(p.aiKickCd, 0.78);
                  p.gkDiveTimer = 0;
                  p.gkDiveDir = 0;
                  showActionToast('DITANGKAP!', '#74E3B0', 0.85);
                }
                passRecvTarget = null;
                passRecvTimer = 0;
                spawnDust(ball.pos.x, 0, ball.pos.z, 2);
                if (p.role !== 'KEEPER') tarkamAudio.playPass();
                if (p.teamId === 0 && !p.isControlled) {
                  assignControlled(p);
                  switchGraceTimer = 0.25;
                }
              } else if (
                ball.owner &&
                ball.owner.teamId !== p.teamId &&
                restartContactGraceTimer <= 0
              ) {
                tryWinBallByContact(p, ball.owner, dt);
              }
            }
          } else {
            p.vel.multiplyScalar(Math.exp(-9 * dt));
          }

          // Teammates close the distance into a compact celebration huddle around the scorer.
          if (curPhase === 'GOAL' && lastGoalTeam !== -1 && p.teamId === lastGoalTeam) {
            const anchor = lastGoalScorer?.teamId === lastGoalTeam
              ? lastGoalScorer
              : players.find((member) => member.teamId === lastGoalTeam && member.role === 'STRIKER') ?? players.find((member) => member.teamId === lastGoalTeam);
            if (anchor && anchor !== p) {
              const slot = p.id * 2.399963229728653;
              const targetX = anchor.pos.x + Math.cos(slot) * 1.65;
              const targetZ = anchor.pos.z + Math.sin(slot) * 1.65;
              const gatherAlpha = 1 - Math.exp(-1.7 * dt);
              p.pos.x = THREE.MathUtils.lerp(p.pos.x, targetX, gatherAlpha);
              p.pos.z = THREE.MathUtils.lerp(p.pos.z, targetZ, gatherAlpha);
              p.facing.set(anchor.pos.x - p.pos.x, 0, anchor.pos.z - p.pos.z).normalize();
            }
          }
          // Update visual transforms & real skeletal AnimationMixer clips (smooth football feel!)
          p.rootObj.position.copy(p.pos);
          p.rootObj.rotation.y = Math.atan2(p.facing.x, p.facing.z);
          const nearSurfaceDetail = p.pos.distanceToSquared(camera.position) < 34 * 34;
          const surfaceDetailLevel = nearSurfaceDetail ? 1 : 0;
          if (p.visualDetailLevel !== surfaceDetailLevel) {
            p.visualDetailLevel = surfaceDetailLevel;
            p.visual?.setSurfaceDetail(nearSurfaceDetail);
            p.rigged?.setSurfaceDetail(nearSurfaceDetail);
          }

          if (p.rigged) {
            const rig = p.rigged;
            rig.oneShotTimer = Math.max(0, rig.oneShotTimer - dt);
            p.stealLeanTimer = Math.max(0, p.stealLeanTimer - dt);
            p.headJumpTimer = Math.max(0, p.headJumpTimer - dt);
            let targetY = p.restY;
            let targetRotX = 0;
            let targetRotY = 0;
            let targetRotZ = 0;

            if (p.headJumpTimer > 0) {
              // Athletic aerial header jump arc!
              const jt = 1 - p.headJumpTimer / 0.42;
              const arc = Math.sin(jt * Math.PI);
              targetY = p.restY + arc * 0.68;
              targetRotX = (jt < 0.45 ? -0.22 : 0.32) * arc;
              playRiggedAnim(rig, 'idle', 1.0, 0.08);
            } else if (p.gkCatchTimer > 0) {
              // Cushion the ball into the chest: bend slightly, bring both hands
              // inward, then settle back to a balanced keeper stance.
              const catchT = THREE.MathUtils.clamp(1 - p.gkCatchTimer / 0.62, 0, 1);
              const gather = Math.sin(catchT * Math.PI);
              targetRotX = -0.12 - gather * 0.12;
              targetY = p.restY - gather * 0.04;
              playRiggedAnim(rig, 'idle', 0.92, 0.1);
            } else if (p.gkRecoveryTimer > 0) {
              const recovery = THREE.MathUtils.clamp(p.gkRecoveryTimer / 0.48, 0, 1);
              targetRotZ = getKeeperDiveBodyRoll(0, recovery, p.gkDiveDir);
              targetRotX = 0.16 * recovery;
              targetY = p.restY - 0.08 * recovery;
              playRiggedAnim(rig, 'idle', 0.72 + (1 - recovery) * 0.18, 0.12);
            } else if (p.gkDiveTimer > 0) {
              // Ease through a readable push-off, full extension
              // instead of holding one rigid sideways pose for the whole save.
              const diveT = THREE.MathUtils.clamp(1 - p.gkDiveTimer / 0.42, 0, 1);
              const extension = Math.sin(diveT * Math.PI);
              const highReach = p.gkDiveHeight;
              targetRotZ = getKeeperDiveBodyRoll(diveT, 0, p.gkDiveDir);
              targetRotX = -0.08 - extension * (0.28 - highReach * 0.18);
              // Keep the keeper's torso low through the dive; arm reach supplies the save height, not a floating root.
              targetY = p.restY + getGroundedKeeperDiveOffset(extension, highReach);
              playRiggedAnim(rig, 'save', 1.0, 0.08);
            } else if (p.slideTimer > 0) {
              // Low athletic bent-knee slide tackle — smoothly eased, NO stiff plank or somersault!
              targetRotX = -0.44;
              targetY = p.restY - 0.14;
              playRiggedAnim(rig, 'run', 0.26, 0.08);
            } else if (p.stunTimer > 0) {
              targetRotX = 0;
            } else if (curPhase === 'GOAL' && lastGoalTeam !== -1) {
              if (p.teamId === lastGoalTeam) {
                const celebration = getCharacterCelebrationStyle(p.kidName);
                const celebrationPhase = breezeTime * (5.2 + celebration.speed) + p.id * 0.73;
                targetY = p.restY + Math.abs(Math.sin(celebrationPhase)) * celebration.bounce;
                targetRotY = Math.sin(celebrationPhase * 0.5) * celebration.spin;
                targetRotZ = Math.sin(celebrationPhase) * celebration.lean;
                playRiggedAnim(rig, celebration.animation, celebration.speed, 0.14);
              } else {
                playRiggedAnim(rig, 'idle', 1.0, 0.18);
              }
            } else if (curPhase === 'OUT_EVENT' && outEvent?.kind === 'THROW_IN' && outEvent.taker === p) {
              targetRotX = 0;
            } else if (p.skillId) {
              const t = Math.min(1, p.skillTime / Math.max(0.1, p.skillDuration));
              const wave = Math.sin(t * Math.PI);
              if (p.skillId === 'bicycle_kick') {
                targetY = p.restY + wave * 0.62;
                targetRotX = -wave * 0.68;
              } else if (p.skillId === 'roulette') {
                targetRotY = t * Math.PI * 2;
              }
            } else {
              if (p.stealLeanTimer > 0) {
                // Subtle natural forward lean while cushioning a clean standing steal
                targetRotX = 0.14 * Math.sin((p.stealLeanTimer / 0.22) * Math.PI);
              }
              if (rig.oneShotTimer <= 0) {
                const spd = Math.hypot(p.vel.x, p.vel.z);
                if (spd < 0.35) {
                  playRiggedAnim(rig, 'idle', 1.0, 0.16);
                } else if (spd < 4.5) {
                  playRiggedAnim(rig, 'walk', Math.max(0.85, spd * 0.32), 0.14);
                } else {
                  playRiggedAnim(rig, 'run', THREE.MathUtils.clamp(spd * 0.145, 0.9, 1.65), 0.12);
                }
              }
            }
            // A keeper's feet may travel laterally while the torso tracks the ball.
            // Align the rig with its movement vector to avoid a forward-walk cycle sliding sideways.
            // Keeper tracking is expressed by root facing, not a sideways torso twist.
            // All roles now share the same walk/run clip and body orientation.
            const poseAlpha = 1 - Math.exp(-16 * dt);
            rig.modelWrap.rotation.x = p.skillId === 'roulette' ? 0 : THREE.MathUtils.lerp(rig.modelWrap.rotation.x, targetRotX, poseAlpha);
            rig.modelWrap.rotation.y = p.skillId === 'roulette' || curPhase === 'GOAL' ? THREE.MathUtils.lerp(rig.modelWrap.rotation.y, targetRotY, poseAlpha) : THREE.MathUtils.lerp(rig.modelWrap.rotation.y, 0, poseAlpha);
            rig.modelWrap.rotation.z = THREE.MathUtils.lerp(rig.modelWrap.rotation.z, targetRotZ, poseAlpha);
            rig.modelWrap.position.y = THREE.MathUtils.lerp(rig.modelWrap.position.y, targetY, poseAlpha);
            rig.mixer.update(dt);
          } else if (p.visual && p.stunTimer <= 0 && p.slideTimer <= 0) {
            if (curPhase === 'GOAL' && lastGoalTeam !== -1 && p.teamId === lastGoalTeam) {
              const celebration = getCharacterCelebrationStyle(p.kidName);
              const celebrationPhase = breezeTime * (5.2 + celebration.speed) + p.id * 0.73;
              p.visual.bodyTilt.position.y = Math.abs(Math.sin(celebrationPhase)) * celebration.bounce;
              p.visual.bodyTilt.rotation.y = Math.sin(celebrationPhase * 0.5) * celebration.spin;
              p.visual.bodyTilt.rotation.z = Math.sin(celebrationPhase) * celebration.lean;
              const armPump = celebration.animation === 'wave' ? 0.5 : celebration.animation === 'run' ? 0.34 : 0.22;
              p.visual.armL.rotation.x = -0.78 - Math.sin(celebrationPhase) * armPump;
              p.visual.armR.rotation.x = -0.78 + Math.sin(celebrationPhase * 0.82) * (armPump + 0.12);
              p.visual.armL.rotation.z = -0.22 - celebration.lean * 0.4;
              p.visual.armR.rotation.z = 0.22 + celebration.lean * 0.4;
              p.visual.legL.rotation.x = Math.sin(celebrationPhase * 1.4) * (0.3 + celebration.bounce * 0.35);
              p.visual.legR.rotation.x = -Math.sin(celebrationPhase * 1.4) * (0.3 + celebration.bounce * 0.35);
            } else if (p.gkCatchTimer > 0) {
              // Hands meet in front of the chest and softly draw the ball inward.
              const catchT = THREE.MathUtils.clamp(1 - p.gkCatchTimer / 0.62, 0, 1);
              const gather = Math.sin(catchT * Math.PI);
              p.visual.bodyTilt.rotation.x = -0.1 - gather * 0.16;
              p.visual.bodyTilt.position.y = -gather * 0.035;
              p.visual.armL.rotation.x = -0.52 - gather * 0.28;
              p.visual.armR.rotation.x = -0.52 - gather * 0.28;
              p.visual.armL.rotation.z = 0.42 + gather * 0.3;
              p.visual.armR.rotation.z = -0.42 - gather * 0.3;
              p.visual.legL.rotation.x = -gather * 0.12;
              p.visual.legR.rotation.x = -gather * 0.12;
            } else if (p.gkRecoveryTimer > 0) {
              const recovery = THREE.MathUtils.clamp(p.gkRecoveryTimer / 0.48, 0, 1);
              p.visual.bodyTilt.rotation.z = getKeeperDiveBodyRoll(0, recovery, p.gkDiveDir);
              p.visual.bodyTilt.rotation.x = 0.16 * recovery;
              p.visual.bodyTilt.position.y = -0.08 * recovery;
              p.visual.armL.rotation.z = -0.18 * recovery;
              p.visual.armR.rotation.z = -0.18 * recovery;
              p.visual.legL.rotation.x = 0.28 * recovery;
              p.visual.legR.rotation.x = -0.22 * recovery;
            } else if (p.gkDiveTimer > 0) {
              // A keeper reaches with both arms, extends the leading leg, then
              // folds into the landing. The pose is time-based, not a static tilt.
              const diveT = THREE.MathUtils.clamp(1 - p.gkDiveTimer / 0.42, 0, 1);
              const extension = Math.sin(diveT * Math.PI);
              const highReach = p.gkDiveHeight;
              const reach = 0.35 + extension * (0.75 + highReach * 0.42);
              p.visual.bodyTilt.rotation.z = getKeeperDiveBodyRoll(diveT, 0, p.gkDiveDir);
              p.visual.bodyTilt.rotation.x = -0.12 - extension * (0.28 - highReach * 0.12);
              // Lower the body into the dive instead of lifting the whole keeper off the pitch.
              p.visual.bodyTilt.position.y = getGroundedKeeperDiveOffset(extension, highReach, 0.035, 0.015);
              p.visual.armL.rotation.z = -reach;
              p.visual.armR.rotation.z = -reach * (0.72 + highReach * 0.12);
              p.visual.armL.rotation.x = -0.28 - extension * (0.34 + highReach * 0.18);
              p.visual.armR.rotation.x = -0.2 - extension * (0.28 + highReach * 0.16);
              p.visual.legL.rotation.x = extension * (0.48 - highReach * 0.12);
              p.visual.legR.rotation.x = -extension * (0.34 - highReach * 0.08);
            } else if (p.skillId) {
              const t = Math.min(1, p.skillTime / Math.max(0.1, p.skillDuration));
              const wave = Math.sin(t * Math.PI);
              if (p.skillId === 'roulette') {
                p.visual.bodyTilt.rotation.y = t * Math.PI * 2;
                p.visual.bodyTilt.rotation.x = 0.16;
                p.visual.armL.rotation.z = 0.55 * wave;
                p.visual.armR.rotation.z = -0.55 * wave;
                p.visual.legL.rotation.x = Math.sin(t * Math.PI * 3) * 0.65;
                p.visual.legR.rotation.x = -Math.sin(t * Math.PI * 3) * 0.65;
              } else if (p.skillId === 'bicycle_kick') {
                p.visual.bodyTilt.position.y = wave * 0.72;
                p.visual.bodyTilt.rotation.x = -wave * 2.15;
                p.visual.legR.rotation.x = -wave * 1.1;
                p.visual.legL.rotation.x = wave * 0.65;
              } else if (p.skillId === 'rainbow_flick') {
                p.visual.bodyTilt.position.y = wave * 0.24;
                p.visual.bodyTilt.rotation.x = 0.28 * wave;
                p.visual.legL.rotation.x = -wave * 0.9;
                p.visual.legR.rotation.x = wave * 0.8;
              } else if (p.skillId === 'body_feint') {
                p.visual.bodyTilt.rotation.z = Math.sin(t * Math.PI * 2) * 0.42;
                p.visual.headGroup.rotation.y = -Math.sin(t * Math.PI * 2) * 0.28;
              } else if (p.skillId === 'step_over' || p.skillId === 'elastico') {
                const f = Math.sin(t * Math.PI * 4);
                p.visual.legR.rotation.x = f * 0.75;
                p.visual.legR.rotation.z = Math.cos(t * Math.PI * 4) * 0.28;
                p.visual.bodyTilt.rotation.z = f * 0.14;
              } else if (p.skillId === 'heel_flick') {
                p.visual.bodyTilt.rotation.x = 0.34 * wave;
                p.visual.legR.rotation.x = wave * 0.95;
              } else if (p.skillId === 'nutmeg') {
                p.visual.bodyTilt.rotation.x = 0.24 * wave;
                p.visual.legL.rotation.x = -wave * 0.65;
                p.visual.legR.rotation.x = wave * 0.85;
              } else if (p.skillId === 'power_shot' || p.skillId === 'keeper_distribution') {
                p.visual.bodyTilt.rotation.x = t < 0.42 ? -0.36 * (t / 0.42) : 0.42 * wave;
                p.visual.legR.rotation.x = t < 0.42 ? 0.95 : -1.15 * wave;
              }
            } else {
              p.visual.bodyTilt.rotation.y *= 0.8;
              p.visual.bodyTilt.rotation.z *= 0.8;
              p.visual.bodyTilt.position.y *= 0.8;
              p.visual.legR.rotation.z *= 0.8;
              p.visual.armL.rotation.z *= 0.8;
              p.visual.armR.rotation.z *= 0.8;
              p.visual.headGroup.rotation.y *= 0.82;

              const spd = Math.hypot(p.vel.x, p.vel.z);
              if (spd > 0.35) {
                p.animPhase += dt * spd * 1.95;
                const swing = Math.sin(p.animPhase) * Math.min(0.95, spd * 0.108);
                p.visual.legL.rotation.x = swing;
                p.visual.legR.rotation.x = -swing;
                p.visual.armL.rotation.x = -swing * 0.82;
                p.visual.armR.rotation.x = swing * 0.82;
                p.visual.bodyTilt.rotation.x = Math.min(0.24, spd * 0.024);
                p.visual.bodyTilt.position.y = Math.abs(Math.sin(p.animPhase)) * Math.min(0.085, spd * 0.008);
              } else {
                const breath = Math.sin(breezeTime * 2.2 + p.id) * 0.025;
                p.visual.legL.rotation.x *= 0.84;
                p.visual.legR.rotation.x *= 0.84;
                p.visual.armL.rotation.x *= 0.84;
                p.visual.armR.rotation.x *= 0.84;
                p.visual.bodyTilt.rotation.x = breath * 0.6;
                p.visual.bodyTilt.position.y = Math.max(0, breath * 0.5);
              }
            }
          }
          if (p.visual) {
            const distanceSq = p.pos.distanceToSquared(camera.position);
            const detailMotionVisible = distanceSq < 32 * 32;
            // The loose hem is a near-camera accent, not continuously animated
            // extra geometry at broadcast distance.
            p.visual.clothMotionGroup.visible = detailMotionVisible;
            if (detailMotionVisible) {
              const speed = Math.hypot(p.vel.x, p.vel.z);
              const motion = THREE.MathUtils.clamp(speed / 8, 0, 1);
              const flutter = Math.sin(p.animPhase * 1.35 + p.id * 0.41);
              p.visual.hairGroup.rotation.x = THREE.MathUtils.lerp(p.visual.hairGroup.rotation.x, -motion * 0.12 + flutter * motion * 0.055, 1 - Math.exp(-9 * dt));
              p.visual.hairGroup.rotation.z = THREE.MathUtils.lerp(p.visual.hairGroup.rotation.z, flutter * motion * 0.075, 1 - Math.exp(-8 * dt));
              p.visual.clothMotionGroup.rotation.x = THREE.MathUtils.lerp(p.visual.clothMotionGroup.rotation.x, motion * (0.07 + flutter * 0.055), 1 - Math.exp(-7 * dt));
              p.visual.clothMotionGroup.rotation.z = THREE.MathUtils.lerp(p.visual.clothMotionGroup.rotation.z, Math.sin(p.animPhase * 0.72 + p.id) * motion * 0.045, 1 - Math.exp(-6 * dt));
              p.visual.clothMotionGroup.position.y = 0.68 + Math.abs(flutter) * motion * 0.012;
            } else {
              const settle = 1 - Math.exp(-8 * dt);
              p.visual.hairGroup.rotation.x = THREE.MathUtils.lerp(p.visual.hairGroup.rotation.x, 0, settle);
              p.visual.hairGroup.rotation.z = THREE.MathUtils.lerp(p.visual.hairGroup.rotation.z, 0, settle);
              p.visual.clothMotionGroup.rotation.x = THREE.MathUtils.lerp(p.visual.clothMotionGroup.rotation.x, 0, settle);
              p.visual.clothMotionGroup.rotation.z = THREE.MathUtils.lerp(p.visual.clothMotionGroup.rotation.z, 0, settle);
              p.visual.clothMotionGroup.position.y = THREE.MathUtils.lerp(p.visual.clothMotionGroup.position.y, 0.68, settle);
            }
          }
          updateLabelSprite(p);
        }

        // Soft zero-GC player-to-player collision separation so characters never stack
        if (curPhase === 'PLAYING') {
          const minSep = 0.88;
          const minSepSq = minSep * minSep;
          for (let i = 0; i < players.length; i++) {
            const a = players[i];
            for (let j = i + 1; j < players.length; j++) {
              const b = players[j];
              const dx = b.pos.x - a.pos.x;
              const dz = b.pos.z - a.pos.z;
              const dSq = dx * dx + dz * dz;
              if (dSq < minSepSq) {
                const d = Math.sqrt(dSq);
                const push = (minSep - d) * 0.5;
                // Exact overlap has no usable separation vector. Use a stable pair-based
                // fallback so the players are pushed apart instead of remaining stacked.
                const invD = d > 0.01 ? 1 / d : 0;
                const nx = d > 0.01 ? dx * invD : ((i + j) % 2 === 0 ? 1 : -1);
                const nz = d > 0.01 ? dz * invD : 0;
                a.pos.x = THREE.MathUtils.clamp(a.pos.x - nx * push, -PITCH_HALF_L + 0.55, PITCH_HALF_L - 0.55);
                a.pos.z = THREE.MathUtils.clamp(a.pos.z - nz * push, -PITCH_HALF_W - 2.0, PITCH_HALF_W + 2.0);
                b.pos.x = THREE.MathUtils.clamp(b.pos.x + nx * push, -PITCH_HALF_L + 0.55, PITCH_HALF_L - 0.55);
                b.pos.z = THREE.MathUtils.clamp(b.pos.z + nz * push, -PITCH_HALF_W - 2.0, PITCH_HALF_W + 2.0);
                a.rootObj.position.set(a.pos.x, a.pos.y, a.pos.z);
                b.rootObj.position.set(b.pos.x, b.pos.y, b.pos.z);
              }
            }
          }
        }

        // Update ball physics & real Tarkam rules (GOAL / OUT / CORNER / GOAL KICK)
        if (ball.lockTimer > 0) ball.lockTimer = Math.max(0, ball.lockTimer - dt);

        if (ball.owner) {
          // Natural stride-synced foot dribble slightly ahead of running player
          const ownerSpd = Math.hypot(ball.owner.vel.x, ball.owner.vel.z);
          const strideBounce = ownerSpd > 0.8 ? Math.sin(breezeTime * 11.5) * Math.min(0.14, ownerSpd * 0.015) : 0;
          const leadDist = 0.66 + Math.min(0.24, ownerSpd * 0.025);
          const anchorX = ball.owner.pos.x + ball.owner.facing.x * leadDist - ball.owner.facing.z * strideBounce;
          const anchorZ = ball.owner.pos.z + ball.owner.facing.z * leadDist + ball.owner.facing.x * strideBounce;
          const ballAlpha = 1 - Math.exp(-20 * dt);
          ball.pos.x = THREE.MathUtils.lerp(ball.pos.x, anchorX, ballAlpha);
          ball.pos.z = THREE.MathUtils.lerp(ball.pos.z, anchorZ, ballAlpha);
          ball.pos.y = THREE.MathUtils.lerp(ball.pos.y, BALL_RADIUS, 1 - Math.exp(-16 * dt));
          ball.vel.copy(ball.owner.vel);
          // A player may carry the ball beyond the touchline. The restart is
          // awarded only once the entire ball has crossed the line.
          if (
            curPhase === 'PLAYING' &&
            outGraceTimer <= 0 &&
            Math.abs(ball.pos.z) > PITCH_HALF_W + BALL_RADIUS
          ) {
            const lastTouchTeam = ball.owner.teamId;
            const sideZ = Math.sign(ball.pos.z) * PITCH_HALF_W;
            triggerOutRestart(
              'THROW_IN',
              'LEMPARAN KE DALAM',
              `Throw-in untuk ${TEAM_PRESETS[flagsRef.current.teamPreset].names[lastTouchTeam === 0 ? 1 : 0]}`,
              THREE.MathUtils.clamp(ball.pos.x, -PITCH_HALF_L + 3.0, PITCH_HALF_L - 3.0),
              sideZ,
              lastTouchTeam === 0 ? 1 : 0
            );
          }
          ballMesh.rotation.x += ball.vel.z * dt * 4.1;
          ballMesh.rotation.z -= ball.vel.x * dt * 4.1;
        } else if (curPhase === 'PLAYING' || curPhase === 'GOAL') {
          // Aerodynamic ball physics (Magnus curve + knuckleball turbulence + quadratic air drag + dip!)
          const curSpd = ball.vel.length();
          if (ball.knuckleTimer > 0 && curSpd > 10.0) {
            ball.knuckleTimer = Math.max(0, ball.knuckleTimer - dt);
            // Subtle knuckleball mid-flight lateral wobble
            const wobble = Math.sin(breezeTime * 22.0) * 5.2 * dt;
            ball.vel.z += wobble;
            ball.vel.y -= 1.8 * dt;
          }
          if (curSpd > 0.25 && ball.spin.lengthSq() > 0.04) {
            // Magnus force: kM * (spin x vel) bends curved shots & dips long shots under the bar!
            _vC.crossVectors(ball.spin, ball.vel).multiplyScalar(0.068 * dt);
            ball.vel.add(_vC);
            // Gentle spin decay in air
            ball.spin.multiplyScalar(Math.exp(-0.72 * dt));
          }
          // Quadratic aerodynamic drag
          if (curSpd > 0.1) {
            const dragFactor = Math.max(0.5, 1 - 0.02 * curSpd * dt);
            ball.vel.x *= dragFactor;
            ball.vel.z *= dragFactor;
          }

          ball.vel.y -= BALL_GRAVITY * dt;
          ball.pos.addScaledVector(ball.vel, dt);

          // Spawn glowing shot trail behind rockets & curved balls
          const flightSpd = ball.vel.length();
          if (curPhase === 'PLAYING' && trailCooldown <= 0 && (flightSpd > 14.2 || ball.spin.length() > 5.0)) {
            const isCurved = Math.abs(ball.spin.y) > 3.2;
            spawnTrailDot(ball.pos.x, ball.pos.y, ball.pos.z, isCurved ? 0xf2c14e : 0xffffff);
            trailCooldown = 0.022;
          }

          if (ball.pos.y < BALL_RADIUS) {
            ball.pos.y = BALL_RADIUS;
            // Village pitches are rarely perfectly level. A deterministic, low-amplitude
            // surface profile makes rebounds and roll-outs vary by location without random frame jitter.
            const surfaceWave = (
              Math.sin(ball.pos.x * 0.73 + ball.pos.z * 0.31) *
              Math.cos(ball.pos.z * 0.61 - ball.pos.x * 0.17) + 1
            ) * 0.5;
            const localBounce = 0.49 + surfaceWave * 0.14;
            if (Math.abs(ball.vel.y) > 0.85) {
              ball.vel.y = -ball.vel.y * localBounce;
              // Topspin kicks forward; uneven ground adds a subtle, location-dependent side deflection.
              ball.vel.x += ball.spin.z * 0.06 + Math.sin(ball.pos.z * 1.7 + ball.pos.x * 0.4) * 0.12;
              ball.vel.z -= ball.spin.x * 0.06 + Math.cos(ball.pos.x * 1.3 - ball.pos.z * 0.6) * 0.12;
              ball.spin.multiplyScalar(0.72);
              spawnDust(ball.pos.x, 0, ball.pos.z, 1);
            } else {
              ball.vel.y = 0;
              ball.spin.multiplyScalar(Math.exp(-2.8 * dt));
            }
            // Mean drag stays close to the calibrated pass model; rough patches vary it slightly.
            const groundDrag = getSurfaceGroundDrag(ball.pos.x, ball.pos.z);
            const friction = Math.max(0, 1 - groundDrag * dt);
            ball.vel.x *= friction;
            ball.vel.z *= friction;
          }

          const bSpd = ball.vel.length();
          if (bSpd > MAX_BALL_SPEED) ball.vel.multiplyScalar(MAX_BALL_SPEED / bSpd);

          // Bamboo goalpost & crossbar deflection bounce (+ hollow bamboo KLOK SFX & hitstop!)
          if (curPhase === 'PLAYING' && !ball.goalGuard && Math.abs(ball.pos.x) >= PITCH_HALF_L - 0.25 && Math.abs(ball.pos.x) <= PITCH_HALF_L + 0.35) {
            const nearPost = Math.abs(Math.abs(ball.pos.z) - GOAL_HALF_W) < 0.34 && ball.pos.y <= GOAL_HEIGHT + 0.14;
            const nearCrossbar = Math.abs(ball.pos.y - GOAL_HEIGHT) < 0.24 && Math.abs(ball.pos.z) <= GOAL_HALF_W + 0.1;
            if (nearPost || nearCrossbar) {
              ball.pos.x = Math.sign(ball.pos.x) * (PITCH_HALF_L - 0.28);
              ball.vel.x = -Math.sign(ball.pos.x) * Math.max(5.2, Math.abs(ball.vel.x) * 0.72);
              ball.spin.multiplyScalar(-0.4);
              if (nearCrossbar) {
                ball.vel.y = -Math.abs(ball.vel.y) * 0.58;
              } else {
                ball.vel.z *= 0.8;
              }
              trauma = Math.min(1, trauma + 0.34);
              fovKick = Math.max(fovKick, 2.0);
              tarkamAudio.playPostHit();
              showActionToast(nearCrossbar ? 'MISTAR!' : 'TIANG!', '#F2C14E', 0.9);
              emitCommentary('post');
            }
          }

          const inGoalMouthZ = Math.abs(ball.pos.z) < GOAL_HALF_W - 0.16 && ball.pos.y < GOAL_HEIGHT;
          if (curPhase === 'PLAYING' && !ball.goalGuard && inGoalMouthZ) {
            if (ball.pos.x < -PITCH_HALF_L - 0.18) {
              ball.goalGuard = true;
              lastGoalTeam = 1;
              const ownGoalPlayer = ball.lastOwner?.teamId === 0 ? ball.lastOwner : null;
              lastGoalScorer = ball.lastOwner?.teamId === 1 ? ball.lastOwner : null;
              goalShake0 = 1.0;
              curScore = [curScore[0], curScore[1] + 1];
              setScore([curScore[0], curScore[1]]);
              const scorer = ownGoalPlayer ? ownGoalPlayer.kidName + ' #' + ownGoalPlayer.number + ' (Gol Bunuh Diri)' : lastGoalScorer ? lastGoalScorer.kidName + ' #' + lastGoalScorer.number : 'Tim Salak';
              matchStats.lastScorer = scorer;
              actionToastTimer = 0;
              if (actionToastRef.current) actionToastRef.current.style.opacity = '0';
              clearPendingActions();
              spawnGoalConfetti(-PITCH_HALF_L, 1.35, ball.pos.z);
              curPhase = 'GOAL';
              startReplay('GOAL');
              stateTimer = 2.6;
              setPhase('GOAL');
              setBannerText(`GOL! ${TEAM_PRESETS[flagsRef.current.teamPreset].names[1]}`);
              setBannerSub(ownGoalPlayer ? 'GOL BUNUH DIRI · ' + ownGoalPlayer.kidName : 'Dicetak oleh ' + scorer);
              trauma = 0.85;
              fovKick = 5.2;
              tarkamAudio.playGoalCheer();
              emitCommentary('goal', lastGoalScorer?.kidName ?? scorer);
            } else if (ball.pos.x > PITCH_HALF_L + 0.18) {
              ball.goalGuard = true;
              lastGoalTeam = 0;
              const ownGoalPlayer = ball.lastOwner?.teamId === 1 ? ball.lastOwner : null;
              lastGoalScorer = ball.lastOwner?.teamId === 0 ? ball.lastOwner : null;
              goalShake1 = 1.0;
              curScore = [curScore[0] + 1, curScore[1]];
              setScore([curScore[0], curScore[1]]);
              const scorer = ownGoalPlayer ? ownGoalPlayer.kidName + ' #' + ownGoalPlayer.number + ' (Gol Bunuh Diri)' : lastGoalScorer ? lastGoalScorer.kidName + ' #' + lastGoalScorer.number : 'Tim Manggis';
              matchStats.lastScorer = scorer;
              actionToastTimer = 0;
              if (actionToastRef.current) actionToastRef.current.style.opacity = '0';
              clearPendingActions();
              spawnGoalConfetti(PITCH_HALF_L, 1.35, ball.pos.z);
              curPhase = 'GOAL';
              startReplay('GOAL');
              stateTimer = 2.6;
              setPhase('GOAL');
              setBannerText(`GOL! ${TEAM_PRESETS[flagsRef.current.teamPreset].names[0]}`);
              setBannerSub(ownGoalPlayer ? 'GOL BUNUH DIRI · ' + ownGoalPlayer.kidName : 'Dicetak oleh ' + scorer);
              trauma = 0.85;
              fovKick = 5.2;
              tarkamAudio.playGoalCheer();
              emitCommentary('goal', lastGoalScorer?.kidName ?? scorer);
            }
          }

          // Proper goal-net containment (back net, side nets, top net)
          if (ball.goalGuard && Math.abs(ball.pos.x) > PITCH_HALF_L) {
            if (Math.abs(ball.pos.x) > PITCH_HALF_L + 1.4) {
              ball.pos.x = Math.sign(ball.pos.x) * (PITCH_HALF_L + 1.4);
              ball.vel.x = -ball.vel.x * 0.22;
              ball.vel.z *= 0.6;
            }
            if (Math.abs(ball.pos.z) > GOAL_HALF_W - BALL_RADIUS) {
              ball.pos.z = Math.sign(ball.pos.z) * (GOAL_HALF_W - BALL_RADIUS);
              ball.vel.z = -ball.vel.z * 0.35;
            }
            if (ball.pos.y > GOAL_HEIGHT - BALL_RADIUS) {
              ball.pos.y = GOAL_HEIGHT - BALL_RADIUS;
              ball.vel.y = -Math.abs(ball.vel.y) * 0.35;
            }
          }

          // Aturan OUT: Lemparan ke dalam asli (overhead throw-in), Tendangan Gawang & Sudut
          if (curPhase === 'PLAYING' && outGraceTimer <= 0 && Math.abs(ball.pos.z) > PITCH_HALF_W + BALL_RADIUS) {
            const nextTeam: 0 | 1 = ball.lastTeamTouch === 0 ? 1 : 0;
            const sideZ = Math.sign(ball.pos.z) * PITCH_HALF_W;
            triggerOutRestart(
              'THROW_IN',
              'LEMPARAN KE DALAM',
              `Throw-in untuk ${TEAM_PRESETS[flagsRef.current.teamPreset].names[nextTeam]}`,
              THREE.MathUtils.clamp(ball.pos.x, -PITCH_HALF_L + 3.0, PITCH_HALF_L - 3.0),
              sideZ,
              nextTeam
            );
          } else if (curPhase === 'PLAYING' && outGraceTimer <= 0 && !inGoalMouthZ && Math.abs(ball.pos.x) > PITCH_HALF_L + BALL_RADIUS) {
            const sideLeft = ball.pos.x < 0;
            const defenderTeam: 0 | 1 = sideLeft ? 0 : 1;
            const attackerTeam: 0 | 1 = sideLeft ? 1 : 0;
            if (ball.lastTeamTouch === attackerTeam) {
              triggerOutRestart(
                'GOAL_KICK',
                'TENDANGAN GAWANG',
                `Bola untuk kiper ${TEAM_PRESETS[flagsRef.current.teamPreset].names[defenderTeam]}`,
                sideLeft ? -PITCH_HALF_L + 2.6 : PITCH_HALF_L - 2.6,
                0,
                defenderTeam
              );
            } else {
              triggerOutRestart(
                'CORNER',
                'TENDANGAN SUDUT',
                `Corner untuk ${TEAM_PRESETS[flagsRef.current.teamPreset].names[attackerTeam]}`,
                sideLeft ? -PITCH_HALF_L + 0.8 : PITCH_HALF_L - 0.8,
                Math.sign(ball.pos.z || 1) * (PITCH_HALF_W - 0.8),
                attackerTeam
              );
            }
          } else if (!ball.goalGuard && Math.abs(ball.pos.x) > PITCH_HALF_L + 1.45) {
            ball.pos.x = Math.sign(ball.pos.x) * (PITCH_HALF_L + 1.45);
            ball.vel.x = -ball.vel.x * 0.25;
          }

          ballMesh.rotation.x += ball.vel.z * dt * 2.3;
          ballMesh.rotation.z -= ball.vel.x * dt * 2.3;
        }

        // Update pooled ball shot trail
        for (const td of trailPool) {
          if (!td.active) continue;
          td.age += dt;
          if (td.age >= td.life) {
            td.active = false;
            td.mesh.visible = false;
            continue;
          }
          const t = td.age / td.life;
          td.mesh.scale.setScalar(1 - t * 0.72);
          td.mat.opacity = (1 - t) * 0.44;
        }

        // Update pooled dust puffs
        for (const d of dustPool) {
          if (!d.active) continue;
          d.age += dt;
          if (d.age >= d.life) {
            d.active = false;
            d.mesh.visible = false;
            continue;
          }
          const t = d.age / d.life;
          d.mesh.position.addScaledVector(d.vel, dt);
          d.mesh.scale.setScalar(0.6 + t * 1.15);
          d.mat.opacity = (1 - t) * 0.55;
        }

        // Update SkillRing FX
        for (const fx of skillFxPool) {
          if (!fx.active) continue;
          fx.age += dt;
          const t = Math.min(1, fx.age / fx.duration);
          const eased = 1 - Math.pow(1 - t, 3);
          const sc = 0.5 + eased * (SKILL_RADIUS * 1.18);
          fx.mesh.scale.set(sc, sc, 1);
          fx.mat.opacity = (1 - t) * 0.88;
          if (t >= 1) {
            fx.active = false;
            fx.mesh.visible = false;
          }
        }

        // Update through-pass target ring
        if (throughRingAge < 0.65) {
          throughRingAge += dt;
          const t = Math.min(1, throughRingAge / 0.65);
          throughTargetRing.scale.setScalar(0.8 + t * 0.75);
          throughRingMat.opacity = (1 - t) * 0.85;
          if (t >= 1) throughTargetRing.visible = false;
        }

        // Update live pass-lock ring under intended teammate
        if (curPhase === 'PLAYING' && passLockTarget && !passLockTarget.isControlled && passLockTarget.stunTimer <= 0) {
          passLockRing.visible = true;
          passLockRing.position.set(passLockTarget.pos.x, 0.044, passLockTarget.pos.z);
          const pulse = 0.96 + Math.sin(breezeTime * 8.5) * 0.09;
          passLockRing.scale.setScalar(pulse);
          passLockRingMat.opacity = passRecvTimer > 0 ? 0.88 : 0.62;
        } else {
          passLockRing.visible = false;
        }

        // Update goal net ripple bounce
        if (goalShake0 > 0) {
          goalShake0 = Math.max(0, goalShake0 - dt * 1.4);
          goal0.backNet.position.x = -1.65 - Math.sin(goalShake0 * 24) * goalShake0 * 0.26;
        }
        if (goalShake1 > 0) {
          goalShake1 = Math.max(0, goalShake1 - dt * 1.4);
          goal1.backNet.position.x = -1.65 - Math.sin(goalShake1 * 24) * goalShake1 * 0.26;
        }

        // Update pooled goal confetti burst
        for (const cf of confettiPool) {
          if (!cf.active) continue;
          cf.age += dt;
          if (cf.age >= cf.life) {
            cf.active = false;
            cf.mesh.visible = false;
            continue;
          }
          cf.vel.y -= 9.8 * dt;
          cf.vel.x *= 0.98;
          cf.vel.z *= 0.98;
          cf.mesh.position.addScaledVector(cf.vel, dt);
          cf.mesh.rotation.x += cf.rotVel.x * dt;
          cf.mesh.rotation.y += cf.rotVel.y * dt;
          cf.mesh.rotation.z += cf.rotVel.z * dt;
          if (cf.mesh.position.y < 0.08) {
            cf.mesh.position.y = 0.08;
            cf.vel.y *= -0.25;
            cf.vel.x *= 0.6;
            cf.vel.z *= 0.6;
          }
        }
      } else {
        pressLine.visible = false;
        teamPressLine.visible = false;
        if (!flagsRef.current.paused) {
          for (const p of players) {
            if (p.rigged) {
              playRiggedAnim(p.rigged, 'idle', 1.0, 0.2);
              p.rigged.mixer.update(dt);
            }
          }
        }
      }

      ballMesh.position.copy(ball.pos);
      const hScale = THREE.MathUtils.clamp(1 - (ball.pos.y - BALL_RADIUS) * 0.14, 0.45, 1.0);
      ballShadow.position.set(ball.pos.x, 0.022, ball.pos.z);
      ballShadow.scale.setScalar(hScale);

      // Camera Choreography (Menu Orbit / Goal Zoom / Total Football / Isometric / Pro Dekat)
      if (curPhase === 'MENU') {
        menuOrbitAngle += dt * 0.16;
        const rx = Math.sin(menuOrbitAngle) * 16.5;
        const rz = 32.0 + Math.cos(menuOrbitAngle) * 5.0;
        _camTarget.set(rx, 16.8, rz);
        _camFocus.set(0, 0.9, 0);
        camera.position.lerp(_camTarget, 1 - Math.exp(-3.5 * dt));
        camera.lookAt(_camFocus);
      } else if (curPhase === 'GOAL') {
        const focusP = lastGoalScorer ?? activePlayer;
        const gx = focusP ? focusP.pos.x : ball.pos.x;
        const gz = focusP ? focusP.pos.z : ball.pos.z;
        _camFocus.set(gx, 1.2, gz);
        _camTarget.set(gx + (gx >= 0 ? -5.5 : 5.5), 5.6, gz + 11.2);
        applyCameraOrbit(_camFocus, _camTarget);
        camera.position.lerp(_camTarget, 1 - Math.exp(-4.2 * dt));
        camera.lookAt(_camFocus);
      } else {
        const preset = flagsRef.current.camPreset;
        // Pure ball-focused PlayStation wide broadcast camera — NEVER snaps when active player switches!
        const leadAlpha = 1 - Math.exp(-3.0 * dt);
        const desiredLeadX = THREE.MathUtils.clamp(ball.vel.x * 0.28, -5.5, 5.5);
        const desiredLeadZ = THREE.MathUtils.clamp(ball.vel.z * 0.16, -2.4, 2.4);
        camLeadX = THREE.MathUtils.lerp(camLeadX, desiredLeadX, leadAlpha);
        camLeadZ = THREE.MathUtils.lerp(camLeadZ, desiredLeadZ, leadAlpha);

        const nearBoxBoost = Math.max(0, (Math.abs(ball.pos.x) - 19) / 12);

        let offX = 0;
        let offY = 19.2 - nearBoxBoost * 1.4;
        let offZ = 34.5 - nearBoxBoost * 2.6;

        if (preset === 'broadcast') {
          // Wide PlayStation FIFA/PES sideline broadcast view showing passing lanes & ball destination
          offX = -ball.pos.x * 0.12;
          offY = 19.2 - nearBoxBoost * 1.2;
          offZ = 34.5 - nearBoxBoost * 2.4;
        } else if (preset === 'total') {
          offY = 17.0 - nearBoxBoost * 1.8;
          offZ = 29.0 - nearBoxBoost * 2.4;
        } else if (preset === 'isometric') {
          offY = 24.5;
          offZ = 29.5;
        } else if (preset === 'pro') {
          offX = -5.8;
          offY = 8.4;
          offZ = 15.2;
        }

        const fx = THREE.MathUtils.clamp(ball.pos.x + camLeadX, -19.5, 19.5);
        const fz = THREE.MathUtils.clamp(ball.pos.z + camLeadZ, -10.5, 10.5);
        _camFocus.set(fx, preset === 'pro' ? 0.85 : 0.25, fz);
        _camTarget.set(fx + offX, offY, fz + offZ);
        applyCameraOrbit(_camFocus, _camTarget);

        const camPosAlpha = 1 - Math.exp(-4.4 * dt);
        const camLookAlpha = 1 - Math.exp(-5.0 * dt);
        camSmoothFocus.lerp(_camFocus, camLookAlpha);
        camera.position.lerp(_camTarget, camPosAlpha);

        let sx = 0;
        let sy = 0;
        if (trauma > 0) {
          trauma = Math.max(0, trauma - 1.9 * dt);
          noiseTime += dt * 42;
          const mag = trauma * trauma * 0.65;
          sx = Math.sin(noiseTime * 1.13) * mag;
          sy = Math.cos(noiseTime * 1.71) * mag * 0.65;
        }
        camera.position.x += sx;
        camera.position.y += sy;
        camera.lookAt(camSmoothFocus);
      }

      // Record a short low-allocation match window for goal/foul replays.
      replayCaptureTimer -= dt;
      if (curPhase === 'PLAYING' && !replayPlayback && replayCaptureTimer <= 0) {
        replayCaptureTimer = 0.075;
        replayFrames.push({
          ball: { x: ball.pos.x, y: ball.pos.y, z: ball.pos.z, rx: ballMesh.rotation.x, ry: ballMesh.rotation.y, rz: ballMesh.rotation.z },
          camera: { x: camera.position.x, y: camera.position.y, z: camera.position.z, fx: camSmoothFocus.x, fy: camSmoothFocus.y, fz: camSmoothFocus.z },
          players: players.map((player) => ({ id: player.id, x: player.pos.x, y: player.pos.y, z: player.pos.z, yaw: player.rootObj.rotation.y })),
        });
        if (replayFrames.length > 28) replayFrames.shift();
      }

      // Replay the captured moment in slow motion, including all player roots, ball and camera.
      if (replayPlayback && replayPlayback.frames.length > 1) {
        replayPlayback.elapsed += dt * 0.62;
        const frames = replayPlayback.frames;
        const framePosition = Math.min(frames.length - 1, replayPlayback.elapsed * 18);
        const frameIndex = Math.floor(framePosition);
        const blend = framePosition - frameIndex;
        const from = frames[frameIndex];
        const to = frames[Math.min(frames.length - 1, frameIndex + 1)];
        if (from && to) {
          ballMesh.position.set(THREE.MathUtils.lerp(from.ball.x, to.ball.x, blend), THREE.MathUtils.lerp(from.ball.y, to.ball.y, blend), THREE.MathUtils.lerp(from.ball.z, to.ball.z, blend));
          ballMesh.rotation.set(THREE.MathUtils.lerp(from.ball.rx, to.ball.rx, blend), THREE.MathUtils.lerp(from.ball.ry, to.ball.ry, blend), THREE.MathUtils.lerp(from.ball.rz, to.ball.rz, blend));
          for (const snapshot of from.players) {
            const next = to.players.find((entry) => entry.id === snapshot.id);
            const player = players[snapshot.id];
            if (!player || !next) continue;
            player.rootObj.position.set(THREE.MathUtils.lerp(snapshot.x, next.x, blend), THREE.MathUtils.lerp(snapshot.y, next.y, blend), THREE.MathUtils.lerp(snapshot.z, next.z, blend));
            player.rootObj.rotation.y = THREE.MathUtils.lerp(snapshot.yaw, next.yaw, blend);
          }
          camera.position.set(THREE.MathUtils.lerp(from.camera.x, to.camera.x, blend), THREE.MathUtils.lerp(from.camera.y, to.camera.y, blend), THREE.MathUtils.lerp(from.camera.z, to.camera.z, blend));
          camera.lookAt(THREE.MathUtils.lerp(from.camera.fx, to.camera.fx, blend), THREE.MathUtils.lerp(from.camera.fy, to.camera.fy, blend), THREE.MathUtils.lerp(from.camera.fz, to.camera.fz, blend));
        }
        if (replayPlayback.elapsed >= (frames.length - 1) / 18) replayPlayback = null;
      }

      // Dynamic smooth FOV kick for thunderous shots & goals (throttled updateProjectionMatrix)
      fovKick = THREE.MathUtils.lerp(fovKick, 0, 1 - Math.exp(-5.5 * dt));
      const desiredFov = (flagsRef.current.camPreset === 'broadcast' ? 42 : 44) - fovKick;
      if (Math.abs(camera.fov - desiredFov) > 0.15) {
        camera.fov = desiredFov;
        camera.updateProjectionMatrix();
      }

      camera.updateMatrixWorld(true);
      const cameraWorld = camera.matrixWorld.elements;
      passAimBasisRef.current = {
        rightX: cameraWorld[0],
        rightZ: cameraWorld[2],
        upX: cameraWorld[4],
        upZ: cameraWorld[6],
      };
      renderer.render(scene, camera);

      // Zero-GC drift for sunlit golden dust motes
      dustMotes.position.x = Math.sin(breezeTime * 0.25) * 1.4;
      dustMotes.position.y = Math.cos(breezeTime * 0.35) * 0.28;

      // Direct-ref GPU-only HUD updates (transform scaleX/scaleY, ZERO layout reflow!)
      if (activePlayer) {
        const stPct = Math.round(activePlayer.stamina * 100);
        if (stPct !== lastStaminaPctRef.current && staminaFillRef.current) {
          lastStaminaPctRef.current = stPct;
          staminaFillRef.current.style.transform = `scaleX(${stPct / 100})`;
        }
        const activeSkillId = getCharacterSignatureSkill(activePlayer.kidName, activePlayer.role);
        const activeSkillCd = TARKAM_SKILLS.find((s) => s.id === activeSkillId)?.cooldown ?? SKILL_COOLDOWN;
        const sPct = Math.round(Math.min(1, activePlayer.skillCd / Math.max(0.5, activeSkillCd)) * 100);
        if (sPct !== lastSkillPctRef.current) {
          lastSkillPctRef.current = sPct;
          if (skillCdFillRef.current) skillCdFillRef.current.style.transform = `scaleY(${sPct / 100})`;
          if (defenseSkillCdFillRef.current) defenseSkillCdFillRef.current.style.transform = `scaleY(${sPct / 100})`;
        }
        const tPct = Math.round(Math.min(1, activePlayer.tackleCd / TACKLE_COOLDOWN) * 100);
        if (tPct !== lastTacklePctRef.current && tackleCdFillRef.current) {
          lastTacklePctRef.current = tPct;
          tackleCdFillRef.current.style.transform = `scaleY(${tPct / 100})`;
        }
      }
      if (inputRef.current.charging) {
        setChargeUi(inputRef.current.chargeTime / SHOT_MAX_CHARGE);
      }

      // Throttled 15Hz GPU-composited mini-radar (translate3d — zero layout invalidation!)
      radarAccum += dt;
      if (radarAccum >= 0.066) {
        radarAccum = 0;
        const ctrlId = activePlayer?.id ?? -1;
        const ctrlChanged = ctrlId !== radarLastCtrlRef.current;
        if (ctrlChanged) radarLastCtrlRef.current = ctrlId;
        for (let i = 0; i < 10; i++) {
          const el = radarDotRefs.current[i];
          if (!el) continue;
          const pl = players[i];
          if (!pl) {
            if (el.style.opacity !== '0') el.style.opacity = '0';
            continue;
          }
          if (el.style.opacity !== '1') el.style.opacity = '1';
          const rx = ((pl.pos.x + PITCH_HALF_L) / (PITCH_HALF_L * 2)) * 132 - 5;
          const rz = ((pl.pos.z + PITCH_HALF_W) / (PITCH_HALF_W * 2)) * 78 - 5;
          el.style.transform = `translate3d(${rx.toFixed(1)}px, ${rz.toFixed(1)}px, 0)`;
          if (ctrlChanged) {
            if (pl.isControlled) {
              el.style.backgroundColor = '#F2C14E';
              el.style.border = '1px solid #FFFFFF';
              el.style.zIndex = '3';
            } else {
              el.style.backgroundColor = pl.teamId === 0 ? '#E0533C' : '#55C78E';
              el.style.border = 'none';
              el.style.zIndex = '2';
            }
          }
        }
        if (radarBallRef.current) {
          const bx = ((ball.pos.x + PITCH_HALF_L) / (PITCH_HALF_L * 2)) * 132 - 3;
          const bz = ((ball.pos.z + PITCH_HALF_W) / (PITCH_HALF_W * 2)) * 78 - 3;
          radarBallRef.current.style.transform = `translate3d(${bx.toFixed(1)}px, ${bz.toFixed(1)}px, 0)`;
        }
      }

      // Direct-ref possession toggle (zero React unmount/remount hitch on ball steals!)
      const hasTeamBall = ball.owner?.teamId === 0 || (curPhase === 'OUT_EVENT' && outEvent?.team === 0);
      inputRef.current.teamHasBall = hasTeamBall;
      applyPossessionUi(hasTeamBall);

      // Direct DOM clock sync (zero React re-renders every second!)
      if (nowMs - lastHudSync > 120) {
        lastHudSync = nowMs;
        if (trainingDrill && nowMs - lastTrainingStatsSync > 650) {
          lastTrainingStatsSync = nowMs;
          setStats({ ...matchStats });
        }
        const ceilSec = Math.ceil(curTimeLeft);
        if (ceilSec !== lastDisplayedSec) {
          lastDisplayedSec = ceilSec;
          if (clockTextRef.current) {
            clockTextRef.current.textContent = formatTimer(ceilSec);
          }
        }
      }

      frameId = requestAnimationFrame(tick);
    };

    const onResize = () => {
      if (!mount || disposed) return;
      const w = mount.clientWidth;
      const h = Math.max(1, mount.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObs = new ResizeObserver(onResize);
    resizeObs.observe(mount);

    frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      passAimBasisRef.current = null;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      if (commHideTimerRef.current !== null) window.clearTimeout(commHideTimerRef.current);
      resizeObs.disconnect();
      disposePlayerVisuals();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('pointerdown', onCameraOrbitDown);
      renderer.domElement.removeEventListener('pointermove', onCameraOrbitMove);
      renderer.domElement.removeEventListener('pointerup', onCameraOrbitUp);
      renderer.domElement.removeEventListener('pointercancel', onCameraOrbitUp);
      pressLineGeo.dispose();
      pressLineMat.dispose();
      teamPressLineGeo.dispose();
      teamPressLineMat.dispose();
      throughRingGeo.dispose();
      throughRingMat.dispose();
      passLockRingGeo.dispose();
      passLockRingMat.dispose();
      dustGeo.dispose();
      dustPool.forEach((d) => d.mat.dispose());
      skillFxPool.forEach((fx) => {
        fx.mesh.geometry.dispose();
        fx.mat.dispose();
      });
      confettiGeo.dispose();
      confettiMats.forEach((m) => m.dispose());
      trailGeo.dispose();
      trailPool.forEach((td) => td.mat.dispose());
      skyGeo.dispose();
      skyMat.dispose();
      moteGeo.dispose();
      moteMat.dispose();
      outerGrassTex.dispose();
      pitchTex.dispose();
      ballTex.dispose();
      shadowTex.dispose();
      renderer.dispose();
      if (perfHud?.parentNode) perfHud.parentNode.removeChild(perfHud);
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, []);

  const handleJoyUpdate = (clientX: number, clientY: number) => {
    const el = joyZoneRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.34;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const d = Math.hypot(dx, dy);
    if (d > maxR) {
      dx = (dx / d) * maxR;
      dy = (dy / d) * maxR;
    }
    inputRef.current.joyX = dx / maxR;
    inputRef.current.joyY = dy / maxR;
    setJoyThumbVisual(dx, dy);
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const shotGestureRef = useRef<{ x: number; y: number } | null>(null);
  const startShotCharge = (e?: ReactPointerEvent<HTMLButtonElement>) => {
    if ((flagsRef.current.phase !== 'PLAYING' && flagsRef.current.phase !== 'OUT_EVENT') || flagsRef.current.paused) return;
    tarkamAudio.unlock();
    if (e) {
      e.currentTarget.setPointerCapture(e.pointerId);
      shotGestureRef.current = { x: e.clientX, y: e.clientY };
    }
    inputRef.current.charging = true;
    inputRef.current.chargeTime = 0;
  };
  const getSwipeDirection = (start: { x: number; y: number } | null, x: number, y: number) => {
    if (!start) return 'tap';
    const dx = x - start.x;
    const dy = y - start.y;
    if (Math.hypot(dx, dy) < 28) return 'tap';
    if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
    return dy > 0 ? 'down' : 'up';
  };

  const cancelShotCharge = () => {
    // A browser/OS pointer cancellation is not a deliberate shot release.
    // Drop the pending charge and gesture without kicking the ball.
    shotGestureRef.current = null;
    inputRef.current.charging = false;
    inputRef.current.chargeTime = 0;
    inputRef.current.pendingKick = false;
    inputRef.current.shotMode = 'normal';
    inputRef.current.shotAimX = 0;
    inputRef.current.shotAimZ = 0;
    setChargeUi(0);
  };

  const releaseShotCharge = (e?: ReactPointerEvent<HTMLButtonElement>) => {
    const start = shotGestureRef.current;
    if (e && start) {
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      const length = Math.hypot(dx, dy);
      if (length >= 28) {
        const aim = screenSwipeToPitchAim(dx, dy, passAimBasisRef.current);
        inputRef.current.shotAimX = aim.x;
        inputRef.current.shotAimZ = aim.z;
      }
    }
    shotGestureRef.current = null;
    if (inputRef.current.charging) {
      if ((flagsRef.current.phase === 'PLAYING' || flagsRef.current.phase === 'OUT_EVENT') && !flagsRef.current.paused) {
        inputRef.current.pendingKick = true;
        inputRef.current.shotMode = 'normal';
        inputRef.current.kickRatio = Math.min(1, inputRef.current.chargeTime / SHOT_MAX_CHARGE);
      }
      inputRef.current.charging = false;
      inputRef.current.chargeTime = 0;
      setChargeUi(0);
    }
  };

  return (
    <div className="relative w-full h-full min-h-[560px] rounded-xl overflow-hidden border border-[#2D2925] bg-[#141210] select-none">
      {/* Portrait guidance: the match layout is designed for landscape screens. */}
      <div className="tarkam-landscape-hint absolute inset-0 z-[60] hidden items-center justify-center bg-[#100D0B]/95 p-8 text-center">
        <div className="max-w-xs space-y-3">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-[#F2C14E]/60 bg-[#2C2018] text-3xl">↻</div>
          <p className="font-display text-3xl font-bold tracking-wide text-[#F2C14E]">PUTAR PERANGKAT</p>
          <p className="text-sm leading-relaxed text-[#F3EFE8]">Bola Tarkam dimainkan dalam posisi landscape. Putar ponsel ke samping untuk mendapatkan tampilan lapangan dan kontrol yang utuh.</p>
        </div>
      </div>

      {/* WebGL Canvas */}
      <div ref={mountRef} className="w-full h-full" />

      {/* TITLE / MAIN MENU OVERLAY (Total Football VNG clean lobby over live 3D kebun bambu pitch) */}
      {phase === 'MENU' && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#120E0B]/58 p-6">
          <div className="w-full max-w-md rounded-xl border border-[#463A30] bg-[#171310]/94 p-6 shadow-2xl space-y-5">
            <div className="text-center space-y-1">
              <p className="text-xs font-mono tracking-widest text-[#F2C14E]">
                Kebun Bambu Edition · Tarkam 3D
              </p>
              <h1 className="font-display text-5xl font-bold tracking-wide text-[#F3EFE8] leading-none">
                BOLA TARKAM
              </h1>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTeamPreset('kampung')}
                  className={`py-2 px-3 rounded-md border font-semibold transition-colors cursor-pointer ${
                    teamPreset === 'kampung'
                      ? 'bg-[#2C201B] border-[#D95333] text-[#F3EFE8]'
                      : 'bg-[#1D1916] border-[#332C26] text-[#A89F94] hover:text-[#F3EFE8]'
                  }`}
                >
                  KP. Manggis vs Salak
                </button>
                <button
                  type="button"
                  onClick={() => setTeamPreset('rt')}
                  className={`py-2 px-3 rounded-md border font-semibold transition-colors cursor-pointer ${
                    teamPreset === 'rt'
                      ? 'bg-[#2C201B] border-[#D95333] text-[#F3EFE8]'
                      : 'bg-[#1D1916] border-[#332C26] text-[#A89F94] hover:text-[#F3EFE8]'
                  }`}
                >
                  RT 03 vs RT 05
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(['3v3', '5v5'] as FormatPreset[]).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFormat(f)}
                    className={`py-2 rounded-md border font-mono font-semibold transition-colors cursor-pointer ${
                      format === f
                        ? 'bg-[#2C201B] border-[#F2C14E] text-[#F2C14E]'
                        : 'bg-[#1D1916] border-[#332C26] text-[#A89F94] hover:text-[#F3EFE8]'
                    }`}
                  >
                    {f}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    if (!trainingDrill) setMatchDuration((d) => (d === 180 ? 240 : d === 240 ? 300 : 180));
                  }}
                  className="py-2 rounded-md border border-[#332C26] bg-[#1D1916] font-mono font-semibold text-[#F3EFE8] hover:border-[#F2C14E]/60 cursor-pointer tabular-nums"
                >
                  {trainingDrill ? '90 dtk' : `${matchDuration} dtk`}
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {([
                  ['maghrib', 'Maghrib'],
                  ['sore', 'Sore'],
                  ['siang', 'Siang'],
                ] as [TimeOfDay, string][]).map(([val, lbl]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setTimeOfDay(val)}
                    className={`py-2 rounded-md border font-medium transition-colors cursor-pointer ${
                      timeOfDay === val
                        ? 'bg-[#2C201B] border-[#6EC5A0] text-[#6EC5A0]'
                        : 'bg-[#1D1916] border-[#332C26] text-[#A89F94] hover:text-[#F3EFE8]'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {([
                  [1, 'Santai'],
                  [2, 'Normal'],
                  [3, 'Pro'],
                ] as [DifficultyLevel, string][]).map(([lvl, lbl]) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setDifficulty(lvl)}
                    className={`py-1.5 rounded-md border font-medium transition-colors cursor-pointer ${
                      difficulty === lvl
                        ? 'bg-[#2C201B] border-[#D95333] text-[#F59B82]'
                        : 'bg-[#1D1916] border-[#332C26] text-[#A89F94] hover:text-[#F3EFE8]'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <button type="button" onClick={() => setShowMenuControlSettings(v => !v)} className="w-full py-2 rounded-md border border-[#6B5840] bg-[#211B15] text-xs font-bold text-[#F2C14E]">⚙ PENGATURAN TOMBOL {showMenuControlSettings ? '▲' : '▼'}</button>
            {showMenuControlSettings && <div className="rounded-lg border border-[#514335] bg-[#100E0C]/95 p-3 space-y-2 text-left">
              <p className="text-[10px] font-bold text-[#F2C14E]">TATA LETAK KONTROL</p>
              <p className="text-[10px] font-bold text-[#F2C14E]">PRESET TATA LETAK</p>
              <div className="grid grid-cols-3 gap-1">
                <button type="button" onClick={() => applyControlPreset('balanced')} className="rounded border border-[#6B5840] bg-[#29231D] px-1 py-2 text-[9px] font-bold text-[#F3EFE8]">SEIMBANG</button>
                <button type="button" onClick={() => applyControlPreset('compact')} className="rounded border border-[#6B5840] bg-[#29231D] px-1 py-2 text-[9px] font-bold text-[#F3EFE8]">RINGKAS</button>
                <button type="button" onClick={() => applyControlPreset('wide')} className="rounded border border-[#6B5840] bg-[#29231D] px-1 py-2 text-[9px] font-bold text-[#F3EFE8]">LEBAR</button>
              </div>
              <p className="text-[9px] text-[#A89F94]">Pilih preset sebagai titik awal, lalu sesuaikan ukuran, jarak, opasitas, atau geser tombol secara manual.</p>

              <button type="button" onClick={() => setEditControlLayout(v => !v)} className={`w-full rounded px-2 py-2 text-[10px] font-bold border ${editControlLayout ? 'border-[#F2C14E] bg-[#4A351A] text-[#FFE6A0]' : 'border-[#514335] bg-[#29231D] text-[#F3EFE8]'}`}>
                {editControlLayout ? 'SELESAI ATUR POSISI' : 'GESER TOMBOL DENGAN JARI'}
              </button>
              <p className="text-[9px] text-[#A89F94]">{editControlLayout ? 'Tarik pegangan kuning pada joystick atau kelompok tombol.' : 'Aktifkan mode geser untuk memindahkan kontrol langsung.'}</p>
              <label className="block text-[10px] text-[#CFC8BE]">Opasitas {Math.round(controlOpacity*100)}%<input aria-label="Opasitas tombol" className="w-full accent-[#F2C14E]" type="range" min="0.25" max="1" step="0.05" value={controlOpacity} onChange={e=>setControlOpacity(Number(e.target.value))}/></label>
              <label className="block text-[10px] text-[#CFC8BE]">Ukuran tombol {Math.round(controlButtonScale*100)}%<input aria-label="Ukuran tombol" className="w-full accent-[#F2C14E]" type="range" min="0.8" max="1.3" step="0.05" value={controlButtonScale} onChange={e=>setControlButtonScale(Number(e.target.value))}/></label>
              <label className="block text-[10px] text-[#CFC8BE]">Jarak tombol {Math.round(controlSpacingScale*100)}%<input aria-label="Jarak tombol" className="w-full accent-[#F2C14E]" type="range" min="0.75" max="1.3" step="0.05" value={controlSpacingScale} onChange={e=>setControlSpacingScale(Number(e.target.value))}/></label>
              <label className="block text-[10px] text-[#CFC8BE]">Posisi tombol horizontal {controlOffsetX}px<input aria-label="Posisi tombol horizontal" className="w-full accent-[#F2C14E]" type="range" min="-60" max="60" step="5" value={controlOffsetX} onChange={e=>setControlOffsetX(Number(e.target.value))}/></label>
              <label className="block text-[10px] text-[#CFC8BE]">Posisi tombol vertikal {controlOffsetY}px<input aria-label="Posisi tombol vertikal" className="w-full accent-[#F2C14E]" type="range" min="-60" max="60" step="5" value={controlOffsetY} onChange={e=>setControlOffsetY(Number(e.target.value))}/></label>
              <label className="block text-[10px] text-[#CFC8BE]">Ukuran joystick {Math.round(joystickSize*100)}%<input aria-label="Ukuran joystick" className="w-full accent-[#F2C14E]" type="range" min="0.8" max="1.25" step="0.05" value={joystickSize} onChange={e=>setJoystickSize(Number(e.target.value))}/></label>
              <label className="block text-[10px] text-[#CFC8BE]">Posisi joystick horizontal {joystickOffsetX}px<input aria-label="Posisi joystick horizontal" className="w-full accent-[#F2C14E]" type="range" min="-60" max="60" step="5" value={joystickOffsetX} onChange={e=>setJoystickOffsetX(Number(e.target.value))}/></label>
              <label className="block text-[10px] text-[#CFC8BE]">Posisi joystick vertikal {joystickOffsetY}px<input aria-label="Posisi joystick vertikal" className="w-full accent-[#F2C14E]" type="range" min="-60" max="60" step="5" value={joystickOffsetY} onChange={e=>setJoystickOffsetY(Number(e.target.value))}/></label>
              <button type="button" onClick={()=>{setControlButtonScale(1);setControlSpacingScale(1);setControlOpacity(0.82);setControlOffsetX(0);setControlOffsetY(0);setJoystickSize(1);setJoystickOffsetX(0);setJoystickOffsetY(0)}} className="w-full rounded px-2 py-2 text-[10px] bg-[#29231D] text-[#F3EFE8]">RESET TATA LETAK</button>
              <p className="text-[9px] text-[#A89F94]">Tersimpan otomatis di perangkat ini.</p>
            </div>}
            <button
              type="button"
              onClick={async () => {
                tarkamAudio.unlock();
                // Request immersive landscape mode from this user gesture.
                // Browsers that do not support orientation locking will still
                // show the rotate-device guidance while in portrait.
                try {
                  if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
                    await document.documentElement.requestFullscreen();
                  }
                } catch { /* Fullscreen may be unavailable in embedded previews. */ }
                try {
                  if (screen.orientation && 'lock' in screen.orientation) {
                    await screen.orientation.lock('landscape');
                  }
                } catch { /* Device/browser may not permit orientation locking. */ }
                inputRef.current.command = 'START';
              }}
              className="w-full py-3.5 rounded-lg bg-[#D95333] hover:bg-[#E46344] active:scale-[0.99] text-white font-display text-2xl font-bold tracking-wider shadow-lg transition-all cursor-pointer"
            >
              MULAI MAIN
            </button>

            <p className="text-center text-[11px] text-[#A89F94]">
              {modelsReady
                ? trainingDrill ? 'Latihan singkat · 90 detik · tanpa jeda babak' : `Aturan: Kickoff · Gol · Lemparan · Corner · Tendangan Gawang · ${timeOfDay === 'maghrib' ? 'Selesai Maghrib' : `${matchDuration} dtk`}`
                : 'Memuat karakter 3D...'}
            </p>
          </div>
        </div>
      )}

      {phase === 'PENALTIES' && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#F2C14E]/60 bg-[#171310] p-5 text-center shadow-2xl">
            <p className="text-xs font-black uppercase tracking-[.25em] text-[#F2C14E]">ADU PENALTI · 5 TENDANGAN, LALU SUDDEN DEATH</p>
            <h2 className="mt-2 text-2xl font-black">{penaltyShotDirection === null ? 'Pilih arah tendangan' : 'Kiper lawan menebak arah'}</h2>
            <p className="mt-2 text-sm text-[#D6C9B9]">{penaltyShotDirection === null
              ? `${teamInfo.names[penaltyTurn % 2 === 0 ? 0 : 1]} mengambil tendangan`
              : `${teamInfo.names[penaltyTurn % 2 === 0 ? 1 : 0]} memilih arah tangkapan`}</p>
            <p className="mt-3 font-mono text-3xl font-black text-white">{penaltyScore[0]} – {penaltyScore[1]}</p>
            <p className="mt-1 text-xs text-[#A89F94]">Tendangan ke-{Math.floor(penaltyTurn / 2) + 1} untuk masing-masing tim</p>
            <div className="mt-5 grid grid-cols-3 gap-2">
              {(['KIRI','TENGAH','KANAN'] as const).map((label,index)=><button key={label} onClick={()=>resolvePenalty(index)} className="rounded-lg border border-[#725044] bg-[#2A2119] px-3 py-4 text-sm font-black text-white hover:border-[#F2C14E]">{label}</button>)}
            </div>
            <p className="mt-3 text-[11px] text-[#A89F94]">{penaltyShotDirection === null
              ? 'Langkah 1: penendang menentukan arah.'
              : 'Langkah 2: kiper menentukan arah tebakannya. Arah yang sama berarti tendangan ditepis.'}</p>
          </div>
        </div>
      )}

      {phase !== 'MENU' && trainingDrill && (
        <div className="pointer-events-none absolute left-3 top-16 z-20 max-w-[220px] rounded-lg border border-[#F2C14E]/70 bg-[#161311]/90 px-3 py-2 text-left shadow-lg sm:left-5 sm:top-20 sm:max-w-[270px]">
          <p className="text-[9px] font-black uppercase tracking-widest text-[#F2C14E]">LATIHAN {trainingDrill === 'passing' ? 'OPERAN' : trainingDrill === 'shooting' ? 'TENDANGAN' : 'DRIBBLING'}</p>
          <p className="mt-1 text-xs font-bold text-white">{trainingDrill === 'passing' ? `Operan berhasil: ${stats.passes} / 5` : trainingDrill === 'shooting' ? `Tembakan: ${stats.shots} / 3` : `Jarak menggiring: ${stats.dribbleMeters.toFixed(1)} / 10 m`}</p>
          <p className="mt-1 text-[9px] text-[#CFC8BE]">{trainingDrill === 'passing' ? 'Cari rekan setim dan lakukan operan terarah.' : trainingDrill === 'shooting' ? 'Arahkan bidikan ke gawang dan lakukan tembakan.' : 'Kuasai bola, gerakkan joystick, dan bawa bola setidaknya 10 meter.'}</p>
        </div>
      )}

      {/* TOP HUD (Scoreboard + Pause & Audio buttons) */}
      {phase !== 'MENU' && (
        <>
          <div className="pointer-events-none absolute top-3.5 left-1/2 -translate-x-1/2 z-10 flex items-center rounded-lg overflow-hidden border border-[#3B332C] bg-[#161311]/94 shadow-lg">
            <div className="flex items-center gap-2.5 px-3.5 py-2 border-r border-[#2D2925]">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#C83E2B]" aria-hidden="true" />
              <span className="font-display text-sm font-bold tracking-wide text-[#F3EFE8] whitespace-nowrap">
                {teamInfo.names[0]}
              </span>
              <span className="font-mono text-xl font-bold tabular-nums text-[#F2C14E]">{score[0]}</span>
            </div>
            <div className="px-3.5 py-2 bg-[#1F1B18] border-r border-[#2D2925] text-center min-w-[74px]">
              <div className="text-[9px] font-mono text-[#A89F94] leading-none mb-0.5">
                B{matchHalf} · {DIFFICULTY_LABELS[difficulty].toUpperCase()}
              </div>
              <span
                ref={clockTextRef}
                className="font-mono text-base font-semibold tabular-nums text-[#F3EFE8] leading-none"
              >
                {formatTimer(trainingDrill ? 90 : matchDuration)}
              </span>
            </div>
            <div className="flex items-center gap-2.5 px-3.5 py-2">
              <span className="font-mono text-xl font-bold tabular-nums text-[#74E3B0]">{score[1]}</span>
              <span className="font-display text-sm font-bold tracking-wide text-[#F3EFE8] whitespace-nowrap">
                {teamInfo.names[1]}
              </span>
              <span className="w-2.5 h-2.5 rounded-sm bg-[#2E7D54]" aria-hidden="true" />
            </div>
          </div>

          {/* Character-specific skill is selected automatically from the controlled player. */}
          <div className="absolute top-3.5 left-4 z-20 hidden sm:flex items-center gap-2 rounded-lg border border-[#3B332C] bg-[#161311]/92 px-2.5 py-1.5 text-[10px] font-bold tracking-wide text-[#F2C14E]">
            JURUS KHAS KARAKTER · TAP / GESER TOMBOL JURUS
          </div>

          <div className="absolute top-3.5 right-4 z-20 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMuted((v) => !v)}
              className="p-2 rounded-lg border border-[#3B332C] bg-[#161311]/92 text-[#F3EFE8] hover:border-[#D95333]/60 cursor-pointer"
              aria-label={muted ? 'Nyalakan suara' : 'Bisukan suara'}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setPaused((v) => !v)}
              className="p-2 rounded-lg border border-[#3B332C] bg-[#161311]/92 text-[#F3EFE8] hover:border-[#D95333]/60 cursor-pointer"
              aria-label={paused ? 'Lanjutkan permainan' : 'Jeda permainan'}
            >
              {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            </button>
          </div>
        </>
      )}

      {/* EVENT BANNER (Kickoff / Gol / Turun Minum / Lemparan / Sudut / Tendangan Gawang) */}
      {(phase === 'KICKOFF' || phase === 'GOAL' || phase === 'HALFTIME' || phase === 'OUT_EVENT') && bannerText && (
        <div className="pointer-events-none absolute inset-x-0 top-20 z-10 flex flex-col items-center gap-1.5">
          <div
            className={`px-7 py-2.5 rounded-lg border shadow-2xl text-center transition-transform ${
              phase === 'GOAL'
                ? 'bg-[#2C140E]/96 border-[#F2C14E] scale-110 animate-bounce'
                : 'bg-[#161311]/94 border-[#D95333]/75'
            }`}
          >
            <p
              className={`font-display font-bold tracking-wider leading-tight whitespace-nowrap ${
                phase === 'GOAL' ? 'text-4xl text-[#F2C14E]' : 'text-3xl text-[#F3EFE8]'
              }`}
            >
              {bannerText}
            </p>
            {bannerSub && (
              <p className="text-xs font-mono text-[#F3EFE8] tracking-wide mt-0.5">{bannerSub}</p>
            )}
          </div>
        </div>
      )}

      {/* Brief non-intrusive action callout flash (TEPIS! / TIANG! / MISTAR! / MELENGKUNG! / ROKET!) */}
      <div
        ref={actionToastRef}
        className="pointer-events-none absolute top-28 left-1/2 z-20 px-4 py-1 rounded-md border border-white/25 bg-[#161311]/90 font-display text-2xl font-extrabold tracking-widest shadow-lg tarkam-hud-layer"
        style={{ opacity: 0, transform: 'translate3d(-50%, 0, 0)' }}
      />

      {/* Lightweight GPU-composited Broadcast Commentator Ticker (zero JS animate/getAnimations!) */}
      <div
        ref={commWrapRef}
        className="pointer-events-none absolute top-[72px] sm:top-auto sm:bottom-[122px] left-1/2 z-20 max-w-[90vw] sm:max-w-[440px] flex items-center gap-2 px-2.5 py-1.5 rounded-lg border bg-[#14110F]/92 shadow-lg overflow-hidden tarkam-hud-layer tarkam-comm-hide"
        style={{ borderColor: 'rgba(242,193,78,0.55)' }}
      >
        <span
          ref={commTagRef}
          className="shrink-0 px-1.5 py-0.5 rounded text-[9px] font-black tracking-widest uppercase leading-none bg-[#F2C14E] text-[#14110F]"
        >
          LIVE
        </span>
        <span
          ref={commTextRef}
          className="text-[11px] sm:text-xs font-semibold text-[#F6F1E7] leading-snug"
        />
        <div
          ref={commBarRef}
          className="absolute inset-x-0 bottom-0 h-[2px] origin-left bg-[#F2C14E]"
        />
      </div>

      {/* PAUSE MODAL */}
      {paused && phase !== 'MENU' && phase !== 'ENDED' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0D0A08]/68 p-6">
          <div className="w-full max-w-xs rounded-xl border border-[#463A30] bg-[#181512] p-6 space-y-3 text-center shadow-2xl">
            <h2 className="font-display text-3xl font-bold text-[#F3EFE8]">JEDA</h2>
            <button
              type="button"
              onClick={() => setPaused(false)}
              className="w-full py-2.5 rounded-md bg-[#D95333] hover:bg-[#E46344] text-sm font-semibold text-white cursor-pointer"
            >
              Lanjut Main
            </button>
            <button
              type="button"
              onClick={() => {
                inputRef.current.command = 'RESTART';
              }}
              className="w-full py-2.5 rounded-md border border-[#3B332C] bg-[#211D1A] hover:border-[#F2C14E]/60 text-sm font-medium text-[#F3EFE8] cursor-pointer"
            >
              Ulangi Pertandingan
            </button>
            <button
              type="button"
              onClick={() => {
                inputRef.current.command = 'MENU';
              }}
              className="w-full py-2.5 rounded-md border border-[#3B332C] bg-[#181512] hover:border-[#554B42] text-sm font-medium text-[#BDB5AB] cursor-pointer"
            >
              Menu Utama
            </button>
          </div>
        </div>
      )}

      {/* FULL-TIME / WAKTU MAGHRIB SUMMARY MODAL */}
      {phase === 'ENDED' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0D0A08]/72 p-6">
          <div className="w-full max-w-sm rounded-xl border border-[#463A30] bg-[#181512] p-6 space-y-5 text-center shadow-2xl">
            <div className="space-y-1">
              <p className="text-xs font-mono text-[#F2C14E]">{bannerText}</p>
              <h2 className="font-display text-3xl font-bold text-[#F3EFE8]">{bannerSub}</h2>
            </div>

            <div className="flex items-center justify-center gap-6 py-3 border-y border-[#2D2925]">
              <div>
                <p className="text-[11px] text-[#A89F94]">{teamInfo.names[0]}</p>
                <p className="font-mono text-4xl font-bold tabular-nums text-[#F2C14E]">{score[0]}</p>
              </div>
              <span className="font-mono text-lg text-[#6F675E]">—</span>
              <div>
                <p className="text-[11px] text-[#A89F94]">{teamInfo.names[1]}</p>
                <p className="font-mono text-4xl font-bold tabular-nums text-[#74E3B0]">{score[1]}</p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className="p-2 rounded-md bg-[#201C18]">
                <p className="text-[#8F877D]">Tembakan</p>
                <p className="font-mono text-base font-bold tabular-nums text-[#F3EFE8]">{stats.shots}</p>
              </div>
              <div className="p-2 rounded-md bg-[#201C18]">
                <p className="text-[#8F877D]">Operan</p>
                <p className="font-mono text-base font-bold tabular-nums text-[#F3EFE8]">{stats.passes}</p>
              </div>
              <div className="p-2 rounded-md bg-[#201C18]">
                <p className="text-[#8F877D]">Tekel</p>
                <p className="font-mono text-base font-bold tabular-nums text-[#F3EFE8]">{stats.tackles}</p>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  tarkamAudio.unlock();
                  inputRef.current.command = 'RESTART';
                }}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-md bg-[#D95333] hover:bg-[#E46344] text-sm font-semibold text-white cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Main Lagi</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  inputRef.current.command = 'MENU';
                }}
                className="flex-1 py-2.5 rounded-md border border-[#3B332C] bg-[#211D1A] text-sm font-medium text-[#F3EFE8] hover:border-[#F2C14E]/60 cursor-pointer"
              >
                Menu Utama
              </button>
            </div>
          </div>
        </div>
      )}

      {/* LIVE PLAYING HUD: Classic Football Thumbstick, Mini Radar & Arc Action Gamepad */}
      {phase !== 'MENU' && (
        <>
          {/* Active kid name + stamina + shot-charge bar (above joystick) */}
          <div className="pointer-events-none absolute bottom-[162px] left-5 z-10 w-36 space-y-1">
            <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
              <span ref={activeKidNameRef} className="font-semibold text-[#F3EFE8] drop-shadow truncate">
                Rizky #10
              </span>
              <span ref={statusLabelRef} className="font-bold text-[#F2C14E]">
                BERTAHAN
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-[#161311]/90 overflow-hidden border border-white/15">
              <div
                ref={staminaFillRef}
                className="h-full w-full origin-left bg-[#6EC5A0]"
                style={{ transform: 'scaleX(1)' }}
              />
            </div>
            <div
              ref={chargeBarWrapRef}
              className="h-1.5 w-full rounded-full bg-[#161311]/90 overflow-hidden border border-[#D95333]/60 transition-opacity duration-75"
              style={{ opacity: 0 }}
            >
              <div
                ref={chargeFillRef}
                className="h-full w-full origin-left bg-[#D95333]"
                style={{ transform: 'scaleX(0)' }}
              />
            </div>
          </div>

          {/* Left Classic Virtual Analog Thumbstick (eFootball / Total Football VNG style) */}
          <div
            ref={joyZoneRef}
            onPointerDown={(e) => {
              if (flagsRef.current.paused || flagsRef.current.phase === 'ENDED') return;
              tarkamAudio.unlock();
              joyPointerId.current = e.pointerId;
              e.currentTarget.setPointerCapture(e.pointerId);
              if (joystickMode === 'dynamic') {
                const parent = e.currentTarget.parentElement;
                const bounds = parent?.getBoundingClientRect();
                if (bounds) {
                  e.currentTarget.style.left = `${Math.max(8, Math.min(bounds.width - e.currentTarget.offsetWidth - 8, e.clientX - bounds.left - e.currentTarget.offsetWidth / 2))}px`;
                  e.currentTarget.style.top = `${Math.max(8, Math.min(bounds.height - e.currentTarget.offsetHeight - 8, e.clientY - bounds.top - e.currentTarget.offsetHeight / 2))}px`;
                  e.currentTarget.style.bottom = 'auto';
                }
              }
              handleJoyUpdate(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (flagsRef.current.paused || flagsRef.current.phase === 'ENDED') return;
              if (joyPointerId.current === e.pointerId) handleJoyUpdate(e.clientX, e.clientY);
            }}
            onPointerUp={(e) => {
              if (joyPointerId.current === e.pointerId) {
                joyPointerId.current = null;
                inputRef.current.joyX = 0;
                inputRef.current.joyY = 0;
                setJoyThumbVisual(0, 0);
                e.currentTarget.style.removeProperty('left');
                e.currentTarget.style.removeProperty('top');
                e.currentTarget.style.removeProperty('bottom');
              }
            }}
            onPointerCancel={(e) => {
              e.currentTarget.style.removeProperty('left');
              e.currentTarget.style.removeProperty('top');
              e.currentTarget.style.removeProperty('bottom');
              joyPointerId.current = null;
              inputRef.current.joyX = 0;
              inputRef.current.joyY = 0;
              setJoyThumbVisual(0, 0);
            }}
            onLostPointerCapture={(e) => {
              e.currentTarget.style.removeProperty('left');
              e.currentTarget.style.removeProperty('top');
              e.currentTarget.style.removeProperty('bottom');
              joyPointerId.current = null;
              inputRef.current.joyX = 0;
              inputRef.current.joyY = 0;
              setJoyThumbVisual(0, 0);
            }}
            className="absolute bottom-6 left-5 z-10 w-32 h-32 rounded-full border-2 border-white/35 bg-[#12100E]/42 shadow-inner touch-none flex items-center justify-center cursor-grab active:cursor-grabbing select-none"
            aria-label="Joystick Arah"
            style={{ opacity: controlOpacity, width: `${128 * joystickSize}px`, height: `${128 * joystickSize}px`, left: `calc(env(safe-area-inset-left, 0px) + ${20 + joystickOffsetX}px)`, bottom: `calc(env(safe-area-inset-bottom, 0px) + ${24 + joystickOffsetY}px)` }}
          >
            {editControlLayout && <div
              role="button" aria-label="Geser posisi joystick" title="Tarik untuk memindahkan joystick"
              onPointerDown={e => beginControlDrag('joystick', e)} onPointerMove={moveControlDrag}
              onPointerUp={endControlDrag} onPointerCancel={endControlDrag} onLostPointerCapture={endControlDrag}
              className="absolute -top-3 -right-3 z-30 w-10 h-10 rounded-full border-2 border-[#FFE6A0] bg-[#9A6424] text-white flex items-center justify-center shadow-lg cursor-move touch-none select-none"
            ><span className="text-lg leading-none">✥</span></div>}
                        {/* Subtle directional ticks */}
            <div className="pointer-events-none absolute top-1.5 left-1/2 -translate-x-1/2 w-1 h-2 rounded-full bg-white/40" />
            <div className="pointer-events-none absolute bottom-1.5 left-1/2 -translate-x-1/2 w-1 h-2 rounded-full bg-white/40" />
            <div className="pointer-events-none absolute left-1.5 top-1/2 -translate-y-1/2 w-2 h-1 rounded-full bg-white/40" />
            <div className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 w-2 h-1 rounded-full bg-white/40" />
            <div className="pointer-events-none w-16 h-16 rounded-full border border-white/18" />
            {/* Thumb puck (updated via direct DOM ref — zero React re-renders while dragging!) */}
            <div
              ref={joyThumbRef}
              className="absolute w-12 h-12 rounded-full border-2 shadow-lg pointer-events-none"
              style={{
                transform: 'translate3d(0px, 0px, 0)',
                backgroundColor: 'rgba(243,239,232,0.78)',
                borderColor: 'rgba(255,255,255,0.6)',
              }}
            />
          </div>

          {/* Mini Radar Pitch (Bottom Center — direct DOM ref updates for zero stutter!) */}
          <div className="pointer-events-none hidden sm:block absolute bottom-9 left-1/2 -translate-x-1/2 z-10 w-[132px] h-[78px] rounded-md border border-[#F3EFE8]/30 bg-[#1B3322]/78 overflow-hidden">
            <div className="absolute inset-y-0 left-1/2 w-px bg-white/25" />
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full border border-white/25" />
            {Array.from({ length: 10 }).map((_, i) => (
              <div
                key={i}
                ref={(el) => {
                  radarDotRefs.current[i] = el;
                }}
                className="absolute left-0 top-0 w-2.5 h-2.5 rounded-full"
                style={{ opacity: 0, willChange: 'transform' }}
              />
            ))}
            <div
              ref={radarBallRef}
              className="absolute left-0 top-0 w-1.5 h-1.5 rounded-full bg-white z-10"
              style={{ transform: 'translate3d(63px, 36px, 0)', willChange: 'transform' }}
            />
          </div>

          {/* Right Classic Mobile Football Arc Gamepad (BOTH clusters stay mounted — zero steal hitch!) */}
          <div className="absolute bottom-5 right-5 z-10 w-[236px] h-[186px] touch-none select-none" style={{ opacity: controlOpacity, right: `calc(env(safe-area-inset-right, 0px) + ${20 - controlOffsetX}px)`, bottom: `calc(env(safe-area-inset-bottom, 0px) + ${20 + controlOffsetY}px)` }}>
            {editControlLayout && <div
              role="button" aria-label="Geser kelompok tombol aksi" title="Tarik untuk memindahkan tombol aksi"
              onPointerDown={e => beginControlDrag('actions', e)} onPointerMove={moveControlDrag}
              onPointerUp={endControlDrag} onPointerCancel={endControlDrag} onLostPointerCapture={endControlDrag}
              className="absolute -top-3 -left-3 z-40 w-10 h-10 rounded-full border-2 border-[#FFE6A0] bg-[#9A6424] text-white flex items-center justify-center shadow-lg cursor-move touch-none select-none"
            ><span className="text-lg leading-none">✥</span></div>}
            {/* Small tactical GANTI button (top-left of arc, toggled via DOM ref when attacking) */}
            <button
              ref={gantiTopBtnRef}
              type="button"
              title="Ganti pemain (Tab)"
              onPointerDown={() => {
                tarkamAudio.unlock();
                inputRef.current.pendingSwitch = true;
              }}
              className="hidden absolute top-2 left-[52px] w-11 h-11 rounded-full border-2 border-[#89B7E5]/85 bg-[#12202E]/78 text-[#F3EFE8] flex flex-col items-center justify-center shadow-lg active:scale-90 transition-transform cursor-pointer"
            >
              <ArrowRightLeft className="w-3.5 h-3.5 text-[#89B7E5]" />
              <span className="text-[7px] font-bold leading-none mt-0.5">GANTI</span>
            </button>

            {/* LARI / SPRINT (bottom far-left of arc, hold) */}
            <button
              ref={sprintBtnElRef}
              type="button"
              title="Lari cepat (Shift)"
              onPointerDown={() => {
                tarkamAudio.unlock();
                inputRef.current.sprintBtn = true;
                setSprintVisual(true);
              }}
              onPointerUp={() => {
                inputRef.current.sprintBtn = false;
                setSprintVisual(false);
              }}
              onPointerLeave={() => {
                inputRef.current.sprintBtn = false;
                setSprintVisual(false);
              }}
              onPointerCancel={() => {
                inputRef.current.sprintBtn = false;
                setSprintVisual(false);
              }}
              className={`absolute bottom-1.5 left-0 w-[56px] h-[56px] rounded-full border-2 flex flex-col items-center justify-center shadow-lg active:scale-90 transition-transform cursor-pointer ${controlMode === 'three' ? 'hidden' : ''}`}
              style={{
                borderColor: 'rgba(255,255,255,0.5)',
                backgroundColor: 'rgba(20,23,21,0.68)',
                color: '#F3EFE8',
              }}
            >
              <span ref={sprintIconRef} style={{ color: '#F2C14E' }}>
                <Zap className="w-4 h-4" />
              </span>
              <span className="text-[9px] font-bold tracking-wide leading-none mt-0.5">LARI</span>
            </button>

            {/* Attack Cluster (permanently mounted, toggled via DOM ref!) */}
            <div ref={attackClusterRef} style={{ zoom: controlSpacingScale, '--control-button-scale': controlButtonScale / controlSpacingScale } as React.CSSProperties} className="hidden absolute inset-0 pointer-events-none [&>button]:pointer-events-auto [&>button]:[scale:var(--control-button-scale)]">
              {/* TEROBOS (upper-left arc) */}
              <button
                type="button"
                title="Ketuk = umpan datar; swipe = umpan akurat; tahan 0,32 detik lalu swipe = umpan lambung"
                onPointerDown={(e) => {
                  tarkamAudio.unlock();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  throughGestureRef.current = { x: e.clientX, y: e.clientY, startedAt: Date.now() };
                }}
                onPointerUp={(e) => {
                  const start = throughGestureRef.current;
                  if (start) {
                    const dx = e.clientX - start.x;
                    const dy = e.clientY - start.y;
                    const length = Math.hypot(dx, dy);
                    const mode = getThroughGestureMode(length, Date.now() - start.startedAt);
                    if (length >= 28) {
                      const aim = screenSwipeToPitchAim(dx, dy, passAimBasisRef.current);
                      inputRef.current.passAimX = aim.x;
                      inputRef.current.passAimZ = aim.z;
                    }
                    inputRef.current.pendingThroughLob = mode === 'lob';
                    inputRef.current.pendingThroughAccurate = mode === 'accurate';
                    if (throughModeLabelRef.current) throughModeLabelRef.current.textContent = mode === 'ground' ? 'DATAR' : mode === 'lob' ? 'LAMBUNG' : 'AKURAT';
                  }
                  throughGestureRef.current = null;
                  inputRef.current.pendingThrough = true;
                }}
                onPointerCancel={() => { throughGestureRef.current = null; inputRef.current.passAimX = 0; inputRef.current.passAimZ = 0; }}
                onLostPointerCapture={() => { throughGestureRef.current = null; }}
                className="absolute top-[52px] left-[36px] w-[60px] h-[60px] rounded-full border-2 border-[#66D9B8]/90 bg-[#102924]/76 text-[#F3EFE8] flex flex-col items-center justify-center shadow-lg active:scale-90 transition-transform cursor-pointer"
              >
                <Send className="w-4 h-4 text-[#8FE0B9]" />
                <span className="text-[8.5px] font-bold tracking-wide leading-none mt-0.5">TEROBOS</span>
                <span ref={throughModeLabelRef} className="text-[6px] font-bold text-[#8FE0B9]">TAP / SWIPE</span>
              </button>

              {/* JURUS (top-right arc) */}
              <button
                type="button"
                title="Jurus / Skill (E / L)"
                onPointerDown={(e) => {
                  tarkamAudio.unlock();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  skillGestureRef.current = { x: e.clientX, y: e.clientY };
                }}
                onPointerUp={(e) => {
                  const start = skillGestureRef.current;
                  if (start) {
                    const direction = getSwipeDirection(start, e.clientX, e.clientY);
                    const skillByDirection: Partial<Record<'up' | 'down' | 'left' | 'right', TarkamSkillId>> = {
                      up: 'rainbow_flick',
                      down: 'roulette',
                      left: 'step_over',
                      right: 'elastico',
                    };
                    inputRef.current.pendingSkillId = skillByDirection[direction as 'up' | 'down' | 'left' | 'right'] ?? null;
                  }
                  skillGestureRef.current = null;
                  inputRef.current.pendingSkill = true;
                }}
                onPointerCancel={() => { skillGestureRef.current = null; }}
                onLostPointerCapture={() => { skillGestureRef.current = null; }}
                className="absolute top-1.5 right-3 w-[60px] h-[60px] rounded-full border-2 border-[#F2C14E]/95 bg-[#291F0F]/80 text-[#F3EFE8] flex flex-col items-center justify-center shadow-lg active:scale-90 transition-transform cursor-pointer overflow-hidden"
              >
                <div
                  ref={skillCdFillRef}
                  className="absolute inset-0 origin-bottom bg-black/70"
                  style={{ transform: 'scaleY(0)' }}
                />
                <Sparkles className="relative w-4 h-4 text-[#F2C14E]" />
                <span ref={skillLabelRef} className="relative text-[8.5px] font-bold tracking-wide leading-none mt-0.5">JURUS</span>
              </button>

              {/* OPER (bottom-middle arc) */}
              <button
                type="button"
                title="Tap untuk umpan pendek; geser ke arah rekan"
                onPointerDown={(e) => {
                  tarkamAudio.unlock();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  passGestureRef.current = { x: e.clientX, y: e.clientY };
                }}
                onPointerUp={(e) => {
                  const start = passGestureRef.current;
                  if (start) {
                    const dx = e.clientX - start.x;
                    const dy = e.clientY - start.y;
                    const length = Math.hypot(dx, dy);
                    if (length >= 28) {
                      const aim = screenSwipeToPitchAim(dx, dy, passAimBasisRef.current);
                      inputRef.current.passAimX = aim.x;
                      inputRef.current.passAimZ = aim.z;
                    }
                  }
                  passGestureRef.current = null;
                  inputRef.current.pendingPass = true;
                }}
                onPointerCancel={() => { passGestureRef.current = null; inputRef.current.passAimX = 0; inputRef.current.passAimZ = 0; }}
                onLostPointerCapture={() => { passGestureRef.current = null; }}
                className="absolute bottom-2 left-[76px] w-[66px] h-[66px] rounded-full border-2 border-[#55C78E]/95 bg-[#112A1F]/80 text-[#F3EFE8] flex flex-col items-center justify-center shadow-xl active:scale-90 transition-transform cursor-pointer"
              >
                <Footprints className="w-5 h-5 text-[#74E3B0]" />
                <span className="text-[10px] font-bold tracking-wide leading-none mt-0.5">OPER</span>
                <span className="text-[6px] font-semibold opacity-85 whitespace-nowrap">GESER = ARAH UMPAN</span>
              </button>

              {/* TEMBAK (primary large bottom-right, hold-to-charge) */}
              <button
                type="button"
                title="Tahan untuk mengisi tenaga; geser untuk mengarahkan tembakan"
                onPointerDown={startShotCharge}
                onPointerUp={releaseShotCharge}
                onPointerCancel={cancelShotCharge}
                className="absolute bottom-1 right-0 w-[82px] h-[82px] rounded-full border-[3px] border-[#F06444] bg-[#3A1711]/86 text-white flex flex-col items-center justify-center shadow-2xl active:scale-92 transition-transform cursor-pointer overflow-hidden"
              >
                <div
                  ref={shotFillRef}
                  className="absolute inset-0 origin-bottom bg-[#E45333]/85"
                  style={{ transform: 'scaleY(0)' }}
                />
                <Crosshair className="relative w-6 h-6 text-[#FFD2C4]" />
                <span ref={shotLabelRef} className="relative text-[11px] font-extrabold tracking-wide leading-none mt-1">
                  TEMBAK
                </span>
                <span className="relative text-[6px] font-semibold opacity-85 whitespace-nowrap">TAHAN = TENAGA</span>
                <span className="relative text-[6px] font-semibold opacity-75">GESER = ARAH</span>
              </button>
            </div>

            {/* Defense Cluster (permanently mounted, toggled via DOM ref!) */}
            <div ref={defenseClusterRef} style={{ zoom: controlSpacingScale, '--control-button-scale': controlButtonScale / controlSpacingScale } as React.CSSProperties} className="absolute inset-0 pointer-events-none [&>button]:pointer-events-auto [&>button]:[scale:var(--control-button-scale)]">
              {/* GANTI (upper-left arc) */}
              <button
                type="button"
                title="Ganti pemain (Q / Tab)"
                onPointerDown={(e) => {
                  tarkamAudio.unlock();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  switchGestureRef.current = { x: e.clientX, y: e.clientY };
                }}
                onPointerUp={(e) => {
                  const start = switchGestureRef.current;
                  if (start) {
                    const dx = e.clientX - start.x;
                    const dy = e.clientY - start.y;
                    const length = Math.hypot(dx, dy);
                    if (length >= 28) {
                      const aim = screenSwipeToPitchAim(dx, dy, passAimBasisRef.current);
                      inputRef.current.switchAimX = aim.x;
                      inputRef.current.switchAimZ = aim.z;
                    }
                  }
                  switchGestureRef.current = null;
                  inputRef.current.pendingSwitch = true;
                }}
                onPointerCancel={() => { switchGestureRef.current = null; }}
                onLostPointerCapture={() => { switchGestureRef.current = null; }}
                className="absolute top-[52px] left-[36px] w-[60px] h-[60px] rounded-full border-2 border-[#89B7E5]/90 bg-[#12202E]/78 text-[#F3EFE8] flex flex-col items-center justify-center shadow-lg active:scale-90 transition-transform cursor-pointer"
              >
                <ArrowRightLeft className="w-4 h-4 text-[#89B7E5]" />
                <span className="text-[9px] font-bold tracking-wide leading-none mt-0.5">GANTI</span>
              </button>

              {/* PRES 2 / Call Second Defender (top-right arc, hold) */}
              <button
                ref={teamPressBtnElRef}
                type="button"
                title="Panggil rekan mengejar bola (E / L)"
                onPointerDown={(e) => {
                  tarkamAudio.unlock();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  inputRef.current.teamPressBtn = true;
                  setTeamPressVisual(true);
                }}
                onPointerUp={() => {
                  inputRef.current.teamPressBtn = false;
                  setTeamPressVisual(false);
                }}
                onPointerCancel={() => {
                  inputRef.current.teamPressBtn = false;
                  setTeamPressVisual(false);
                }}
                onLostPointerCapture={() => { inputRef.current.teamPressBtn = false; setTeamPressVisual(false); }}
                className="absolute top-1.5 right-3 w-[60px] h-[60px] rounded-full border-2 flex flex-col items-center justify-center shadow-lg active:scale-90 transition-transform cursor-pointer"
                style={{
                  borderColor: 'rgba(110,197,160,0.9)',
                  backgroundColor: 'rgba(19,41,32,0.78)',
                  color: '#F3EFE8',
                }}
              >
                <span ref={teamPressIconRef} style={{ color: '#8FE0B9' }}>
                  <Users className="w-4 h-4" />
                </span>
                <span className="text-[8.5px] font-bold tracking-wide leading-none mt-0.5">PRES 2</span>
              </button>

              {/* TEKAN / Active Pressing (bottom-middle arc, hold) */}
              <button
                ref={pressBtnElRef}
                type="button"
                title="Tahan untuk pressing otomatis (Space)"
                onPointerDown={(e) => {
                  tarkamAudio.unlock();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  pressGestureRef.current = { x: e.clientX, y: e.clientY };
                  inputRef.current.pressBtn = true;
                  inputRef.current.sprintBtn = true;
                  setSprintVisual(true);
                  setPressVisual(true);
                }}
                onPointerUp={(e) => {
                  const start = pressGestureRef.current;
                  if (start) {
                    const dx = e.clientX - start.x;
                    const dy = e.clientY - start.y;
                    if (Math.hypot(dx, dy) > 28 && Math.abs(dx) > Math.abs(dy)) {
                      inputRef.current.matchUpSide = dx > 0 ? 1 : -1;
                      inputRef.current.matchUpTimer = 0.9;
                    }
                  }
                  pressGestureRef.current = null;
                  inputRef.current.pressBtn = false;
                  inputRef.current.sprintBtn = false;
                  setSprintVisual(false);
                  setPressVisual(false);
                }}
                onPointerCancel={() => {
                  pressGestureRef.current = null;
                  inputRef.current.pressBtn = false;
                  inputRef.current.sprintBtn = false;
                  setSprintVisual(false);
                  setPressVisual(false);
                }}
                onLostPointerCapture={() => { pressGestureRef.current = null; inputRef.current.pressBtn = false; inputRef.current.sprintBtn = false; setSprintVisual(false); setPressVisual(false); }}
                className="absolute bottom-2 left-[76px] w-[66px] h-[66px] rounded-full border-2 flex flex-col items-center justify-center shadow-xl active:scale-90 transition-transform cursor-pointer"
                style={{
                  borderColor: 'rgba(242,193,78,0.95)',
                  backgroundColor: 'rgba(42,32,16,0.80)',
                  color: '#F3EFE8',
                }}
              >
                <span ref={pressIconRef} style={{ color: '#F2C14E' }}>
                  <Shield className="w-5 h-5" />
                </span>
                <span className="text-[9px] font-bold tracking-wide leading-none mt-0.5">LARI + TEKAN</span>
              </button>

              {/* JURUS tetap tersedia saat bertahan; tap memakai jurus khas pemain, swipe memilih jurus lain. */}
              <button
                type="button"
                title="Jurus khas pemain (geser untuk memilih jurus)"
                onPointerDown={(e) => {
                  tarkamAudio.unlock();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  skillGestureRef.current = { x: e.clientX, y: e.clientY };
                }}
                onPointerUp={(e) => {
                  const start = skillGestureRef.current;
                  if (start) {
                    const direction = getSwipeDirection(start, e.clientX, e.clientY);
                    const skillByDirection: Partial<Record<'up' | 'down' | 'left' | 'right', TarkamSkillId>> = {
                      up: 'rainbow_flick', down: 'roulette', left: 'step_over', right: 'elastico',
                    };
                    inputRef.current.pendingSkillId = skillByDirection[direction as 'up' | 'down' | 'left' | 'right'] ?? null;
                  }
                  skillGestureRef.current = null;
                  inputRef.current.pendingSkill = true;
                }}
                onPointerCancel={() => { skillGestureRef.current = null; }}
                onLostPointerCapture={() => { skillGestureRef.current = null; }}
                className="absolute top-[52px] right-[76px] w-[52px] h-[52px] rounded-full border-2 border-[#F2C14E]/95 bg-[#291F0F]/88 text-[#F3EFE8] flex flex-col items-center justify-center shadow-lg active:scale-90 transition-transform cursor-pointer overflow-hidden"
              >
                <div ref={defenseSkillCdFillRef} className="absolute inset-0 origin-bottom bg-black/70" style={{ transform: 'scaleY(0)' }} />
                <Sparkles className="relative w-4 h-4 text-[#F2C14E]" />
                <span ref={defenseSkillLabelRef} className="relative text-[8px] font-bold tracking-wide leading-none mt-0.5">JURUS</span>
              </button>

              {/* TEKEL / Slide Tackle (primary large bottom-right, tap) */}
              <button
                type="button"
                title="Slide tackle (K)"
                onPointerDown={(e) => {
                  tarkamAudio.unlock();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  inputRef.current.pendingTackle = true;
                }}
                onPointerUp={() => { inputRef.current.pendingTackle = false; }}
                onPointerCancel={() => { inputRef.current.pendingTackle = false; }}
                onLostPointerCapture={() => { inputRef.current.pendingTackle = false; }}
                className="absolute bottom-1 right-0 w-[82px] h-[82px] rounded-full border-[3px] border-[#F06444] bg-[#3A1711]/86 text-white flex flex-col items-center justify-center shadow-2xl active:scale-92 transition-transform cursor-pointer overflow-hidden"
              >
                <div
                  ref={tackleCdFillRef}
                  className="absolute inset-0 origin-bottom bg-black/72"
                  style={{ transform: 'scaleY(0)' }}
                />
                <Crosshair className="relative w-6 h-6 text-[#FFD2C4]" />
                <span className="relative text-[11px] font-extrabold tracking-wide leading-none mt-1">TEKEL</span>
              </button>
            </div>
          </div>

          <div className="absolute top-2 right-2 z-30 flex flex-col items-end gap-1">
            <button type="button" onClick={() => setShowControlSettings((v) => !v)} className="px-3 py-1.5 rounded-md border border-[#6B5840] bg-[#181614]/95 text-[10px] font-bold text-[#F2C14E] shadow-lg">⚙ KONTROL</button>
            {showControlSettings && (
              <div className="w-[min(290px,88vw)] rounded-lg border border-[#514335] bg-[#171310]/96 p-3 shadow-2xl space-y-3">
                <div>
                  <p className="text-[10px] text-[#A89F94] mb-1">TIPE KONTROL</p>
                  <div className="grid grid-cols-2 gap-1">
                    <button type="button" onClick={() => setControlMode('three')} className={`rounded px-2 py-2 text-xs ${controlMode === 'three' ? 'bg-[#604323] text-[#FFE6A0]' : 'bg-[#29231D] text-[#CFC8BE]'}`}>3 Tombol</button>
                    <button type="button" onClick={() => setControlMode('four')} className={`rounded px-2 py-2 text-xs ${controlMode === 'four' ? 'bg-[#604323] text-[#FFE6A0]' : 'bg-[#29231D] text-[#CFC8BE]'}`}>4 Tombol</button>
                  </div>
                  <p className="text-[9px] text-[#A89F94] mt-1">3 tombol: dorong joystick hingga penuh untuk sprint. 4 tombol: gunakan tombol LARI.</p>
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor="tarkam-button-scale" className="text-[10px] text-[#A89F94]">UKURAN TOMBOL</label>
                    <span className="text-[10px] text-[#F2C14E]">{Math.round(controlButtonScale * 100)}%</span>
                  </div>
                  <input id="tarkam-button-scale" type="range" min="0.8" max="1.25" step="0.05" value={controlButtonScale} onChange={(e) => setControlButtonScale(Number(e.target.value))} className="w-full accent-[#F2C14E]" />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor="tarkam-control-spacing" className="text-[10px] text-[#A89F94]">JARAK ANTAR TOMBOL</label>
                    <span className="text-[10px] text-[#F2C14E]">{Math.round(controlSpacingScale * 100)}%</span>
                  </div>
                  <input id="tarkam-control-spacing" type="range" min="0.8" max="1.25" step="0.05" value={controlSpacingScale} onChange={(e) => setControlSpacingScale(Number(e.target.value))} className="w-full accent-[#F2C14E]" />
                  <button type="button" onClick={() => { setControlButtonScale(1); setControlSpacingScale(1); }} className="mt-1 w-full rounded px-2 py-1.5 text-[10px] bg-[#29231D] text-[#CFC8BE]">Reset tata letak kontrol</button>
                </div>
                <div>
                  <p className="text-[10px] text-[#A89F94] mb-1">POSISI JOYSTICK</p>
                  <div className="grid grid-cols-2 gap-1">
                    <button type="button" onClick={() => setJoystickMode('fixed')} className={`rounded px-2 py-2 text-xs ${joystickMode === 'fixed' ? 'bg-[#604323] text-[#FFE6A0]' : 'bg-[#29231D] text-[#CFC8BE]'}`}>Fix</button>
                    <button type="button" onClick={() => setJoystickMode('dynamic')} className={`rounded px-2 py-2 text-xs ${joystickMode === 'dynamic' ? 'bg-[#604323] text-[#FFE6A0]' : 'bg-[#29231D] text-[#CFC8BE]'}`}>Dynamic</button>
                  </div>
                </div>
                <div>
                  <p className="text-[10px] text-[#A89F94] mb-1">LAYOUT GAMEPAD</p>
                  <select value={gamepadLayout} onChange={(e) => setGamepadLayout(e.target.value as typeof gamepadLayout)} className="w-full rounded bg-[#29231D] border border-[#514335] px-2 py-2 text-xs text-white">
                    <option value="default">Default</option><option value="traditional">Tradisional</option><option value="classic">Klasik</option>
                  </select>
                  <p className={`text-[10px] mt-1 ${gamepadConnected ? 'text-[#8FE0B9]' : 'text-[#CFC8BE]'}`}>{gamepadConnected ? 'Stik terhubung · input aktif' : 'Stik belum terdeteksi · sambungkan Bluetooth lalu tekan tombol stik'}</p>
                </div>
                <p className="text-[9px] text-[#A89F94]">JOYSTICK: arah gerak. OPER: tap = umpan pendek, geser = arah umpan. TEROBOS: tap/geser = umpan terobosan ke arah geser. TEMBAK: tahan = tambah tenaga, geser = arah tembakan; juga untuk tendangan bebas/penalti. JURUS: tap = jurus khas saat dekat bola, tekel saat jauh; geser = pilih jurus. GANTI: tap = pemain terdekat, geser = pilih arah pemain. TEKAN: tahan = pressing otomatis; geser kiri/kanan = match-up. TEKEL: tap = tekel geser. GESER area lapangan = putar kamera.</p>
              </div>
            )}
          </div>

          {/* Collapsible Camera & Settings Dock */}
          <div className="absolute bottom-1 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[96%]">
            <button
              type="button"
              onClick={() => setDockOpen((v) => !v)}
              className="inline-flex items-center gap-1 px-3 py-0.5 rounded-t-md bg-[#181614]/94 border border-b-0 border-[#342F2A] text-[10px] font-medium text-[#CFC8BE] hover:text-[#F3EFE8] cursor-pointer"
            >
              {dockOpen ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
              <span>{dockOpen ? 'Tutup Pengaturan' : 'Kamera & Aturan'}</span>
            </button>
            {dockOpen && (
              <div className="flex items-center gap-2 overflow-x-auto tarkam-scroll px-3 py-2 rounded-lg bg-[#181614]/95 border border-[#342F2A] shadow-xl">
                <select
                  value={camPreset}
                  onChange={(e) => setCamPreset(e.target.value as CamPreset)}
                  className="px-2 py-1 text-xs rounded-md border border-[#35302B] bg-[#211E1B] text-[#F3EFE8] cursor-pointer"
                  aria-label="Sudut kamera"
                >
                  <option value="broadcast">Kamera Wide PS / TV</option>
                  <option value="total">Kamera Total Football</option>
                  <option value="isometric">Kamera Isometric</option>
                  <option value="pro">Kamera Pro Dekat</option>
                </select>
                <button
                  type="button"
                  onClick={() => setShowAiLabels((v) => !v)}
                  className={`px-2.5 py-1 text-xs rounded-md border whitespace-nowrap cursor-pointer ${
                    showAiLabels
                      ? 'border-[#F2C14E]/70 bg-[#2C2418] text-[#F2C14E]'
                      : 'border-[#35302B] bg-[#211E1B] text-[#CFC8BE]'
                  }`}
                >
                  Nama Pemain
                </button>
                <button
                  type="button"
                  onClick={() => setShowCommentary((v) => !v)}
                  className={`px-2.5 py-1 text-xs rounded-md border whitespace-nowrap cursor-pointer ${
                    showCommentary
                      ? 'border-[#66D9B8]/70 bg-[#102924] text-[#8FE0B9]'
                      : 'border-[#35302B] bg-[#211E1B] text-[#CFC8BE]'
                  }`}
                >
                  Teks Komentator
                </button>
                <button
                  type="button"
                  onClick={() => {
                    tarkamAudio.unlock();
                    setVoiceCommentary((v) => {
                      const next = !v;
                      if (next && !muted) {
                        tarkamCommentator.voiceEnabled = true;
                        tarkamCommentator.prefetchEssentials();
                      } else {
                        tarkamCommentator.stopVoice();
                      }
                      return next;
                    });
                  }}
                  className={`px-2.5 py-1 text-xs rounded-md border whitespace-nowrap cursor-pointer ${
                    voiceCommentary && !muted
                      ? 'border-[#F2C14E]/70 bg-[#2C2418] text-[#F2C14E]'
                      : 'border-[#35302B] bg-[#211E1B] text-[#CFC8BE]'
                  }`}
                >
                  Suara Komentator
                </button>
                <button
                  type="button"
                  onClick={() => setShowGoalBoxes((v) => !v)}
                  className={`px-2.5 py-1 text-xs rounded-md border whitespace-nowrap cursor-pointer ${
                    showGoalBoxes
                      ? 'border-[#D95333]/70 bg-[#2D1B17] text-[#F59B82]'
                      : 'border-[#35302B] bg-[#211E1B] text-[#CFC8BE]'
                  }`}
                >
                  Box Gawang
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setTimeOfDay((t) => (t === 'maghrib' ? 'sore' : t === 'sore' ? 'siang' : 'maghrib'))
                  }
                  className="px-2.5 py-1 text-xs rounded-md border border-[#35302B] bg-[#211E1B] text-[#F3EFE8] whitespace-nowrap cursor-pointer"
                >
                  {timeOfDay === 'maghrib' ? 'Mode Maghrib' : timeOfDay === 'sore' ? 'Sore' : 'Siang'}
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

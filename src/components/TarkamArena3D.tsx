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
import {
  GOAL_CELEBRATION_LABELS,
  getCharacterCelebrationStyle,
  getCharacterSignatureSkill,
  pickGoalCelebration,
  type GoalCelebrationKind,
} from '../lib/characterSignatures';
import {
  createGroundMaterial,
  createLabelSprite,
  createOuterGrassTexture,
  createRedEarthPitchTexture,
  createSoccerBallTexture,
  createSoftShadowTexture,
  createVillageGrassTufts,
  updateLabelSpriteInPlace,
} from '../lib/tarkamTextures';
import { tarkamAudio } from '../lib/tarkamAudio';
import { getThroughGestureMode, screenSwipeToPitchAim, type PitchCameraBasis } from '../lib/passAim';
import {
  isPassTargetInAimCone,
  isPassTargetInWideFallbackCone,
  isAvailableToReceive,
} from '../lib/passTargeting';
import { computeActiveOffBallOffset, evaluateTeammateCallForBall } from '../lib/offBallMovement';
import {
  classifyActionSwipe,
  computeActiveDefenseTarget,
  findNearestTurnoverDefenderId,
  pickReplayClipKey,
} from '../lib/defenseTactics';
import { canChallengeForPossession, canTrapBall, getBallTrapRadius } from '../lib/ballControl';
import { getFirstTouchSettleHeight } from '../lib/firstTouch';
import { getPlayerSeparationCorrection } from '../lib/playerCollision';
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
import {
  classifyBodyControlPart,
  computeGoalSeekingShotDirection,
  getFoulRestartKind,
  isKeeperHandlingOutsideBox,
  isOutfieldHandballContact,
  shouldKeeperCatchShot,
} from '../lib/handballAndBodyRules';
import {
  getGoalkeeperInterceptTarget,
  getGroundedKeeperDiveOffset,
  getKeeperDiveArcHeight,
  getKeeperDiveBodyRoll,
  shouldGoalkeeperDiveAtShot,
} from '../lib/goalkeeperMotion';
import {
  classifyKickMotion,
  computeDribbleBallAnchor,
  computeFirstTouchBodyPose,
  computeTurnRate,
  evaluateLocomotion,
  planKeeperDistribution,
  type FirstTouchPart,
} from '../lib/footballMotionEngine';
import {
  classifyAerialAction,
  classifyKickTechnique,
  computeFullBodyFallReaction,
  selectFallAndGetup,
  type FallVariant,
  type GetupStyle,
  type HeaderVariant,
} from '../lib/footballBiomechanics';
import {
  FALL_STYLE_LABELS,
  computeFallPose,
  pickFallStyle,
  type FallStyle,
} from '../lib/fallPhysics';
import { getSurfaceGroundDrag, predictGroundBallFlightTime, predictGroundBallPosition } from '../lib/groundBallTrajectory';
import { BALL_GRAVITY, getBallHeightAtTime, getBallTimeToHeight } from '../lib/ballFlight';
import { advancePlayerStamina } from '../lib/stamina';
import { getDribbleDistanceDelta } from '../lib/dribbleDistance';
import { getCarrierBoundaryRestart } from '../lib/carrierBoundaryRules';
import { canPerformBicycleKick } from '../lib/skillRules';
import { tarkamCommentator, type CommentaryEvent } from '../lib/tarkamCommentator';
import {
  computeHeaderActionEligibility,
  computeImpactResponse,
  computePassErrorRad,
  computeSaveQualityScore,
  computeShotDecision,
  computeThroughPassLead,
  getFullPlayerAttributes,
  type FullPlayerAttributes,
} from '../lib/playerAttributes';
import {
  buildRiggedPlayerModel,
  buildRiggedSpectatorModel,
  getLoadedRiggedGltfs,
  playRiggedAnim,
  preloadRiggedCharacters,
  resetRigToClip,
  setReplayRigPose,
  setRiggedSpectatorCheering,
  type RiggedPlayerVisual,
} from '../lib/tarkamRiggedModels';

// Konstanta lapangan skala PES 2013 yang seimbang & responsif (72 x 46m)
const PITCH_HALF_L = 36.0;
const PITCH_HALF_W = 23.0;
const GOAL_HALF_W = 4.4;
const GOAL_HEIGHT = 2.85;
const BALL_RADIUS = 0.165;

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
type AIState = 'CHASE_BALL' | 'SUPPORT_SPACE' | 'CALL_BALL' | 'GK_TRACK' | 'STUNNED' | 'THROW_TAKE' | 'THROW_RECV' | 'WAIT_RESTART';
type MatchPhase = 'MENU' | 'KICKOFF' | 'PLAYING' | 'HALFTIME' | 'GOAL' | 'REPLAY' | 'OUT_EVENT' | 'PENALTIES' | 'ENDED';
type TimeOfDay = 'maghrib' | 'sore' | 'siang';
type TeamPreset = 'kampung' | 'rt';
type CamPreset = 'total' | 'broadcast' | 'isometric' | 'pro';
type FormatPreset = '3v3' | '5v5' | '6v6';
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
  t: number;
  ball: { x: number; y: number; z: number; rx: number; ry: number; rz: number };
  camera: { x: number; y: number; z: number; fx: number; fy: number; fz: number };
  players: Array<{
    id: number;
    x: number;
    y: number;
    z: number;
    yaw: number;
    anim: 'idle' | 'walk' | 'run' | 'slide' | 'save' | 'kick' | 'fall';
    spd: number;
    bodyYOffset: number;
    airY?: number;
    fallStyle?: FallStyle;
    fallProgress?: number;
  }>;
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
  airY: number;
  airVy: number;
  stunTimer: number;
  fallStyle: FallStyle;
  fallDuration: number;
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
  fullAttrs: FullPlayerAttributes;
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
  wantsPass: boolean;
  callPassTimer: number;
  callRing: THREE.Mesh;
  lastReceivedFromId: number;
  lastReceivedAt: number;
  prevMoveSpeed: number;
  accelSmoothed: number;
  prevFacingX: number;
  prevFacingZ: number;
  turnRateSmoothed: number;
  firstTouchPart: FirstTouchPart;
  firstTouchAnimTimer: number;
  firstTouchAnimDur: number;
  kickFollowTimer: number;
  kickFollowPitchX: number;
  kickFollowYawY: number;
  gkDistributeTimer: number;
  headerVariant: HeaderVariant;
  headerContactHeight: number;
  fallVariant: FallVariant;
  getupStyle: GetupStyle;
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
  const name = kidName.toUpperCase();
  if (state === 'THROW_TAKE') return { text: 'LEMPAR', bg: 'rgba(217,83,51,0.88)', fg: '#FFFFFF' };
  if (state === 'THROW_RECV') return { text: 'TERIMA', bg: 'rgba(29,102,70,0.88)', fg: '#FFE066' };
  if (isCtrl) return { text: name, bg: 'rgba(217,83,51,0.9)', fg: '#FFFFFF' };
  if (state === 'CALL_BALL') return { text: 'MINTA!', bg: 'rgba(15,61,49,0.86)', fg: '#7BFFCA' };
  if (state === 'STUNNED') return { text: name, bg: 'rgba(98,30,22,0.82)', fg: '#FFB0A0' };
  return { text: name, bg: 'rgba(16,24,20,0.62)', fg: '#E6F2EC' };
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
  const [replayKind, setReplayKind] = useState<'GOAL' | 'FOUL' | 'MISS' | null>(null);

  // Game config (Default: 6v6 = 1 Kiper + 2 Bek + 1 Gelandang + 1 Sayap + 1 Penyerang)
  const [format, setFormat] = useState<FormatPreset>('6v6');
  const [teamPreset, setTeamPreset] = useState<TeamPreset>('kampung');
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('maghrib');
  const [camPreset, setCamPreset] = useState<CamPreset>('broadcast');
  const [matchDuration, setMatchDuration] = useState<180 | 240 | 300>(240);
  const [difficulty, setDifficulty] = useState<DifficultyLevel>(1);
  const [gameSpeed, setGameSpeed] = useState<0.75 | 1 | 1.25 | 1.5>(1);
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
  type ControlButtonKey =
    | 'joystick'
    | 'oper'
    | 'terobos'
    | 'tembak'
    | 'jurus'
    | 'lari'
    | 'ganti_top'
    | 'ganti'
    | 'pres2'
    | 'tekan'
    | 'tekel'
    | 'jurus_def';
  type ButtonOffsetMap = Partial<Record<ControlButtonKey, { x: number; y: number }>>;
  type ButtonNumberMap = Partial<Record<ControlButtonKey, number>>;
  const [buttonOffsets, setButtonOffsets] = useState<ButtonOffsetMap>({});
  const [buttonScales, setButtonScales] = useState<ButtonNumberMap>({});
  const [buttonOpacities, setButtonOpacities] = useState<ButtonNumberMap>({});
  const [selectedControlKey, setSelectedControlKey] = useState<ControlButtonKey | null>(null);
  const CONTROL_KEY_LABELS: Record<ControlButtonKey, string> = {
    joystick: 'Joystick',
    oper: 'Oper',
    terobos: 'Terobos',
    tembak: 'Tembak',
    jurus: 'Jurus',
    lari: 'Lari',
    ganti_top: 'Ganti',
    ganti: 'Ganti',
    pres2: 'Press 2',
    tekan: 'Tekan',
    tekel: 'Tekel',
    jurus_def: 'Jurus',
  };
  const [editClusterTab, setEditClusterTab] = useState<'attack' | 'defense'>('attack');
  const [showMenuControlSettings, setShowMenuControlSettings] = useState(false);
  const [editControlLayout, setEditControlLayout] = useState(false);
  const controlLayoutHydratedRef = useRef(false);
  const btnDragRef = useRef<{
    key: ControlButtonKey;
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    rectLeft: number;
    rectRight: number;
    rectTop: number;
    rectBottom: number;
  } | null>(null);
  const beginBtnDrag = (key: ControlButtonKey, e: ReactPointerEvent<HTMLElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setSelectedControlKey(key);
    const cur = buttonOffsets[key] ?? { x: 0, y: 0 };
    const rect = e.currentTarget.getBoundingClientRect();
    btnDragRef.current = {
      key,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: cur.x,
      originY: cur.y,
      rectLeft: rect.left - cur.x,
      rectRight: rect.right - cur.x,
      rectTop: rect.top - cur.y,
      rectBottom: rect.bottom - cur.y,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events without capture support
    }
  };
  const moveBtnDrag = (e: ReactPointerEvent<HTMLElement>) => {
    const drag = btnDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    const rawX = drag.originX + (e.clientX - drag.startX);
    const rawY = drag.originY + (e.clientY - drag.startY);
    const pad = 6;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
    const minX = Math.min(-20, pad - drag.rectLeft);
    const maxX = Math.max(20, vw - pad - drag.rectRight);
    const minY = Math.min(-20, pad - drag.rectTop);
    const maxY = Math.max(20, vh - pad - drag.rectBottom);
    const nextX = THREE.MathUtils.clamp(Math.round(rawX), minX, maxX);
    const nextY = THREE.MathUtils.clamp(Math.round(rawY), minY, maxY);
    setButtonOffsets((prev) => ({ ...prev, [drag.key]: { x: nextX, y: nextY } }));
  };
  const endBtnDrag = (e: ReactPointerEvent<HTMLElement>) => {
    if (btnDragRef.current?.pointerId !== e.pointerId) return;
    btnDragRef.current = null;
    e.stopPropagation();
  };
  useEffect(() => {
    const clearDragOnBlur = () => {
      btnDragRef.current = null;
    };
    window.addEventListener('blur', clearDragOnBlur);
    window.addEventListener('pointercancel', clearDragOnBlur);
    return () => {
      window.removeEventListener('blur', clearDragOnBlur);
      window.removeEventListener('pointercancel', clearDragOnBlur);
    };
  }, []);
  const getBtnTransform = (key: ControlButtonKey): React.CSSProperties => {
    const off = buttonOffsets[key];
    const perScale = buttonScales[key];
    const perOpacity = buttonOpacities[key];
    const isSelected = editControlLayout && selectedControlKey === key;
    const style: React.CSSProperties = {};
    if (off && (off.x !== 0 || off.y !== 0)) {
      style.translate = `${off.x}px ${off.y}px`;
    }
    if (perScale !== undefined && Math.abs(perScale - 1) > 0.001) {
      style.scale = String(perScale);
    }
    style.opacity = perOpacity !== undefined ? perOpacity : controlOpacity;
    if (isSelected) {
      style.boxShadow = '0 0 0 2px #FFE6A0, 0 0 18px rgba(242,193,78,0.85)';
      style.zIndex = 45;
    }
    return style;
  };
  const resetAllButtonPositions = () => {
    setControlButtonScale(1);
    setControlSpacingScale(1);
    setControlOpacity(0.82);
    setControlOffsetX(0);
    setControlOffsetY(0);
    setJoystickSize(1);
    setJoystickOffsetX(0);
    setJoystickOffsetY(0);
    setButtonOffsets({});
    setButtonScales({});
    setButtonOpacities({});
    setSelectedControlKey(null);
  };
  const applyControlPreset = (preset: 'balanced' | 'compact' | 'wide') => {
    setEditControlLayout(false);
    setControlOffsetX(0);
    setControlOffsetY(0);
    setJoystickOffsetX(0);
    setJoystickOffsetY(0);
    setButtonOffsets({});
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
      const savedSpeed = Number(localStorage.getItem('tarkam-game-speed'));
      if (savedSpeed === 0.75 || savedSpeed === 1 || savedSpeed === 1.25 || savedSpeed === 1.5) {
        setGameSpeed(savedSpeed);
      }
      const saved = localStorage.getItem('tarkam-control-layout-v2');
      if (saved) {
        const v = JSON.parse(saved) as Record<string, unknown>;
        if (typeof v.button === 'number' && Number.isFinite(v.button)) setControlButtonScale(THREE.MathUtils.clamp(v.button, 0.8, 1.3));
        if (typeof v.spacing === 'number' && Number.isFinite(v.spacing)) setControlSpacingScale(THREE.MathUtils.clamp(v.spacing, 0.75, 1.3));
        if (typeof v.opacity === 'number' && Number.isFinite(v.opacity)) setControlOpacity(THREE.MathUtils.clamp(v.opacity, 0.25, 1));
        if (typeof v.offsetX === 'number' && Number.isFinite(v.offsetX)) setControlOffsetX(THREE.MathUtils.clamp(v.offsetX, -60, 60));
        if (typeof v.offsetY === 'number' && Number.isFinite(v.offsetY)) setControlOffsetY(THREE.MathUtils.clamp(v.offsetY, -60, 60));
        if (typeof v.joySize === 'number' && Number.isFinite(v.joySize)) setJoystickSize(THREE.MathUtils.clamp(v.joySize, 0.8, 1.25));
        if (typeof v.joyX === 'number' && Number.isFinite(v.joyX)) setJoystickOffsetX(THREE.MathUtils.clamp(v.joyX, -60, 60));
        if (typeof v.joyY === 'number' && Number.isFinite(v.joyY)) setJoystickOffsetY(THREE.MathUtils.clamp(v.joyY, -60, 60));
        if (v.buttons && typeof v.buttons === 'object') {
          const raw = v.buttons as Record<string, { x?: number; y?: number }>;
          const cleaned: ButtonOffsetMap = {};
          for (const [k, pt] of Object.entries(raw)) {
            if (pt && typeof pt.x === 'number' && typeof pt.y === 'number' && Number.isFinite(pt.x) && Number.isFinite(pt.y)) {
              cleaned[k as ControlButtonKey] = {
                x: THREE.MathUtils.clamp(Math.round(pt.x), -260, 260),
                y: THREE.MathUtils.clamp(Math.round(pt.y), -220, 220),
              };
            }
          }
          setButtonOffsets(cleaned);
        }
        if (v.buttonScales && typeof v.buttonScales === 'object') {
          const cleaned: ButtonNumberMap = {};
          for (const [k, val] of Object.entries(v.buttonScales as Record<string, unknown>)) {
            if (typeof val === 'number' && Number.isFinite(val)) {
              cleaned[k as ControlButtonKey] = THREE.MathUtils.clamp(val, 0.65, 1.55);
            }
          }
          setButtonScales(cleaned);
        }
        if (v.buttonOpacities && typeof v.buttonOpacities === 'object') {
          const cleaned: ButtonNumberMap = {};
          for (const [k, val] of Object.entries(v.buttonOpacities as Record<string, unknown>)) {
            if (typeof val === 'number' && Number.isFinite(val)) {
              cleaned[k as ControlButtonKey] = THREE.MathUtils.clamp(val, 0.25, 1);
            }
          }
          setButtonOpacities(cleaned);
        }
      }
    } catch { /* Ignore invalid local control preferences. */ }
    controlLayoutHydratedRef.current = true;
  }, []);

  useEffect(() => {
    if (!controlLayoutHydratedRef.current) return;
    try {
      localStorage.setItem('tarkam-control-layout-v2', JSON.stringify({
        button: controlButtonScale,
        spacing: controlSpacingScale,
        opacity: controlOpacity,
        offsetX: controlOffsetX,
        offsetY: controlOffsetY,
        joySize: joystickSize,
        joyX: joystickOffsetX,
        joyY: joystickOffsetY,
        buttons: buttonOffsets,
        buttonScales,
        buttonOpacities,
      }));
    } catch { /* Controls remain usable when storage is unavailable. */ }
  }, [controlButtonScale, controlSpacingScale, controlOpacity, controlOffsetX, controlOffsetY, joystickSize, joystickOffsetX, joystickOffsetY, buttonOffsets, buttonScales, buttonOpacities]);

  useEffect(() => {
    try { localStorage.setItem('tarkam-game-speed', String(gameSpeed)); }
    catch { /* Ignore storage issues. */ }
  }, [gameSpeed]);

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
  const replayTimeRef = useRef<HTMLSpanElement>(null);
  const replayBarRef = useRef<HTMLDivElement>(null);
  const replayIntroRef = useRef<HTMLDivElement>(null);
  const replayIntroLabelRef = useRef<HTMLParagraphElement>(null);
  const replayIntroSubRef = useRef<HTMLParagraphElement>(null);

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
    } else if (inputRef.current.charging && flagsRef.current.phase !== 'PLAYING' && flagsRef.current.phase !== 'OUT_EVENT') {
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
    teamNames: undefined as [string, string] | undefined,
    camPreset: 'broadcast' as CamPreset,
    matchDuration: 240 as 90 | 180 | 240 | 300,
    format: '6v6' as FormatPreset,
    difficulty: 1 as DifficultyLevel,
    gameSpeed: 1 as 0.75 | 1 | 1.25 | 1.5,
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
    command: '' as '' | 'START' | 'MENU' | 'RESTART' | 'SKIP_REPLAY',
  });

  const joyZoneRef = useRef<HTMLDivElement>(null);
  const joyPointerId = useRef<number | null>(null);
  const gamepadButtonsRef = useRef<boolean[]>([]);
  const gamepadActiveRef = useRef(false);
  const passGestureRef = useRef<{ x: number; y: number } | null>(null);
  const passModeLabelRef = useRef<HTMLSpanElement>(null);
  const throughGestureRef = useRef<{ x: number; y: number; startedAt: number } | null>(null);
  const throughModeLabelRef = useRef<HTMLSpanElement>(null);
  const shotModeLabelRef = useRef<HTMLSpanElement>(null);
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
    flagsRef.current.teamNames = teamNames;
    flagsRef.current.camPreset = camPreset;
    flagsRef.current.matchDuration = trainingDrill ? 90 : matchDuration;
    flagsRef.current.format = format;
    flagsRef.current.difficulty = difficulty;
    flagsRef.current.gameSpeed = gameSpeed;
    flagsRef.current.controlMode = controlMode;
  }, [phase, paused, showAiLabels, showGoalBoxes, timeOfDay, teamPreset, teamNames, camPreset, matchDuration, trainingDrill, format, difficulty, gameSpeed, controlMode]);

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
    if (!editControlLayout) return;
    const showAttack = editClusterTab === 'attack';
    if (attackClusterRef.current) attackClusterRef.current.classList.toggle('hidden', !showAttack);
    if (defenseClusterRef.current) defenseClusterRef.current.classList.toggle('hidden', showAttack);
    if (gantiTopBtnRef.current) gantiTopBtnRef.current.classList.toggle('hidden', !showAttack);
    return () => {
      applyPossessionUi(Boolean(inputRef.current.teamHasBall), true);
    };
  }, [editControlLayout, editClusterTab]);

  useEffect(() => {
    let timer = 0;
    let active = true;
    const poll = () => {
      if (!active) return;
      const pad = Array.from(navigator.getGamepads?.() ?? []).find((candidate) => candidate?.connected) ?? null;
      setGamepadConnected(Boolean(pad));
      const inp = inputRef.current;
      const canPollPad = Boolean(
        pad &&
          (flagsRef.current.phase === 'PLAYING' || flagsRef.current.phase === 'OUT_EVENT') &&
          !flagsRef.current.paused
      );
      if (canPollPad && pad) {
        gamepadActiveRef.current = true;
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
        if (pressed(layout.switch) && (!inp.teamHasBall || flagsRef.current.phase === 'OUT_EVENT')) inp.pendingSwitch = true;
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
      } else if (gamepadActiveRef.current) {
        // Only clear inputs when a previously active gamepad disconnects or pauses,
        // never wipe held touch joystick / LARI+TEKAN / keyboard inputs every 50ms.
        gamepadActiveRef.current = false;
        inp.joyX = 0; inp.joyY = 0; inp.sprintBtn = false; inp.pressBtn = false; inp.teamPressBtn = false;
        inp.gamepadShootHeld = false; gamepadButtonsRef.current = [];
      }
      timer = window.setTimeout(poll, 50);
    };
    poll();
    const onConnect = () => setGamepadConnected(true);
    const onDisconnect = () => {
      setGamepadConnected(false);
      gamepadActiveRef.current = false;
      gamepadButtonsRef.current = [];
      clearHeldInputs();
    };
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

      if (curPh === 'REPLAY') {
        if ((e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') && !e.repeat) {
          e.preventDefault();
          inputRef.current.command = 'SKIP_REPLAY';
        }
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
        if (curPh === 'OUT_EVENT') inputRef.current.pendingSwitch = true;
        else if (attacking) inputRef.current.pendingThrough = true;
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
    renderer.toneMappingExposure = 1.28;
    const isCompactViewport = window.innerWidth < 900 || window.matchMedia?.('(pointer: coarse)').matches;
    const maxPixelRatio = isSoftwareGl ? 0.9 : Math.min(window.devicePixelRatio || 1, isCompactViewport ? 1.25 : 1.5);
    // Never drop below native 1.0x DPR on real devices so visuals stay razor-sharp Full HD.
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
    scene.fog = new THREE.FogExp2(0xdfb282, 0.0020);

    // Anime-film Golden-Hour Sky Dome with Drifting Cumulus Clouds & Glowing Sun Disc
    const skyUniforms = {
      uTopColor: { value: new THREE.Color(0x2862a8) },
      uMidColor: { value: new THREE.Color(0xeb9e62) },
      uBottomColor: { value: new THREE.Color(0xfbd396) },
      uSunDir: { value: new THREE.Vector3(-0.62, 0.24, -0.74).normalize() },
      uSunColor: { value: new THREE.Color(0xfff0c2) },
      uCloudTint: { value: new THREE.Color(0xfff3de) },
      uTime: { value: 0 },
    };
    const skyGeo = new THREE.SphereGeometry(240, 28, 18);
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
        uniform vec3 uCloudTint;
        uniform float uTime;
        varying vec3 vWorldDir;
        void main() {
          vec3 d = normalize(vWorldDir);
          float h = clamp(d.y, 0.0, 1.0);
          vec3 col = mix(uBottomColor, uMidColor, smoothstep(0.0, 0.25, h));
          col = mix(col, uTopColor, smoothstep(0.22, 0.82, h));
          float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
          col += uSunColor * (pow(sunDot, 9.0) * 0.30 + pow(sunDot, 160.0) * 1.2);
          // Fast 2-layer analytical anime cumulus clouds (~10x lighter than 4-octave fbm at 1080p)
          if (d.y > 0.03) {
            vec2 uv = d.xz / (d.y + 0.20) * 1.45 + vec2(uTime * 0.012, uTime * 0.004);
            float w1 = sin(uv.x * 1.7 + sin(uv.y * 1.3) * 0.9) * cos(uv.y * 1.5 - cos(uv.x * 1.1) * 0.7);
            float w2 = sin(uv.x * 3.1 - uv.y * 2.4 + 1.2) * 0.42;
            float n = 0.5 + 0.36 * w1 + 0.20 * w2;
            float cMask = smoothstep(0.46, 0.74, n) * smoothstep(0.03, 0.18, d.y) * smoothstep(0.95, 0.42, d.y);
            vec3 cloudRim = mix(uCloudTint, uSunColor, 0.35 + pow(sunDot, 4.0) * 0.55);
            vec3 cloudShade = mix(uMidColor * 0.82, cloudRim, smoothstep(0.48, 0.80, n));
            col = mix(col, cloudShade, cMask * 0.70);
          }
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    scene.add(skyDome);

    const camera = new THREE.PerspectiveCamera(42, mount.clientWidth / Math.max(1, mount.clientHeight), 0.2, 340);
    camera.position.set(0, 19.6, 36.2);
    camera.lookAt(0, 0.2, 0);
    // Drag on the open pitch to orbit the 3D scene through a full 360 degrees.
    let cameraOrbitYaw = 0;
    let cameraOrbitPitch = 0;
    let cameraOrbitPointerId: number | null = null;
    let cameraOrbitLastX = 0;
    let cameraOrbitLastY = 0;
    const onCameraOrbitDown = (event: PointerEvent) => {
      if (
        flagsRef.current.phase === 'MENU' ||
        flagsRef.current.phase === 'ENDED' ||
        flagsRef.current.phase === 'OUT_EVENT' ||
        event.button !== 0
      ) return;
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
      cameraOrbitPitch = THREE.MathUtils.clamp(cameraOrbitPitch + dy * 0.0035, -0.22, 0.25);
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
      const pitch = THREE.MathUtils.clamp(Math.atan2(dy, Math.hypot(dx, dz)) + cameraOrbitPitch, 0.14, 1.15);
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

    // Extended surrounding lush village grass (scaled for 72x46m arena)
    const outerGround = new THREE.Mesh(
      new THREE.PlaneGeometry(380, 320),
      createGroundMaterial(outerGrassTex)
    );
    outerGround.rotation.x = -Math.PI / 2;
    outerGround.position.y = -0.04;
    outerGround.receiveShadow = true;
    scene.add(outerGround);

    // Distant rolling tropical village hills wrapping the horizon
    const distantHills = buildDistantHills();
    distantHills.scale.set(1.22, 1.12, 1.22);
    scene.add(distantHills);

    // Warm sunlit golden dust motes drifting across the field (single draw call, tuned for 60 FPS!)
    const moteCount = 56;
    const motePositions = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePositions[i * 3] = (Math.random() - 0.5) * 76;
      motePositions[i * 3 + 1] = 0.8 + Math.random() * 5.8;
      motePositions[i * 3 + 2] = (Math.random() - 0.5) * 48;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
    const moteMat = new THREE.PointsMaterial({
      color: 0xffdf9a,
      size: 0.18,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    const dustMotes = new THREE.Points(moteGeo, moteMat);
    scene.add(dustMotes);

    // Authentic red-earth village pitch (tanah merah kecokelatan) aligned mathematically to 72x46m
    const pitchMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(PITCH_HALF_L * 2 + 4.17, PITCH_HALF_W * 2 + 3.73),
      new THREE.MeshLambertMaterial({ map: pitchTex })
    );
    pitchMesh.rotation.x = -Math.PI / 2;
    pitchMesh.position.y = 0;
    pitchMesh.receiveShadow = true;
    scene.add(pitchMesh);

    // Real 3D instanced grass tufts (only 2 draw calls total for crisp Android 60 FPS!)
    const villageGrass = createVillageGrassTufts(PITCH_HALF_L, PITCH_HALF_W);
    scene.add(villageGrass.group);

    // Bamboo goals
    const goal0 = buildGoalModel(0, GOAL_HALF_W, GOAL_HEIGHT);
    goal0.group.position.set(-PITCH_HALF_L, 0, 0);
    scene.add(goal0.group);

    const goal1 = buildGoalModel(1, GOAL_HALF_W, GOAL_HEIGHT);
    goal1.group.rotation.y = Math.PI;
    goal1.group.position.set(PITCH_HALF_L, 0, 0);
    scene.add(goal1.group);

    // Corner flags (animated swaying in wind)
    const cornerFlagGroups: THREE.Group[] = [];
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
      cornerFlagGroups.push(f);
    });

    // Bamboo fences + 17-an festival bunting flags along far sideline!
    const northFence = buildBambooFenceSegment(PITCH_HALF_L * 2 + 4.2);
    northFence.position.set(0, 0, -PITCH_HALF_W - 2.9);
    scene.add(northFence);
    const southFence = buildBambooFenceSegment(PITCH_HALF_L * 2 + 4.2);
    southFence.position.set(0, 0, PITCH_HALF_W + 3.0);
    scene.add(southFence);

    const poleMat = new THREE.MeshStandardMaterial({ color: 0x9b7e4e, roughness: 0.85 });
    for (const px of [-34.5, -11.5, 11.5, 34.5]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.085, 5.2, 6), poleMat);
      pole.position.set(px, 2.6, -PITCH_HALF_W - 2.95);
      scene.add(pole);
    }
    const buntingL = buildBuntingLine(23);
    buntingL.position.set(-23.0, 4.95, -PITCH_HALF_W - 2.95);
    const buntingM = buildBuntingLine(23);
    buntingM.position.set(0, 4.95, -PITCH_HALF_W - 2.95);
    const buntingR = buildBuntingLine(23);
    buntingR.position.set(23.0, 4.95, -PITCH_HALF_W - 2.95);
    const stringLightsL = buildStringLights(23);
    stringLightsL.group.position.set(-23.0, 4.64, -PITCH_HALF_W - 2.95);
    const stringLightsM = buildStringLights(23);
    stringLightsM.group.position.set(0, 4.64, -PITCH_HALF_W - 2.95);
    const stringLightsR = buildStringLights(23);
    stringLightsR.group.position.set(23.0, 4.64, -PITCH_HALF_W - 2.95);
    scene.add(buntingL, buntingM, buntingR, stringLightsL.group, stringLightsM.group, stringLightsR.group);

    // Rich anime-character kampung spectators cheering along far fence & flanks (20 distinct characters for crisp 60 FPS!)
    const spectators: { mesh: THREE.Group; baseY: number; phase: number }[] = [];
    const specColors = [0xe8a832, 0x3b82f6, 0xec4899, 0x22c55e, 0xf97316, 0xf3efe8, 0xef4444, 0x8b5cf6, 0x14b8a6, 0xfacc15];
    for (let i = 0; i < 16; i++) {
      const sx = -32.2 + i * 4.28 + (i % 2 === 0 ? -0.35 : 0.35);
      const kid = buildSpectatorKid(specColors[i % specColors.length], i);
      const backRow = i % 3 === 0 ? -0.78 : 0;
      kid.position.set(sx, 0, -PITCH_HALF_W - 3.65 + backRow);
      scene.add(kid);
      spectators.push({ mesh: kid, baseY: 0, phase: i * 0.82 });
    }
    const wingSpecCoords: [number, number, number][] = [
      [-PITCH_HALF_L - 3.1, -13.5, Math.PI * 0.48],
      [-PITCH_HALF_L - 3.1, 11.5, Math.PI * 0.46],
      [PITCH_HALF_L + 3.1, -13.0, -Math.PI * 0.48],
      [PITCH_HALF_L + 3.1, 11.0, -Math.PI * 0.46],
    ];
    wingSpecCoords.forEach(([sx, sz, ry], idx) => {
      const kid = buildSpectatorKid(specColors[(idx + 4) % specColors.length], 16 + idx);
      kid.position.set(sx, 0, sz);
      kid.rotation.y = ry;
      scene.add(kid);
      spectators.push({ mesh: kid, baseY: 0, phase: (16 + idx) * 0.77 });
    });

    // Kampung houses & mango trees scaled cleanly around the 72x46m pitch
    const houseConfigs = [
      { x: -34.0, z: -33.2, rot: 0, wall: 0xe6dcc8, roof: 0xa44c33 },
      { x: -8.2, z: -34.2, rot: 0.04, wall: 0xd9cbb2, roof: 0x8f412e },
      { x: 19.0, z: -33.0, rot: -0.05, wall: 0xc8d2be, roof: 0x9b4831 },
      { x: -47.2, z: -9.0, rot: Math.PI / 2, wall: 0xe2d4ba, roof: 0xa24d34 },
      { x: 47.2, z: -7.5, rot: -Math.PI / 2, wall: 0xd5c9b6, roof: 0x914430 },
      { x: -55.5, z: -37.5, rot: 0.12, wall: 0xd8c8ae, roof: 0x87432f },
      { x: 54.5, z: -38.2, rot: -0.08, wall: 0xc9c6b8, roof: 0x9a4b35 },
    ];
    houseConfigs.forEach((h) => {
      const mesh = buildKampungHouse(h.wall, h.roof);
      mesh.position.set(h.x, -0.02, h.z);
      mesh.rotation.y = h.rot;
      scene.add(mesh);
    });

    // Village utility line on the distant skyline, with gently sagging cables.
    const utilityLine = buildKampungUtilityLine(82);
    utilityLine.position.set(0, 0, -44.2);
    scene.add(utilityLine);

    // Banana plants and low yard greenery break up the repeated tree silhouettes.
    const bananaYards: [number, number, number, number][] = [
      [-40.8, -35.0, 1.15, 0],
      [-26.2, -36.5, 0.94, 1],
      [10.2, -36.4, 1.08, 0],
      [29.8, -35.4, 1.18, 1],
      [-50.2, 4.4, 0.96, 1],
      [51.0, 4.8, 1.06, 0],
    ];
    bananaYards.forEach(([x, z, scale, tint]) => {
      const plant = buildBananaPlant(scale, tint);
      plant.position.set(x, -0.03, z);
      scene.add(plant);
    });

    const treePositions = [
      [-43.5, -29.8, 1.22, 0],
      [-20.2, -31.0, 1.1, 1],
      [5.2, -30.8, 1.28, 2],
      [31.5, -30.2, 1.16, 0],
      [44.2, -23.0, 1.24, 1],
      [-46.2, -7.2, 1.18, 2],
      [46.2, -6.6, 1.1, 2],
    ];
    treePositions.forEach(([x, z, s, t]) => {
      const tree = buildKampungTree(s, t);
      tree.position.set(x, -0.04, z);
      scene.add(tree);
    });

    // Warung Kampung & Pohon Kelapa (dari identitas dunia TARKAM SORE)
    const warung = buildWarungKampung();
    warung.group.position.set(36.2, -0.02, -30.8);
    warung.group.rotation.y = -0.32;
    scene.add(warung.group);

    const coconutTrees: { group: THREE.Group; phase: number }[] = [];
    const coconutCoords: [number, number, number, number][] = [
      [-37.2, -31.6, 1.2, 0.16],
      [-13.4, -32.4, 1.24, -0.14],
      [14.4, -32.0, 1.14, 0.12],
      [42.6, -29.8, 1.26, -0.18],
      [-45.8, -3.8, 1.16, 0.15],
      [46.0, -3.2, 1.14, -0.16],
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
      [-40.0, -28.6, 1.18, 1],
      [-26.5, -29.4, 1.24, 2],
      [-14.4, -29.6, 1.08, 3],
      [-0.4, -29.4, 1.2, 4],
      [12.8, -29.2, 1.16, 5],
      [26.2, -28.8, 1.26, 6],
      [39.2, -28.6, 1.18, 7],
      [-44.6, -18.5, 1.2, 8],
      [-45.4, -7.0, 1.1, 9],
      [44.6, -17.6, 1.2, 12],
      [45.4, -5.8, 1.1, 13],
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
    const clearShotTrail = () => {
      for (const td of trailPool) {
        td.active = false;
        td.age = 0;
        td.mesh.visible = false;
        td.mat.opacity = 0;
      }
    };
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

    // True 3D volumetric iridescent rainbow spectral ribbon (crossed dual ribbons w/ GLSL shader)
    const RAINBOW_SEGMENTS = 36;
    const RIBBON_VERTS = RAINBOW_SEGMENTS * 4;
    const rainbowPositions = new Float32Array(RIBBON_VERTS * 3);
    const rainbowUvs = new Float32Array(RIBBON_VERTS * 2);
    const rainbowIndices: number[] = [];
    for (let i = 0; i < RAINBOW_SEGMENTS; i++) {
      const u = i / (RAINBOW_SEGMENTS - 1);
      const base = i * 4;
      rainbowUvs[(base + 0) * 2] = u;
      rainbowUvs[(base + 0) * 2 + 1] = 0;
      rainbowUvs[(base + 1) * 2] = u;
      rainbowUvs[(base + 1) * 2 + 1] = 1;
      rainbowUvs[(base + 2) * 2] = u;
      rainbowUvs[(base + 2) * 2 + 1] = 0;
      rainbowUvs[(base + 3) * 2] = u;
      rainbowUvs[(base + 3) * 2 + 1] = 1;
      if (i < RAINBOW_SEGMENTS - 1) {
        const next = (i + 1) * 4;
        // Ribbon A (horizontal/camera-cross blade)
        rainbowIndices.push(base + 0, base + 1, next + 0, base + 1, next + 1, next + 0);
        // Ribbon B (vertical orthogonal blade for full 3D depth from any camera angle!)
        rainbowIndices.push(base + 2, base + 3, next + 2, base + 3, next + 3, next + 2);
      }
    }
    const rainbowRibbonGeo = new THREE.BufferGeometry();
    const rainbowPosAttr = new THREE.BufferAttribute(rainbowPositions, 3);
    rainbowPosAttr.setUsage(THREE.DynamicDrawUsage);
    rainbowRibbonGeo.setAttribute('position', rainbowPosAttr);
    rainbowRibbonGeo.setAttribute('uv', new THREE.BufferAttribute(rainbowUvs, 2));
    rainbowRibbonGeo.setIndex(rainbowIndices);
    const rainbowUniforms = { uTime: { value: 0 } };
    const rainbowRibbonMat = new THREE.ShaderMaterial({
      uniforms: rainbowUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        vec3 spectrum(float t) {
          vec3 c = 0.5 + 0.5 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67)));
          return pow(c, vec3(0.85));
        }
        void main() {
          float along = vUv.x;
          float across = abs(vUv.y - 0.5) * 2.0;
          // Crisp anime iridescent prism bands across the ribbon width + flowing wave
          vec3 col = spectrum(vUv.y * 0.92 - along * 0.45 - uTime * 1.15);
          // Luminous white-gold core streak running along the center
          float core = exp(-across * across * 7.5);
          col = mix(col, vec3(1.0, 0.98, 0.92), core * 0.55);
          // Subtle sparkling sheen
          float sparkle = 0.85 + 0.15 * sin(along * 34.0 - uTime * 12.0 + vUv.y * 8.0);
          float tailFade = smoothstep(0.0, 0.18, along) * smoothstep(1.0, 0.78, along);
          float edgeFade = pow(max(0.0, 1.0 - across), 1.35);
          float alpha = tailFade * edgeFade * sparkle * 0.82;
          gl_FragColor = vec4(col * 1.25, alpha);
        }
      `,
    });
    const rainbowRibbonMesh = new THREE.Mesh(rainbowRibbonGeo, rainbowRibbonMat);
    rainbowRibbonMesh.visible = false;
    rainbowRibbonMesh.frustumCulled = false;
    rainbowRibbonMesh.renderOrder = 6;
    scene.add(rainbowRibbonMesh);
    const hideRainbowTrail = () => {
      rainbowRibbonMesh.visible = false;
    };
    const _rbPt = new THREE.Vector3();
    const _rbPrev = new THREE.Vector3();
    const _rbTan = new THREE.Vector3();
    const _rbSide = new THREE.Vector3();
    const _rbUp = new THREE.Vector3();
    const _worldUp = new THREE.Vector3(0, 1, 0);
    const _worldAlt = new THREE.Vector3(0, 0, 1);
    const updateRainbowRibbon = (
      frames: ReplayFrame[],
      headFramePos: number,
      elapsed: number
    ) => {
      const span = 12.5;
      if (headFramePos < 0.8 || frames.length < 2) {
        rainbowRibbonMesh.visible = false;
        return;
      }
      rainbowUniforms.uTime.value = elapsed;
      for (let i = 0; i < RAINBOW_SEGMENTS; i++) {
        const u = i / (RAINBOW_SEGMENTS - 1);
        const fPos = Math.max(0, headFramePos - (1 - u) * span - 0.55);
        const idx = Math.min(frames.length - 2, Math.floor(fPos));
        const b = fPos - idx;
        const fA = frames[idx];
        const fB = frames[idx + 1];
        _rbPt.set(
          THREE.MathUtils.lerp(fA.ball.x, fB.ball.x, b),
          THREE.MathUtils.lerp(fA.ball.y, fB.ball.y, b),
          THREE.MathUtils.lerp(fA.ball.z, fB.ball.z, b)
        );
        if (i === 0) {
          const pPos = Math.min(frames.length - 1, fPos + 0.35);
          const pIdx = Math.min(frames.length - 2, Math.floor(pPos));
          const pb = pPos - pIdx;
          _rbPrev.set(
            THREE.MathUtils.lerp(frames[pIdx].ball.x, frames[pIdx + 1].ball.x, pb),
            THREE.MathUtils.lerp(frames[pIdx].ball.y, frames[pIdx + 1].ball.y, pb),
            THREE.MathUtils.lerp(frames[pIdx].ball.z, frames[pIdx + 1].ball.z, pb)
          );
          _rbTan.subVectors(_rbPrev, _rbPt);
        } else {
          _rbTan.subVectors(_rbPt, _rbPrev);
        }
        if (_rbTan.lengthSq() < 1e-5) _rbTan.set(1, 0, 0);
        else _rbTan.normalize();
        const ref = Math.abs(_rbTan.dot(_worldUp)) > 0.9 ? _worldAlt : _worldUp;
        _rbSide.crossVectors(_rbTan, ref).normalize();
        _rbUp.crossVectors(_rbSide, _rbTan).normalize();
        const halfW = (0.06 + Math.sin(u * Math.PI * 0.85) * 0.28 + u * 0.14) * (0.94 + Math.sin(u * 14 - elapsed * 8) * 0.06);
        const o = i * 4 * 3;
        rainbowPositions[o + 0] = _rbPt.x + _rbSide.x * halfW;
        rainbowPositions[o + 1] = _rbPt.y + _rbSide.y * halfW;
        rainbowPositions[o + 2] = _rbPt.z + _rbSide.z * halfW;
        rainbowPositions[o + 3] = _rbPt.x - _rbSide.x * halfW;
        rainbowPositions[o + 4] = _rbPt.y - _rbSide.y * halfW;
        rainbowPositions[o + 5] = _rbPt.z - _rbSide.z * halfW;
        rainbowPositions[o + 6] = _rbPt.x + _rbUp.x * halfW;
        rainbowPositions[o + 7] = _rbPt.y + _rbUp.y * halfW;
        rainbowPositions[o + 8] = _rbPt.z + _rbUp.z * halfW;
        rainbowPositions[o + 9] = _rbPt.x - _rbUp.x * halfW;
        rainbowPositions[o + 10] = _rbPt.y - _rbUp.y * halfW;
        rainbowPositions[o + 11] = _rbPt.z - _rbUp.z * halfW;
        _rbPrev.copy(_rbPt);
      }
      rainbowPosAttr.needsUpdate = true;
      rainbowRibbonMesh.visible = true;
    };

    // Shared call-for-ball ring geometry/material (cloned per player material so opacity pulses cleanly)
    const callRingGeo = new THREE.RingGeometry(0.68, 0.9, 28);
    const callRingBaseMat = new THREE.MeshBasicMaterial({
      color: 0x5fffe0,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    // Shared ball-under-shirt bulge prop for the "ball_under_shirt" goal celebration
    const shirtBallGeo = new THREE.SphereGeometry(BALL_RADIUS * 0.96, 14, 12);
    const shirtBallMat = new THREE.MeshStandardMaterial({
      map: ballTex,
      roughness: 0.55,
      metalness: 0.05,
    });
    const shirtBallMesh = new THREE.Mesh(shirtBallGeo, shirtBallMat);
    shirtBallMesh.visible = false;
    scene.add(shirtBallMesh);

    // Dynamic squad container (rebuilds cleanly when switching 3v3 <-> 5v5 <-> 6v6 or team preset)
    const playersGroup = new THREE.Group();
    scene.add(playersGroup);
    let players: PlayerEntity[] = [];
    let spawnedFormat: FormatPreset = '6v6';
    let spawnedTeamPreset: TeamPreset = 'kampung';

    // Balanced tactical formations (72x46m): 6v6 = 1 Kiper + 2 Bek + 1 Gelandang + 1 Sayap + 1 Penyerang
    const getFormations = (fmt: FormatPreset): { role: Role; x: number; z: number }[] => {
      if (fmt === '6v6') {
        return [
          { role: 'KEEPER', x: -33.2, z: 0.0 },
          { role: 'DEFENDER', x: -21.5, z: -7.5 },
          { role: 'DEFENDER', x: -21.5, z: 7.5 },
          { role: 'MIDFIELDER', x: -12.8, z: 0.0 },
          { role: 'WINGER', x: -7.5, z: -14.2 },
          { role: 'STRIKER', x: -4.8, z: 3.5 },
        ];
      }
      if (fmt === '5v5') {
        return [
          { role: 'KEEPER', x: -33.2, z: 0.0 },
          { role: 'DEFENDER', x: -20.0, z: -8.8 },
          { role: 'MIDFIELDER', x: -12.4, z: 1.8 },
          { role: 'WINGER', x: -8.4, z: -13.6 },
          { role: 'STRIKER', x: -6.2, z: 5.2 },
        ];
      }
      return [
        { role: 'KEEPER', x: -33.2, z: 0.0 },
        { role: 'DEFENDER', x: -18.2, z: 4.4 },
        { role: 'STRIKER', x: -5.8, z: -1.4 },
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
      lastTouchWasHeader: false,
      lastHeaderPlayerId: -1,
      lastHeaderTeamId: -1 as -1 | 0 | 1,
      lastHeaderTime: -10,
      firstTouchTimer: 0,
      firstTouchDuration: 0,
      firstTouchStartHeight: BALL_RADIUS,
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
      maxWindup: number;
      released: boolean;
    } | null = null;
    let lastOutBannerSec = -1;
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
    let lastGoalIsOwnGoal = false;
    let goalCelebrationCount = 0;
    let activeCelebrationKind: GoalCelebrationKind = 'corner_slide_huddle';
    let celebrationElapsed = 0;
    let celebrationDuration = 2.95;
    let celebrationDustCd = 0;
    const celebrationTarget = new THREE.Vector3(PITCH_HALF_L - 1.6, 0, PITCH_HALF_W - 1.6);
    let celebrationTauntOpp: PlayerEntity | null = null;
    let lastShotTimer = 0;
    let prevBallOwnerTeam: 0 | 1 | -1 = -1;
    let simTime = 0;
    const turnoverCandidates: Array<{
      id: number;
      teamId: 0 | 1;
      role: Role;
      x: number;
      z: number;
      stunTimer: number;
      slideTimer: number;
    }> = [];
    const replayClipByPlayer = new Map<number, 'idle' | 'walk' | 'run' | 'save'>();
    const replaySpeedByPlayer = new Map<number, number>();
    const replayStrideByPlayer = new Map<number, number>();
    const replayFrames: ReplayFrame[] = [];
    let replayCaptureTimer = 0;
    let foulCooldownTimer = 0;
    let handballCooldownTimer = 0;
    let pendingFoulRestart: {
      outKind: OutEventKind;
      title: string;
      sub: string;
      rx: number;
      rz: number;
      team: 0 | 1;
    } | null = null;
    const REPLAY_INTRO_SEC = 0.65;
    const REPLAY_OUTRO_SEC = 0.30;
    let replayPlayback: {
      kind: 'GOAL' | 'FOUL' | 'MISS';
      after: 'KICKOFF' | 'FOUL_RESTART' | 'OUT_RESTART';
      frames: ReplayFrame[];
      elapsed: number;
      duration: number;
      totalDuration: number;
    } | null = null;
    const syncReplayHud = (rp: NonNullable<typeof replayPlayback>) => {
      const remaining = Math.max(0, rp.totalDuration - rp.elapsed);
      if (replayTimeRef.current) {
        replayTimeRef.current.textContent = `${Math.ceil(remaining)} dtk`;
      }
      if (replayBarRef.current) {
        const pct = THREE.MathUtils.clamp(rp.elapsed / Math.max(0.1, rp.totalDuration), 0, 1);
        replayBarRef.current.style.transform = `scaleX(${pct})`;
      }
      if (replayIntroRef.current) {
        const inIntro = rp.elapsed < REPLAY_INTRO_SEC;
        const inOutro = rp.elapsed >= REPLAY_INTRO_SEC + rp.duration;
        const showSep = inIntro || inOutro;
        replayIntroRef.current.style.opacity = showSep ? '1' : '0';
        replayIntroRef.current.style.pointerEvents = 'none';
        if (replayIntroLabelRef.current) {
          replayIntroLabelRef.current.textContent = inOutro ? 'KEMBALI KE LAGA' : 'TAYANGAN ULANG';
        }
        if (replayIntroSubRef.current) {
          replayIntroSubRef.current.textContent = inOutro
            ? (rp.kind === 'GOAL' ? 'Bersiap untuk kickoff...' : 'Bersiap melanjutkan laga...')
            : rp.kind === 'GOAL'
              ? 'REPLAY · GOL'
              : rp.kind === 'MISS'
                ? 'REPLAY · TEMBAKAN MELESET'
                : 'REPLAY · PELANGGARAN';
        }
      }
    };
    const restoreLiveVisualsFromSim = () => {
      hideRainbowTrail();
      clearShotTrail();
      shirtBallMesh.visible = false;
      ballMesh.position.copy(ball.pos);
      const hScale = THREE.MathUtils.clamp(1 - (ball.pos.y - BALL_RADIUS) * 0.14, 0.45, 1.0);
      ballShadow.position.set(ball.pos.x, 0.022, ball.pos.z);
      ballShadow.scale.setScalar(hScale);
      for (const pl of players) {
        pl.airY = 0;
        pl.airVy = 0;
        pl.rootObj.position.copy(pl.pos);
        pl.rootObj.rotation.y = Math.atan2(pl.facing.x, pl.facing.z);
        pl.activeRing.visible = pl.isControlled;
        pl.aimArrow.visible = pl.isControlled;
        pl.callRing.visible = false;
        if (pl.rigged) {
          pl.rigged.modelWrap.position.set(0, pl.restY, 0);
          pl.rigged.modelWrap.rotation.set(0, 0, 0);
        } else if (pl.visual) {
          pl.visual.bodyTilt.position.set(0, 0, 0);
          pl.visual.bodyTilt.rotation.set(0, 0, 0);
        }
      }
    };
    const startReplay = (
      kind: 'GOAL' | 'FOUL' | 'MISS',
      after: 'KICKOFF' | 'FOUL_RESTART' | 'OUT_RESTART'
    ): boolean => {
      if (replayFrames.length < 10) return false;
      const duration = kind === 'GOAL' ? 3.5 : kind === 'MISS' ? 2.6 : 2.6;
      const rp = {
        kind,
        after,
        frames: replayFrames.slice(-42),
        elapsed: 0,
        duration,
        totalDuration: REPLAY_INTRO_SEC + duration + REPLAY_OUTRO_SEC,
      };
      replayPlayback = rp;
      shirtBallMesh.visible = false;
      hideRainbowTrail();
      clearShotTrail();
      clearPendingActions();
      inputRef.current.joyX = 0;
      inputRef.current.joyY = 0;
      inputRef.current.sprintBtn = false;
      inputRef.current.pressBtn = false;
      inputRef.current.teamPressBtn = false;
      setJoyThumbVisual(0, 0);
      setSprintVisual(false);
      setPressVisual(false);
      setTeamPressVisual(false);
      pressLine.visible = false;
      teamPressLine.visible = false;
      passLockRing.visible = false;
      throughTargetRing.visible = false;
      const firstFrame = rp.frames[0];
      replayClipByPlayer.clear();
      replaySpeedByPlayer.clear();
      replayStrideByPlayer.clear();
      for (const pl of players) {
        pl.activeRing.visible = false;
        pl.aimArrow.visible = false;
        pl.callRing.visible = false;
        const snap = firstFrame?.players.find((entry) => entry.id === pl.id);
        const initialSpeed = snap?.spd ?? 0;
        const initialKey: 'idle' | 'walk' | 'run' | 'save' = pickReplayClipKey('idle', initialSpeed, snap?.anim);
        replayClipByPlayer.set(pl.id, initialKey);
        replaySpeedByPlayer.set(pl.id, initialSpeed);
        replayStrideByPlayer.set(pl.id, (pl.id * 0.27) % 1);
        if (pl.rigged) {
          setReplayRigPose(pl.rigged, initialKey, (pl.id * 0.27) % 1, false);
          pl.rigged.modelWrap.position.y = pl.restY;
        } else if (pl.visual) {
          pl.visual.bodyTilt.position.y = 0;
          pl.visual.bodyTilt.rotation.set(0, 0, 0);
          pl.visual.legL.rotation.x = 0;
          pl.visual.legR.rotation.x = 0;
          pl.visual.armL.rotation.x = 0;
          pl.visual.armR.rotation.x = 0;
        }
      }
      curPhase = 'REPLAY';
      setReplayKind(kind);
      setPhase('REPLAY');
      setBannerText('');
      setBannerSub('');
      actionToastTimer = 0;
      if (actionToastRef.current) actionToastRef.current.style.opacity = '0';
      syncReplayHud(rp);
      return true;
    };
    const finishReplay = () => {
      const rp = replayPlayback;
      replayPlayback = null;
      replayFrames.length = 0;
      replayCaptureTimer = 0;
      hideRainbowTrail();
      clearShotTrail();
      if (replayIntroRef.current) {
        replayIntroRef.current.style.opacity = '0';
        replayIntroRef.current.style.pointerEvents = 'none';
      }
      setReplayKind(null);
      clearPendingActions();
      restoreLiveVisualsFromSim();
      if ((rp?.after === 'FOUL_RESTART' || rp?.after === 'OUT_RESTART') && pendingFoulRestart) {
        const info = pendingFoulRestart;
        pendingFoulRestart = null;
        triggerOutRestart(info.outKind, info.title, info.sub, info.rx, info.rz, info.team, true);
        return;
      }
      pendingFoulRestart = null;
      const nextKickoffTeam: 0 | 1 = lastGoalTeam === 0 ? 1 : 0;
      resetPositions();
      prepareKickoff(nextKickoffTeam);
      camSmoothFocus.set(0, 0.25, 0);
      curPhase = 'KICKOFF';
      stateTimer = 1.6;
      lastCountdownNum = 4;
      setPhase('KICKOFF');
      setBannerText('KICKOFF');
      setBannerSub('SIAP');
      tarkamAudio.playWhistle(false);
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

          const callRing = new THREE.Mesh(callRingGeo, callRingBaseMat.clone());
          callRing.rotation.x = -Math.PI / 2;
          callRing.position.y = 0.042;
          callRing.visible = false;
          rootObj.add(callRing);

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
            airY: 0,
            airVy: 0,
            stunTimer: 0,
            fallStyle: 'ndelosor',
            fallDuration: 0.92,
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
            fullAttrs: getFullPlayerAttributes(app.name, f.role, ROSTER_SKILL_RATINGS[app.name] ?? 82, attributeScale),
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
            wantsPass: false,
            callPassTimer: 0,
            callRing,
            lastReceivedFromId: -1,
            lastReceivedAt: -10,
            prevMoveSpeed: 0,
            accelSmoothed: 0,
            prevFacingX: teamId === 0 ? 1 : -1,
            prevFacingZ: 0,
            turnRateSmoothed: 0,
            firstTouchPart: 'none',
            firstTouchAnimTimer: 0,
            firstTouchAnimDur: 0,
            kickFollowTimer: 0,
            kickFollowPitchX: 0,
            kickFollowYawY: 0,
            gkDistributeTimer: 0,
            headerVariant: 'standing',
            headerContactHeight: 1.78,
            fallVariant: 'forward',
            getupStyle: 'from_prone_pushup',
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
          p.airY = 0;
          p.airVy = 0;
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
          p.wantsPass = false;
          p.callPassTimer = 0;
          p.lastReceivedFromId = -1;
          p.lastReceivedAt = -10;
          p.prevMoveSpeed = 0;
          p.accelSmoothed = 0;
          p.callRing.visible = false;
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
      ball.lastTouchWasHeader = false;
      ball.lastHeaderPlayerId = -1;
      ball.lastHeaderTeamId = -1;
      ball.lastHeaderTime = -10;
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
      replayPlayback = null;
      pendingFoulRestart = null;
      setReplayKind(null);
      replayFrames.length = 0;
      replayCaptureTimer = 0;

      teamPressLine.visible = false;
      throughTargetRing.visible = false;
      passLockRing.visible = false;
      lastGoalScorer = null;
      lastGoalTeam = -1;
      lastGoalIsOwnGoal = false;
      celebrationElapsed = 0;
      celebrationTauntOpp = null;
      lastShotTimer = 0;
      hideRainbowTrail();
      shirtBallMesh.visible = false;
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
      const ownHalfSign = kickoffTeam === 0 ? -1 : 1;
      for (const mate of teamPlayers) {
        if (mate === taker || mate === receiver) continue;
        if (Math.hypot(mate.pos.x, mate.pos.z) < 5.2 || mate.pos.x * ownHalfSign < 1.2) {
          const side = supportLane % 2 === 0 ? 1 : -1;
          mate.pos.set(ownHalfSign * (5.6 + Math.floor(supportLane / 2) * 2.2), 0, side * (4.2 + Math.floor(supportLane / 2) * 1.8));
          supportLane++;
        }
        // Strictly keep every kickoff-team teammate inside their own half.
        mate.pos.x = kickoffTeam === 0 ? Math.min(-1.2, mate.pos.x) : Math.max(1.2, mate.pos.x);
      }
      for (const opponent of players) {
        if (opponent.teamId === kickoffTeam) continue;
        const outside = moveKickoffOpponentOutsideCircle(opponent.pos.x, opponent.pos.z, kickoffTeam, 5.6);
        opponent.pos.set(outside.x, 0, outside.z);
        // Strictly enforce opponent's own half as well.
        opponent.pos.x = kickoffTeam === 0 ? Math.max(1.2, opponent.pos.x) : Math.min(-1.2, opponent.pos.x);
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
      setPenaltyShotDirection(null);
      lastGoalTeam = -1;
      lastGoalScorer = null;
      foulCooldownTimer = 0;
      handballCooldownTimer = 0;
      pendingFoulRestart = null;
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
      if (isShot || useGoalAssist) {
        const attackDir: 1 | -1 = kicker.teamId === 0 ? 1 : -1;
        const oppKeeper = players.find((p) => p.teamId !== kicker.teamId && p.role === 'KEEPER');
        const keeperZ = oppKeeper ? oppKeeper.pos.z : 0;
        const spread = isShot ? (Math.random() * 2 - 1) * 0.85 : 0;
        // Every shot automatically targets the opponent's goal frame (open corner or aimed side)
        // with subtle realistic variance — never spraying off sideways or backward!
        const sought = computeGoalSeekingShotDirection({
          ballX: ball.pos.x,
          ballZ: ball.pos.z,
          attackDir,
          pitchHalfLength: PITCH_HALF_L,
          goalHalfWidth: GOAL_HALF_W,
          keeperZ,
          userAimX: dir.x,
          userAimZ: dir.z,
          spread,
        });
        flat.set(sought.x, 0, sought.z);
        kicker.facing.set(flat.x, 0, flat.z);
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
      ball.lastTouchWasHeader = false;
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
      if (isShot) {
        lastShotTimer = 4.2;
        if (kicker.teamId === 0) matchStats.shots++;
      }
      // Derive ball side relative to kicker facing so dominant/ball-side foot matches trajectory
      const kRightX = -kicker.facing.z;
      const kRightZ = kicker.facing.x;
      const ballSideOffset = (ball.pos.x - kicker.pos.x) * kRightX + (ball.pos.z - kicker.pos.z) * kRightZ;
      const kickSpec = classifyKickTechnique({
        speed: clamped,
        lift,
        ballHeight: ball.pos.y,
        isShot,
        isClearance: !isShot && lift >= 3.8 && clamped >= 19.5,
        isThroughPass: !isShot && lift < 2.2 && clamped >= 13.0 && clamped < 16.5,
        isFirstTime: ball.lockTimer > 0 && ball.lockTimer < 0.16,
        curveAbs: Math.abs(autoCurve),
        runnerSpeed: Math.hypot(kicker.vel.x, kicker.vel.z),
        lateralBallOffset: ballSideOffset,
        preferredFoot: kicker.id % 4 === 0 ? 'left' : 'right',
      });
      kicker.kickFollowTimer = 0.3;
      kicker.kickFollowPitchX = kickSpec.followThroughPitchX;
      kicker.kickFollowYawY = (kickSpec.hipYawDeg * Math.PI) / 180;
      if (kicker.rigged) {
        playRiggedAnim(kicker.rigged, kickSpec.clipKey, kickSpec.playbackSpeed, kickSpec.fadeSec, true);
      }
      void classifyKickMotion;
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

    // Helper: aerial forehead header (strictly separated from chest control!)
    const performHeader = (p: PlayerEntity, mode: 'shot' | 'pass', aimX?: number, aimZ?: number): boolean => {
      if (ball.owner || p.stunTimer > 0) return false;
      const attackDirCheck: 1 | -1 = p.teamId === 0 ? 1 : -1;
      const isAttackingBox = p.pos.x * attackDirCheck > PITCH_HALF_L - 12.5 && Math.abs(p.pos.z) < 10.5;
      const pRightX = -p.facing.z;
      const pRightZ = p.facing.x;
      const latOff = (ball.pos.x - p.pos.x) * pRightX + (ball.pos.z - p.pos.z) * pRightZ;
      const aerial = classifyAerialAction({
        ballHeight: ball.pos.y,
        intent: mode,
        runnerSpeed: Math.hypot(p.vel.x, p.vel.z),
        isAttackingBox,
        lateralBallOffset: latOff,
      });
      // Reject chest/stomach balls so players NEVER head with their chest!
      if (aerial.kind !== 'header' || ball.pos.y > 3.15) return false;
      if (Math.hypot(p.pos.x - ball.pos.x, p.pos.z - ball.pos.z) > 2.35) return false;

      p.headJumpTimer = aerial.headerVariant === 'diving' ? 0.52 : aerial.headerVariant === 'jumping' ? 0.48 : 0.36;
      p.headerVariant = aerial.headerVariant ?? 'standing';
      p.headerContactHeight = aerial.targetContactHeight;
      p.aiKickCd = 1.25;
      ball.lastOwner = p;
      ball.lastTeamTouch = p.teamId;
      ball.lastTouchWasHeader = true;
      ball.lastHeaderPlayerId = p.id;
      ball.lastHeaderTeamId = p.teamId;
      ball.lastHeaderTime = breezeTime;
      ball.lockTimer = 0.36;
      ball.knuckleTimer = 0;

      if (mode === 'shot') {
        const attackDir: 1 | -1 = p.teamId === 0 ? 1 : -1;
        const oppKeeper = players.find((pl) => pl.teamId !== p.teamId && pl.role === 'KEEPER');
        const sought = computeGoalSeekingShotDirection({
          ballX: ball.pos.x,
          ballZ: ball.pos.z,
          attackDir,
          pitchHalfLength: PITCH_HALF_L,
          goalHalfWidth: GOAL_HALF_W,
          keeperZ: oppKeeper ? oppKeeper.pos.z : 0,
          userAimX: aimX ?? 0,
          userAimZ: aimZ ?? 0,
          spread: (Math.random() * 2 - 1) * 0.75,
        });
        p.facing.set(sought.x, 0, sought.z);
        const incomingBonus = Math.min(4.5, ball.vel.length() * 0.25);
        const spd = THREE.MathUtils.clamp(16.8 + incomingBonus, 16.8, 23.5);
        // Classic bouncing downward header aimed cleanly toward the goal mouth!
        ball.vel.set(sought.x * spd, -1.05, sought.z * spd);
        ball.spin.set(-sought.z * 6.5, 0, sought.x * 6.5);
        if (p.teamId === 0) matchStats.shots++;
        showActionToast('SUNDULAN!', '#FFE066', 0.9);
        spawnDust(p.pos.x, 0.05, p.pos.z, 3);
        trauma = Math.min(1, trauma + 0.22);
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
        // 360-degree teammate header search: delivers downward to feet to prevent header ping-pong!
        for (const m of players) {
          if (m.teamId !== p.teamId || m === p || !isAvailableToReceive(m.stunTimer, m.slideTimer) || m.role === 'KEEPER') continue;
          const leadX = THREE.MathUtils.clamp(m.pos.x + m.vel.x * 0.28, -PITCH_HALF_L + 1, PITCH_HALF_L - 1);
          const leadZ = THREE.MathUtils.clamp(m.pos.z + m.vel.z * 0.28, -PITCH_HALF_W + 1, PITCH_HALF_W - 1);
          const dx = leadX - p.pos.x;
          const dz = leadZ - p.pos.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 2.5 || dist > 26) continue;
          const align = (dx * dxA + dz * dzA) / dist;
          let minOppDist = 12;
          for (const opp of players) {
            if (opp.teamId === p.teamId) continue;
            const od = Math.hypot(opp.pos.x - leadX, opp.pos.z - leadZ);
            if (od < minOppDist) minOppDist = od;
          }
          if (minOppDist < 1.2) continue;
          const lanePenalty = isLaneBlocked(p.teamId, ball.pos.x, ball.pos.z, leadX, leadZ) ? 0.85 : 0;
          const coneBonus = isPassTargetInAimCone(align) ? 1.35 : 0;
          const score = align * 1.6 + coneBonus + Math.min(7, minOppDist) * 0.25 - dist * 0.03 - lanePenalty;
          if (score > bestSc) {
            bestSc = score;
            mate = m;
            mateTargetX = leadX;
            mateTargetZ = leadZ;
          }
        }
        if (mate) {
          const dir = _vA.set(mateTargetX - ball.pos.x, 0, mateTargetZ - ball.pos.z);
          const d = dir.length();
          dir.normalize();
          p.facing.set(dir.x, 0, dir.z);
          const spd = THREE.MathUtils.clamp(Math.sqrt(18 + 2 * 4.8 * d), 9.5, 16.5);
          // Aim downward toward teammate's feet/chest — never looping back into another header chain!
          ball.vel.set(dir.x * spd, 0.35, dir.z * spd);
          ball.passer = p;
          passRecvTarget = mate;
          passRecvTimer = Math.max(1.2, d / spd + 0.75);
        } else {
          const clearDir = p.teamId === 0 ? 1 : -1;
          ball.vel.set(clearDir * 11.5, 1.4, dzA * 3.0);
        }
        showActionToast('SUNDUL!', '#74E3B0', 0.8);
        tarkamAudio.playPass();
        emitCommentary('header', p.kidName);
      }
      return true;
    };

    // Utility-based AI passing lane evaluator (prevents back-pass ping-pong loops equally for both teams)
    const findOpenPassTarget = (p: PlayerEntity): PlayerEntity | null => {
      const attackDir = p.teamId === 0 ? 1 : -1;
      let myNearestOpp = 12;
      for (const opp of players) {
        if (opp.teamId === p.teamId) continue;
        const od = Math.hypot(opp.pos.x - p.pos.x, opp.pos.z - p.pos.z);
        if (od < myNearestOpp) myNearestOpp = od;
      }
      const heavilyPressed = myNearestOpp < 2.15;
      let best: PlayerEntity | null = null;
      let bestScore = -Infinity;
      for (const m of players) {
        if (m.teamId !== p.teamId || m === p || m.role === 'KEEPER' || !isAvailableToReceive(m.stunTimer, m.slideTimer)) continue;
        // Evaluate where a moving teammate is likely to arrive, not only their current feet.
        const leadT = 0.34;
        const targetX = THREE.MathUtils.clamp(m.pos.x + m.vel.x * leadT, -PITCH_HALF_L + 1.0, PITCH_HALF_L - 1.0);
        const targetZ = THREE.MathUtils.clamp(m.pos.z + m.vel.z * leadT, -PITCH_HALF_W + 1.0, PITCH_HALF_W - 1.0);
        const dx = targetX - p.pos.x;
        const dz = targetZ - p.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 3.0 || dist > 26.0) continue;
        const forwardGain = dx * attackDir;
        if (forwardGain < (heavilyPressed ? -6.2 : -3.8)) continue;
        // Measure opponent pressure and passing-lane safety at the predicted arrival point.
        let minOppDist = 12;
        for (const opp of players) {
          if (opp.teamId === p.teamId) continue;
          const od = Math.hypot(opp.pos.x - targetX, opp.pos.z - targetZ);
          if (od < minOppDist) minOppDist = od;
        }
        const lanePenalty = isLaneBlocked(p.teamId, ball.pos.x, ball.pos.z, targetX, targetZ) ? 1.55 : 0;
        const callingBonus = m.wantsPass ? 1.15 : 0;
        const isImmediatePassBack = m.id === p.lastReceivedFromId && breezeTime - p.lastReceivedAt < 3.2;
        const antiPingPongPenalty = isImmediatePassBack ? (heavilyPressed ? 1.6 : 4.8) : 0;
        const backPassPenalty = forwardGain < -0.5 && !heavilyPressed ? Math.abs(forwardGain) * 0.45 : 0;
        const triangleBonus = forwardGain > 1.2 && m.id !== p.lastReceivedFromId ? 0.65 : 0;
        const score =
          forwardGain * 0.56 +
          Math.min(7.5, minOppDist) * 1.0 +
          callingBonus +
          triangleBonus -
          dist * 0.22 -
          lanePenalty -
          antiPingPongPenalty -
          backPassPenalty;
        if (score > bestScore && minOppDist > 1.75) {
          bestScore = score;
          best = m;
        }
      }
      return bestScore > 2.05 ? best : null;
    };

    // Shared pass-target selector (angle cone + lane clearance + distance + calling-for-ball bonus)
    const findBestPassMate = (
      p: PlayerEntity,
      dirX: number,
      dirZ: number,
      forThrough = false,
      wideFallback = false
    ): PlayerEntity | null => {
      let bestMate: PlayerEntity | null = null;
      let bestScore = -Infinity;
      const attackDir = p.teamId === 0 ? 1 : -1;
      for (const m of players) {
        if (m.teamId !== p.teamId || m === p || !isAvailableToReceive(m.stunTimer, m.slideTimer)) continue;
        if (m.role === 'KEEPER' && !wideFallback) continue;
        const leadT = forThrough ? 0.38 : 0.32;
        const targetX = THREE.MathUtils.clamp(m.pos.x + m.vel.x * leadT, -PITCH_HALF_L + 1, PITCH_HALF_L - 1);
        const targetZ = THREE.MathUtils.clamp(m.pos.z + m.vel.z * leadT, -PITCH_HALF_W + 1, PITCH_HALF_W - 1);
        const dx = targetX - p.pos.x;
        const dz = targetZ - p.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < (forThrough ? 2.6 : 1.9) || dist > (forThrough ? 34.0 : 27.0)) continue;
        const align = (dx * dirX + dz * dirZ) / dist;
        const inCone = wideFallback
          ? isPassTargetInWideFallbackCone(align)
          : isPassTargetInAimCone(align, forThrough);
        if (!inCone) continue;
        let minOppDist = 12;
        for (const opp of players) {
          if (opp.teamId === p.teamId) continue;
          const od = Math.hypot(opp.pos.x - targetX, opp.pos.z - targetZ);
          if (od < minOppDist) minOppDist = od;
        }
        // Only reject teammates literally smothered; tightly marked wall-passes still work with a penalty.
        if (minOppDist < 0.85) continue;
        const laneBlocked = isLaneBlocked(p.teamId, ball.pos.x, ball.pos.z, targetX, targetZ);
        const callingBonus = m.wantsPass ? 0.85 : 0;
        const tightPenalty = minOppDist < 1.5 ? -0.9 : 0;
        const keeperPenalty = m.role === 'KEEPER' ? -1.4 : 0;
        if (forThrough) {
          const forwardBonus = dx * attackDir > 0.4 ? 1.85 : -0.95;
          const openPenalty = laneBlocked ? -0.45 : 0.4;
          const pressureBonus = Math.min(6, minOppDist) * 0.14;
          const sc = align * 2.4 + forwardBonus + 0.9 + openPenalty + pressureBonus + callingBonus + tightPenalty - dist / 34;
          if (sc > bestScore) {
            bestScore = sc;
            bestMate = m;
          }
        } else {
          const blockedPenalty = laneBlocked ? -0.9 : 0.48;
          const distBonus = dist >= 3.2 && dist <= 20.0 ? 0.6 : -dist / 36;
          const pressureBonus = Math.min(6, minOppDist) * 0.12;
          const sc = align * 3.05 + 1.15 + blockedPenalty + distBonus + pressureBonus + callingBonus + tightPenalty + keeperPenalty;
          if (sc > bestScore) {
            bestScore = sc;
            bestMate = m;
          }
        }
      }
      if (!bestMate && wideFallback) {
        // 360-degree smart team-mate fallback: even if facing away/sideways,
        // find the safest open teammate on the field rather than refusing or kicking blind!
        for (const m of players) {
          if (m.teamId !== p.teamId || m === p || !isAvailableToReceive(m.stunTimer, m.slideTimer)) continue;
          const leadX = THREE.MathUtils.clamp(m.pos.x + m.vel.x * 0.25, -PITCH_HALF_L + 1, PITCH_HALF_L - 1);
          const leadZ = THREE.MathUtils.clamp(m.pos.z + m.vel.z * 0.25, -PITCH_HALF_W + 1, PITCH_HALF_W - 1);
          const dx = leadX - p.pos.x;
          const dz = leadZ - p.pos.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 1.8 || dist > 38.0) continue;
          const align = (dx * dirX + dz * dirZ) / dist;
          let minOppDist = 12;
          for (const opp of players) {
            if (opp.teamId === p.teamId) continue;
            const od = Math.hypot(opp.pos.x - leadX, opp.pos.z - leadZ);
            if (od < minOppDist) minOppDist = od;
          }
          const laneBlocked = isLaneBlocked(p.teamId, ball.pos.x, ball.pos.z, leadX, leadZ);
          const fwdBonus = dx * attackDir > 0 ? 0.5 : -0.25;
          const keeperPenalty = m.role === 'KEEPER' ? -1.8 : 0;
          const sc = align * 1.1 + fwdBonus + Math.min(6, minOppDist) * 0.24 - (laneBlocked ? 0.9 : 0) - dist / 42 + keeperPenalty;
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
            ? (findBestPassMate(p, dirX, dirZ, false, false) ?? findBestPassMate(p, dirX, dirZ, false, true))
            : (findOpenPassTarget(p) ?? findBestPassMate(p, dirX, dirZ, false, false) ?? findBestPassMate(p, dirX, dirZ, false, true));
        // A new kick replaces any previous receiver commitment, including open-space passes.
        if (!bestMate && !sendOutForThrowIn) {
          // Do NOT blindly kick the ball away at slow speed when no teammate is open!
          // Keep possession safely under control and alert the player.
          if (p.teamId === 0) {
            showActionToast('TAK ADA TEMAN', '#F2C14E', 0.7);
          }
          p.aiKickCd = Math.max(p.aiKickCd, 0.25);
          return;
        }
        passRecvTarget = null;
        passRecvTimer = 0;
        if (bestMate) {
          const rawDist = Math.hypot(bestMate.pos.x - ball.pos.x, bestMate.pos.z - ball.pos.z);
          const blocked = isLaneBlocked(p.teamId, ball.pos.x, ball.pos.z, bestMate.pos.x, bestMate.pos.z);
          const loftPass = !forceLow && (forceLob || rawDist > 21.0 || blocked);
          // Calibrated crisp pace so team passes snap cleanly into stride.
          const groundV0 = THREE.MathUtils.clamp(getGroundPassSpeed(rawDist) * 1.06, 9.2, 29.0);
          const passSpd = loftPass ? THREE.MathUtils.clamp(8.6 + rawDist * 0.94, 15.2, 30.5) : groundV0;
          const avgSpd = passSpd * (loftPass ? 0.78 : 0.74);
          const flightT = loftPass
            ? THREE.MathUtils.clamp(rawDist / Math.max(7.0, avgSpd), 0.18, 1.25)
            : getGroundPassFlightTime(
                rawDist,
                passSpd,
                (bestMate.pos.x - ball.pos.x) / Math.max(0.1, rawDist),
                (bestMate.pos.z - ball.pos.z) / Math.max(0.1, rawDist)
              );
          // Lead the receiver farther when they are already moving into space.
          const leadFactor = loftPass ? 0.56 : 0.48;
          const leadTime = flightT * leadFactor;
          const receiverLeadX = bestMate.vel.x * leadTime;
          const receiverLeadZ = bestMate.vel.z * leadTime;
          const receiverLeadLen = Math.hypot(receiverLeadX, receiverLeadZ);
          const leadScale = receiverLeadLen > 4.4 ? 4.4 / receiverLeadLen : 1;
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
            ? THREE.MathUtils.clamp(8.6 + targetDist * 0.94, 15.2, 30.5)
            : THREE.MathUtils.clamp(getGroundPassSpeed(targetDist) * 1.06, 9.2, 29.0);
          const tunedFlightT = loftPass
            ? THREE.MathUtils.clamp(targetDist / Math.max(7.0, tunedPassSpd * 0.78), 0.18, 1.25)
            : getGroundPassFlightTime(targetDist, tunedPassSpd, toMate.x, toMate.z);
          const lift = loftPass ? THREE.MathUtils.clamp(1.8 + targetDist * 0.10, 2.4, 4.8) : 0.1;
          // Turn passer smoothly toward the chosen teammate so even off-facing passes look crisp!
          p.facing.set(toMate.x, 0, toMate.z);
          kickBall(toMate, tunedPassSpd, lift, p, false, false);
          spawnThroughRing(leadX, leadZ);
          ball.passer = p;
          p.aiKickCd = Math.max(p.aiKickCd, 0.58);
          passRecvTarget = bestMate;
          passRecvTimer = Math.max(1.85, tunedFlightT + 1.25);
          if (oneTwo) {
            p.oneTwoReturnAnchor.copy(p.homeAnchor);
            p.homeAnchor.set(
              THREE.MathUtils.clamp(p.pos.x + (p.teamId === 0 ? 1 : -1) * 7.5, -PITCH_HALF_L + 2, PITCH_HALF_L - 2),
              0,
              THREE.MathUtils.clamp(p.pos.z + (p.pos.z >= 0 ? -2.8 : 2.8), -PITCH_HALF_W + 1.5, PITCH_HALF_W - 1.5)
            );
            p.oneTwoRunTimer = 1.9;
          }
          if (p.teamId === 0) {
            matchStats.passes++;
          }
        } else {
          // Deliberate touchline clearance out of bounds.
          kickBall(_vA.set(dirX, 0, dirZ), 18.5, 0.18, p, false, false);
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
      // Never strip a ball securely caught & held by a goalkeeper!
      if (loser && loser.role === 'KEEPER' && loser.gkCatchTimer > 0) return;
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
      winner.lastReceivedFromId = -1;
      winner.lastReceivedAt = -10;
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
      } else if (loser?.teamId === 0) {
        const nextId = findNearestTurnoverDefenderId(
          players.map((pl) => ({
            id: pl.id,
            teamId: pl.teamId,
            role: pl.role,
            x: pl.pos.x,
            z: pl.pos.z,
            stunTimer: pl.stunTimer,
            slideTimer: pl.slideTimer,
          })),
          0,
          winner.pos.x,
          winner.pos.z,
          -PITCH_HALF_L
        );
        if (nextId !== null && players[nextId] && !players[nextId].isControlled) {
          assignControlled(players[nextId]);
          switchGraceTimer = 0.22;
        }
      }
    };

    const tryWinBallByContact = (challenger: PlayerEntity, carrier: PlayerEntity, dt: number): boolean => {
      // Goalkeeper holding the ball inside the box is protected from tackles/collisions.
      if (carrier.role === 'KEEPER' && carrier.gkCatchTimer > 0) return false;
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
        const slideKey = caster.rigged.actions.slide ? 'slide' : 'run';
        playRiggedAnim(caster.rigged, slideKey, slideKey === 'slide' ? 1.2 : 0.25, 0.07, true);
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
      const inReplay = curPhase === 'REPLAY';
      const showReplayTag = inReplay && (p === lastGoalScorer || p === ball.owner || (p.role === 'KEEPER' && p.gkDiveTimer > 0));
      const show = flagsRef.current.showAiLabels && curPhase !== 'MENU' && (!inReplay || showReplayTag);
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

    const clampPlayerPosition = (p: PlayerEntity) => {
      const inGoalMouthZ = Math.abs(p.pos.z) < GOAL_HALF_W - 0.25;
      // Allow players/keepers to step naturally across sidelines and endlines so
      // throw-ins, corners, and goal kicks trigger organically instead of hitting an invisible wall.
      const maxDepthX = inGoalMouthZ ? PITCH_HALF_L + 1.35 : PITCH_HALF_L + 1.2;
      p.pos.x = THREE.MathUtils.clamp(p.pos.x, -maxDepthX, maxDepthX);
      if (Math.abs(p.pos.x) > PITCH_HALF_L - 0.15 && inGoalMouthZ) {
        // Keep players inside the goal net side walls once inside the goal mouth.
        p.pos.z = THREE.MathUtils.clamp(p.pos.z, -GOAL_HALF_W + 0.25, GOAL_HALF_W - 0.25);
      } else {
        p.pos.z = THREE.MathUtils.clamp(p.pos.z, -PITCH_HALF_W - 2.8, PITCH_HALF_W + 2.8);
      }
    };

    const awardGoal = (scoringTeam: 0 | 1, creditedPlayer: PlayerEntity | null) => {
      if (ball.goalGuard || curPhase !== 'PLAYING') return;
      ball.goalGuard = true;
      ball.owner = null;
      lastShotTimer = 0;
      lastGoalTeam = scoringTeam;
      const isOwnGoal = creditedPlayer !== null && creditedPlayer.teamId !== scoringTeam;
      lastGoalIsOwnGoal = isOwnGoal;
      const ownGoalPlayer = isOwnGoal ? creditedPlayer : null;
      lastGoalScorer = !isOwnGoal && creditedPlayer?.teamId === scoringTeam ? creditedPlayer : null;
      if (scoringTeam === 1) goalShake0 = 1.0;
      else goalShake1 = 1.0;
      curScore = scoringTeam === 1 ? [curScore[0], curScore[1] + 1] : [curScore[0] + 1, curScore[1]];
      setScore([curScore[0], curScore[1]]);
      const activeNames = flagsRef.current.teamNames ?? TEAM_PRESETS[flagsRef.current.teamPreset].names;
      const scorer = ownGoalPlayer
        ? `${ownGoalPlayer.kidName} #${ownGoalPlayer.number} (Gol Bunuh Diri)`
        : lastGoalScorer
          ? `${lastGoalScorer.kidName} #${lastGoalScorer.number}`
          : activeNames[scoringTeam];
      matchStats.lastScorer = scorer;
      actionToastTimer = 0;
      if (actionToastRef.current) actionToastRef.current.style.opacity = '0';
      clearPendingActions();
      spawnGoalConfetti(scoringTeam === 1 ? -PITCH_HALF_L : PITCH_HALF_L, 1.35, ball.pos.z);

      // Select varied celebration choreography & target spot for this goal
      celebrationElapsed = 0;
      celebrationDustCd = 0;
      celebrationTauntOpp = null;
      shirtBallMesh.visible = false;
      const anchorScorer = lastGoalScorer
        ?? players.find((m) => m.teamId === scoringTeam && m.role === 'STRIKER')
        ?? players.find((m) => m.teamId === scoringTeam)
        ?? null;
      if (isOwnGoal) {
        activeCelebrationKind = 'team_huddle';
        celebrationDuration = 2.0;
      } else {
        activeCelebrationKind = pickGoalCelebration(anchorScorer?.kidName ?? scorer, goalCelebrationCount++);
        celebrationDuration = 2.95;
        const attDir = scoringTeam === 0 ? 1 : -1;
        if (activeCelebrationKind === 'corner_slide_huddle') {
          const cornerSide = ball.pos.z >= 0 ? 1 : -1;
          celebrationTarget.set(attDir * (PITCH_HALF_L - 2.0), 0, cornerSide * (PITCH_HALF_W - 2.0));
        } else if (activeCelebrationKind === 'sui_jump') {
          const openSide = ball.pos.z >= 0 ? 1 : -1;
          celebrationTarget.set(
            THREE.MathUtils.clamp(attDir * (PITCH_HALF_L - 6.5), -PITCH_HALF_L + 4, PITCH_HALF_L - 4),
            0,
            THREE.MathUtils.clamp(openSide * 7.2, -PITCH_HALF_W + 3, PITCH_HALF_W - 3)
          );
        } else if (activeCelebrationKind === 'ball_under_shirt') {
          // Run straight toward the ball inside the net first!
          celebrationTarget.set(ball.pos.x, 0, ball.pos.z);
        } else if (activeCelebrationKind === 'taunt_opponent') {
          // Find the nearest opposing outfield player to playfully tease
          let bestOpp: PlayerEntity | null = null;
          let bestD = Infinity;
          for (const opp of players) {
            if (opp.teamId === scoringTeam) continue;
            const d = anchorScorer ? opp.pos.distanceTo(anchorScorer.pos) : opp.pos.distanceTo(ball.pos);
            if (d < bestD) {
              bestD = d;
              bestOpp = opp;
            }
          }
          celebrationTauntOpp = bestOpp;
          if (bestOpp) celebrationTarget.set(bestOpp.pos.x, 0, bestOpp.pos.z);
        }
      }

      curPhase = 'GOAL';
      stateTimer = celebrationDuration;
      setPhase('GOAL');
      setBannerText(`GOL! ${activeNames[scoringTeam]}`);
      setBannerSub(
        ownGoalPlayer
          ? `GOL BUNUH DIRI · ${ownGoalPlayer.kidName}`
          : `${scorer} · ${GOAL_CELEBRATION_LABELS[activeCelebrationKind]}`
      );
      trauma = 0.85;
      fovKick = 5.2;
      tarkamAudio.playGoalCheer();
      emitCommentary('goal', lastGoalScorer?.kidName ?? scorer);
    };

    const triggerOutRestart = (
      outKind: OutEventKind,
      title: string,
      sub: string,
      rx: number,
      rz: number,
      team: 0 | 1,
      skipReplay = false
    ) => {
      if ((outKind === 'FREE_KICK' || outKind === 'PENALTY') && !skipReplay && replayFrames.length >= 10) {
        foulCooldownTimer = 12.0;
        lastShotTimer = 0;
        pendingFoulRestart = { outKind, title, sub, rx, rz, team };
        tarkamAudio.playWhistle(false);
        emitCommentary('foul');
        if (startReplay('FOUL', 'FOUL_RESTART')) return;
        pendingFoulRestart = null;
      }
      if ((outKind === 'GOAL_KICK' || outKind === 'CORNER') && lastShotTimer > 0 && !skipReplay && replayFrames.length >= 10) {
        lastShotTimer = 0;
        pendingFoulRestart = { outKind, title, sub, rx, rz, team };
        tarkamAudio.playWhistle(false);
        if (startReplay('MISS', 'OUT_RESTART')) return;
        pendingFoulRestart = null;
      }
      if (outKind === 'FREE_KICK' || outKind === 'PENALTY') {
        foulCooldownTimer = 12.0;
      }
      lastShotTimer = 0;
      curPhase = 'OUT_EVENT';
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
        const attackingKeeper = teamPlayers.find((p) => p.role === 'KEEPER');
        if (attackingKeeper) {
          const ownGoalX = team === 0 ? -PITCH_HALF_L + 1.15 : PITCH_HALF_L - 1.15;
          attackingKeeper.pos.set(ownGoalX, 0, 0);
          attackingKeeper.facing.set(team === 0 ? 1 : -1, 0, 0);
        }
        const supportMates = teamPlayers.filter((p) => p !== taker && p !== receiver && p.role !== 'KEEPER');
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
        const attackingKeeper = teamPlayers.find((p) => p.role === 'KEEPER');
        if (attackingKeeper) {
          attackingKeeper.pos.set(-attackDir * (PITCH_HALF_L - 1.15), 0, 0);
          attackingKeeper.facing.set(attackDir, 0, 0);
        }
        const attackingSupport = teamPlayers.filter((p) => p !== taker && p !== receiver && p.role !== 'KEEPER');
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
        const cornerAttackers = teamPlayers.filter((p) => p !== taker && p !== receiver && p.role !== 'KEEPER');
        const setup = getCornerRestartSetup(
          team,
          sideZ,
          PITCH_HALF_L,
          PITCH_HALF_W,
          cornerAttackers.length,
          players.filter((p) => p.teamId !== team && p.role !== 'KEEPER').length,
        );
        taker.pos.set(setup.taker.x, 0, setup.taker.z);
        taker.facing.set(- (team === 0 ? 1 : -1), 0, -sideZ * 0.45).normalize();
        ball.pos.set(setup.ball.x, BALL_RADIUS, setup.ball.z);
        receiver.pos.set(setup.receiver.x, 0, setup.receiver.z);
        receiver.facing.set(taker.pos.x - receiver.pos.x, 0, taker.pos.z - receiver.pos.z).normalize();

        const attackingKeeper = teamPlayers.find((p) => p.role === 'KEEPER');
        if (attackingKeeper) {
          attackingKeeper.pos.set(team === 0 ? -PITCH_HALF_L + 1.15 : PITCH_HALF_L - 1.15, 0, 0);
          attackingKeeper.facing.set(team === 0 ? 1 : -1, 0, 0);
        }
        cornerAttackers.forEach((mate, index) => {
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
        pl.airY = 0;
        pl.airVy = 0;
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
      // Tactical set-piece pause so user can pick kicker, aim direction, and inspect team shape!
      const windupSec = team === 0
        ? outKind === 'FREE_KICK'
          ? 14.0
          : outKind === 'CORNER' || outKind === 'PENALTY'
            ? 12.0
            : 8.0
        : outKind === 'THROW_IN' || outKind === 'GOAL_KICK'
          ? 1.6
          : 2.2;
      outEvent = { kind: outKind, x: rx, z: rz, team, taker, receiver, windup: windupSec, maxWindup: windupSec, released: false };
      lastOutBannerSec = Math.ceil(windupSec);
      stateTimer = windupSec;
      setPhase('OUT_EVENT');
      setBannerText(title);
      const who = `${taker.kidName} #${taker.number}`;
      setBannerSub(
        team === 0
          ? `${who} · Geser arah · Q/GANTI penendang · OPER/TEMBAK (${Math.ceil(windupSec)}d)`
          : outKind === 'THROW_IN' ? `${who} → ${receiver.kidName} #${receiver.number}` : sub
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
          scene.fog.density = 0.0022 + progress * 0.0022;
        }
        sunLight.color.copy(sunSoreColor).lerp(sunMaghribEnd, progress);
        sunLight.intensity = 2.7 - progress * 0.72;
        sunLight.position.set(-22 - progress * 8, 26 - progress * 14, 18);
        hemiLight.color.copy(hemiSkySore).lerp(hemiSkyDusk, progress);
        hemiLight.groundColor.setHex(0x634f36);
        warung.lanternGlow.color.setHex(progress > 0.35 ? 0xffe8a3 : 0xdcb46c);
        skyUniforms.uCloudTint.value.setHex(progress < 0.5 ? 0xffe4be : 0xffaa88);
        stringLightsL.bulbMat.color.setHex(progress > 0.25 ? 0xffeb9c : 0xc9b48a);
        stringLightsM.bulbMat.color.setHex(progress > 0.25 ? 0xffeb9c : 0xc9b48a);
        stringLightsR.bulbMat.color.setHex(progress > 0.25 ? 0xffeb9c : 0xc9b48a);
        moteMat.opacity = 0.45;
        return;
      }
      if (appliedTimeOfDay === mode) return;
      appliedTimeOfDay = mode;
      if (mode === 'siang') {
        skyUniforms.uTopColor.value.setHex(0x2878d0);
        skyUniforms.uMidColor.value.setHex(0x7ac0f2);
        skyUniforms.uBottomColor.value.setHex(0xd8eeff);
        skyUniforms.uSunDir.value.set(0.35, 0.68, -0.58).normalize();
        skyUniforms.uSunColor.value.setHex(0xfffbe8);
        skyUniforms.uCloudTint.value.setHex(0xffffff);
        if (scene.fog instanceof THREE.FogExp2) {
          scene.fog.color.setHex(0xbcdaf0);
          scene.fog.density = 0.0014;
        }
        sunLight.color.setHex(0xfff8e6);
        sunLight.intensity = 2.85;
        sunLight.position.set(16, 38, 18);
        hemiLight.color.setHex(0xd8eeff);
        hemiLight.groundColor.setHex(0x667048);
        warung.lanternGlow.color.setHex(0x887050);
        stringLightsL.bulbMat.color.setHex(0x9a9285);
        stringLightsM.bulbMat.color.setHex(0x9a9285);
        stringLightsR.bulbMat.color.setHex(0x9a9285);
        moteMat.opacity = 0.16;
      } else {
        skyUniforms.uTopColor.value.setHex(0x2c68ad);
        skyUniforms.uMidColor.value.setHex(0xea9f65);
        skyUniforms.uBottomColor.value.setHex(0xfbd498);
        skyUniforms.uSunDir.value.set(-0.62, 0.28, -0.72).normalize();
        skyUniforms.uSunColor.value.setHex(0xffeeb8);
        skyUniforms.uCloudTint.value.setHex(0xfff2dc);
        if (scene.fog instanceof THREE.FogExp2) {
          scene.fog.color.setHex(0xe5be8f);
          scene.fog.density = 0.0020;
        }
        sunLight.color.setHex(0xffe2b4);
        sunLight.intensity = 2.75;
        sunLight.position.set(-28, 28, 22);
        hemiLight.color.setHex(0xcce4fa);
        hemiLight.groundColor.setHex(0x6e5a3b);
        warung.lanternGlow.color.setHex(0xa88a5c);
        stringLightsL.bulbMat.color.setHex(0xd9c28a);
        stringLightsM.bulbMat.color.setHex(0xd9c28a);
        stringLightsR.bulbMat.color.setHex(0xd9c28a);
        moteMat.opacity = 0.44;
      }
    };

    rebuildSquads(flagsRef.current.format, flagsRef.current.teamPreset);
    resetPositions();

    if (!isSoftwareGl) renderer.compile(scene, camera);

    const timer = new THREE.Timer();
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
      const nowMs = performance.now();
      timer.update(nowMs);
      const rawDt = Math.min(0.04, timer.getDelta());
      // Use measured frame time directly; smoothing the simulation clock
      // made motion lag behind rendered frames after short device stalls.
      const frameDt = Math.min(1 / 30, rawDt);
      const speedScale =
        curPhase === 'PLAYING' || curPhase === 'KICKOFF' || curPhase === 'GOAL' || curPhase === 'OUT_EVENT'
          ? flagsRef.current.gameSpeed
          : 1;
      const dt = Math.min(0.05, frameDt * speedScale);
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
        if (frameMs > 17.5) {
          slowFrameStreak++;
          fastFrameStreak = 0;
        } else if (frameMs < 13.5) {
          fastFrameStreak++;
          slowFrameStreak = 0;
        } else {
          slowFrameStreak = 0;
          fastFrameStreak = 0;
        }

        if (slowFrameStreak >= 6 && currentPixelRatio > minPixelRatio) {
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

        // Replace temporary procedural crowd with legacy rigged characters from PR #144.
        spectators.forEach((sp, index) => {
          const previous = sp.mesh;
          const position = previous.position.clone();
          const rotation = previous.rotation.clone();
          scene.remove(previous);
          const crowdModel = buildRiggedSpectatorModel(riggedGltfs!, index % riggedGltfs!.length);
          crowdModel.position.copy(position);
          crowdModel.rotation.copy(rotation);
          scene.add(crowdModel);
          sp.mesh = crowdModel;
        });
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
        } else if (cmd === 'SKIP_REPLAY') {
          if (curPhase === 'REPLAY' && replayPlayback) finishReplay();
        } else if (cmd === 'MENU') {
          replayPlayback = null;
          pendingFoulRestart = null;
          setReplayKind(null);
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

      // Gentle bamboo, coconut, corner flag, bunting & sky cloud breeze + expressive spectator cheering!
      breezeTime += dt * 1.2;
      simTime += dt;
      skyUniforms.uTime.value = breezeTime;
      for (const bc of bambooClumps) {
        bc.group.rotation.z = Math.sin(breezeTime + bc.phase) * 0.022;
      }
      for (const ct of coconutTrees) {
        ct.group.rotation.z = Math.sin(breezeTime * 0.9 + ct.phase) * 0.016;
      }
      for (let i = 0; i < cornerFlagGroups.length; i++) {
        const cloth = cornerFlagGroups[i].userData.flag as THREE.Group | undefined;
        if (cloth) {
          cloth.rotation.y = Math.sin(breezeTime * 4.2 + i * 1.3) * 0.32;
          cloth.rotation.z = Math.cos(breezeTime * 3.1 + i) * 0.06;
        }
      }
      buntingL.rotation.x = Math.sin(breezeTime * 2.1) * 0.06;
      buntingM.rotation.x = Math.sin(breezeTime * 2.1 + 1.0) * 0.06;
      buntingR.rotation.x = Math.sin(breezeTime * 2.1 + 2.0) * 0.06;
      const cheerSpeed = curPhase === 'GOAL' ? 12.0 : 3.2;
      const cheerAmp = curPhase === 'GOAL' ? 0.36 : 0.045;
      for (const sp of spectators) {
        const wave = Math.sin(breezeTime * (cheerSpeed * 0.6) + sp.phase);
        sp.mesh.position.y = sp.baseY + Math.abs(wave) * cheerAmp;
        const spectatorMixer = sp.mesh.userData.spectatorMixer as THREE.AnimationMixer | undefined;
        if (spectatorMixer) {
          setRiggedSpectatorCheering(sp.mesh, curPhase === 'GOAL');
          spectatorMixer.update(dt);
        }
        const armL = sp.mesh.userData.armL as THREE.Object3D | undefined;
        const armR = sp.mesh.userData.armR as THREE.Object3D | undefined;
        const hasFlag = Boolean(sp.mesh.userData.hasFlag);
        if (curPhase === 'GOAL') {
          if (armL) armL.rotation.x = -2.45 + Math.sin(breezeTime * 11 + sp.phase) * 0.35;
          if (armR) armR.rotation.x = -2.45 - Math.sin(breezeTime * 11 + sp.phase) * 0.35;
        } else if (hasFlag) {
          if (armR) {
            armR.rotation.x = -1.65 + Math.sin(breezeTime * 4.6 + sp.phase) * 0.25;
            armR.rotation.z = -0.25 + Math.cos(breezeTime * 3.8 + sp.phase) * 0.28;
          }
          if (armL) armL.rotation.x = -0.25 + wave * 0.14;
        } else {
          if (armL) armL.rotation.x = -0.18 + Math.sin(breezeTime * 2.4 + sp.phase) * 0.18;
          if (armR) armR.rotation.x = -0.22 - Math.cos(breezeTime * 2.2 + sp.phase) * 0.22;
        }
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
        foulCooldownTimer = Math.max(0, foulCooldownTimer - dt);
        handballCooldownTimer = Math.max(0, handballCooldownTimer - dt);
        lastShotTimer = Math.max(0, lastShotTimer - dt);
        passBufferTimer = Math.max(0, passBufferTimer - dt);
        switchGraceTimer = Math.max(0, switchGraceTimer - dt);
        if (shotBufferTimer > 0) {
          shotBufferTimer = Math.max(0, shotBufferTimer - dt);
          if (shotBufferTimer <= 0 && !inputRef.current.charging) {
            inputRef.current.shotMode = 'normal';
            inputRef.current.shotAimX = 0;
            inputRef.current.shotAimZ = 0;
          }
        }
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
            // Mandatory kickoff pass to teammate (never dribble straight from center spot!)
            const taker = ball.owner
              ?? players
                .filter((pl) => pl.role !== 'KEEPER' && pl.pos.length() < 2.5)
                .sort((a, b) => a.pos.distanceTo(ball.pos) - b.pos.distanceTo(ball.pos))[0];
            if (taker) {
              const recv = players
                .filter((pl) => pl.teamId === taker.teamId && pl !== taker && pl.role !== 'KEEPER')
                .sort((a, b) => a.pos.distanceTo(taker.pos) - b.pos.distanceTo(taker.pos))[0];
              if (recv) {
                const toRecv = _vA.set(recv.pos.x - ball.pos.x, 0, recv.pos.z - ball.pos.z);
                const d = Math.max(1.5, toRecv.length());
                toRecv.normalize();
                taker.facing.set(toRecv.x, 0, toRecv.z);
                ball.owner = taker;
                kickBall(toRecv, THREE.MathUtils.clamp(d * 2.1, 7.2, 11.5), 0.08, taker, false, false);
                ball.passer = taker;
                passRecvTarget = recv;
                passRecvTimer = 1.6;
                taker.aiKickCd = 0.6;
                tarkamAudio.playPass();
                if (taker.teamId === 0) assignControlled(recv);
              }
            }
          }
        } else if (curPhase === 'OUT_EVENT' && outEvent) {
          if (inputRef.current.charging) {
            inputRef.current.chargeTime = Math.min(SHOT_MAX_CHARGE, inputRef.current.chargeTime + dt);
          }
          const ev = outEvent;
          ev.windup -= dt;
          stateTimer -= dt;

          // Tactical set-piece controls for user team: cycle kicker & steer aim!
          if (ev.team === 0 && !ev.released) {
            if (inputRef.current.pendingSwitch) {
              inputRef.current.pendingSwitch = false;
              const candidates = ev.kind === 'GOAL_KICK'
                ? players.filter((pl) => pl.teamId === 0)
                : players.filter((pl) => pl.teamId === 0 && pl.role !== 'KEEPER');
              if (candidates.length > 1) {
                const curIdx = Math.max(0, candidates.indexOf(ev.taker));
                const nextTaker = candidates[(curIdx + 1) % candidates.length];
                const oldTaker = ev.taker;
                if (nextTaker && nextTaker !== oldTaker) {
                  const oldPos = oldTaker.pos.clone();
                  const oldFace = oldTaker.facing.clone();
                  oldTaker.pos.copy(nextTaker.pos);
                  oldTaker.facing.copy(nextTaker.facing);
                  oldTaker.aiState = 'WAIT_RESTART';
                  nextTaker.pos.copy(oldPos);
                  nextTaker.facing.copy(oldFace);
                  nextTaker.aiState = 'THROW_TAKE';
                  ev.taker = nextTaker;
                  if (ev.receiver === nextTaker) ev.receiver = oldTaker;
                  assignControlled(nextTaker);
                  lastOutBannerSec = -1;
                  showActionToast(`${nextTaker.kidName} #${nextTaker.number}`, '#F2C14E', 0.75);
                }
              }
            }
            let aimX = inputRef.current.joyX;
            let aimY = inputRef.current.joyY;
            const aimKeys = inputRef.current.keys;
            if (aimKeys.has('KeyA') || aimKeys.has('ArrowLeft')) aimX -= 1;
            if (aimKeys.has('KeyD') || aimKeys.has('ArrowRight')) aimX += 1;
            if (aimKeys.has('KeyW') || aimKeys.has('ArrowUp')) aimY -= 1;
            if (aimKeys.has('KeyS') || aimKeys.has('ArrowDown')) aimY += 1;
            const joyMag = Math.hypot(aimX, aimY);
            if (joyMag > 0.22) {
              const worldAim = screenSwipeToPitchAim(aimX, aimY, passAimBasisRef.current);
              const targetYaw = Math.atan2(worldAim.x, worldAim.z);
              const curYaw = Math.atan2(ev.taker.facing.x, ev.taker.facing.z);
              const delta = Math.atan2(Math.sin(targetYaw - curYaw), Math.cos(targetYaw - curYaw));
              const nextYaw = curYaw + delta * Math.min(1, dt * 5.2);
              ev.taker.facing.set(Math.sin(nextYaw), 0, Math.cos(nextYaw)).normalize();
            }
            const remSec = Math.max(0, Math.ceil(ev.windup));
            if (remSec !== lastOutBannerSec) {
              lastOutBannerSec = remSec;
              setBannerSub(`${ev.taker.kidName} #${ev.taker.number} · Geser arah · Q/GANTI penendang · OPER/TEMBAK (${remSec}d)`);
            }
          }

          // Keep taker posed properly during overhead throw-in / set piece windup
          ev.taker.rootObj.position.copy(ev.taker.pos);
          ev.taker.rootObj.rotation.y = Math.atan2(ev.taker.facing.x, ev.taker.facing.z);
          ev.receiver.rootObj.position.copy(ev.receiver.pos);
          ev.receiver.rootObj.rotation.y = Math.atan2(ev.receiver.facing.x, ev.receiver.facing.z);
          if (ev.kind === 'THROW_IN') {
            ball.pos.set(ev.taker.pos.x, 2.08 + Math.sin(ev.windup * 6) * 0.04, ev.taker.pos.z);
          }

          // Clear visual guide line + pulsing ring reflecting live manual aim!
          const rawSetPieceDist = Math.hypot(ev.receiver.pos.x - ev.taker.pos.x, ev.receiver.pos.z - ev.taker.pos.z);
          const aimDist = ev.kind === 'FREE_KICK'
            ? Math.min(18.0, Math.max(11.5, rawSetPieceDist))
            : ev.kind === 'PENALTY'
              ? 11.5
              : Math.max(4.5, rawSetPieceDist);
          const aimEndX = ev.team === 0
            ? THREE.MathUtils.clamp(ev.taker.pos.x + ev.taker.facing.x * aimDist, -PITCH_HALF_L + 0.8, PITCH_HALF_L - 0.8)
            : ev.receiver.pos.x;
          const aimEndZ = ev.team === 0
            ? THREE.MathUtils.clamp(ev.taker.pos.z + ev.taker.facing.z * aimDist, -PITCH_HALF_W + 0.8, PITCH_HALF_W - 0.8)
            : ev.receiver.pos.z;
          teamPressLineArr[0] = ev.taker.pos.x;
          teamPressLineArr[1] = ev.kind === 'THROW_IN' ? 1.35 : 0.25;
          teamPressLineArr[2] = ev.taker.pos.z;
          teamPressLineArr[3] = aimEndX;
          teamPressLineArr[4] = 0.25;
          teamPressLineArr[5] = aimEndZ;
          teamPressLineGeo.attributes.position.needsUpdate = true;
          teamPressLine.visible = true;
          pressLine.visible = false;

          throughRingAge = 0;
          throughTargetRing.visible = true;
          throughTargetRing.position.set(aimEndX, 0.055, aimEndZ);
          throughTargetRing.scale.setScalar(1.15 + Math.sin(breezeTime * 8) * 0.22);
          throughRingMat.opacity = 0.92;

          const earlyReleaseInput = ev.kind === 'PENALTY'
            ? inputRef.current.pendingKick
            : inputRef.current.pendingPass || inputRef.current.pendingThrough || (ev.kind === 'FREE_KICK' && inputRef.current.pendingKick) || (ev.kind === 'CORNER' && inputRef.current.pendingKick);
          const earlyRelease = ev.team === 0 && ev.windup < ev.maxWindup - 0.22 && earlyReleaseInput;
          if ((ev.windup <= 0 || earlyRelease) && !ev.released) {
            ev.released = true;
            const didKick = inputRef.current.pendingKick;
            const didPass = inputRef.current.pendingPass;
            const didThrough = inputRef.current.pendingThrough;
            inputRef.current.pendingPass = false;
            inputRef.current.pendingThrough = false;
            inputRef.current.pendingKick = false;

            const toRecv = _vA.set(ev.receiver.pos.x - ball.pos.x, 0, ev.receiver.pos.z - ball.pos.z);
            const dist = Math.max(1.8, toRecv.length());
            toRecv.normalize();
            const kickDir = ev.team === 0 && Math.hypot(ev.taker.facing.x, ev.taker.facing.z) > 0.2
              ? _vA.set(ev.taker.facing.x, 0, ev.taker.facing.z).normalize()
              : toRecv;

            if (ev.kind === 'THROW_IN') {
              // Exact ballistic parabolic throw-in so ball lands directly at receiver's feet or aimed direction!
              const sideSign = Math.sign(ev.taker.pos.z || 1);
              const startX = ev.taker.pos.x;
              const startZ = sideSign * (PITCH_HALF_W - 0.34);
              ball.pos.set(startX, 2.02, startZ);
              const dx = ev.team === 0 ? kickDir.x * Math.min(9.5, dist) : ev.receiver.pos.x - startX;
              const dz = ev.team === 0 ? kickDir.z * Math.min(9.5, dist) : ev.receiver.pos.z - startZ;
              const actualDist = Math.max(1.5, Math.hypot(dx, dz));
              const vy = 3.9;
              const flightT = getBallTimeToHeight(2.02, vy, 0.45) ?? 1.1;
              const horizSpd = THREE.MathUtils.clamp(actualDist / Math.max(0.4, flightT), 5.5, 11.5);
              ball.lastOwner = ev.taker;
              ball.lastTeamTouch = ev.team;
              ball.lockTimer = 0.42;
              ball.vel.set((dx / actualDist) * horizSpd, vy, (dz / actualDist) * horizSpd);
              ev.taker.pos.z = sideSign * (PITCH_HALF_W - 0.65);
              if (ev.taker.rigged) {
                ev.taker.rigged.oneShotTimer = 0;
                playRiggedAnim(ev.taker.rigged, 'idle', 1.0, 0.12);
              }
              tarkamAudio.playThrowIn();
            } else if (ev.kind === 'PENALTY' || ((ev.kind === 'FREE_KICK' || ev.kind === 'CORNER') && didKick)) {
              const aim = _vA.set(inputRef.current.shotAimX, 0, inputRef.current.shotAimZ);
              const shotDirection = aim.lengthSq() > 0.04 ? aim.normalize() : kickDir;
              const ratio = Math.max(0.45, inputRef.current.kickRatio);
              const isFreeKick = ev.kind === 'FREE_KICK';
              const lift = inputRef.current.shotMode === 'chip'
                ? (isFreeKick ? 6.8 : 5.8) + ratio * 1.8
                : inputRef.current.shotMode === 'driven'
                  ? (isFreeKick ? 2.4 : 0.6) + ratio * (isFreeKick ? 1.0 : 0.4)
                  : (isFreeKick ? 4.2 : 2.0) + ratio * (isFreeKick ? 2.8 : 2.0);
              kickBall(shotDirection, (isFreeKick ? 22.0 : 21.5) + ratio * 6.5, lift, ev.taker, true, true);
              inputRef.current.shotAimX = 0;
              inputRef.current.shotAimZ = 0;
              inputRef.current.shotMode = 'normal';
            } else if (ev.kind === 'FREE_KICK') {
              // Loft free-kick deliveries over the defensive wall into the penalty box!
              const vy = didPass && !didThrough ? 6.8 : 8.4;
              const flightT = getBallTimeToHeight(BALL_RADIUS, vy, BALL_RADIUS) ?? 1.25;
              const minSpd = 14.5;
              const maxSpd = didPass && !didThrough ? 21.5 : 24.5;
              kickBall(kickDir, THREE.MathUtils.clamp(dist / Math.max(0.6, flightT), minSpd, maxSpd), vy, ev.taker, false, false);
            } else if (ev.kind === 'CORNER') {
              const vy = 7.4;
              const flightT = getBallTimeToHeight(BALL_RADIUS, vy, BALL_RADIUS) ?? 1.15;
              kickBall(kickDir, THREE.MathUtils.clamp(dist / Math.max(0.55, flightT), 15.5, 21.5), vy, ev.taker, false, false);
            } else if (ev.kind === 'GOAL_KICK') {
              const vy = 7.8;
              const flightT = getBallTimeToHeight(BALL_RADIUS, vy, BALL_RADIUS) ?? 1.2;
              kickBall(kickDir, THREE.MathUtils.clamp(dist / Math.max(0.6, flightT), 18.5, 23.5), vy, ev.taker, false, false);
            } else {
              const vy = 5.4;
              const flightT = getBallTimeToHeight(BALL_RADIUS, vy, BALL_RADIUS) ?? 0.95;
              kickBall(kickDir, THREE.MathUtils.clamp(dist / Math.max(0.5, flightT), 8.5, 17.5), vy, ev.taker, false, false);
            }

            for (const pl of players) {
              pl.aiState = pl.role === 'KEEPER' ? 'GK_TRACK' : 'SUPPORT_SPACE';
            }
            teamPressLine.visible = false;
            throughTargetRing.visible = false;
            throwRecvTarget = ev.kind === 'PENALTY' ? null : ev.receiver;
            throwRecvTimer = ev.kind === 'PENALTY' ? 0 : 0.95;

            if (ev.team === 0) assignControlled(ev.kind === 'PENALTY' || (ev.kind === 'FREE_KICK' && didKick) ? ev.taker : ev.receiver);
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
            if (!startReplay('GOAL', 'KICKOFF')) {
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
          }
        } else if (curPhase === 'REPLAY' && replayPlayback) {
          replayPlayback.elapsed += dt;
          syncReplayHud(replayPlayback);
          if (replayPlayback.elapsed >= replayPlayback.totalDuration) {
            finishReplay();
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
            const names = flagsRef.current.teamNames ?? TEAM_PRESETS[flagsRef.current.teamPreset].names;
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
              ? (findBestPassMate(activePlayer, pDirX, pDirZ, false, false) ?? findBestPassMate(activePlayer, pDirX, pDirZ, false, true))
              : (findOpenPassTarget(activePlayer) ?? findBestPassMate(activePlayer, pDirX, pDirZ, false, false) ?? findBestPassMate(activePlayer, pDirX, pDirZ, false, true));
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
                  if (ball.owner === activePlayer || d <= 2.55) {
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
                    shotBufferTimer = 0.28;
                    shotBufferRatio = inputRef.current.kickRatio;
                  }
                }
              }
            } else if (shotBufferTimer > 0 && (ball.owner === activePlayer || activePlayer.pos.distanceTo(ball.pos) <= 2.35) && activePlayer.stunTimer <= 0) {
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
            p.knockback.multiplyScalar(Math.exp(-5.4 * dt));
            p.pos.addScaledVector(p.knockback, dt);
            clampPlayerPosition(p);
            const fallProg = THREE.MathUtils.clamp(1 - p.stunTimer / Math.max(0.1, p.fallDuration), 0, 1);
            const fallPose = computeFallPose(p.fallStyle, fallProg);
            const fullReact = computeFullBodyFallReaction(p.fallVariant, p.getupStyle, fallProg);
            p.stunGroup.visible = fallProg < 0.82;
            p.stunGroup.rotation.y += dt * 7;
            if ((fallPose.emitDust || fullReact.emitDust) && dustCooldown <= 0) {
              spawnDust(p.pos.x, 0.08, p.pos.z, 2);
              dustCooldown = 0.075;
            }
            const fallAlpha = 1 - Math.exp(-16 * dt);
            const blendRotX = fullReact.rotX;
            const blendRotY = fullReact.rotY;
            const blendRotZ = fullReact.rotZ;
            const blendHipY = Math.min(0, fullReact.hipOffsetY);
            if (p.rigged) {
              p.rigged.modelWrap.rotation.x = THREE.MathUtils.lerp(p.rigged.modelWrap.rotation.x, blendRotX, fallAlpha);
              p.rigged.modelWrap.rotation.y = THREE.MathUtils.lerp(p.rigged.modelWrap.rotation.y, blendRotY, fallAlpha);
              p.rigged.modelWrap.rotation.z = THREE.MathUtils.lerp(p.rigged.modelWrap.rotation.z, blendRotZ, fallAlpha);
              // Keep prone/supine players visibly ON TOP of the pitch turf — never sinking below y = 0.
              p.rigged.modelWrap.position.y = THREE.MathUtils.lerp(p.rigged.modelWrap.position.y, Math.max(p.restY + 0.14, p.restY + blendHipY), fallAlpha);
              p.rigged.modelWrap.position.z = THREE.MathUtils.lerp(p.rigged.modelWrap.position.z, fullReact.bodyShiftZ, fallAlpha);
              playRiggedAnim(p.rigged, fullReact.phase === 'getup_hand' || fullReact.phase === 'getup_roll' || fullReact.phase === 'getup_stand' ? 'idle' : 'fall', 0.88, 0.1);
            } else if (p.visual) {
              p.visual.bodyTilt.rotation.x = THREE.MathUtils.lerp(p.visual.bodyTilt.rotation.x, blendRotX, fallAlpha);
              p.visual.bodyTilt.rotation.y = THREE.MathUtils.lerp(p.visual.bodyTilt.rotation.y, blendRotY, fallAlpha);
              p.visual.bodyTilt.rotation.z = THREE.MathUtils.lerp(p.visual.bodyTilt.rotation.z, blendRotZ, fallAlpha);
              p.visual.bodyTilt.position.y = THREE.MathUtils.lerp(p.visual.bodyTilt.position.y, Math.max(0.12, blendHipY), fallAlpha);
              p.visual.bodyTilt.position.z = THREE.MathUtils.lerp(p.visual.bodyTilt.position.z, fullReact.bodyShiftZ, fallAlpha);
              // Articulated limb bracing & knee tuck matched to fall cause + get-up phase
              const kneeFlex = fullReact.kneeBend;
              const isForwardFall = blendRotX >= 0;
              p.visual.legL.rotation.x = THREE.MathUtils.lerp(p.visual.legL.rotation.x, (isForwardFall ? kneeFlex : -kneeFlex * 0.72), fallAlpha);
              p.visual.legR.rotation.x = THREE.MathUtils.lerp(p.visual.legR.rotation.x, (isForwardFall ? kneeFlex * 0.48 : -kneeFlex * 0.42), fallAlpha);
              p.visual.legL.rotation.z = THREE.MathUtils.lerp(p.visual.legL.rotation.z, -0.22 * kneeFlex, fallAlpha);
              p.visual.legR.rotation.z = THREE.MathUtils.lerp(p.visual.legR.rotation.z, 0.24 * kneeFlex, fallAlpha);
              p.visual.armL.rotation.x = THREE.MathUtils.lerp(p.visual.armL.rotation.x, fullReact.armBracePitch, fallAlpha);
              p.visual.armR.rotation.x = THREE.MathUtils.lerp(p.visual.armR.rotation.x, fullReact.armBracePitch * 0.85, fallAlpha);
              p.visual.armL.rotation.z = THREE.MathUtils.lerp(p.visual.armL.rotation.z, -0.68 * Math.min(1, Math.abs(fullReact.armBracePitch)), fallAlpha);
              p.visual.armR.rotation.z = THREE.MathUtils.lerp(p.visual.armR.rotation.z, 0.72 * Math.min(1, Math.abs(fullReact.armBracePitch)), fallAlpha);
            }
            p.aiState = 'STUNNED';
            if (p.stunTimer <= 0) {
              p.stunGroup.visible = false;
              if (p.rigged) {
                playRiggedAnim(p.rigged, 'idle', 1.0, 0.2);
              }
              p.aiState = p.role === 'KEEPER' ? 'GK_TRACK' : 'SUPPORT_SPACE';
            }
          } else if (p.slideTimer > 0) {
            p.slideTimer -= dt;
            p.pos.addScaledVector(p.knockback, dt);
            p.knockback.multiplyScalar(Math.exp(-3.4 * dt));
            clampPlayerPosition(p);
            if (!p.rigged && p.visual) {
              // 3-phase football slide tackle: quick drop -> extended low skid -> smooth rise
              const slideT = THREE.MathUtils.clamp(1 - p.slideTimer / 0.38, 0, 1);
              const entry = THREE.MathUtils.smoothstep(slideT, 0.0, 0.22);
              const exit = slideT < 0.7 ? 1 : 1 - THREE.MathUtils.smoothstep(slideT, 0.7, 1.0);
              const hold = entry * exit;
              p.visual.bodyTilt.rotation.x = -0.68 * hold;
              p.visual.bodyTilt.rotation.z = 0.2 * hold;
              p.visual.bodyTilt.rotation.y = -0.18 * hold;
              p.visual.bodyTilt.position.y = -0.26 * hold;
              // Leading leg extended straight forward, trailing leg bent & tucked back
              p.visual.legR.rotation.x = -1.28 * hold;
              p.visual.legR.rotation.z = 0.08 * hold;
              p.visual.legL.rotation.x = 0.82 * hold;
              p.visual.legL.rotation.z = -0.38 * hold;
              // Bracing arm reaches toward turf; front arm balances upright
              p.visual.armL.rotation.x = 0.56 * hold;
              p.visual.armL.rotation.z = -0.92 * hold;
              p.visual.armR.rotation.x = -0.62 * hold;
              p.visual.armR.rotation.z = 0.68 * hold;
            }
            if (dustCooldown <= 0) {
              spawnDust(p.pos.x, 0, p.pos.z, 1);
              dustCooldown = 0.075;
            }
            // Continuous slide-tackle sweep hitbox throughout active slide!
            if (curPhase === 'PLAYING' && p.slideTimer > 0.06) {
              for (const target of players) {
                if (target.teamId === p.teamId || target.stunTimer > 0) continue;
                // Keepers holding a caught ball are completely protected from slide tackles.
                if (target.role === 'KEEPER' && target.gkCatchTimer > 0) continue;
                if (target.pos.distanceTo(p.pos) <= TACKLE_REACH * 0.92) {
                  // Only a fast, clearly rearward slide that misses the ball first is a foul;
                  // ordinary body contact, diagonal tackles, and ball-winning slides remain playable.
                  if (restartContactGraceTimer <= 0 && foulCooldownTimer <= 0) {
                    const fromTargetX = p.pos.x - target.pos.x;
                    const fromTargetZ = p.pos.z - target.pos.z;
                    const fromTargetLen = Math.hypot(fromTargetX, fromTargetZ);
                    const behindDot = fromTargetLen > 0.001
                      ? (fromTargetX * target.facing.x + fromTargetZ * target.facing.z) / fromTargetLen
                      : 1;
                    const tacklerBallDist = p.pos.distanceTo(ball.pos);
                    const targetBallDist = target.pos.distanceTo(ball.pos);
                    const gotBallFirst = tacklerBallDist + 0.12 < targetBallDist;
                    const recklessContact = isRecklessSlideFoul(
                      behindDot,
                      p.knockback.length(),
                      ball.owner === target,
                      targetBallDist,
                      gotBallFirst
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
                          ? `Penalti untuk ${(flagsRef.current.teamNames ?? TEAM_PRESETS[flagsRef.current.teamPreset].names)[target.teamId]}`
                          : `Tendangan bebas untuk ${(flagsRef.current.teamNames ?? TEAM_PRESETS[flagsRef.current.teamPreset].names)[target.teamId]}`,
                        foulX,
                        foulZ,
                        target.teamId
                      );
                      break;
                    }
                  }
                  const hitFx = p.pos.x - target.pos.x;
                  const hitFz = p.pos.z - target.pos.z;
                  const hitLen = Math.hypot(hitFx, hitFz) || 1;
                  const hitBehindDot = (hitFx * target.facing.x + hitFz * target.facing.z) / hitLen;
                  const pickedFall = pickFallStyle(hitBehindDot, target.id + Math.floor(breezeTime * 17));
                  const bioFall = selectFallAndGetup({
                    cause: 'slide_tackle',
                    hitFromBehindDot: hitBehindDot,
                    lateralHitSign: p.pos.z - target.pos.z >= 0 ? 1 : -1,
                    runnerSpeed: Math.hypot(target.vel.x, target.vel.z),
                    hadBall: ball.owner === target,
                    seed: target.id + Math.floor(breezeTime * 17),
                  });
                  target.fallStyle = pickedFall;
                  target.fallVariant = bioFall.fall;
                  target.getupStyle = bioFall.getup;
                  target.fallDuration = Math.max(1.05, bioFall.durationSec);
                  target.stunTimer = target.fallDuration;
                  target.stealRecovery = target.fallDuration + 0.08;
                  target.skillId = '';
                  target.skillTime = 0;
                  target.skillContactFired = false;
                  target.knockback.set(p.facing.x * 7.8, 0, p.facing.z * 7.8);
                  target.airVy = pickedFall === 'njungkel' ? 3.8 : 2.3;
                  target.aiState = 'STUNNED';
                  target.stunGroup.visible = true;
                  spawnDust(target.pos.x, 0.08, target.pos.z, 5);
                  showActionToast(FALL_STYLE_LABELS[pickedFall], '#F2C14E', 0.85);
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
              ball.vel.x * attackDir < -5.2 &&
              Math.abs(ball.pos.x - (-attackDir * (PITCH_HALF_L - 1.25))) < 18.5 &&
              Math.abs(ball.pos.z) < GOAL_HALF_W + 4.4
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
                if (p.gkDiveTimer === 0) p.gkRecoveryTimer = Math.max(p.gkRecoveryTimer, 0.44);
                dirX = 0;
                // A save is a short lateral push, not a full-speed run across the goalmouth.
                dirZ = p.gkDiveDir * 0.48;
                sprinting = true;
                const keeperSaveReach = p.gkDiveTimer > 0 ? 1.18 : 0.96;
                const ballDistXZ = Math.hypot(ball.pos.x - p.pos.x, ball.pos.z - p.pos.z);
                const ballHeightOk = Math.abs(ball.pos.y - (p.airY + 1.02)) < 1.25;
                if (
                  !p.gkSaveContactFired &&
                  !ball.owner &&
                  ball.lockTimer <= 0 &&
                  ball.vel.x * attackDir < -1.5 &&
                  ball.pos.y < GOAL_HEIGHT + 0.25 &&
                  ballDistXZ <= keeperSaveReach &&
                  ballHeightOk &&
                  Math.abs(ball.vel.x) > 2.5
                ) {
                  const shotSpeed = Math.abs(ball.vel.x);
                  const lateralOffset = Math.abs(ball.pos.z - p.pos.z);
                  const shooterDist = ball.lastOwner ? Math.hypot(ball.lastOwner.pos.x - p.pos.x, ball.lastOwner.pos.z - p.pos.z) : 14;
                  const saveQuality = computeSaveQualityScore({
                    shotSpeed,
                    lateralOffset,
                    ballHeight: ball.pos.y,
                    distanceToGoal: shooterDist,
                    reactionAttr: p.fullAttrs.reaction,
                    positioningAttr: p.fullAttrs.positioning,
                  });
                  // Elite unstoppable corner rockets can occasionally squeeze past the gloves (keeps matches thrilling & fair!)
                  if (saveQuality < 0.24 && lateralOffset > 1.35) {
                    p.gkSaveContactFired = true;
                  } else {
                  const canCatchCleanly =
                    shouldKeeperCatchShot(shotSpeed, lateralOffset, ball.pos.y) &&
                    saveQuality >= 0.46 &&
                    !isKeeperHandlingOutsideBox(p.teamId, p.pos.x, p.pos.z, PITCH_HALF_L);
                  p.gkSaveContactFired = true;
                  if (canCatchCleanly) {
                    // Secure 2-hand catch right into the keeper's chest/gloves!
                    possessionChallengeProgress.clear();
                    ball.owner = p;
                    ball.passer = null;
                    ball.lastOwner = p;
                    ball.lastTeamTouch = p.teamId;
                    ball.lockTimer = 0.48;
                    ball.vel.set(0, 0, 0);
                    ball.spin.set(0, 0, 0);
                    passRecvTarget = null;
                    passRecvTimer = 0;
                    throwRecvTarget = null;
                    throwRecvTimer = 0;
                    p.gkCatchTimer = 0.88;
                    p.gkDiveTimer = 0;
                    p.gkDiveDir = 0;
                    p.aiKickCd = Math.max(p.aiKickCd, 0.92);
                    spawnDust(p.pos.x, 0.08, p.pos.z, 3);
                    trauma = Math.min(1, trauma + 0.14);
                    tarkamAudio.playSaveParry();
                    showActionToast('TANGKAP!', '#74E3B0', 0.95);
                    emitCommentary('save', p.kidName);
                  } else {
                    // TEPIS: push parried balls firmly wide toward sideline/corner so strikers rarely get cheap central tap-ins!
                    const parrySide = p.gkDiveDir !== 0 ? p.gkDiveDir : (ball.pos.z >= 0 ? 1 : -1);
                    ball.vel.x = attackDir * Math.max(5.2, shotSpeed * 0.34);
                    ball.vel.y = Math.max(3.0, ball.vel.y * 0.48 + 2.1);
                    ball.vel.z = parrySide * Math.max(8.4, Math.abs(ball.vel.z) * 0.55 + 6.8);
                    ball.spin.set(0, parrySide * 3.4, 0);
                    ball.lastOwner = p;
                    ball.lastTeamTouch = p.teamId;
                    ball.lockTimer = 0.35;
                    // Real keeper parry recoil: knocked back & bouncing briefly!
                    const recoilSpd = THREE.MathUtils.clamp(shotSpeed * 0.34, 4.2, 8.6);
                    p.knockback.set(-attackDir * recoilSpd, 0, parrySide * 3.8);
                    p.airVy = Math.max(p.airVy, 3.2);
                    p.gkRecoveryTimer = Math.max(p.gkRecoveryTimer, 0.54);
                    p.fallStyle = 'gelapan';
                    spawnDust(ball.pos.x, 0, ball.pos.z, 5);
                    spawnDust(p.pos.x, 0, p.pos.z, 3);
                    trauma = Math.min(1, trauma + 0.28);
                    fovKick = Math.max(fovKick, 2.2);
                    tarkamAudio.playSaveParry();
                    showActionToast('TEPIS!', '#74E3B0', 0.95);
                    emitCommentary('save', p.kidName);
                  }
                  }
                }
              }

              const ownGoalLineX = -attackDir * PITCH_HALF_L;
              const oppDribbling = Boolean(ball.owner && ball.owner.teamId !== p.teamId);
              const looseInBox = !ball.owner && ball.pos.y <= 2.3;
              const interceptPlan = getGoalkeeperInterceptTarget({
                goalLineX: ownGoalLineX,
                attackDir,
                ballX: ball.pos.x,
                ballZ: ball.pos.z,
                ballVelocityX: ball.vel.x,
                ballVelocityZ: ball.vel.z,
                predictionSeconds: p.kidName === 'Budi' ? 0.52 : 0.44,
                opponentHasBall: oppDribbling,
                looseBallInBox: looseInBox,
                goalHalfWidth: GOAL_HALF_W,
              });
              // Active angle-narrowing step-out even before rush range: close down dangerous shooters on both teams!
              const ballDistFromLine = (ball.pos.x - ownGoalLineX) * attackDir;
              if (!interceptPlan.shouldRush && oppDribbling && ballDistFromLine > 9.5 && ballDistFromLine <= 18.0 && Math.abs(ball.pos.z) <= GOAL_HALF_W + 7.2) {
                const narrowDepth = THREE.MathUtils.clamp(1.6 + (18.0 - ballDistFromLine) * 0.3, 1.6, 4.1);
                tx = ownGoalLineX + attackDir * narrowDepth;
                const angleRatio = THREE.MathUtils.clamp(narrowDepth / Math.max(1, ballDistFromLine), 0.14, 0.52);
                tz = THREE.MathUtils.clamp(ball.pos.z * angleRatio, -GOAL_HALF_W + 0.55, GOAL_HALF_W - 0.55);
              }

              if (ball.owner === p) {
                // Only AI-controlled keepers auto-position & distribute. Manual user control
                // may dribble freely anywhere — including across sidelines/endlines!
                tx = ownGoalLineX + attackDir * 2.4;
                tz = THREE.MathUtils.clamp(p.pos.z, -GOAL_HALF_W + 0.9, GOAL_HALF_W - 0.9);
                if (p.aiKickCd <= 0) {
                  passRecvTarget = null;
                  passRecvTimer = 0;
                  const openMate = findOpenPassTarget(p);
                  if (openMate) {
                    const rawD = Math.hypot(openMate.pos.x - ball.pos.x, openMate.pos.z - ball.pos.z);
                    const distPlan = planKeeperDistribution(rawD, true);
                    const kSpd = distPlan.kind === 'throw_roll' ? distPlan.speed : getGroundPassSpeed(rawD);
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
                    p.gkDistributeTimer = distPlan.kind === 'throw_roll' ? 0.34 : 0.42;
                    kickBall(toM, kSpd, distPlan.lift, p, false, false);
                    ball.passer = p;
                    passRecvTarget = openMate;
                    passRecvTimer = Math.max(1.25, flightT + 0.9);
                    showActionToast(distPlan.label, '#74E3B0', 0.65);
                  } else {
                    const distPlan = planKeeperDistribution(26, false);
                    p.gkDistributeTimer = 0.42;
                    kickBall(_vA.set(attackDir, 0, (Math.random() - 0.5) * 0.5), distPlan.speed, distPlan.lift, p, false, false);
                    ball.passer = p;
                    showActionToast(distPlan.label, '#F5D061', 0.65);
                  }
                  p.aiKickCd = 0.78;
                }
              } else if (p.gkDiveTimer <= 0 && interceptPlan.shouldRush) {
                // Active rush-out: predict crosses/through-balls along 0.36s lookahead to intercept autonomously!
                if (!ball.owner && Math.hypot(ball.vel.x, ball.vel.z) > 3.6) {
                  const lookT = 0.36;
                  const predX = ball.pos.x + ball.vel.x * lookT;
                  const predZ = ball.pos.z + ball.vel.z * lookT;
                  const predDist = (predX - ownGoalLineX) * attackDir;
                  if (predDist >= 0.4 && predDist <= 10.8 && Math.abs(predZ) <= GOAL_HALF_W + 4.4) {
                    tx = ownGoalLineX + attackDir * predDist;
                    tz = THREE.MathUtils.clamp(predZ, -GOAL_HALF_W - 4.0, GOAL_HALF_W + 4.0);
                  } else {
                    tx = interceptPlan.targetX;
                    tz = interceptPlan.targetZ;
                  }
                } else {
                  tx = interceptPlan.targetX;
                  tz = interceptPlan.targetZ;
                }
                const carrier = ball.owner;
                const dToBall = p.pos.distanceTo(ball.pos);
                const ballSpeedXZ = Math.hypot(ball.vel.x, ball.vel.z);
                const outsideOwnBox = isKeeperHandlingOutsideBox(p.teamId, p.pos.x, p.pos.z, PITCH_HALF_L);
                // SAPU: autonomous rush-out low sweeping clearance on dangerous through-balls or pressed loose balls!
                const nearestOppToBall = players.reduce((minD, op) => {
                  if (op.teamId === p.teamId || op.stunTimer > 0) return minD;
                  return Math.min(minD, op.pos.distanceTo(ball.pos));
                }, 99);
                if (
                  !ball.owner &&
                  ball.lockTimer <= 0 &&
                  p.gkRecoveryTimer <= 0 &&
                  p.slideTimer <= 0 &&
                  ball.pos.y <= 1.25 &&
                  dToBall <= 1.48 &&
                  (ballSpeedXZ >= 2.8 || nearestOppToBall <= 3.1 || outsideOwnBox)
                ) {
                  const clearZ = ball.pos.z === 0 ? (Math.random() > 0.5 ? 0.55 : -0.55) : Math.sign(ball.pos.z) * 0.65;
                  const clearDir = _vA.set(attackDir * 0.88, 0, clearZ).normalize();
                  ball.vel.set(clearDir.x * 19.5, 3.8, clearDir.z * 19.5);
                  ball.spin.set(0, clearZ * 2.5, 0);
                  ball.lastOwner = p;
                  ball.lastTeamTouch = p.teamId;
                  ball.passer = null;
                  ball.lockTimer = 0.38;
                  passRecvTarget = null;
                  passRecvTimer = 0;
                  throwRecvTarget = null;
                  throwRecvTimer = 0;
                  p.slideTimer = 0.32;
                  p.knockback.set(clearDir.x * 4.4, 0, clearDir.z * 3.2);
                  p.aiKickCd = 0.65;
                  p.gkSaveContactFired = false;
                  if (p.rigged) {
                    const slideKey = p.rigged.actions.slide ? 'slide' : 'run';
                    playRiggedAnim(p.rigged, slideKey, slideKey === 'slide' ? 1.2 : 0.25, 0.06, true);
                  }
                  spawnDust(ball.pos.x, 0, ball.pos.z, 5);
                  trauma = Math.min(1, trauma + 0.16);
                  tarkamAudio.playKick(0.85);
                  showActionToast('SAPU!', '#F5D061', 0.9);
                  emitCommentary('save', p.kidName);
                } else {
                // Equal keeper intelligence & reach for both teams!
                const interceptReach = p.kidName === 'Joko' ? 1.04 : 0.98;
                if (
                  oppDribbling &&
                  carrier &&
                  p.gkRecoveryTimer <= 0 &&
                  p.stealRecovery <= 0 &&
                  ball.lockTimer <= 0.14 &&
                  dToBall <= interceptReach &&
                  !(carrier.skillId && carrier.skillTime < carrier.skillDuration * 0.65)
                ) {
                  possessionChallengeProgress.clear();
                  carrier.stealRecovery = 0.55;
                  const rx = carrier.pos.x - p.pos.x;
                  const rz = carrier.pos.z - p.pos.z;
                  const rLen = Math.hypot(rx, rz) || 1;
                  carrier.knockback.set((rx / rLen) * 2.8, 0, (rz / rLen) * 2.8);
                  ball.owner = p;
                  p.lastReceivedFromId = -1;
                  p.lastReceivedAt = -10;
                  ball.passer = null;
                  ball.lastOwner = p;
                  ball.lastTeamTouch = p.teamId;
                  ball.lockTimer = 0.4;
                  passRecvTarget = null;
                  passRecvTimer = 0;
                  throwRecvTarget = null;
                  throwRecvTimer = 0;
                  p.gkCatchTimer = outsideOwnBox ? 0 : 0.65;
                  p.gkSaveContactFired = false;
                  p.aiKickCd = Math.max(p.aiKickCd, 0.72);
                  p.gkDiveTimer = 0;
                  p.gkDiveDir = 0;
                  if (p.rigged) playRiggedAnim(p.rigged, 'save', 1.15, 0.06, true);
                  spawnDust(ball.pos.x, 0, ball.pos.z, 5);
                  trauma = Math.min(1, trauma + 0.16);
                  tarkamAudio.playSaveParry();
                  showActionToast(outsideOwnBox ? 'SAPU!' : 'TANGKAP!', '#74E3B0', 0.9);
                  emitCommentary('save', p.kidName);
                }
                }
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
                if (d > (interceptPlan.shouldRush ? 0.25 : 0.3)) {
                  dirX = dx / d;
                  dirZ = dz / d;
                  sprinting = interceptPlan.shouldRush
                    ? d > 0.85 && p.stamina > 0.04
                    : d > 1.6;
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
                const lookInGoalMouth = Math.abs(lookZ) < GOAL_HALF_W - 0.45 && lookX * attackDir > 0;
                if (Math.abs(lookZ) > PITCH_HALF_W - 1.0 || (Math.abs(lookX) > PITCH_HALF_L - 1.0 && !lookInGoalMouth)) continue;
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

              // Attribute-driven tactical decision for both teams!
              const shotSpd = 21.0 * p.fullAttrs.shooting;
              const shotCd = 1.05;
              const useAssist = true;
              const oppKeeperForShot = players.find((pl) => pl.teamId !== p.teamId && pl.role === 'KEEPER');
              const keeperGap = oppKeeperForShot ? Math.abs(oppKeeperForShot.pos.z - (oppKeeperForShot.pos.z >= 0 ? -GOAL_HALF_W * 0.72 : GOAL_HALF_W * 0.72)) : 1.5;

              let nearestOppD = 10;
              for (const opp of players) {
                if (opp.teamId === p.teamId) continue;
                const od = opp.pos.distanceTo(p.pos);
                if (od < nearestOppD) nearestOppD = od;
              }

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

              const openMate = findOpenPassTarget(p);
              const decision = computeShotDecision({
                distanceToGoal: d,
                lateralAngleAbs: Math.abs(p.pos.z),
                shotLaneBlocked,
                hasOpenTeammate: Boolean(openMate),
                nearestOpponentDist: nearestOppD,
                shootingAttr: p.fullAttrs.shooting,
                finishingAttr: p.fullAttrs.finishing,
                keeperCenteredOffset: keeperGap,
              });

              const passTrigger =
                decision === 'pass' ||
                (decision !== 'shoot' && Math.random() < (1 - Math.pow(1 - 0.0085 * p.fullAttrs.passing, Math.max(0, dt) * 60)));

              if (decision === 'shoot' && p.aiKickCd <= 0) {
                passRecvTarget = null;
                passRecvTimer = 0;
                kickBall(_vA.set(dx, 0, dz), shotSpd, 2.8, p, useAssist, true);
                p.aiKickCd = shotCd;
              } else if (p.aiKickCd <= 0 && passTrigger && openMate) {
                passRecvTarget = null;
                passRecvTimer = 0;
                const mate = openMate;
                const isThroughChoice =
                  (p.fullAttrs.throughPass >= 0.98 || mate.role === 'STRIKER' || mate.role === 'WINGER') &&
                  (mate.pos.x - p.pos.x) * attackDir > 3.2;
                let nearestDefX = mate.pos.x + attackDir * 2.5;
                for (const opp of players) {
                  if (opp.teamId === p.teamId || opp.role === 'KEEPER') continue;
                  if ((opp.pos.x - mate.pos.x) * attackDir > -2.0) {
                    nearestDefX = opp.pos.x;
                    break;
                  }
                }
                const targetPt = isThroughChoice
                  ? computeThroughPassLead({
                      receiverX: mate.pos.x,
                      receiverZ: mate.pos.z,
                      receiverVx: mate.vel.x,
                      receiverVz: mate.vel.z,
                      attackDir,
                      throughPassAttr: p.fullAttrs.throughPass,
                      nearestDefenderX: nearestDefX,
                      pitchHalfLength: PITCH_HALF_L,
                      pitchHalfWidth: PITCH_HALF_W,
                    })
                  : { x: mate.pos.x + mate.vel.x * 0.28, z: mate.pos.z + mate.vel.z * 0.28 };
                const rawD = Math.hypot(targetPt.x - ball.pos.x, targetPt.z - ball.pos.z);
                const aiSpd = getGroundPassSpeed(rawD) * (isThroughChoice ? 1.12 : 1.0);
                const baseAngle = Math.atan2(targetPt.z - ball.pos.z, targetPt.x - ball.pos.x);
                const errMax = computePassErrorRad(p.fullAttrs.passing, nearestOppD, isThroughChoice);
                const passAngle = baseAngle + (Math.random() * 2 - 1) * errMax;
                const toM = _vA.set(Math.cos(passAngle), 0, Math.sin(passAngle));
                const fT = getGroundPassFlightTime(rawD, aiSpd, toM.x, toM.z);
                p.facing.set(toM.x, 0, toM.z);
                kickBall(toM, aiSpd, rawD > 13 ? 0.45 : 0.16, p, false, false);
                ball.passer = p;
                passRecvTarget = mate;
                passRecvTimer = Math.max(1.7, fT + 1.15);
                p.aiKickCd = 1.18;
                tarkamAudio.playPass();
              } else if (d > 0.4) {
                dirX = dribbleX;
                dirZ = dribbleZ;
                sprinting = true;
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
              // Equal chasing & tackling sharpness for both teams!
              if (d > 0.4) {
                dirX = dx / d;
                dirZ = dz / d;
                sprinting = d > 2.4;
              }
              const tackleChance = 0.010 * p.fullAttrs.tackling;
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
              const teamAttacking = Boolean(ball.owner && ball.owner.teamId === p.teamId);
              // Role-aware shape: defenders protect the space behind the ball;
              // strikers stay higher as an outlet instead of collapsing into midfield.
              const isDefender = p.role === 'DEFENDER';
              const isMidfielder = p.role === 'MIDFIELDER';
              const isWinger = p.role === 'WINGER';
              const bias = isDefender
                ? teamAttacking ? 1.8 : -4.6
                : isMidfielder
                  ? teamAttacking ? 3.8 : -1.2
                  : isWinger
                    ? teamAttacking ? 5.2 : 1.2
                    : teamAttacking ? 8.8 : 0.4;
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

              let urgentRun = false;
              let minOppDistForCall = 14;
              let laneBlockedFromCarrier = false;

              if (teamAttacking && ball.owner) {
                if (isDefender) {
                  const coverTarget = ball.owner.pos.x - attackDir * 3.8;
                  tx = THREE.MathUtils.lerp(tx, coverTarget, 0.52);
                  tz = THREE.MathUtils.lerp(
                    tz,
                    ball.owner.pos.z * 0.35 + p.homeAnchor.z * 0.65,
                    0.18
                  );
                } else if (p.role === 'STRIKER') {
                  const runTarget = ball.owner.pos.x + attackDir * 7.2;
                  tx = Math.max(tx * attackDir, runTarget * attackDir) * attackDir;
                } else if (isWinger) {
                  const runTarget = ball.owner.pos.x + attackDir * 4.5;
                  tx = Math.max(tx * attackDir, runTarget * attackDir) * attackDir;
                } else if (isMidfielder) {
                  const supportTarget = ball.owner.pos.x + attackDir * 3.0;
                  tx = THREE.MathUtils.lerp(tx, supportTarget, 0.35);
                  tz = THREE.MathUtils.lerp(tz, ball.owner.pos.z * 0.55 + p.homeAnchor.z * 0.45, 0.28);
                }

                // Active unmarking & lane-seeking so teammates constantly move into open space
                // and call for a pass instead of standing still at their anchor!
                let nearOppX = p.pos.x + attackDir * 10;
                let nearOppZ = p.pos.z;
                for (const opp of players) {
                  if (opp.teamId === p.teamId) continue;
                  const od = Math.hypot(opp.pos.x - p.pos.x, opp.pos.z - p.pos.z);
                  if (od < minOppDistForCall) {
                    minOppDistForCall = od;
                    nearOppX = opp.pos.x;
                    nearOppZ = opp.pos.z;
                  }
                }
                laneBlockedFromCarrier = isLaneBlocked(
                  p.teamId,
                  ball.owner.pos.x,
                  ball.owner.pos.z,
                  p.pos.x,
                  p.pos.z
                );
                const runOffset = computeActiveOffBallOffset({
                  role: p.role,
                  attackDir,
                  time: breezeTime,
                  playerId: p.id,
                  playerX: p.pos.x,
                  playerZ: p.pos.z,
                  carrierX: ball.owner.pos.x,
                  carrierZ: ball.owner.pos.z,
                  nearestOppX: nearOppX,
                  nearestOppZ: nearOppZ,
                  nearestOppDist: minOppDistForCall,
                  laneBlocked: laneBlockedFromCarrier,
                });
                tx += runOffset.dx;
                tz += runOffset.dz;
                urgentRun = runOffset.urgentRun;

                const distToCarrier = Math.hypot(p.pos.x - ball.owner.pos.x, p.pos.z - ball.owner.pos.z);
                const fwdGain = (p.pos.x - ball.owner.pos.x) * attackDir;
                const openNow = evaluateTeammateCallForBall({
                  isSameTeamAttacking: true,
                  isBallCarrier: false,
                  isKeeper: false,
                  isAvailable: isAvailableToReceive(p.stunTimer, p.slideTimer),
                  distanceToCarrier: distToCarrier,
                  forwardGain: fwdGain,
                  nearestOpponentDist: minOppDistForCall,
                  laneBlocked: laneBlockedFromCarrier,
                });
                if (openNow) {
                  p.wantsPass = true;
                  p.callPassTimer = 0.6;
                } else {
                  p.callPassTimer = Math.max(0, p.callPassTimer - dt);
                  p.wantsPass = p.callPassTimer > 0 && minOppDistForCall >= 2.2;
                }
              } else {
                p.wantsPass = false;
                p.callPassTimer = 0;
              }

              p.aiState = p.wantsPass && curPhase === 'PLAYING' ? 'CALL_BALL' : 'SUPPORT_SPACE';

              // The second closest teammate protects the route behind the press,
              // and remaining defenders actively close central gaps & cut passing lanes!
              let activeDefSprint = false;
              if (!teamAttacking && ball.owner && ball.owner.teamId !== p.teamId) {
                const ownGoalX = -attackDir * PITCH_HALF_L;
                const carrier = ball.owner;
                // Check if p is the last outfield defender goal-side (closest to own goal or deepest back)
                let deeperTeammates = 0;
                for (const mate of players) {
                  if (mate.teamId !== p.teamId || mate === p || mate.role === 'KEEPER') continue;
                  const mateGoalDist = Math.abs(mate.pos.x - ownGoalX);
                  const myGoalDist = Math.abs(p.pos.x - ownGoalX);
                  if (mateGoalDist < myGoalDist - 0.6) deeperTeammates++;
                }
                const isLastOutfieldDefender = deeperTeammates === 0 && (p.role === 'DEFENDER' || p.role === 'MIDFIELDER');

                // Find most dangerous unmarked opposing attacker (other than ball carrier)
                let hasDangerousOpp = false;
                let dangerousX = carrier.pos.x;
                let dangerousZ = carrier.pos.z;
                let bestThreat = Infinity;
                for (const opp of players) {
                  if (opp.teamId === p.teamId || opp === carrier || opp.role === 'KEEPER') continue;
                  const threatDist = Math.abs(opp.pos.x - ownGoalX) + Math.abs(opp.pos.z) * 0.35;
                  if (threatDist < bestThreat) {
                    bestThreat = threatDist;
                    dangerousX = opp.pos.x;
                    dangerousZ = opp.pos.z;
                    hasDangerousOpp = true;
                  }
                }

                const defPlan = computeActiveDefenseTarget({
                  role: p.role,
                  attackDir,
                  carrierX: carrier.pos.x,
                  carrierZ: carrier.pos.z,
                  homeX: p.homeAnchor.x,
                  homeZ: p.homeAnchor.z,
                  playerX: p.pos.x,
                  playerZ: p.pos.z,
                  pitchHalfL: PITCH_HALF_L,
                  pitchHalfW: PITCH_HALF_W,
                  isLastOutfieldDefender,
                  hasDangerousOpp,
                  mostDangerousOppX: dangerousX,
                  mostDangerousOppZ: dangerousZ,
                  baseTargetX: tx,
                  baseTargetZ: tz,
                });
                tx = defPlan.x;
                tz = defPlan.z;
                activeDefSprint = defPlan.shouldSprint;

                if (isSecondPressCover(p)) {
                  const coverX = carrier.pos.x - attackDir * 3.4;
                  const coverZ = carrier.pos.z * 0.78 + p.homeAnchor.z * 0.22;
                  tx = THREE.MathUtils.lerp(tx, coverX, 0.55);
                  tz = THREE.MathUtils.lerp(tz, coverZ, 0.55);
                  activeDefSprint = true;
                }
              }

              // Local teammate separation prevents support players stacking on one point.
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
              if (d > 0.34) {
                dirX = dx / d;
                dirZ = dz / d;
                sprinting = teamAttacking
                  ? (urgentRun || ((p.role === 'STRIKER' || p.role === 'WINGER') && d > 3.6))
                  : activeDefSprint;
              }
            }

            // Equal intelligence & pace factor for both teams (no unfair AI handicap!)
            const aiDiffMult = 1.0;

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
            const dribbleCarryFactor = ball.owner === p ? Math.min(0.96, 0.80 + p.fullAttrs.dribbling * 0.11) : 1.0;
            const speedMult = dribbleCarryFactor * p.fullAttrs.pace * fatigueMult;
            const chargeMult = p.isControlled && inputRef.current.charging ? 0.68 : 1.0;
            const targetSpd = (sprinting ? 8.0 : 5.9) * speedMult * chargeMult * aiDiffMult;
            const damping = dirX !== 0 || dirZ !== 0 ? 8.6 * p.fullAttrs.acceleration : 7.8;
            const velAlpha = 1 - Math.exp(-damping * dt);
            p.vel.x = THREE.MathUtils.lerp(p.vel.x, dirX * targetSpd, velAlpha);
            p.vel.z = THREE.MathUtils.lerp(p.vel.z, dirZ * targetSpd, velAlpha);
            p.knockback.multiplyScalar(Math.exp(-7.5 * dt));
            p.pos.x += (p.vel.x + p.knockback.x) * dt;
            p.pos.z += (p.vel.z + p.knockback.z) * dt;
            // Any player (attacker, defender, or keeper) can carry or run into the goal mouth.
            clampPlayerPosition(p);

            const moveSpd = Math.hypot(p.vel.x, p.vel.z);
            const rawAccel = dt > 0.001 ? (moveSpd - p.prevMoveSpeed) / dt : 0;
            p.accelSmoothed = THREE.MathUtils.lerp(p.accelSmoothed, rawAccel, 1 - Math.exp(-10 * dt));
            p.prevMoveSpeed = moveSpd;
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
              p.facing.lerp(_vA, 1 - Math.exp(-18 * dt)).normalize();
            } else if (p.role === 'KEEPER' && !ball.owner) {
              // Goalkeeper stays squared toward the incoming ball instead of turning sideways.
              const bx = ball.pos.x - p.pos.x;
              const bz = ball.pos.z - p.pos.z;
              const bLen = Math.hypot(bx, bz);
              if (bLen > 0.5) {
                _vA.set(bx / bLen, 0, bz / bLen);
                p.facing.lerp(_vA, 1 - Math.exp(-12 * dt)).normalize();
              }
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
            const maxTrapHeight = isIntendedRecv ? 2.45 : 2.15;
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
              const baseTrapDist = getBallTrapRadius(isIntendedRecv, passStillFast);
              const keeperInOwnBox =
                p.role === 'KEEPER' &&
                !isKeeperHandlingOutsideBox(p.teamId, p.pos.x, p.pos.z, PITCH_HALF_L);
              const trapDist = keeperInOwnBox ? baseTrapDist + 0.16 : baseTrapDist;
              // Single-action header guard eliminates teammate ping-pong chains definitively!
              const canAiHead =
                !p.isControlled &&
                p !== ball.passer &&
                ball.lockTimer <= 0 &&
                computeHeaderActionEligibility({
                  playerId: p.id,
                  lastHeaderPlayerId: ball.lastHeaderPlayerId,
                  elapsedSinceLastHeader: breezeTime - ball.lastHeaderTime,
                  ballY: ball.pos.y,
                  distXZ: bd,
                  isIntendedReceiver: isIntendedRecv,
                  isKeeper: p.role === 'KEEPER',
                  hasBallOwner: Boolean(ball.owner),
                  playerCooldown: p.aiKickCd,
                  sameTeamAsLastHeader: ball.lastHeaderTeamId === p.teamId,
                });
              if (canAiHead) {
                const oppGoalX = p.teamId === 0 ? PITCH_HALF_L : -PITCH_HALF_L;
                const dGoal = Math.hypot(oppGoalX - p.pos.x, -p.pos.z);
                performHeader(p, dGoal <= 16.5 ? 'shot' : 'pass');
              } else if (!ball.owner && canTrapBall(bd, trapDist, passStillFast, facingBallDot, isIntendedRecv)) {
                const controlPart = classifyBodyControlPart(ball.pos.y);
                possessionChallengeProgress.clear();
                ball.owner = p;
                if (ball.passer && ball.passer.teamId === p.teamId && ball.passer !== p) {
                  p.lastReceivedFromId = ball.passer.id;
                  p.lastReceivedAt = breezeTime;
                } else {
                  p.lastReceivedFromId = -1;
                  p.lastReceivedAt = -10;
                }
                ball.lastTouchWasHeader = false;
                throwRecvTarget = null;
                throwRecvTimer = 0;
                ball.lastOwner = p;
                ball.passer = null;
                ball.lastTeamTouch = p.teamId;
                ball.lockTimer = 0.34;
                if (p.role === 'KEEPER') {
                  if (keeperInOwnBox) {
                    // Keeper legally catches & cradles ball with both hands inside own box!
                    p.gkCatchTimer = 0.85;
                    p.gkSaveContactFired = false;
                    p.aiKickCd = Math.max(p.aiKickCd, 0.9);
                    p.gkDiveTimer = 0;
                    p.gkDiveDir = 0;
                    showActionToast('TANGKAP!', '#74E3B0', 0.85);
                  } else {
                    // Outside own penalty box, keeper controls legally with feet (hands = foul!).
                    p.gkCatchTimer = 0;
                    p.gkDiveTimer = 0;
                    p.gkDiveDir = 0;
                  }
                } else if (controlPart === 'head') {
                  p.headJumpTimer = 0.36;
                  p.firstTouchPart = 'head';
                  p.firstTouchAnimDur = 0.34;
                  p.firstTouchAnimTimer = 0.34;
                  if (p.teamId === 0) showActionToast('KONTROL KEPALA', '#74E3B0', 0.65);
                } else if (controlPart === 'chest') {
                  ball.firstTouchDuration = 0.42;
                  ball.firstTouchTimer = ball.firstTouchDuration;
                  ball.firstTouchStartHeight = ball.pos.y;
                  p.firstTouchPart = 'chest';
                  p.firstTouchAnimDur = 0.36;
                  p.firstTouchAnimTimer = 0.36;
                  if (p.teamId === 0) showActionToast('KONTROL DADA', '#74E3B0', 0.65);
                } else if (controlPart === 'thigh') {
                  ball.firstTouchDuration = 0.3;
                  ball.firstTouchTimer = ball.firstTouchDuration;
                  ball.firstTouchStartHeight = ball.pos.y;
                  p.firstTouchPart = 'thigh';
                  p.firstTouchAnimDur = 0.28;
                  p.firstTouchAnimTimer = 0.28;
                  if (p.teamId === 0) showActionToast('KONTROL PAHA', '#74E3B0', 0.6);
                } else {
                  ball.firstTouchTimer = 0;
                  ball.firstTouchDuration = 0;
                  ball.firstTouchStartHeight = BALL_RADIUS;
                  p.firstTouchPart = 'foot';
                  p.firstTouchAnimDur = 0.18;
                  p.firstTouchAnimTimer = 0.18;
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

          // Varied goal celebrations (corner slide + huddle, SIUUU jump, ball under shirt, taunt opponent, team huddle)
          if (curPhase === 'GOAL' && lastGoalTeam !== -1 && p.teamId === lastGoalTeam) {
            const anchor = lastGoalScorer?.teamId === lastGoalTeam
              ? lastGoalScorer
              : players.find((member) => member.teamId === lastGoalTeam && member.role === 'STRIKER') ?? players.find((member) => member.teamId === lastGoalTeam);
            const isScorer = anchor === p && !lastGoalIsOwnGoal;
            if (isScorer) {
              celebrationElapsed += dt;
              celebrationDustCd = Math.max(0, celebrationDustCd - dt);
              if (activeCelebrationKind === 'corner_slide_huddle') {
                const dx = celebrationTarget.x - p.pos.x;
                const dz = celebrationTarget.z - p.pos.z;
                const d = Math.hypot(dx, dz);
                if (d > 0.65 && celebrationElapsed < 1.9) {
                  const spd = celebrationElapsed < 1.05 ? 7.6 : 5.2;
                  p.pos.x += (dx / d) * spd * dt;
                  p.pos.z += (dz / d) * spd * dt;
                  p.facing.set(dx / d, 0, dz / d);
                  if (celebrationElapsed > 0.85 && celebrationDustCd <= 0) {
                    spawnDust(p.pos.x, 0, p.pos.z, 2);
                    celebrationDustCd = 0.08;
                  }
                }
              } else if (activeCelebrationKind === 'sui_jump') {
                const dx = celebrationTarget.x - p.pos.x;
                const dz = celebrationTarget.z - p.pos.z;
                const d = Math.hypot(dx, dz);
                if (celebrationElapsed < 1.0 && d > 0.6) {
                  p.pos.x += (dx / d) * 6.4 * dt;
                  p.pos.z += (dz / d) * 6.4 * dt;
                  p.facing.set(dx / d, 0, dz / d);
                } else if (celebrationElapsed >= 1.0 && celebrationElapsed < 1.75) {
                  // Slight forward arc during the iconic SIU jump-spin!
                  p.pos.x = THREE.MathUtils.clamp(p.pos.x + p.facing.x * 1.6 * dt, -PITCH_HALF_L + 1, PITCH_HALF_L - 1);
                  p.pos.z = THREE.MathUtils.clamp(p.pos.z + p.facing.z * 1.6 * dt, -PITCH_HALF_W + 1, PITCH_HALF_W - 1);
                }
              } else if (activeCelebrationKind === 'ball_under_shirt') {
                if (celebrationElapsed < 0.9) {
                  const dx = ball.pos.x - p.pos.x;
                  const dz = ball.pos.z - p.pos.z;
                  const d = Math.hypot(dx, dz);
                  if (d > 0.5) {
                    p.pos.x += (dx / d) * 6.8 * dt;
                    p.pos.z += (dz / d) * 6.8 * dt;
                    p.facing.set(dx / d, 0, dz / d);
                  }
                } else {
                  // Ball tucked visibly inside the front of the scorer's jersey!
                  const attDir = p.teamId === 0 ? 1 : -1;
                  const runX = -attDir * 3.8;
                  p.pos.x = THREE.MathUtils.lerp(p.pos.x, attDir * (PITCH_HALF_L - 8.5), 1 - Math.exp(-1.4 * dt));
                  p.facing.set(runX >= 0 ? 1 : -1, 0, 0.35).normalize();
                  shirtBallMesh.visible = true;
                  shirtBallMesh.position.set(
                    p.pos.x + p.facing.x * 0.32,
                    p.pos.y + 1.06,
                    p.pos.z + p.facing.z * 0.32
                  );
                  ball.pos.set(p.pos.x + p.facing.x * 0.32, 0.85, p.pos.z + p.facing.z * 0.32);
                }
              } else if (activeCelebrationKind === 'taunt_opponent' && celebrationTauntOpp) {
                const dx = celebrationTauntOpp.pos.x - p.pos.x;
                const dz = celebrationTauntOpp.pos.z - p.pos.z;
                const d = Math.hypot(dx, dz);
                if (d > 2.6) {
                  p.pos.x += (dx / d) * 5.6 * dt;
                  p.pos.z += (dz / d) * 5.6 * dt;
                }
                if (d > 0.1) p.facing.set(dx / d, 0, dz / d);
              }
            } else if (anchor && anchor !== p) {
              // Teammates gather in a lively huddle around the scorer (especially tight for corner slide & huddle!)
              const slot = p.id * 2.399963229728653;
              const radius = activeCelebrationKind === 'corner_slide_huddle' || activeCelebrationKind === 'team_huddle' ? 1.45 : 2.35;
              const targetX = THREE.MathUtils.clamp(anchor.pos.x + Math.cos(slot) * radius, -PITCH_HALF_L + 1.0, PITCH_HALF_L - 1.0);
              const targetZ = THREE.MathUtils.clamp(anchor.pos.z + Math.sin(slot) * radius, -PITCH_HALF_W + 1.0, PITCH_HALF_W - 1.0);
              const gatherRate = activeCelebrationKind === 'corner_slide_huddle' ? 2.4 : 1.75;
              const gatherAlpha = 1 - Math.exp(-gatherRate * dt);
              p.pos.x = THREE.MathUtils.lerp(p.pos.x, targetX, gatherAlpha);
              p.pos.z = THREE.MathUtils.lerp(p.pos.z, targetZ, gatherAlpha);
              p.facing.set(anchor.pos.x - p.pos.x, 0, anchor.pos.z - p.pos.z).normalize();
            }
          }

          // Update call-for-ball ground ring strictly on open human-team teammates
          if (curPhase === 'PLAYING' && p.teamId === 0 && !p.isControlled && p.wantsPass && p.stunTimer <= 0) {
            p.callRing.visible = true;
            const cPulse = 0.94 + Math.sin(breezeTime * 9.5 + p.id) * 0.14;
            p.callRing.scale.setScalar(cPulse);
            (p.callRing.material as THREE.MeshBasicMaterial).opacity = 0.55 + Math.sin(breezeTime * 9.5 + p.id) * 0.25;
          } else {
            p.callRing.visible = false;
            if (curPhase !== 'PLAYING') {
              p.wantsPass = false;
              p.callPassTimer = 0;
            }
          }

          // Integrate real airborne height physics so dives, parry recoils & knockdowns leave the turf!
          if (p.airY > 0 || p.airVy !== 0) {
            p.airVy -= 22.0 * dt;
            p.airY += p.airVy * dt;
            if (p.airY <= 0) {
              if (p.airVy < -3.6) spawnDust(p.pos.x, 0, p.pos.z, 2);
              p.airY = 0;
              p.airVy = 0;
            }
          }
          // Apply lateral recoil slide during keeper recovery after parrying a shot
          if (p.gkRecoveryTimer > 0 && p.knockback.lengthSq() > 0.04) {
            p.knockback.multiplyScalar(Math.exp(-5.0 * dt));
            p.pos.addScaledVector(p.knockback, dt);
            clampPlayerPosition(p);
          }
          const diveLeapY = p.gkDiveTimer > 0
            ? getKeeperDiveArcHeight(THREE.MathUtils.clamp(1 - p.gkDiveTimer / 0.42, 0, 1), p.gkDiveHeight)
            : 0;
          const displayAirY = Math.max(p.airY, diveLeapY);

          // Update visual transforms & real skeletal AnimationMixer clips (smooth football feel!)
          p.rootObj.position.set(p.pos.x, displayAirY, p.pos.z);
          p.rootObj.rotation.y = Math.atan2(p.facing.x, p.facing.z);
          if (!isCompactViewport) {
            const nearSurfaceDetail = p.pos.distanceToSquared(camera.position) < 34 * 34;
            const surfaceDetailLevel = nearSurfaceDetail ? 1 : 0;
            if (p.visualDetailLevel !== surfaceDetailLevel) {
              p.visualDetailLevel = surfaceDetailLevel;
              p.visual?.setSurfaceDetail(nearSurfaceDetail);
              p.rigged?.setSurfaceDetail(nearSurfaceDetail);
            }
          }

          // Compute smooth facing turn rate for realistic banking into curves/cuts
          const rawTurnRate = computeTurnRate(p.prevFacingX, p.prevFacingZ, p.facing.x, p.facing.z, dt);
          p.turnRateSmoothed = THREE.MathUtils.lerp(p.turnRateSmoothed, rawTurnRate, 1 - Math.exp(-12 * dt));
          p.prevFacingX = p.facing.x;
          p.prevFacingZ = p.facing.z;
          p.firstTouchAnimTimer = Math.max(0, p.firstTouchAnimTimer - dt);
          p.kickFollowTimer = Math.max(0, p.kickFollowTimer - dt);
          p.gkDistributeTimer = Math.max(0, p.gkDistributeTimer - dt);

          // Advance stride phase for BOTH rigged & procedural characters so dribble touches always sync to feet!
          const stepSpeed = Math.hypot(p.vel.x, p.vel.z);
          if (stepSpeed > 0.28) {
            p.animPhase += dt * stepSpeed * (ball.owner === p ? 2.46 : 2.22);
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
              const headerDur = p.headerVariant === 'diving' ? 0.52 : p.headerVariant === 'jumping' ? 0.48 : 0.36;
              const jt = THREE.MathUtils.clamp(1 - p.headJumpTimer / headerDur, 0, 1);
              const arc = Math.sin(jt * Math.PI);
              // Jump height matches actual forehead height (1.72m) vs ball contact height
              const neededLeap = THREE.MathUtils.clamp(p.headerContactHeight - 1.72, 0.0, 0.85);
              if (p.headerVariant === 'diving') {
                targetY = p.restY + Math.max(0.08, arc * 0.42);
                targetRotX = (0.35 + 0.72 * Math.sin(Math.min(1, jt * 1.18) * Math.PI * 0.85));
                playRiggedAnim(rig, rig.actions.slide ? 'slide' : 'run', 0.65, 0.08);
              } else {
                targetY = p.restY + arc * (p.headerVariant === 'jumping' ? Math.max(0.45, neededLeap) : neededLeap * 0.65);
                const snapPitch = p.headerVariant === 'downward' ? 0.44 : p.headerVariant === 'clearance' ? 0.24 : 0.32;
                targetRotX = (jt < 0.38 ? -0.26 : jt < 0.72 ? snapPitch : 0.08) * arc;
                if (p.headerVariant === 'glancing_left' || p.headerVariant === 'glancing_right') {
                  targetRotY = (p.headerVariant === 'glancing_right' ? 0.36 : -0.36) * arc;
                }
                playRiggedAnim(rig, jt < 0.42 ? 'run' : 'idle', jt < 0.42 ? 0.45 : 0.85, 0.1);
              }
            } else if (p.gkDistributeTimer > 0 && p.role === 'KEEPER') {
              const dtFrac = THREE.MathUtils.clamp(1 - p.gkDistributeTimer / 0.4, 0, 1);
              const swing = Math.sin(dtFrac * Math.PI);
              targetRotX = 0.18 * swing;
              targetRotZ = -0.1 * swing;
              playRiggedAnim(rig, rig.actions.interact ? 'interact' : 'kickR', 1.45, 0.08);
            } else if (p.gkCatchTimer > 0) {
              const catchT = THREE.MathUtils.clamp(1 - p.gkCatchTimer / 0.62, 0, 1);
              const gather = Math.sin(catchT * Math.PI);
              targetRotX = -0.12 - gather * 0.12;
              targetY = p.restY - gather * 0.04;
              // The save clip brings both forearms forward around the ball; idle left the gloves apart.
              playRiggedAnim(rig, 'save', 0.62, 0.08);
            } else if (p.gkRecoveryTimer > 0) {
              const recovery = THREE.MathUtils.clamp(p.gkRecoveryTimer / 0.48, 0, 1);
              targetRotZ = getKeeperDiveBodyRoll(0, recovery, p.gkDiveDir);
              targetRotX = 0.16 * recovery;
              targetY = p.restY - 0.08 * recovery;
              playRiggedAnim(rig, 'idle', 0.72 + (1 - recovery) * 0.18, 0.14);
            } else if (p.gkDiveTimer > 0) {
              const diveT = THREE.MathUtils.clamp(1 - p.gkDiveTimer / 0.42, 0, 1);
              const extension = Math.sin(diveT * Math.PI);
              const highReach = p.gkDiveHeight;
              targetRotZ = getKeeperDiveBodyRoll(diveT, 0, p.gkDiveDir);
              targetRotX = -0.08 - extension * (0.28 - highReach * 0.18);
              targetY = p.restY + getGroundedKeeperDiveOffset(extension, highReach);
              playRiggedAnim(rig, 'save', 1.0, 0.08);
            } else if (p.slideTimer > 0) {
              const slideT = THREE.MathUtils.clamp(1 - p.slideTimer / 0.38, 0, 1);
              const entry = THREE.MathUtils.smoothstep(slideT, 0.0, 0.22);
              const exit = slideT < 0.7 ? 1 : 1 - THREE.MathUtils.smoothstep(slideT, 0.7, 1.0);
              const hold = entry * exit;
              targetRotX = -0.62 * hold;
              targetRotZ = 0.2 * hold;
              targetRotY = -0.18 * hold;
              targetY = p.restY - 0.18 * hold;
              const slideKey = rig.actions.slide ? 'slide' : 'run';
              playRiggedAnim(rig, slideKey, slideKey === 'slide' ? 1.15 : 0.2, 0.08);
            } else if (p.stunTimer > 0) {
              // Stun fall animation is driven directly by computeFallPose above — skip lerp reset!
              rig.mixer.update(dt);
              updateLabelSprite(p);
              continue;
            } else if (curPhase === 'GOAL' && lastGoalTeam !== -1) {
              if (p.teamId === lastGoalTeam) {
                const isScorer = lastGoalScorer === p && !lastGoalIsOwnGoal;
                const celebration = getCharacterCelebrationStyle(p.kidName);
                const celebrationPhase = breezeTime * (5.2 + celebration.speed) + p.id * 0.73;
                if (isScorer && activeCelebrationKind === 'corner_slide_huddle') {
                  if (celebrationElapsed < 0.85) {
                    playRiggedAnim(rig, 'run', 1.45, 0.1);
                  } else if (celebrationElapsed < 1.85) {
                    targetRotX = -0.46;
                    targetY = p.restY - 0.22;
                    playRiggedAnim(rig, 'run', 0.22, 0.08);
                  } else {
                    targetY = p.restY + Math.abs(Math.sin(celebrationPhase)) * 0.24;
                    playRiggedAnim(rig, 'wave', 1.35, 0.12);
                  }
                } else if (isScorer && activeCelebrationKind === 'sui_jump') {
                  if (celebrationElapsed < 1.0) {
                    playRiggedAnim(rig, 'run', 1.4, 0.1);
                  } else if (celebrationElapsed < 1.72) {
                    const jt = (celebrationElapsed - 1.0) / 0.72;
                    targetY = p.restY + Math.sin(jt * Math.PI) * 0.92;
                    targetRotY = jt * Math.PI;
                    playRiggedAnim(rig, 'wave', 1.15, 0.08);
                  } else {
                    targetRotY = Math.PI;
                    targetRotX = -0.14;
                    targetY = p.restY - 0.04;
                    playRiggedAnim(rig, 'wave', 0.35, 0.12);
                  }
                } else if (isScorer && activeCelebrationKind === 'ball_under_shirt') {
                  targetY = p.restY + Math.abs(Math.sin(celebrationPhase * 0.85)) * 0.14;
                  targetRotZ = Math.sin(celebrationPhase * 0.6) * 0.1;
                  playRiggedAnim(rig, 'walk', 1.25, 0.12);
                } else if (isScorer && activeCelebrationKind === 'taunt_opponent') {
                  targetY = p.restY + Math.abs(Math.sin(celebrationPhase)) * 0.12;
                  targetRotY = Math.sin(celebrationPhase * 0.9) * 0.45;
                  targetRotZ = Math.sin(celebrationPhase * 1.1) * 0.18;
                  playRiggedAnim(rig, 'wave', 1.45, 0.1);
                } else {
                  targetY = p.restY + Math.abs(Math.sin(celebrationPhase)) * celebration.bounce;
                  targetRotY = Math.sin(celebrationPhase * 0.5) * celebration.spin;
                  targetRotZ = Math.sin(celebrationPhase) * celebration.lean;
                  playRiggedAnim(rig, celebration.animation, celebration.speed, 0.14);
                }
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
            } else if (p.wantsPass && curPhase === 'PLAYING' && Math.hypot(p.vel.x, p.vel.z) < 2.2) {
              // Open teammate visibly waves for the ball when checking into space!
              playRiggedAnim(rig, 'wave', 1.25, 0.14);
            } else {
              if (p.stealLeanTimer > 0) {
                targetRotX += 0.14 * Math.sin((p.stealLeanTimer / 0.22) * Math.PI);
              }
              if (p.kickFollowTimer > 0) {
                const kf = Math.sin((p.kickFollowTimer / 0.3) * Math.PI);
                targetRotX += p.kickFollowPitchX * kf;
                targetRotY += p.kickFollowYawY * kf;
              }
              if (p.firstTouchAnimTimer > 0 && p.firstTouchAnimDur > 0) {
                const ftPose = computeFirstTouchBodyPose(
                  p.firstTouchPart,
                  1 - p.firstTouchAnimTimer / p.firstTouchAnimDur,
                );
                targetRotX += ftPose.rotX;
                targetRotZ += ftPose.rotZ;
                targetY += ftPose.hipOffsetY;
              }
              const loco = evaluateLocomotion({
                velX: p.vel.x,
                velZ: p.vel.z,
                facingX: p.facing.x,
                facingZ: p.facing.z,
                accelSmoothed: p.accelSmoothed,
                turnRateRadPerSec: p.turnRateSmoothed,
                hasBall: ball.owner === p,
                isKeeper: p.role === 'KEEPER',
              });
              targetRotX += loco.targetLeanX;
              targetRotZ += loco.targetBankZ;
              targetY += loco.targetBobY;
              if (loco.state === 'sprint') {
                targetRotZ += Math.sin(p.animPhase) * 0.032;
                targetRotY += Math.sin(p.animPhase) * 0.048;
              } else if (ball.owner === p && loco.speed >= 1.2) {
                targetRotZ += Math.sin(p.animPhase) * 0.038;
              }
              if (rig.oneShotTimer <= 0) {
                const chosenClip = loco.clipKey === 'runBack' && !rig.actions.runBack ? 'walk' : loco.clipKey;
                const fade = loco.state === 'idle' ? 0.16 : loco.state === 'sprint' || loco.state === 'accel' ? 0.1 : 0.12;
                playRiggedAnim(rig, chosenClip, loco.playbackSpeed, fade);
              }
            }
            const poseAlpha = 1 - Math.exp(-16 * dt);
            rig.modelWrap.rotation.x = p.skillId === 'roulette' ? 0 : THREE.MathUtils.lerp(rig.modelWrap.rotation.x, targetRotX, poseAlpha);
            rig.modelWrap.rotation.y = p.skillId === 'roulette' || curPhase === 'GOAL' ? THREE.MathUtils.lerp(rig.modelWrap.rotation.y, targetRotY, poseAlpha) : THREE.MathUtils.lerp(rig.modelWrap.rotation.y, 0, poseAlpha);
            rig.modelWrap.rotation.z = THREE.MathUtils.lerp(rig.modelWrap.rotation.z, targetRotZ, poseAlpha);
            rig.modelWrap.position.y = THREE.MathUtils.lerp(rig.modelWrap.position.y, targetY, poseAlpha);
            rig.mixer.update(dt);
          } else if (p.visual && p.stunTimer <= 0 && p.slideTimer <= 0) {
            if (curPhase === 'GOAL' && lastGoalTeam !== -1 && p.teamId === lastGoalTeam) {
              const isScorer = lastGoalScorer === p && !lastGoalIsOwnGoal;
              const celebration = getCharacterCelebrationStyle(p.kidName);
              const celebrationPhase = breezeTime * (5.2 + celebration.speed) + p.id * 0.73;
              if (isScorer && activeCelebrationKind === 'corner_slide_huddle' && celebrationElapsed >= 0.85 && celebrationElapsed < 1.85) {
                p.visual.bodyTilt.position.y = -0.22;
                p.visual.bodyTilt.rotation.x = -0.45;
                p.visual.armL.rotation.x = -1.1;
                p.visual.armR.rotation.x = -1.1;
              } else if (isScorer && activeCelebrationKind === 'sui_jump' && celebrationElapsed >= 1.0 && celebrationElapsed < 1.72) {
                const jt = (celebrationElapsed - 1.0) / 0.72;
                p.visual.bodyTilt.position.y = Math.sin(jt * Math.PI) * 0.9;
                p.visual.bodyTilt.rotation.y = jt * Math.PI;
                p.visual.armL.rotation.z = -0.85;
                p.visual.armR.rotation.z = 0.85;
              } else if (isScorer && activeCelebrationKind === 'sui_jump' && celebrationElapsed >= 1.72) {
                p.visual.bodyTilt.position.y = 0;
                p.visual.bodyTilt.rotation.y = Math.PI;
                p.visual.bodyTilt.rotation.x = -0.14;
                p.visual.armL.rotation.x = 0.5;
                p.visual.armR.rotation.x = 0.5;
                p.visual.armL.rotation.z = -0.78;
                p.visual.armR.rotation.z = 0.78;
              } else {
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
              }
            } else if (p.gkCatchTimer > 0) {
              // Hands meet in front of the chest and softly draw the ball inward.
              const catchT = THREE.MathUtils.clamp(1 - p.gkCatchTimer / 0.62, 0, 1);
              const gather = Math.sin(catchT * Math.PI);
              p.visual.bodyTilt.rotation.x = -0.1 - gather * 0.16;
              p.visual.bodyTilt.position.y = -gather * 0.035;
              p.visual.armL.rotation.x = -1.02 - gather * 0.12;
              p.visual.armR.rotation.x = -1.02 - gather * 0.12;
              p.visual.armL.rotation.z = 0.38 + gather * 0.12;
              p.visual.armR.rotation.z = -0.38 - gather * 0.12;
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
              p.visual.legL.rotation.z *= 0.8;
              p.visual.legR.rotation.z *= 0.8;
              p.visual.armL.rotation.z *= 0.8;
              p.visual.armR.rotation.z *= 0.8;
              p.visual.headGroup.rotation.y *= 0.82;

              const loco = evaluateLocomotion({
                velX: p.vel.x,
                velZ: p.vel.z,
                facingX: p.facing.x,
                facingZ: p.facing.z,
                accelSmoothed: p.accelSmoothed,
                turnRateRadPerSec: p.turnRateSmoothed,
                hasBall: ball.owner === p,
                isKeeper: p.role === 'KEEPER',
              });
              const spd = loco.speed;
              const ftPose = p.firstTouchAnimTimer > 0 && p.firstTouchAnimDur > 0
                ? computeFirstTouchBodyPose(p.firstTouchPart, 1 - p.firstTouchAnimTimer / p.firstTouchAnimDur)
                : { rotX: 0, rotZ: 0, hipOffsetY: 0 };
              const kickPitch = p.kickFollowTimer > 0
                ? p.kickFollowPitchX * Math.sin((p.kickFollowTimer / 0.28) * Math.PI)
                : 0;
              if (spd > 0.32) {
                const hasBallNow = ball.owner === p;
                const sprintNorm = THREE.MathUtils.clamp((spd - 4.0) / 4.8, 0, 1);
                const dirSign = loco.state === 'backpedal' ? -1 : 1;
                const rawSwing = Math.sin(p.animPhase) * dirSign;
                const strideAmp = hasBallNow
                  ? Math.min(0.76, spd * 0.105)
                  : loco.state === 'accel'
                    ? Math.min(1.08, spd * 0.14)
                    : Math.min(1.04, spd * 0.122);
                const swing = rawSwing * strideAmp;
                const armWide = loco.state === 'decel' ? 0.56 : loco.state === 'accel' ? 0.3 : hasBallNow ? 0.42 : 0.16 + sprintNorm * 0.12;
                const armPump = loco.state === 'accel' ? 1.12 : 0.88 + sprintNorm * 0.2;
                p.visual.legL.rotation.x = swing;
                p.visual.legR.rotation.x = -swing;
                p.visual.armL.rotation.x = -swing * armPump;
                p.visual.armR.rotation.x = swing * armPump;
                p.visual.armL.rotation.z = -armWide;
                p.visual.armR.rotation.z = armWide;
                p.visual.bodyTilt.rotation.x = THREE.MathUtils.lerp(
                  p.visual.bodyTilt.rotation.x,
                  loco.targetLeanX + kickPitch + ftPose.rotX,
                  1 - Math.exp(-12 * dt)
                );
                // Counter-rotation shoulder twist, turn banking & springy forefoot hip bob
                p.visual.bodyTilt.rotation.y = -rawSwing * (0.04 + sprintNorm * 0.085);
                p.visual.bodyTilt.rotation.z = loco.targetBankZ + ftPose.rotZ + rawSwing * (hasBallNow ? 0.055 : 0.032 + sprintNorm * 0.03);
                p.visual.bodyTilt.position.y = loco.targetBobY + ftPose.hipOffsetY + Math.abs(rawSwing) * Math.min(0.11, spd * 0.012);
              } else {
                const breath = Math.sin(breezeTime * 2.5 + p.id) * 0.032;
                const shift = Math.sin(breezeTime * 1.15 + p.id * 1.7) * 0.035;
                p.visual.legL.rotation.x *= 0.84;
                p.visual.legR.rotation.x *= 0.84;
                p.visual.armL.rotation.x *= 0.84;
                p.visual.armR.rotation.x *= 0.84;
                p.visual.bodyTilt.rotation.x = loco.targetLeanX + kickPitch + ftPose.rotX + breath * 0.7;
                p.visual.bodyTilt.rotation.z = ftPose.rotZ + shift;
                p.visual.bodyTilt.position.y = loco.targetBobY + ftPose.hipOffsetY + Math.max(0, breath * 0.55);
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
              p.visual.clothMotionGroup.rotation.x = THREE.MathUtils.lerp(p.visual.clothMotionGroup.rotation.x, motion * (0.028 + flutter * 0.018), 1 - Math.exp(-7 * dt));
              p.visual.clothMotionGroup.rotation.z = THREE.MathUtils.lerp(p.visual.clothMotionGroup.rotation.z, Math.sin(p.animPhase * 0.72 + p.id) * motion * 0.018, 1 - Math.exp(-6 * dt));
              p.visual.clothMotionGroup.position.y = 0.68 + Math.abs(flutter) * motion * 0.006;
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
              const correction = getPlayerSeparationCorrection(
                a.pos.x, a.pos.z, b.pos.x, b.pos.z, a.id, b.id, minSep
              );
              if (correction) {
                a.pos.x += correction.aDx;
                a.pos.z += correction.aDz;
                b.pos.x += correction.bDx;
                b.pos.z += correction.bDz;
                clampPlayerPosition(a);
                clampPlayerPosition(b);
                a.rootObj.position.set(a.pos.x, a.pos.y, a.pos.z);
                b.rootObj.position.set(b.pos.x, b.pos.y, b.pos.z);
              }
            }
          }
        }

        // Update ball physics & real Tarkam rules (GOAL / OUT / CORNER / GOAL KICK)
        if (ball.lockTimer > 0) ball.lockTimer = Math.max(0, ball.lockTimer - dt);

        if (ball.owner) {
          const ownerIsHoldingKeeper = ball.owner.role === 'KEEPER' && ball.owner.gkCatchTimer > 0;
          // Enforce rule: keeper handling the ball with hands OUTSIDE their own penalty box = FREE KICK!
          if (
            curPhase === 'PLAYING' &&
            ownerIsHoldingKeeper &&
            foulCooldownTimer <= 0 &&
            isKeeperHandlingOutsideBox(ball.owner.teamId, ball.owner.pos.x, ball.owner.pos.z, PITCH_HALF_L)
          ) {
            const offendingTeam = ball.owner.teamId;
            const oppTeam: 0 | 1 = offendingTeam === 0 ? 1 : 0;
            const activeNames = flagsRef.current.teamNames ?? TEAM_PRESETS[flagsRef.current.teamPreset].names;
            showActionToast('HANDBALL KIPER!', '#FF7B54', 1.2);
            triggerOutRestart(
              'FREE_KICK',
              'HANDBALL KIPER · TENDANGAN BEBAS',
              `Kiper memegang bola di luar kotak penalti! Tendangan bebas untuk ${activeNames[oppTeam]}`,
              ball.owner.pos.x,
              ball.owner.pos.z,
              oppTeam
            );
          }
          if (ball.owner) {
            // Natural 2-hand chest hold for keepers catching the ball, or stride-synced foot dribble for outfielders!
            const ownerSpd = Math.hypot(ball.owner.vel.x, ball.owner.vel.z);
            const dribbleAnchor = computeDribbleBallAnchor(ownerSpd, ball.owner.animPhase, BALL_RADIUS, false);
            const leadDist = ownerIsHoldingKeeper ? 0.31 : dribbleAnchor.forwardOffset;
            const sideOff = ownerIsHoldingKeeper ? 0 : dribbleAnchor.lateralOffset;
            const anchorX = ball.owner.pos.x + ball.owner.facing.x * leadDist - ball.owner.facing.z * sideOff;
            const anchorZ = ball.owner.pos.z + ball.owner.facing.z * leadDist + ball.owner.facing.x * sideOff;
            const firstTouchElapsed = Math.max(0, ball.firstTouchDuration - ball.firstTouchTimer);
            const anchorY = ownerIsHoldingKeeper
              ? 1.14 + Math.sin(breezeTime * 8) * 0.02
              : ball.firstTouchTimer > 0
                ? getFirstTouchSettleHeight(ball.firstTouchStartHeight, firstTouchElapsed, ball.firstTouchDuration, BALL_RADIUS)
                : BALL_RADIUS;
            if (!ownerIsHoldingKeeper && ball.firstTouchTimer > 0) {
              ball.firstTouchTimer = Math.max(0, ball.firstTouchTimer - dt);
              if (ball.firstTouchTimer === 0) ball.firstTouchDuration = 0;
            }
            const ballAlpha = 1 - Math.exp((ownerIsHoldingKeeper ? -32 : -28) * dt);
            ball.pos.x = THREE.MathUtils.lerp(ball.pos.x, anchorX, ballAlpha);
            ball.pos.z = THREE.MathUtils.lerp(ball.pos.z, anchorZ, ballAlpha);
            ball.pos.y = THREE.MathUtils.lerp(ball.pos.y, anchorY, 1 - Math.exp((ownerIsHoldingKeeper ? -32 : -22) * dt));
            ball.vel.copy(ball.owner.vel);
            // Allow dribbling straight across the goal line (scores normal goal or own goal!).
            const carrierInGoalMouthZ = Math.abs(ball.pos.z) < GOAL_HALF_W - 0.16 && ball.pos.y < GOAL_HEIGHT;
            if (curPhase === 'PLAYING' && !ball.goalGuard && carrierInGoalMouthZ) {
              if (ball.pos.x < -PITCH_HALF_L - 0.18) {
                awardGoal(1, ball.owner);
              } else if (ball.pos.x > PITCH_HALF_L + 0.18) {
                awardGoal(0, ball.owner);
              }
            }
          }
          const carrierInGoalMouthZ = Math.abs(ball.pos.z) < GOAL_HALF_W - 0.16 && ball.pos.y < GOAL_HEIGHT;
          const carrierBoundaryRestart = ball.owner
            ? getCarrierBoundaryRestart(
                ball.owner.teamId,
                ball.pos.x,
                ball.pos.z,
                PITCH_HALF_L,
                PITCH_HALF_W,
                GOAL_HALF_W,
                BALL_RADIUS
              )
            : null;
          // A carrier can cross the markings without being blocked by an invisible wall.
          // Restarts follow the last-touch law: touchline = opponent throw-in;
          // endline = corner if defender touched last, otherwise goal kick.
          if (
            curPhase === 'PLAYING' &&
            !ball.goalGuard &&
            outGraceTimer <= 0 &&
            carrierBoundaryRestart?.kind === 'THROW_IN'
          ) {
            const sideZ = Math.sign(ball.pos.z || 1) * PITCH_HALF_W;
            const restartTeam = carrierBoundaryRestart.team;
            triggerOutRestart(
              'THROW_IN',
              'LEMPARAN KE DALAM',
              `Throw-in untuk ${(flagsRef.current.teamNames ?? TEAM_PRESETS[flagsRef.current.teamPreset].names)[restartTeam]}`,
              THREE.MathUtils.clamp(ball.pos.x, -PITCH_HALF_L + 3.0, PITCH_HALF_L - 3.0),
              sideZ,
              restartTeam
            );
          } else if (
            curPhase === 'PLAYING' &&
            !ball.goalGuard &&
            outGraceTimer <= 0 &&
            carrierBoundaryRestart?.kind === 'GOAL_KICK'
          ) {
            const restartTeam = carrierBoundaryRestart.team;
            const activeNames = flagsRef.current.teamNames ?? TEAM_PRESETS[flagsRef.current.teamPreset].names;
            triggerOutRestart(
              'GOAL_KICK',
              'TENDANGAN GAWANG',
              `Goal kick untuk ${activeNames[restartTeam]}`,
              ball.pos.x > 0 ? PITCH_HALF_L - 1.5 : -PITCH_HALF_L + 1.5,
              0,
              restartTeam
            );
          } else if (
            curPhase === 'PLAYING' &&
            !ball.goalGuard &&
            outGraceTimer <= 0 &&
            carrierBoundaryRestart?.kind === 'CORNER'
          ) {
            const restartTeam = carrierBoundaryRestart.team;
            const activeNames = flagsRef.current.teamNames ?? TEAM_PRESETS[flagsRef.current.teamPreset].names;
            triggerOutRestart(
              'CORNER',
              'TENDANGAN SUDUT',
              `Sepak pojok untuk ${activeNames[restartTeam]}`,
              Math.sign(ball.pos.x || 1) * PITCH_HALF_L,
              Math.sign(ball.pos.z || 1) * PITCH_HALF_W,
              restartTeam
            );
          } else if (
            curPhase === 'PLAYING' &&
            !ball.goalGuard &&
            outGraceTimer <= 0 &&
            !ball.owner &&
            Math.abs(ball.pos.z) > PITCH_HALF_W + BALL_RADIUS
          ) {
            const lastTouchTeam = ball.lastTeamTouch;
            const sideZ = Math.sign(ball.pos.z) * PITCH_HALF_W;
            triggerOutRestart(
              'THROW_IN',
              'LEMPARAN KE DALAM',
              `Throw-in untuk ${(flagsRef.current.teamNames ?? TEAM_PRESETS[flagsRef.current.teamPreset].names)[lastTouchTeam === 0 ? 1 : 0]}`,
              THREE.MathUtils.clamp(ball.pos.x, -PITCH_HALF_L + 3.0, PITCH_HALF_L - 3.0),
              sideZ,
              lastTouchTeam === 0 ? 1 : 0
            );
          } else if (
            curPhase === 'PLAYING' &&
            !ball.goalGuard &&
            outGraceTimer <= 0 &&
            !carrierInGoalMouthZ &&
            Math.abs(ball.pos.x) > PITCH_HALF_L + BALL_RADIUS
          ) {
            const lastTouchTeam = ball.owner ? ball.owner.teamId : ball.lastTeamTouch;
            const sideLeft = ball.pos.x < 0;
            const defenderTeam: 0 | 1 = sideLeft ? 0 : 1;
            const attackerTeam: 0 | 1 = sideLeft ? 1 : 0;
            const activeNames = flagsRef.current.teamNames ?? TEAM_PRESETS[flagsRef.current.teamPreset].names;
            if (lastTouchTeam === defenderTeam) {
              triggerOutRestart(
                'CORNER',
                'TENDANGAN SUDUT',
                `Sepak pojok untuk ${activeNames[attackerTeam]}`,
                sideLeft ? -PITCH_HALF_L : PITCH_HALF_L,
                Math.sign(ball.pos.z || 1) * PITCH_HALF_W,
                attackerTeam
              );
            } else {
              triggerOutRestart(
                'GOAL_KICK',
                'TENDANGAN GAWANG',
                `Goal kick untuk ${activeNames[defenderTeam]}`,
                sideLeft ? -PITCH_HALF_L + 1.5 : PITCH_HALF_L - 1.5,
                0,
                defenderTeam
              );
            }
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
            ball.lastTouchWasHeader = false;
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

          // Physical ball-to-outfield-player deflection & knockback on hard kicked balls!
          const bSpd = ball.vel.length();
          if (bSpd > MAX_BALL_SPEED) ball.vel.multiplyScalar(MAX_BALL_SPEED / bSpd);
          if (curPhase === 'PLAYING' && !ball.owner && bSpd > 6.0 && ball.pos.y <= 1.95) {
            for (const p of players) {
              if (p.role === 'KEEPER' || (ball.lastOwner === p && ball.lockTimer > 0)) continue;
              // Never knock down or bounce off the intended pass/throw-in receiver!
              const isIntendedTarget =
                (passRecvTimer > 0 && passRecvTarget === p) ||
                (throwRecvTimer > 0 && throwRecvTarget === p);
              if (isIntendedTarget) continue;
              const dx = ball.pos.x - p.pos.x;
              const dz = ball.pos.z - p.pos.z;
              const distXZ = Math.hypot(dx, dz);
              // Check realistic arm/handball contact (side arm span at arm/torso height, not central chest!)
              const lateralOffset = -p.facing.z * dx + p.facing.x * dz;
              if (
                foulCooldownTimer <= 0 &&
                restartContactGraceTimer <= 0 &&
                isOutfieldHandballContact({
                  isKeeper: false,
                  ballHeight: ball.pos.y,
                  distXZ,
                  lateralOffset,
                  ballSpeed: bSpd,
                  cooldownRemaining: handballCooldownTimer,
                })
              ) {
                handballCooldownTimer = 11.0;
                const oppTeam: 0 | 1 = p.teamId === 0 ? 1 : 0;
                const restartKind = getFoulRestartKind(p.teamId, ball.pos.x, ball.pos.z, PITCH_HALF_L);
                const activeNames = flagsRef.current.teamNames ?? TEAM_PRESETS[flagsRef.current.teamPreset].names;
                showActionToast('HANDBALL!', '#FF7B54', 1.15);
                triggerOutRestart(
                  restartKind,
                  restartKind === 'PENALTY' ? 'HANDBALL · TENDANGAN PENALTI' : 'HANDBALL · TENDANGAN BEBAS',
                  restartKind === 'PENALTY'
                    ? `Handball di kotak penalti! Penalti untuk ${activeNames[oppTeam]}`
                    : `Bola mengenai tangan! Tendangan bebas untuk ${activeNames[oppTeam]}`,
                  ball.pos.x,
                  ball.pos.z,
                  oppTeam
                );
                break;
              }
              if (bSpd <= 9.5) continue;
              if (p.teamId === ball.lastTeamTouch && bSpd <= 15.5) continue;
              if (distXZ < 0.56) {
                const nx = distXZ > 0.001 ? dx / distXZ : -ball.vel.x / bSpd;
                const nz = distXZ > 0.001 ? dz / distXZ : -ball.vel.z / bSpd;
                const impact = computeImpactResponse({
                  ballSpeed: bSpd,
                  balanceAttr: p.fullAttrs.balance,
                  strengthAttr: p.fullAttrs.strength,
                  roll: Math.random(),
                  bodyHeight: ball.pos.y,
                });
                p.knockback.set(-nx * impact.pushSpeed, 0, -nz * impact.pushSpeed);
                if (impact.outcome === 'stumble' && p.stunTimer <= 0) {
                  const picked = pickFallStyle(-1, p.id + Math.floor(breezeTime * 13));
                  p.fallStyle = picked;
                  p.fallDuration = 0.65;
                  p.stunTimer = 0.65;
                  p.stealRecovery = 0.72;
                  p.aiState = 'STUNNED';
                  p.airVy = Math.max(p.airVy, 1.8);
                  spawnDust(p.pos.x, 0.08, p.pos.z, 4);
                  showActionToast('TERPENTAL!', '#F2C14E', 0.8);
                } else {
                  p.stealLeanTimer = 0.22;
                  spawnDust(p.pos.x, 0.06, p.pos.z, 2);
                  showActionToast(bSpd > 16 ? 'BLOK!' : 'TAHAN!', '#F3EFE8', 0.55);
                }
                // Reflect ball visibly off the player's body along contact normal
                ball.pos.x = p.pos.x + nx * 0.56;
                ball.pos.z = p.pos.z + nz * 0.56;
                const dot = ball.vel.x * nx + ball.vel.z * nz;
                if (dot < 0) {
                  ball.vel.x = (ball.vel.x - 1.55 * dot * nx) * impact.reboundScale;
                  ball.vel.z = (ball.vel.z - 1.55 * dot * nz) * impact.reboundScale;
                  ball.vel.y = Math.max(1.5, ball.vel.y * 0.55 + 1.2);
                }
                ball.lastOwner = p;
                ball.lastTeamTouch = p.teamId;
                ball.lockTimer = 0.14;
                spawnDust(ball.pos.x, ball.pos.y * 0.35, ball.pos.z, 3);
                trauma = Math.min(1, trauma + 0.14);
                break;
              }
            }
          }

          // Exact 2D circle-to-post/crossbar bamboo collision (r = 0.11m + BALL_RADIUS = 0.30m)
          if (curPhase === 'PLAYING' && !ball.goalGuard) {
            const POST_HIT_R = 0.11 + BALL_RADIUS;
            const postX = Math.sign(ball.pos.x) * PITCH_HALF_L;
            let hitPost = false;
            let hitCrossbar = false;
            if (Math.abs(ball.pos.x - postX) < POST_HIT_R + 0.08) {
              if (ball.pos.y <= GOAL_HEIGHT + 0.06) {
                for (const postZ of [-GOAL_HALF_W, GOAL_HALF_W]) {
                  const dx = ball.pos.x - postX;
                  const dz = ball.pos.z - postZ;
                  const d = Math.hypot(dx, dz);
                  if (d < POST_HIT_R) {
                    const nx = d > 0.001 ? dx / d : -Math.sign(postX);
                    const nz = d > 0.001 ? dz / d : 0;
                    ball.pos.x = postX + nx * (POST_HIT_R + 0.01);
                    ball.pos.z = postZ + nz * (POST_HIT_R + 0.01);
                    const vn = ball.vel.x * nx + ball.vel.z * nz;
                    if (vn < 0) {
                      ball.vel.x -= 1.72 * vn * nx;
                      ball.vel.z -= 1.72 * vn * nz;
                    }
                    ball.spin.multiplyScalar(-0.4);
                    hitPost = true;
                    break;
                  }
                }
              }
              if (!hitPost && Math.abs(ball.pos.z) <= GOAL_HALF_W + 0.06) {
                const dx = ball.pos.x - postX;
                const dy = ball.pos.y - GOAL_HEIGHT;
                const d = Math.hypot(dx, dy);
                if (d < POST_HIT_R) {
                  const nx = d > 0.001 ? dx / d : -Math.sign(postX);
                  const ny = d > 0.001 ? dy / d : 1;
                  ball.pos.x = postX + nx * (POST_HIT_R + 0.01);
                  ball.pos.y = GOAL_HEIGHT + ny * (POST_HIT_R + 0.01);
                  const vn = ball.vel.x * nx + ball.vel.y * ny;
                  if (vn < 0) {
                    ball.vel.x -= 1.65 * vn * nx;
                    ball.vel.y -= 1.65 * vn * ny;
                  }
                  ball.spin.multiplyScalar(-0.4);
                  hitCrossbar = true;
                }
              }
            }
            if (hitPost || hitCrossbar) {
              trauma = Math.min(1, trauma + 0.34);
              fovKick = Math.max(fovKick, 2.0);
              tarkamAudio.playPostHit();
              showActionToast(hitCrossbar ? 'MISTAR!' : 'TIANG!', '#F2C14E', 0.9);
              emitCommentary('post');
            }
          }

          const inGoalMouthZ = Math.abs(ball.pos.z) < GOAL_HALF_W - 0.16 && ball.pos.y < GOAL_HEIGHT;
          if (curPhase === 'PLAYING' && !ball.goalGuard && inGoalMouthZ) {
            if (ball.pos.x < -PITCH_HALF_L - 0.18) {
              awardGoal(1, ball.lastOwner);
            } else if (ball.pos.x > PITCH_HALF_L + 0.18) {
              awardGoal(0, ball.lastOwner);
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
            const activeNames = flagsRef.current.teamNames ?? TEAM_PRESETS[flagsRef.current.teamPreset].names;
            triggerOutRestart(
              'THROW_IN',
              'LEMPARAN KE DALAM',
              `Throw-in untuk ${activeNames[nextTeam]}`,
              THREE.MathUtils.clamp(ball.pos.x, -PITCH_HALF_L + 3.0, PITCH_HALF_L - 3.0),
              sideZ,
              nextTeam
            );
          } else if (curPhase === 'PLAYING' && outGraceTimer <= 0 && !inGoalMouthZ && Math.abs(ball.pos.x) > PITCH_HALF_L + BALL_RADIUS) {
            const sideLeft = ball.pos.x < 0;
            const defenderTeam: 0 | 1 = sideLeft ? 0 : 1;
            const attackerTeam: 0 | 1 = sideLeft ? 1 : 0;
            const activeNames = flagsRef.current.teamNames ?? TEAM_PRESETS[flagsRef.current.teamPreset].names;
            if (ball.lastTeamTouch === attackerTeam) {
              triggerOutRestart(
                'GOAL_KICK',
                'TENDANGAN GAWANG',
                `Bola untuk kiper ${activeNames[defenderTeam]}`,
                sideLeft ? -PITCH_HALF_L + 2.6 : PITCH_HALF_L - 2.6,
                0,
                defenderTeam
              );
            } else {
              triggerOutRestart(
                'CORNER',
                'TENDANGAN SUDUT',
                `Corner untuk ${activeNames[attackerTeam]}`,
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
        // Do NOT force idle during REPLAY — replayPlayback drives grounded walk/run/slide/save clips!
        if (!flagsRef.current.paused && curPhase !== 'REPLAY') {
          for (const p of players) {
            if (p.rigged) {
              playRiggedAnim(p.rigged, 'idle', 1.0, 0.2);
              p.rigged.mixer.update(dt);
            }
          }
        }
      }

      // Auto-switch user cursor to the nearest available defender on ANY turnover (steal, interception, keeper catch)
      if (curPhase === 'PLAYING') {
        const curOwnerTeam: 0 | 1 | -1 = ball.owner ? ball.owner.teamId : -1;
        if (prevBallOwnerTeam === 0 && curOwnerTeam === 1 && ball.owner) {
          turnoverCandidates.length = 0;
          for (let i = 0; i < players.length; i++) {
            const pl = players[i];
            turnoverCandidates.push({
              id: pl.id,
              teamId: pl.teamId,
              role: pl.role,
              x: pl.pos.x,
              z: pl.pos.z,
              stunTimer: pl.stunTimer,
              slideTimer: pl.slideTimer,
            });
          }
          const nextId = findNearestTurnoverDefenderId(
            turnoverCandidates,
            0,
            ball.owner.pos.x,
            ball.owner.pos.z,
            -PITCH_HALF_L
          );
          if (nextId !== null && players[nextId] && !players[nextId].isControlled) {
            assignControlled(players[nextId]);
            switchGraceTimer = 0.22;
          }
        }
        if (curOwnerTeam !== -1) prevBallOwnerTeam = curOwnerTeam;
      } else {
        prevBallOwnerTeam = -1;
      }

      if (curPhase !== 'REPLAY') {
        ballMesh.position.copy(ball.pos);
        const hScale = THREE.MathUtils.clamp(1 - (ball.pos.y - BALL_RADIUS) * 0.14, 0.45, 1.0);
        ballShadow.position.set(ball.pos.x, 0.022, ball.pos.z);
        ballShadow.scale.setScalar(hScale);
      }

      // Camera Choreography (Menu Orbit / Replay / Goal Zoom / Total Football / Isometric / Pro Dekat)
      if (curPhase === 'MENU') {
        menuOrbitAngle += dt * 0.16;
        const rx = Math.sin(menuOrbitAngle) * 16.5;
        const rz = 32.0 + Math.cos(menuOrbitAngle) * 5.0;
        _camTarget.set(rx, 16.8, rz);
        _camFocus.set(0, 0.9, 0);
        camera.position.lerp(_camTarget, 1 - Math.exp(-3.5 * dt));
        camera.lookAt(_camFocus);
      } else if (curPhase === 'REPLAY' && replayPlayback && replayPlayback.frames.length > 1) {
        const frames = replayPlayback.frames;
        const inIntroBumper = replayPlayback.elapsed < REPLAY_INTRO_SEC;
        const playbackTime = THREE.MathUtils.clamp(
          replayPlayback.elapsed - REPLAY_INTRO_SEC,
          0,
          replayPlayback.duration
        );
        const ratio = playbackTime / Math.max(0.1, replayPlayback.duration);
        const framePosition = ratio * (frames.length - 1);
        const frameIndex = Math.floor(framePosition);
        const blend = framePosition - frameIndex;
        const from = frames[frameIndex];
        const to = frames[Math.min(frames.length - 1, frameIndex + 1)];
        if (from && to) {
          const bx = THREE.MathUtils.lerp(from.ball.x, to.ball.x, blend);
          const by = THREE.MathUtils.lerp(from.ball.y, to.ball.y, blend);
          const bz = THREE.MathUtils.lerp(from.ball.z, to.ball.z, blend);
          ballMesh.position.set(bx, by, bz);
          ballMesh.rotation.set(
            THREE.MathUtils.lerp(from.ball.rx, to.ball.rx, blend),
            THREE.MathUtils.lerp(from.ball.ry, to.ball.ry, blend),
            THREE.MathUtils.lerp(from.ball.rz, to.ball.rz, blend)
          );
          const rhScale = THREE.MathUtils.clamp(1 - (by - BALL_RADIUS) * 0.14, 0.45, 1.0);
          ballShadow.position.set(bx, 0.022, bz);
          ballShadow.scale.setScalar(rhScale);

          // True 3D glowing volumetric spectral rainbow ribbon (never reads as a 2nd ball!)
          if (!inIntroBumper && (replayPlayback.kind === 'GOAL' || replayPlayback.kind === 'MISS')) {
            updateRainbowRibbon(frames, framePosition, replayPlayback.elapsed);
          } else {
            hideRainbowTrail();
          }

          const deltaT = Math.max(0.03, (to.t ?? 0) - (from.t ?? 0) || 0.075);
          const totalSimSpan = Math.max(0.25, (frames[frames.length - 1].t ?? 0) - (frames[0].t ?? 0) || (frames.length - 1) * 0.075);
          const replayTimeScale = inIntroBumper ? 0 : totalSimSpan / Math.max(0.1, replayPlayback.duration);

          for (const snapshot of from.players) {
            const next = to.players.find((entry) => entry.id === snapshot.id);
            const player = players[snapshot.id];
            if (!player || !next) continue;
            const px = THREE.MathUtils.lerp(snapshot.x, next.x, blend);
            const pz = THREE.MathUtils.lerp(snapshot.z, next.z, blend);
            const py = THREE.MathUtils.lerp(snapshot.airY ?? 0, next.airY ?? 0, blend);
            player.rootObj.position.set(px, py, pz);
            const yawDelta = Math.atan2(Math.sin(next.yaw - snapshot.yaw), Math.cos(next.yaw - snapshot.yaw));
            player.rootObj.rotation.y = snapshot.yaw + yawDelta * blend;
            player.labelSprite.visible = flagsRef.current.showAiLabels && (player === lastGoalScorer || (player.role === 'KEEPER' && (next.anim ?? snapshot.anim) === 'save'));

            const dispSpd = Math.hypot(next.x - snapshot.x, next.z - snapshot.z) / deltaT;
            const rawSpd = Math.max(dispSpd, THREE.MathUtils.lerp(snapshot.spd, next.spd, blend) * 0.85);
            const prevSmoothedSpd = replaySpeedByPlayer.get(snapshot.id) ?? rawSpd;
            const smoothSpd = THREE.MathUtils.lerp(prevSmoothedSpd, rawSpd, 1 - Math.exp(-12 * frameDt));
            replaySpeedByPlayer.set(snapshot.id, smoothSpd);

            const animKey = next.anim ?? snapshot.anim;
            const prevClip = replayClipByPlayer.get(snapshot.id) ?? 'idle';
            const chosenClip = pickReplayClipKey(prevClip, smoothSpd, animKey === 'fall' ? 'idle' : animKey);
            replayClipByPlayer.set(snapshot.id, chosenClip);

            // Distance-synced stride phase matches world displacement directly; zero foot shuffle when stationary!
            const prevStride = replayStrideByPlayer.get(snapshot.id) ?? 0;
            const phaseRate = chosenClip === 'run' ? 0.27 : chosenClip === 'walk' ? 0.48 : 1.0;
            const effSpd = dispSpd >= 0.25 ? dispSpd : smoothSpd;
            const nextStride = prevStride + (inIntroBumper ? 0 : (chosenClip === 'idle' ? frameDt * 0.85 : effSpd < 0.25 ? 0 : frameDt * replayTimeScale * effSpd * phaseRate));
            replayStrideByPlayer.set(snapshot.id, nextStride);

            const groundedOffset = THREE.MathUtils.lerp(snapshot.bodyYOffset ?? 0, next.bodyYOffset ?? 0, blend);
            const isFalling = animKey === 'fall' && snapshot.fallStyle;
            const fallProg = THREE.MathUtils.lerp(snapshot.fallProgress ?? 0, next.fallProgress ?? snapshot.fallProgress ?? 0, blend);
            const fPose = isFalling ? computeFallPose(snapshot.fallStyle!, fallProg) : null;

            const rFallAlpha = 1 - Math.exp(-15 * frameDt);
            if (player.rigged) {
              const rig = player.rigged;
              if (fPose) {
                rig.modelWrap.rotation.x = THREE.MathUtils.lerp(rig.modelWrap.rotation.x, fPose.rotX, rFallAlpha);
                rig.modelWrap.rotation.y = THREE.MathUtils.lerp(rig.modelWrap.rotation.y, fPose.rotY, rFallAlpha);
                rig.modelWrap.rotation.z = THREE.MathUtils.lerp(rig.modelWrap.rotation.z, fPose.rotZ, rFallAlpha);
                rig.modelWrap.position.y = THREE.MathUtils.lerp(rig.modelWrap.position.y, Math.max(player.restY + 0.14, player.restY + fPose.hipYOffset), rFallAlpha);
                rig.modelWrap.position.z = THREE.MathUtils.lerp(rig.modelWrap.position.z, fPose.bodyShiftZ, rFallAlpha);
                setReplayRigPose(rig, 'fall', fallProg * 0.85, true);
              } else {
                let rRotX = 0;
                let rY = player.restY + (groundedOffset > 0.08 ? Math.min(0.62, groundedOffset) : 0);
                if (animKey === 'slide') {
                  rRotX = -0.62;
                  rY = player.restY - 0.14;
                  setReplayRigPose(rig, 'run', 0.2, true);
                } else if (chosenClip === 'save') {
                  setReplayRigPose(rig, 'save', nextStride, false);
                } else if (chosenClip === 'run') {
                  setReplayRigPose(rig, 'run', nextStride, false);
                } else if (chosenClip === 'walk') {
                  setReplayRigPose(rig, 'walk', nextStride, false);
                } else {
                  setReplayRigPose(rig, 'idle', nextStride, false);
                }
                rig.modelWrap.rotation.x = THREE.MathUtils.lerp(rig.modelWrap.rotation.x, rRotX, 1 - Math.exp(-12 * frameDt));
                rig.modelWrap.rotation.y = THREE.MathUtils.lerp(rig.modelWrap.rotation.y, 0, 1 - Math.exp(-12 * frameDt));
                rig.modelWrap.rotation.z = THREE.MathUtils.lerp(rig.modelWrap.rotation.z, animKey === 'slide' ? 0.2 : 0, 1 - Math.exp(-12 * frameDt));
                rig.modelWrap.position.y = THREE.MathUtils.lerp(rig.modelWrap.position.y, rY, 1 - Math.exp(-16 * frameDt));
                rig.modelWrap.position.z = THREE.MathUtils.lerp(rig.modelWrap.position.z, 0, 1 - Math.exp(-14 * frameDt));
              }
            } else if (player.visual) {
              if (fPose) {
                player.visual.bodyTilt.rotation.x = THREE.MathUtils.lerp(player.visual.bodyTilt.rotation.x, fPose.rotX, rFallAlpha);
                player.visual.bodyTilt.rotation.y = THREE.MathUtils.lerp(player.visual.bodyTilt.rotation.y, fPose.rotY, rFallAlpha);
                player.visual.bodyTilt.rotation.z = THREE.MathUtils.lerp(player.visual.bodyTilt.rotation.z, fPose.rotZ, rFallAlpha);
                player.visual.bodyTilt.position.y = THREE.MathUtils.lerp(player.visual.bodyTilt.position.y, Math.max(0.12, fPose.hipYOffset), rFallAlpha);
                player.visual.bodyTilt.position.z = THREE.MathUtils.lerp(player.visual.bodyTilt.position.z, fPose.bodyShiftZ, rFallAlpha);
                const rFallAmt = THREE.MathUtils.smoothstep(fallProg, 0.05, 0.35) * (fallProg < 0.78 ? 1 : 1 - THREE.MathUtils.smoothstep(fallProg, 0.78, 1.0));
                const rFwd = snapshot.fallStyle === 'ndelosor' || snapshot.fallStyle === 'njungkel';
                player.visual.legL.rotation.x = THREE.MathUtils.lerp(player.visual.legL.rotation.x, (rFwd ? 0.58 : -0.62) * rFallAmt, rFallAlpha);
                player.visual.legR.rotation.x = THREE.MathUtils.lerp(player.visual.legR.rotation.x, (rFwd ? 0.24 : -0.34) * rFallAmt, rFallAlpha);
                player.visual.armL.rotation.z = THREE.MathUtils.lerp(player.visual.armL.rotation.z, -0.72 * rFallAmt, rFallAlpha);
                player.visual.armR.rotation.z = THREE.MathUtils.lerp(player.visual.armR.rotation.z, 0.78 * rFallAmt, rFallAlpha);
              } else {
                player.visual.bodyTilt.position.z = 0;
                player.visual.bodyTilt.position.y = groundedOffset > 0.08 ? Math.min(0.6, groundedOffset) : 0;
                if (animKey === 'slide') {
                  player.visual.bodyTilt.rotation.x = -0.68;
                  player.visual.bodyTilt.rotation.z = 0.2;
                  player.visual.bodyTilt.position.y = -0.22;
                  player.visual.legR.rotation.x = -1.25;
                  player.visual.legL.rotation.x = 0.8;
                  player.visual.armL.rotation.z = -0.9;
                  player.visual.armR.rotation.z = 0.65;
                } else if (smoothSpd > 0.38) {
                  const rSprintNorm = THREE.MathUtils.clamp((smoothSpd - 4.0) / 4.8, 0, 1);
                  player.animPhase += frameDt * replayTimeScale * smoothSpd * 2.18;
                  const swing = Math.sin(player.animPhase) * Math.min(1.02, smoothSpd * 0.12);
                  player.visual.legL.rotation.x = swing;
                  player.visual.legR.rotation.x = -swing;
                  player.visual.armL.rotation.x = -swing * (0.88 + rSprintNorm * 0.18);
                  player.visual.armR.rotation.x = swing * (0.88 + rSprintNorm * 0.18);
                  player.visual.armL.rotation.z = -(0.16 + rSprintNorm * 0.12);
                  player.visual.armR.rotation.z = 0.16 + rSprintNorm * 0.12;
                  player.visual.bodyTilt.rotation.x = 0.08 + rSprintNorm * 0.11;
                  player.visual.bodyTilt.rotation.y = -Math.sin(player.animPhase) * (0.04 + rSprintNorm * 0.08);
                  player.visual.bodyTilt.rotation.z = Math.sin(player.animPhase) * (0.04 + rSprintNorm * 0.03);
                  player.visual.bodyTilt.position.y = Math.abs(Math.sin(player.animPhase)) * Math.min(0.11, smoothSpd * 0.011);
                } else {
                  player.visual.legL.rotation.x *= 0.84;
                  player.visual.legR.rotation.x *= 0.84;
                  player.visual.armL.rotation.x *= 0.84;
                  player.visual.armR.rotation.x *= 0.84;
                  player.visual.armL.rotation.z *= 0.84;
                  player.visual.armR.rotation.z *= 0.84;
                  player.visual.bodyTilt.rotation.x *= 0.84;
                  player.visual.bodyTilt.rotation.y *= 0.84;
                  player.visual.bodyTilt.rotation.z *= 0.84;
                }
              }
            }
          }
          // Cinematic PES 2013 smooth side-dolly replay camera following the ball smoothly
          const sideSign = bx >= 0 ? -1 : 1;
          const dollyX = bx + sideSign * (10.5 - ratio * 2.6);
          const dollyY = 5.8 - ratio * 1.2;
          const dollyZ = bz + (bz >= 0 ? -12.0 : 12.0);
          _camTarget.set(dollyX, Math.max(4.2, dollyY), THREE.MathUtils.clamp(dollyZ, -PITCH_HALF_W + 2.0, PITCH_HALF_W + 10.5));
          _camFocus.set(bx, Math.max(0.75, by + 0.35), bz);
          camera.position.lerp(_camTarget, inIntroBumper ? 1 : 1 - Math.exp(-5.0 * frameDt));
          camSmoothFocus.lerp(_camFocus, inIntroBumper ? 1 : 1 - Math.exp(-6.5 * frameDt));
          camera.lookAt(camSmoothFocus);
        }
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
        // Balanced PES 2013 broadcast camera scaled cleanly for 72x46m pitch!
        const leadAlpha = 1 - Math.exp(-3.0 * dt);
        const desiredLeadX = THREE.MathUtils.clamp(ball.vel.x * 0.28, -6.2, 6.2);
        const desiredLeadZ = THREE.MathUtils.clamp(ball.vel.z * 0.16, -2.8, 2.8);
        camLeadX = THREE.MathUtils.lerp(camLeadX, desiredLeadX, leadAlpha);
        camLeadZ = THREE.MathUtils.lerp(camLeadZ, desiredLeadZ, leadAlpha);

        const nearBoxBoost = Math.max(0, (Math.abs(ball.pos.x) - 22) / 14);

        let offX = 0;
        let offY = 19.6 - nearBoxBoost * 1.6;
        let offZ = 36.2 - nearBoxBoost * 3.0;

        if (preset === 'broadcast') {
          offX = -ball.pos.x * 0.14;
          offY = 19.6 - nearBoxBoost * 1.4;
          offZ = 36.2 - nearBoxBoost * 2.8;
        } else if (preset === 'total') {
          offY = 18.2 - nearBoxBoost * 1.8;
          offZ = 31.8 - nearBoxBoost * 2.6;
        } else if (preset === 'isometric') {
          offY = 25.5;
          offZ = 32.0;
        } else if (preset === 'pro') {
          offX = -6.2;
          offY = 8.6;
          offZ = 15.8;
        }

        const fx = THREE.MathUtils.clamp(ball.pos.x + camLeadX, -24.0, 24.0);
        const fz = THREE.MathUtils.clamp(ball.pos.z + camLeadZ, -13.0, 13.0);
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

      // Record a short low-allocation match window for goal/foul replays (PLAYING only).
      replayCaptureTimer -= dt;
      if (curPhase === 'PLAYING' && !replayPlayback && replayCaptureTimer <= 0) {
        replayCaptureTimer = 0.075;
        replayFrames.push({
          t: simTime,
          ball: { x: ball.pos.x, y: ball.pos.y, z: ball.pos.z, rx: ballMesh.rotation.x, ry: ballMesh.rotation.y, rz: ballMesh.rotation.z },
          camera: { x: camera.position.x, y: camera.position.y, z: camera.position.z, fx: camSmoothFocus.x, fy: camSmoothFocus.y, fz: camSmoothFocus.z },
          players: players.map((player) => {
            const spd = Math.hypot(player.vel.x, player.vel.z);
            const anim: ReplayFrame['players'][number]['anim'] =
              player.stunTimer > 0
                ? 'fall'
                : player.slideTimer > 0
                  ? 'slide'
                  : player.gkDiveTimer > 0
                    ? 'save'
                    : spd >= 4.2
                      ? 'run'
                      : spd >= 0.45
                        ? 'walk'
                        : 'idle';
            const bodyYOffset = player.headJumpTimer > 0
              ? Math.sin((1 - player.headJumpTimer / 0.42) * Math.PI) * 0.6
              : 0;
            const diveArc = player.gkDiveTimer > 0
              ? getKeeperDiveArcHeight(THREE.MathUtils.clamp(1 - player.gkDiveTimer / 0.42, 0, 1), player.gkDiveHeight)
              : 0;
            const fallProgress = player.stunTimer > 0
              ? THREE.MathUtils.clamp(1 - player.stunTimer / Math.max(0.1, player.fallDuration), 0, 1)
              : undefined;
            return {
              id: player.id,
              x: player.pos.x,
              y: 0,
              z: player.pos.z,
              yaw: player.rootObj.rotation.y,
              anim,
              spd,
              bodyYOffset,
              airY: Math.max(player.airY, diveArc),
              fallStyle: player.stunTimer > 0 ? player.fallStyle : undefined,
              fallProgress,
            };
          }),
        });
        if (replayFrames.length > 42) replayFrames.shift();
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
        for (let i = 0; i < 12; i++) {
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

      // Direct-ref possession toggle (keep attack buttons up for incoming passes & loose rebounds!)
      const receivingTeamPass =
        !ball.owner &&
        passRecvTimer > 0 &&
        passRecvTarget !== null &&
        passRecvTarget.teamId === 0;
      const userNearLooseBall =
        !ball.owner &&
        activePlayer !== null &&
        activePlayer.stunTimer <= 0 &&
        activePlayer.pos.distanceTo(ball.pos) <= 2.8 &&
        ball.pos.y <= 2.4;
      const hasTeamBall =
        ball.owner?.teamId === 0 ||
        receivingTeamPass ||
        userNearLooseBall ||
        (curPhase === 'OUT_EVENT' && outEvent?.team === 0);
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
      rainbowRibbonGeo.dispose();
      rainbowRibbonMat.dispose();
      callRingGeo.dispose();
      callRingBaseMat.dispose();
      shirtBallGeo.dispose();
      shirtBallMat.dispose();
      villageGrass.dispose();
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

  const safeSetPointerCapture = (e: ReactPointerEvent<HTMLElement>) => {
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointer events or WebViews without capture support.
    }
  };
  const shotGestureRef = useRef<{ x: number; y: number } | null>(null);
  const startShotCharge = (e?: ReactPointerEvent<HTMLButtonElement>) => {
    if ((flagsRef.current.phase !== 'PLAYING' && flagsRef.current.phase !== 'OUT_EVENT') || flagsRef.current.paused) return;
    tarkamAudio.unlock();
    if (e) {
      safeSetPointerCapture(e);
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

  // lostpointercapture fires right after pointerup on Chrome/Android/Safari.
  // Only clean up if the pointer never reached releaseShotCharge (charging still true);
  // NEVER wipe pendingKick that releaseShotCharge just queued!
  const handleShotLostCapture = () => {
    shotGestureRef.current = null;
    if (inputRef.current.charging) {
      inputRef.current.charging = false;
      inputRef.current.chargeTime = 0;
      setChargeUi(0);
    }
  };

  const releaseShotCharge = (e?: ReactPointerEvent<HTMLButtonElement>) => {
    const start = shotGestureRef.current;
    let resolvedShotMode: 'normal' | 'chip' | 'driven' = 'normal';
    let aimX = 0;
    let aimZ = 0;
    if (e && start) {
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      const swipe = classifyActionSwipe(dx, dy, 24, 1.05);
      if (swipe === 'up') {
        resolvedShotMode = 'chip';
      } else if (swipe === 'down') {
        resolvedShotMode = 'driven';
      } else if (swipe !== 'tap') {
        const aim = screenSwipeToPitchAim(dx, dy, passAimBasisRef.current);
        aimX = aim.x;
        aimZ = aim.z;
      }
    }
    if (shotModeLabelRef.current) {
      shotModeLabelRef.current.textContent =
        resolvedShotMode === 'chip' ? 'CUNGKIL!' : resolvedShotMode === 'driven' ? 'DATAR KERAS!' : '↑ CUNGKIL · ↓ DATAR';
    }
    shotGestureRef.current = null;
    if (inputRef.current.charging) {
      if ((flagsRef.current.phase === 'PLAYING' || flagsRef.current.phase === 'OUT_EVENT') && !flagsRef.current.paused) {
        inputRef.current.pendingKick = true;
        inputRef.current.shotMode = resolvedShotMode;
        inputRef.current.shotAimX = aimX;
        inputRef.current.shotAimZ = aimZ;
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

              <div className="grid grid-cols-4 gap-2">
                {(['3v3', '5v5', '6v6'] as FormatPreset[]).map((f) => (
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
              <div className="flex items-center justify-between gap-2 pt-0.5">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-[#A89F94]">Kecepatan Game</span>
                <div className="grid grid-cols-4 gap-1 flex-1 max-w-[200px]">
                  {([0.75, 1, 1.25, 1.5] as const).map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => setGameSpeed(spd)}
                      className={`py-1 rounded border text-[10px] font-bold transition-colors cursor-pointer ${
                        gameSpeed === spd
                          ? 'bg-[#2C2418] border-[#F2C14E] text-[#F2C14E]'
                          : 'bg-[#1D1916] border-[#332C26] text-[#A89F94] hover:text-[#F3EFE8]'
                      }`}
                    >
                      {spd}x
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button type="button" onClick={() => setShowMenuControlSettings(v => !v)} className="w-full py-2 rounded-md border border-[#6B5840] bg-[#211B15] text-xs font-bold text-[#F2C14E]">⚙ PENGATURAN TOMBOL {showMenuControlSettings ? '▲' : '▼'}</button>
            {showMenuControlSettings && <div className="rounded-lg border border-[#514335] bg-[#100E0C]/95 p-3 space-y-2 text-left">
              <p className="text-[10px] font-bold text-[#F2C14E]">PRESET TATA LETAK</p>
              <div className="grid grid-cols-3 gap-1">
                <button type="button" onClick={() => applyControlPreset('balanced')} className="rounded border border-[#6B5840] bg-[#29231D] px-1 py-2 text-[9px] font-bold text-[#F3EFE8]">SEIMBANG</button>
                <button type="button" onClick={() => applyControlPreset('compact')} className="rounded border border-[#6B5840] bg-[#29231D] px-1 py-2 text-[9px] font-bold text-[#F3EFE8]">RINGKAS</button>
                <button type="button" onClick={() => applyControlPreset('wide')} className="rounded border border-[#6B5840] bg-[#29231D] px-1 py-2 text-[9px] font-bold text-[#F3EFE8]">LEBAR</button>
              </div>
              <p className="text-[9px] text-[#A89F94]">Saat bermain, buka ⚙ KONTROL → Atur Posisi untuk menggeser tiap tombol langsung dengan jari (bukan tukar tempat).</p>

              <button type="button" onClick={() => setEditControlLayout(v => !v)} className={`w-full rounded px-2 py-2 text-[10px] font-bold border ${editControlLayout ? 'border-[#F2C14E] bg-[#4A351A] text-[#FFE6A0]' : 'border-[#514335] bg-[#29231D] text-[#F3EFE8]'}`}>
                {editControlLayout ? 'SELESAI ATUR POSISI' : 'ATUR POSISI TIAP TOMBOL'}
              </button>
              <label className="block text-[10px] text-[#CFC8BE]">Opasitas {Math.round(controlOpacity*100)}%<input aria-label="Opasitas tombol" className="w-full accent-[#F2C14E]" type="range" min="0.25" max="1" step="0.05" value={controlOpacity} onChange={e=>setControlOpacity(Number(e.target.value))}/></label>
              <label className="block text-[10px] text-[#CFC8BE]">Ukuran tombol {Math.round(controlButtonScale*100)}%<input aria-label="Ukuran tombol" className="w-full accent-[#F2C14E]" type="range" min="0.8" max="1.3" step="0.05" value={controlButtonScale} onChange={e=>setControlButtonScale(Number(e.target.value))}/></label>
              <label className="block text-[10px] text-[#CFC8BE]">Jarak tombol {Math.round(controlSpacingScale*100)}%<input aria-label="Jarak tombol" className="w-full accent-[#F2C14E]" type="range" min="0.75" max="1.3" step="0.05" value={controlSpacingScale} onChange={e=>setControlSpacingScale(Number(e.target.value))}/></label>
              <label className="block text-[10px] text-[#CFC8BE]">Ukuran joystick {Math.round(joystickSize*100)}%<input aria-label="Ukuran joystick" className="w-full accent-[#F2C14E]" type="range" min="0.8" max="1.25" step="0.05" value={joystickSize} onChange={e=>setJoystickSize(Number(e.target.value))}/></label>
              <button type="button" onClick={resetAllButtonPositions} className="w-full rounded px-2 py-2 text-[10px] bg-[#29231D] text-[#F3EFE8]">RESET SEMUA POSISI</button>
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

      {/* REPLAY BROADCAST OVERLAY (100% separated from live gameplay!) */}
      {phase === 'REPLAY' && (
        <div className="absolute inset-0 z-30 pointer-events-none select-none flex flex-col justify-between">
          {/* Subtle top letterbox bar with broadcast badge & countdown */}
          <div className="flex items-center justify-between px-4 sm:px-6 py-3 bg-gradient-to-b from-[#090807]/90 via-[#090807]/65 to-transparent">
            <div className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-md border border-[#F2C14E]/60 bg-[#15110E]/92 shadow-lg">
              <span className="w-2.5 h-2.5 rounded-full bg-[#E0533C] animate-pulse" aria-hidden="true" />
              <span className="font-mono text-xs font-extrabold tracking-widest uppercase text-[#F3EFE8]">
                {replayKind === 'FOUL'
                  ? 'REPLAY · PELANGGARAN'
                  : replayKind === 'MISS'
                    ? 'REPLAY · TEMBAKAN MELESET'
                    : 'REPLAY · GOL'}
              </span>
              <span className="h-3 w-px bg-white/25" aria-hidden="true" />
              <span
                ref={replayTimeRef}
                className="font-mono text-xs font-bold tabular-nums text-[#F2C14E] min-w-[38px] text-right"
              >
                3 dtk
              </span>
            </div>
            <span className="hidden sm:inline-block font-mono text-[10px] tracking-widest uppercase text-[#CFC8BE]/90">
              MODE TAYANGAN ULANG
            </span>
          </div>

          {/* Full-screen separator bumper (intro & outro transition back to live match) */}
          <div
            ref={replayIntroRef}
            className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-[#0C0A08]/92 transition-opacity duration-200"
            style={{ opacity: 0, pointerEvents: 'none' }}
          >
            <div className="text-center space-y-2 px-6">
              <div className="mx-auto h-1 w-24 rounded-full bg-[#F2C14E]" />
              <p
                ref={replayIntroLabelRef}
                className="font-display text-4xl sm:text-5xl font-extrabold tracking-widest text-[#F3EFE8]"
              >
                TAYANGAN ULANG
              </p>
              <p
                ref={replayIntroSubRef}
                className="font-mono text-xs sm:text-sm font-semibold tracking-widest uppercase text-[#F2C14E]"
              >
                {replayKind === 'FOUL'
                  ? 'REPLAY · PELANGGARAN'
                  : replayKind === 'MISS'
                    ? 'REPLAY · TEMBAKAN MELESET'
                    : 'REPLAY · GOL'}
              </p>
            </div>
          </div>

          {/* Bottom letterbox bar with progress bar & Skip Replay button */}
          <div className="relative z-50 pointer-events-auto flex flex-col gap-2.5 px-4 sm:px-6 pb-4 pt-6 bg-gradient-to-t from-[#090807]/95 via-[#090807]/75 to-transparent">
            <div className="h-1.5 w-full rounded-full bg-white/20 overflow-hidden">
              <div
                ref={replayBarRef}
                className="h-full w-full origin-left bg-[#F2C14E]"
                style={{ transform: 'scaleX(0)' }}
              />
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="font-mono text-[10px] sm:text-xs text-[#CFC8BE]">
                Otomatis kembali ke pertandingan setelah selesai
              </span>
              <button
                type="button"
                onClick={() => {
                  inputRef.current.command = 'SKIP_REPLAY';
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md border border-[#F2C14E]/80 bg-[#2A2016]/95 hover:bg-[#3A2B1D] text-xs font-bold tracking-wide text-[#FFE6A0] shadow-lg cursor-pointer"
              >
                <span>Lewati Replay</span>
                <span aria-hidden="true">⏭</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TOP HUD (Scoreboard + Pause & Audio buttons) */}
      {phase !== 'MENU' && (
        <div className={phase === 'REPLAY' ? 'hidden' : 'contents'}>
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
        </div>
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
        className={`${phase === 'REPLAY' ? 'hidden' : 'flex'} pointer-events-none absolute top-[72px] sm:top-auto sm:bottom-[122px] left-1/2 z-20 max-w-[90vw] sm:max-w-[440px] items-center gap-2 px-2.5 py-1.5 rounded-lg border bg-[#14110F]/92 shadow-lg overflow-hidden tarkam-hud-layer tarkam-comm-hide`}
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
            <div className="space-y-1.5 text-left rounded-lg border border-[#322B24] bg-[#120F0D] p-2.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#A89F94]">Kecepatan Permainan</p>
              <div className="grid grid-cols-4 gap-1.5">
                {([0.75, 1, 1.25, 1.5] as const).map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => setGameSpeed(spd)}
                    className={`py-1.5 rounded border text-xs font-bold cursor-pointer ${
                      gameSpeed === spd
                        ? 'bg-[#2C2418] border-[#F2C14E] text-[#F2C14E]'
                        : 'bg-[#1D1916] border-[#332C26] text-[#A89F94]'
                    }`}
                  >
                    {spd}x
                  </button>
                ))}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setPaused(false);
                setShowControlSettings(false);
                setEditControlLayout(true);
              }}
              className="w-full py-2 rounded-md border border-[#6B5840] bg-[#261F18] hover:border-[#F2C14E] text-xs font-bold text-[#F2C14E] cursor-pointer"
            >
              Atur Posisi Tombol (Geser Langsung)
            </button>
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
        <div className={phase === 'REPLAY' ? 'hidden' : 'contents'}>
          {/* Active kid name + stamina + shot-charge bar (above joystick) */}
          <div
            className="pointer-events-none absolute z-10 w-36 space-y-1"
            style={{
              left: `calc(env(safe-area-inset-left, 0px) + ${20 + joystickOffsetX}px)`,
              bottom: `calc(env(safe-area-inset-bottom, 0px) + ${Math.round(128 * joystickSize) + 34 + joystickOffsetY}px)`,
            }}
          >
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

          {/* Floating top bar when clicking/dragging individual buttons with live size & opacity sliders */}
          {editControlLayout && (
            <div className="absolute top-12 left-1/2 -translate-x-1/2 z-50 w-[min(94vw,520px)] flex flex-col gap-2 rounded-xl border border-[#F2C14E]/80 bg-[#14110E]/96 px-3.5 py-2.5 shadow-2xl">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="text-[10px] font-bold text-[#FFE6A0] whitespace-nowrap">
                  {selectedControlKey
                    ? `Dipilih: ${CONTROL_KEY_LABELS[selectedControlKey]} · Geser untuk pindah`
                    : 'Klik & geser tombol untuk atur posisi'}
                </span>
                <div className="flex items-center gap-1.5">
                  <div className="inline-flex rounded border border-[#514335] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setEditClusterTab('attack')}
                      className={`px-2 py-1 text-[10px] font-bold cursor-pointer ${
                        editClusterTab === 'attack' ? 'bg-[#1D4A38] text-[#8FE0B9]' : 'bg-[#211C17] text-[#A89F94]'
                      }`}
                    >
                      Serang
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditClusterTab('defense')}
                      className={`px-2 py-1 text-[10px] font-bold cursor-pointer ${
                        editClusterTab === 'defense' ? 'bg-[#4A351A] text-[#F2C14E]' : 'bg-[#211C17] text-[#A89F94]'
                      }`}
                    >
                      Bertahan
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={resetAllButtonPositions}
                    className="px-2 py-1 rounded border border-[#514335] bg-[#29231D] text-[10px] font-bold text-[#CFC8BE] cursor-pointer"
                  >
                    Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => { setEditControlLayout(false); setSelectedControlKey(null); }}
                    className="px-2.5 py-1 rounded bg-[#D95333] text-[10px] font-bold text-white cursor-pointer"
                  >
                    Selesai
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 text-[10px] text-[#E6DDD1]">
                <label className="flex flex-col gap-0.5">
                  <span>
                    Ukuran {selectedControlKey ? CONTROL_KEY_LABELS[selectedControlKey] : 'Semua'}:{' '}
                    <strong>{Math.round((selectedControlKey ? (buttonScales[selectedControlKey] ?? 1) : controlButtonScale) * 100)}%</strong>
                  </span>
                  <input
                    type="range"
                    min="0.65"
                    max="1.55"
                    step="0.05"
                    className="w-full accent-[#F2C14E]"
                    value={selectedControlKey ? (buttonScales[selectedControlKey] ?? 1) : controlButtonScale}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (selectedControlKey) {
                        setButtonScales((prev) => ({ ...prev, [selectedControlKey]: val }));
                      } else {
                        setControlButtonScale(val);
                      }
                    }}
                  />
                </label>
                <label className="flex flex-col gap-0.5">
                  <span>
                    Transparansi {selectedControlKey ? CONTROL_KEY_LABELS[selectedControlKey] : 'Semua'}:{' '}
                    <strong>{Math.round((selectedControlKey ? (buttonOpacities[selectedControlKey] ?? controlOpacity) : controlOpacity) * 100)}%</strong>
                  </span>
                  <input
                    type="range"
                    min="0.25"
                    max="1"
                    step="0.05"
                    className="w-full accent-[#F2C14E]"
                    value={selectedControlKey ? (buttonOpacities[selectedControlKey] ?? controlOpacity) : controlOpacity}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (selectedControlKey) {
                        setButtonOpacities((prev) => ({ ...prev, [selectedControlKey]: val }));
                      } else {
                        setControlOpacity(val);
                      }
                    }}
                  />
                </label>
              </div>
            </div>
          )}

          {/* Left Classic Virtual Analog Thumbstick (eFootball / Total Football VNG style) */}
          <div
            ref={joyZoneRef}
            onPointerDown={(e) => {
              if (editControlLayout) {
                beginBtnDrag('joystick', e);
                return;
              }
              if (flagsRef.current.paused || flagsRef.current.phase === 'ENDED') return;
              tarkamAudio.unlock();
              joyPointerId.current = e.pointerId;
              safeSetPointerCapture(e);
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
              if (editControlLayout) {
                moveBtnDrag(e);
                return;
              }
              if (flagsRef.current.paused || flagsRef.current.phase === 'ENDED') return;
              if (joyPointerId.current === e.pointerId) handleJoyUpdate(e.clientX, e.clientY);
            }}
            onPointerUp={(e) => {
              if (editControlLayout) {
                endBtnDrag(e);
                return;
              }
              if (joyPointerId.current === e.pointerId) {
                joyPointerId.current = null;
                inputRef.current.joyX = 0;
                inputRef.current.joyY = 0;
                setJoyThumbVisual(0, 0);
                e.currentTarget.style.left = `calc(env(safe-area-inset-left, 0px) + ${20 + joystickOffsetX}px)`;
                e.currentTarget.style.bottom = `calc(env(safe-area-inset-bottom, 0px) + ${24 + joystickOffsetY}px)`;
                e.currentTarget.style.removeProperty('top');
              }
            }}
            onPointerCancel={(e) => {
              if (editControlLayout) {
                endBtnDrag(e);
                return;
              }
              e.currentTarget.style.left = `calc(env(safe-area-inset-left, 0px) + ${20 + joystickOffsetX}px)`;
              e.currentTarget.style.bottom = `calc(env(safe-area-inset-bottom, 0px) + ${24 + joystickOffsetY}px)`;
              e.currentTarget.style.removeProperty('top');
              joyPointerId.current = null;
              inputRef.current.joyX = 0;
              inputRef.current.joyY = 0;
              setJoyThumbVisual(0, 0);
            }}
            onLostPointerCapture={(e) => {
              if (editControlLayout) {
                endBtnDrag(e);
                return;
              }
              e.currentTarget.style.left = `calc(env(safe-area-inset-left, 0px) + ${20 + joystickOffsetX}px)`;
              e.currentTarget.style.bottom = `calc(env(safe-area-inset-bottom, 0px) + ${24 + joystickOffsetY}px)`;
              e.currentTarget.style.removeProperty('top');
              joyPointerId.current = null;
              inputRef.current.joyX = 0;
              inputRef.current.joyY = 0;
              setJoyThumbVisual(0, 0);
            }}
            className={`absolute bottom-6 left-5 z-10 w-32 h-32 rounded-full border-2 bg-[#12100E]/42 shadow-inner touch-none flex items-center justify-center select-none ${
              editControlLayout ? 'border-dashed border-[#FFE6A0] ring-2 ring-[#F2C14E]/60 cursor-move z-40' : 'border-white/35 cursor-grab active:cursor-grabbing'
            }`}
            aria-label="Joystick Arah"
            style={{ width: `${128 * joystickSize}px`, height: `${128 * joystickSize}px`, left: `calc(env(safe-area-inset-left, 0px) + ${20 + joystickOffsetX}px)`, bottom: `calc(env(safe-area-inset-bottom, 0px) + ${24 + joystickOffsetY}px)`, ...getBtnTransform('joystick') }}
          >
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
            {Array.from({ length: 12 }).map((_, i) => (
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
          <div className="absolute bottom-5 right-5 z-10 w-[236px] h-[186px] touch-none select-none" style={{ opacity: 1, right: `calc(env(safe-area-inset-right, 0px) + ${20 - controlOffsetX}px)`, bottom: `calc(env(safe-area-inset-bottom, 0px) + ${20 + controlOffsetY}px)` }}>
            {/* Small tactical GANTI button (top-left of arc, toggled via DOM ref when attacking) */}
            <button
              ref={gantiTopBtnRef}
              type="button"
              title="Ganti pemain (Tab)"
              onPointerDown={(e) => {
                if (editControlLayout) { beginBtnDrag('ganti_top', e); return; }
                tarkamAudio.unlock();
                inputRef.current.pendingSwitch = true;
              }}
              onPointerMove={editControlLayout ? moveBtnDrag : undefined}
              onPointerUp={editControlLayout ? endBtnDrag : undefined}
              onPointerCancel={editControlLayout ? endBtnDrag : undefined}
              onLostPointerCapture={editControlLayout ? endBtnDrag : undefined}
              style={getBtnTransform('ganti_top')}
              className={`hidden absolute top-2 left-[52px] w-11 h-11 rounded-full border-2 border-[#89B7E5]/85 bg-[#12202E]/78 text-[#F3EFE8] flex flex-col items-center justify-center shadow-lg active:scale-90 transition-transform ${editControlLayout ? 'ring-2 ring-dashed ring-[#FFE6A0] cursor-move z-40' : 'cursor-pointer'}`}
            >
              <ArrowRightLeft className="w-3.5 h-3.5 text-[#89B7E5]" />
              <span className="text-[7px] font-bold leading-none mt-0.5">GANTI</span>
            </button>

            {/* LARI / SPRINT (bottom far-left of arc, hold) */}
            <button
              ref={sprintBtnElRef}
              type="button"
              title="Lari cepat (Shift)"
              onPointerDown={(e) => {
                if (editControlLayout) { beginBtnDrag('lari', e); return; }
                tarkamAudio.unlock();
                safeSetPointerCapture(e);
                inputRef.current.sprintBtn = true;
                setSprintVisual(true);
              }}
              onPointerMove={editControlLayout ? moveBtnDrag : undefined}
              onPointerUp={(e) => {
                if (editControlLayout) { endBtnDrag(e); return; }
                inputRef.current.sprintBtn = false;
                setSprintVisual(false);
              }}
              onPointerCancel={(e) => {
                if (editControlLayout) { endBtnDrag(e); return; }
                inputRef.current.sprintBtn = false;
                setSprintVisual(false);
              }}
              onLostPointerCapture={(e) => {
                if (editControlLayout) { endBtnDrag(e); return; }
                inputRef.current.sprintBtn = false;
                setSprintVisual(false);
              }}
              className={`absolute bottom-1.5 left-0 w-[56px] h-[56px] rounded-full border-2 flex flex-col items-center justify-center shadow-lg active:scale-90 transition-transform ${editControlLayout ? 'ring-2 ring-dashed ring-[#FFE6A0] cursor-move z-40' : 'cursor-pointer'} ${controlMode === 'three' && !editControlLayout ? 'hidden' : ''}`}
              style={{
                borderColor: 'rgba(255,255,255,0.5)',
                backgroundColor: 'rgba(20,23,21,0.68)',
                color: '#F3EFE8',
                ...getBtnTransform('lari'),
              }}
            >
              <span ref={sprintIconRef} style={{ color: '#F2C14E' }}>
                <Zap className="w-4 h-4" />
              </span>
              <span className="text-[9px] font-bold tracking-wide leading-none mt-0.5">LARI</span>
            </button>

            {/* Attack Cluster (permanently mounted, toggled via DOM ref!) */}
            <div ref={attackClusterRef} style={{ zoom: controlSpacingScale, '--control-button-scale': controlButtonScale / controlSpacingScale } as React.CSSProperties} className="hidden absolute inset-0 pointer-events-none [&>button]:pointer-events-auto [&>button]:[scale:var(--control-button-scale)]">
              {/* TEROBOS (upper-left arc) — tap = datar, ↑ = lambung, ↓ = akurat, samping/diagonal = arah */}
              <button
                type="button"
                title="Ketuk = datar; ↑ geser atas = lambung; ↓ geser bawah = akurat; samping/diagonal = arah"
                onPointerDown={(e) => {
                  if (editControlLayout) { beginBtnDrag('terobos', e); return; }
                  tarkamAudio.unlock();
                  safeSetPointerCapture(e);
                  throughGestureRef.current = { x: e.clientX, y: e.clientY, startedAt: Date.now() };
                }}
                onPointerMove={(e) => {
                  if (editControlLayout) { moveBtnDrag(e); return; }
                  const start = throughGestureRef.current;
                  if (start && throughModeLabelRef.current) {
                    const swipe = classifyActionSwipe(e.clientX - start.x, e.clientY - start.y, 24, 1.05);
                    throughModeLabelRef.current.textContent =
                      swipe === 'up' ? '↑ LAMBUNG' : swipe === 'down' ? '↓ AKURAT' : swipe === 'tap' ? 'DATAR' : 'ARAH →';
                  }
                }}
                onPointerUp={(e) => {
                  if (editControlLayout) { endBtnDrag(e); return; }
                  const start = throughGestureRef.current;
                  if (start) {
                    const dx = e.clientX - start.x;
                    const dy = e.clientY - start.y;
                    const length = Math.hypot(dx, dy);
                    const swipe = classifyActionSwipe(dx, dy, 24, 1.05);
                    const holdMode = getThroughGestureMode(length, Date.now() - start.startedAt);
                    let mode: 'ground' | 'lob' | 'accurate' = 'ground';
                    if (swipe === 'up' || holdMode === 'lob') {
                      mode = 'lob';
                      inputRef.current.passAimX = 0;
                      inputRef.current.passAimZ = 0;
                    } else if (swipe === 'down') {
                      mode = 'accurate';
                      inputRef.current.passAimX = 0;
                      inputRef.current.passAimZ = 0;
                    } else if (swipe !== 'tap') {
                      mode = 'accurate';
                      const aim = screenSwipeToPitchAim(dx, dy, passAimBasisRef.current);
                      inputRef.current.passAimX = aim.x;
                      inputRef.current.passAimZ = aim.z;
                    } else {
                      inputRef.current.passAimX = 0;
                      inputRef.current.passAimZ = 0;
                    }
                    inputRef.current.pendingThroughLob = mode === 'lob';
                    inputRef.current.pendingThroughAccurate = mode === 'accurate';
                    if (throughModeLabelRef.current) {
                      throughModeLabelRef.current.textContent =
                        mode === 'ground' ? 'DATAR' : mode === 'lob' ? 'LAMBUNG' : 'AKURAT';
                    }
                  }
                  throughGestureRef.current = null;
                  inputRef.current.pendingThrough = true;
                }}
                onPointerCancel={(e) => {
                  if (editControlLayout) { endBtnDrag(e); return; }
                  throughGestureRef.current = null;
                  inputRef.current.passAimX = 0;
                  inputRef.current.passAimZ = 0;
                }}
                onLostPointerCapture={(e) => {
                  if (editControlLayout) { endBtnDrag(e); return; }
                  throughGestureRef.current = null;
                }}
                style={getBtnTransform('terobos')}
                className={`absolute top-[52px] left-[36px] w-[60px] h-[60px] rounded-full border-2 border-[#66D9B8]/90 bg-[#102924]/76 text-[#F3EFE8] flex flex-col items-center justify-center shadow-lg active:scale-90 transition-transform ${editControlLayout ? 'ring-2 ring-dashed ring-[#FFE6A0] cursor-move z-40' : 'cursor-pointer'}`}
              >
                <Send className="w-4 h-4 text-[#8FE0B9]" />
                <span className="text-[8.5px] font-bold tracking-wide leading-none mt-0.5">TEROBOS</span>
                <span ref={throughModeLabelRef} className="text-[5.5px] font-bold text-[#8FE0B9]">↑LOB ↓AKURAT</span>
              </button>

              {/* JURUS (top-right arc) */}
              <button
                type="button"
                title="Jurus / Skill (E / L)"
                onPointerDown={(e) => {
                  if (editControlLayout) { beginBtnDrag('jurus', e); return; }
                  tarkamAudio.unlock();
                  safeSetPointerCapture(e);
                  skillGestureRef.current = { x: e.clientX, y: e.clientY };
                }}
                onPointerMove={editControlLayout ? moveBtnDrag : undefined}
                onPointerUp={(e) => {
                  if (editControlLayout) { endBtnDrag(e); return; }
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
                onPointerCancel={(e) => { if (editControlLayout) { endBtnDrag(e); return; } skillGestureRef.current = null; }}
                onLostPointerCapture={(e) => { if (editControlLayout) { endBtnDrag(e); return; } skillGestureRef.current = null; }}
                style={getBtnTransform('jurus')}
                className={`absolute top-1.5 right-3 w-[60px] h-[60px] rounded-full border-2 border-[#F2C14E]/95 bg-[#291F0F]/80 text-[#F3EFE8] flex flex-col items-center justify-center shadow-lg active:scale-90 transition-transform overflow-hidden ${editControlLayout ? 'ring-2 ring-dashed ring-[#FFE6A0] cursor-move z-40' : 'cursor-pointer'}`}
              >
                <div
                  ref={skillCdFillRef}
                  className="absolute inset-0 origin-bottom bg-black/70"
                  style={{ transform: 'scaleY(0)' }}
                />
                <Sparkles className="relative w-4 h-4 text-[#F2C14E]" />
                <span ref={skillLabelRef} className="relative text-[8.5px] font-bold tracking-wide leading-none mt-0.5">JURUS</span>
              </button>

              {/* OPER (bottom-middle arc) — tap = pendek, ↑ = lambung, ↓ = 1-2 cepat, samping/diagonal = arah */}
              <button
                type="button"
                title="Ketuk = oper pendek; ↑ geser atas = lambung; ↓ geser bawah = 1-2; samping/diagonal = arah"
                onPointerDown={(e) => {
                  if (editControlLayout) { beginBtnDrag('oper', e); return; }
                  tarkamAudio.unlock();
                  safeSetPointerCapture(e);
                  passGestureRef.current = { x: e.clientX, y: e.clientY };
                }}
                onPointerMove={(e) => {
                  if (editControlLayout) { moveBtnDrag(e); return; }
                  const start = passGestureRef.current;
                  if (start && passModeLabelRef.current) {
                    const swipe = classifyActionSwipe(e.clientX - start.x, e.clientY - start.y, 24, 1.05);
                    passModeLabelRef.current.textContent =
                      swipe === 'up' ? '↑ LAMBUNG' : swipe === 'down' ? '↓ UMPAN 1-2' : swipe === 'tap' ? 'OPER PENDEK' : 'ARAH →';
                  }
                }}
                onPointerUp={(e) => {
                  if (editControlLayout) { endBtnDrag(e); return; }
                  const start = passGestureRef.current;
                  if (start) {
                    const dx = e.clientX - start.x;
                    const dy = e.clientY - start.y;
                    const swipe = classifyActionSwipe(dx, dy, 24, 1.05);
                    if (swipe === 'up') {
                      inputRef.current.pendingPassLob = true;
                      inputRef.current.pendingOneTwo = false;
                      inputRef.current.pendingLowCross = false;
                      inputRef.current.passAimX = 0;
                      inputRef.current.passAimZ = 0;
                      if (passModeLabelRef.current) passModeLabelRef.current.textContent = 'LAMBUNG!';
                    } else if (swipe === 'down') {
                      inputRef.current.pendingPassLob = false;
                      inputRef.current.pendingOneTwo = true;
                      inputRef.current.pendingLowCross = true;
                      inputRef.current.passAimX = 0;
                      inputRef.current.passAimZ = 0;
                      if (passModeLabelRef.current) passModeLabelRef.current.textContent = 'UMPAN 1-2!';
                    } else if (swipe !== 'tap') {
                      inputRef.current.pendingPassLob = false;
                      inputRef.current.pendingOneTwo = false;
                      inputRef.current.pendingLowCross = false;
                      const aim = screenSwipeToPitchAim(dx, dy, passAimBasisRef.current);
                      inputRef.current.passAimX = aim.x;
                      inputRef.current.passAimZ = aim.z;
                      if (passModeLabelRef.current) passModeLabelRef.current.textContent = 'ARAH UMPAN';
                    } else {
                      inputRef.current.pendingPassLob = false;
                      inputRef.current.pendingOneTwo = false;
                      inputRef.current.pendingLowCross = false;
                      inputRef.current.passAimX = 0;
                      inputRef.current.passAimZ = 0;
                      if (passModeLabelRef.current) passModeLabelRef.current.textContent = '↑LOB ↓1-2';
                    }
                  }
                  passGestureRef.current = null;
                  inputRef.current.pendingPass = true;
                }}
                onPointerCancel={(e) => {
                  if (editControlLayout) { endBtnDrag(e); return; }
                  passGestureRef.current = null;
                  inputRef.current.passAimX = 0;
                  inputRef.current.passAimZ = 0;
                  inputRef.current.pendingPassLob = false;
                  inputRef.current.pendingOneTwo = false;
                  inputRef.current.pendingLowCross = false;
                }}
                onLostPointerCapture={(e) => {
                  if (editControlLayout) { endBtnDrag(e); return; }
                  passGestureRef.current = null;
                }}
                style={getBtnTransform('oper')}
                className={`absolute bottom-2 left-[76px] w-[66px] h-[66px] rounded-full border-2 border-[#55C78E]/95 bg-[#112A1F]/80 text-[#F3EFE8] flex flex-col items-center justify-center shadow-xl active:scale-90 transition-transform ${editControlLayout ? 'ring-2 ring-dashed ring-[#FFE6A0] cursor-move z-40' : 'cursor-pointer'}`}
              >
                <Footprints className="w-5 h-5 text-[#74E3B0]" />
                <span className="text-[10px] font-bold tracking-wide leading-none mt-0.5">OPER</span>
                <span ref={passModeLabelRef} className="text-[5.5px] font-semibold opacity-85 whitespace-nowrap">↑LOB ↓1-2</span>
              </button>

              {/* TEMBAK (primary large bottom-right, hold-to-charge + swipe up chip / down driven / side aim) */}
              <button
                type="button"
                title="Tahan untuk tenaga; geser atas = cungkil, bawah = datar keras, samping/diagonal = arah"
                onPointerDown={(e) => {
                  if (editControlLayout) { beginBtnDrag('tembak', e); return; }
                  startShotCharge(e);
                }}
                onPointerMove={(e) => {
                  if (editControlLayout) { moveBtnDrag(e); return; }
                  const start = shotGestureRef.current;
                  if (start && shotModeLabelRef.current) {
                    const swipe = classifyActionSwipe(e.clientX - start.x, e.clientY - start.y, 24, 1.05);
                    shotModeLabelRef.current.textContent =
                      swipe === 'up' ? '↑ CUNGKIL' : swipe === 'down' ? '↓ DATAR KERAS' : swipe === 'tap' ? '↑ CUNGKIL · ↓ DATAR' : 'ARAH →';
                  }
                }}
                onPointerUp={(e) => {
                  if (editControlLayout) { endBtnDrag(e); return; }
                  releaseShotCharge(e);
                }}
                onPointerCancel={(e) => {
                  if (editControlLayout) { endBtnDrag(e); return; }
                  cancelShotCharge();
                }}
                onLostPointerCapture={(e) => {
                  if (editControlLayout) { endBtnDrag(e); return; }
                  handleShotLostCapture();
                }}
                style={getBtnTransform('tembak')}
                className={`absolute bottom-1 right-0 w-[82px] h-[82px] rounded-full border-[3px] border-[#F06444] bg-[#3A1711]/86 text-white flex flex-col items-center justify-center shadow-2xl active:scale-92 transition-transform overflow-hidden ${editControlLayout ? 'ring-2 ring-dashed ring-[#FFE6A0] cursor-move z-40' : 'cursor-pointer'}`}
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
                <span ref={shotModeLabelRef} className="relative text-[5.5px] font-semibold opacity-80 whitespace-nowrap">↑ CUNGKIL · ↓ DATAR</span>
              </button>
            </div>

            {/* Defense Cluster (permanently mounted, toggled via DOM ref!) */}
            <div ref={defenseClusterRef} style={{ zoom: controlSpacingScale, '--control-button-scale': controlButtonScale / controlSpacingScale } as React.CSSProperties} className="absolute inset-0 pointer-events-none [&>button]:pointer-events-auto [&>button]:[scale:var(--control-button-scale)]">
              {/* GANTI (upper-left arc) */}
              <button
                type="button"
                title="Ganti pemain (Q / Tab)"
                onPointerDown={(e) => {
                  if (editControlLayout) { beginBtnDrag('ganti', e); return; }
                  tarkamAudio.unlock();
                  safeSetPointerCapture(e);
                  switchGestureRef.current = { x: e.clientX, y: e.clientY };
                }}
                onPointerMove={editControlLayout ? moveBtnDrag : undefined}
                onPointerUp={(e) => {
                  if (editControlLayout) { endBtnDrag(e); return; }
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
                onPointerCancel={(e) => { if (editControlLayout) { endBtnDrag(e); return; } switchGestureRef.current = null; }}
                onLostPointerCapture={(e) => { if (editControlLayout) { endBtnDrag(e); return; } switchGestureRef.current = null; }}
                style={getBtnTransform('ganti')}
                className={`absolute top-[52px] left-[36px] w-[60px] h-[60px] rounded-full border-2 border-[#89B7E5]/90 bg-[#12202E]/78 text-[#F3EFE8] flex flex-col items-center justify-center shadow-lg active:scale-90 transition-transform ${editControlLayout ? 'ring-2 ring-dashed ring-[#FFE6A0] cursor-move z-40' : 'cursor-pointer'}`}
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
                  if (editControlLayout) { beginBtnDrag('pres2', e); return; }
                  tarkamAudio.unlock();
                  safeSetPointerCapture(e);
                  inputRef.current.teamPressBtn = true;
                  setTeamPressVisual(true);
                }}
                onPointerMove={editControlLayout ? moveBtnDrag : undefined}
                onPointerUp={(e) => {
                  if (editControlLayout) { endBtnDrag(e); return; }
                  inputRef.current.teamPressBtn = false;
                  setTeamPressVisual(false);
                }}
                onPointerCancel={(e) => {
                  if (editControlLayout) { endBtnDrag(e); return; }
                  inputRef.current.teamPressBtn = false;
                  setTeamPressVisual(false);
                }}
                onLostPointerCapture={(e) => { if (editControlLayout) { endBtnDrag(e); return; } inputRef.current.teamPressBtn = false; setTeamPressVisual(false); }}
                className={`absolute top-1.5 right-3 w-[60px] h-[60px] rounded-full border-2 flex flex-col items-center justify-center shadow-lg active:scale-90 transition-transform ${editControlLayout ? 'ring-2 ring-dashed ring-[#FFE6A0] cursor-move z-40' : 'cursor-pointer'}`}
                style={{
                  borderColor: 'rgba(110,197,160,0.9)',
                  backgroundColor: 'rgba(19,41,32,0.78)',
                  color: '#F3EFE8',
                  ...getBtnTransform('pres2'),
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
                  if (editControlLayout) { beginBtnDrag('tekan', e); return; }
                  tarkamAudio.unlock();
                  safeSetPointerCapture(e);
                  pressGestureRef.current = { x: e.clientX, y: e.clientY };
                  inputRef.current.pressBtn = true;
                  inputRef.current.sprintBtn = true;
                  setSprintVisual(true);
                  setPressVisual(true);
                }}
                onPointerMove={editControlLayout ? moveBtnDrag : undefined}
                onPointerUp={(e) => {
                  if (editControlLayout) { endBtnDrag(e); return; }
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
                onPointerCancel={(e) => {
                  if (editControlLayout) { endBtnDrag(e); return; }
                  pressGestureRef.current = null;
                  inputRef.current.pressBtn = false;
                  inputRef.current.sprintBtn = false;
                  setSprintVisual(false);
                  setPressVisual(false);
                }}
                onLostPointerCapture={(e) => { if (editControlLayout) { endBtnDrag(e); return; } pressGestureRef.current = null; inputRef.current.pressBtn = false; inputRef.current.sprintBtn = false; setSprintVisual(false); setPressVisual(false); }}
                className={`absolute bottom-2 left-[76px] w-[66px] h-[66px] rounded-full border-2 flex flex-col items-center justify-center shadow-xl active:scale-90 transition-transform ${editControlLayout ? 'ring-2 ring-dashed ring-[#FFE6A0] cursor-move z-40' : 'cursor-pointer'}`}
                style={{
                  borderColor: 'rgba(242,193,78,0.95)',
                  backgroundColor: 'rgba(42,32,16,0.80)',
                  color: '#F3EFE8',
                  ...getBtnTransform('tekan'),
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
                  if (editControlLayout) { beginBtnDrag('jurus_def', e); return; }
                  tarkamAudio.unlock();
                  safeSetPointerCapture(e);
                  skillGestureRef.current = { x: e.clientX, y: e.clientY };
                }}
                onPointerMove={editControlLayout ? moveBtnDrag : undefined}
                onPointerUp={(e) => {
                  if (editControlLayout) { endBtnDrag(e); return; }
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
                onPointerCancel={(e) => { if (editControlLayout) { endBtnDrag(e); return; } skillGestureRef.current = null; }}
                onLostPointerCapture={(e) => { if (editControlLayout) { endBtnDrag(e); return; } skillGestureRef.current = null; }}
                style={getBtnTransform('jurus_def')}
                className={`absolute top-[52px] right-[76px] w-[52px] h-[52px] rounded-full border-2 border-[#F2C14E]/95 bg-[#291F0F]/88 text-[#F3EFE8] flex flex-col items-center justify-center shadow-lg active:scale-90 transition-transform overflow-hidden ${editControlLayout ? 'ring-2 ring-dashed ring-[#FFE6A0] cursor-move z-40' : 'cursor-pointer'}`}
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
                  if (editControlLayout) { beginBtnDrag('tekel', e); return; }
                  tarkamAudio.unlock();
                  safeSetPointerCapture(e);
                  inputRef.current.pendingTackle = true;
                }}
                onPointerMove={editControlLayout ? moveBtnDrag : undefined}
                onPointerUp={editControlLayout ? endBtnDrag : undefined}
                onPointerCancel={(e) => { if (editControlLayout) { endBtnDrag(e); return; } inputRef.current.pendingTackle = false; }}
                onLostPointerCapture={editControlLayout ? endBtnDrag : undefined}
                style={getBtnTransform('tekel')}
                className={`absolute bottom-1 right-0 w-[82px] h-[82px] rounded-full border-[3px] border-[#F06444] bg-[#3A1711]/86 text-white flex flex-col items-center justify-center shadow-2xl active:scale-92 transition-transform overflow-hidden ${editControlLayout ? 'ring-2 ring-dashed ring-[#FFE6A0] cursor-move z-40' : 'cursor-pointer'}`}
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
                  <button
                    type="button"
                    onClick={() => {
                      setShowControlSettings(false);
                      setEditControlLayout((v) => !v);
                    }}
                    className={`w-full rounded px-2 py-2 text-[10px] font-bold border ${
                      editControlLayout
                        ? 'border-[#F2C14E] bg-[#4A351A] text-[#FFE6A0]'
                        : 'border-[#6B5840] bg-[#29231D] text-[#F2C14E]'
                    }`}
                  >
                    {editControlLayout ? 'SELESAI ATUR POSISI' : 'ATUR POSISI TIAP TOMBOL (GESER)'}
                  </button>
                  <p className="text-[9px] text-[#A89F94] mt-1">Tarik langsung setiap tombol dengan jari ke posisi bebas (tidak ditukar).</p>
                </div>
                <div>
                  <p className="text-[10px] text-[#A89F94] mb-1">KECEPATAN GAME</p>
                  <div className="grid grid-cols-4 gap-1">
                    {([0.75, 1, 1.25, 1.5] as const).map((spd) => (
                      <button
                        key={spd}
                        type="button"
                        onClick={() => setGameSpeed(spd)}
                        className={`rounded px-1 py-1.5 text-[10px] font-bold ${gameSpeed === spd ? 'bg-[#604323] text-[#FFE6A0]' : 'bg-[#29231D] text-[#CFC8BE]'}`}
                      >
                        {spd}x
                      </button>
                    ))}
                  </div>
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
                  <button type="button" onClick={resetAllButtonPositions} className="mt-1 w-full rounded px-2 py-1.5 text-[10px] bg-[#29231D] text-[#CFC8BE]">Reset semua posisi & ukuran</button>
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
                <p className="text-[9px] text-[#A89F94]">OPER: tap = pendek, ↑ = lambung, ↓ = 1-2, samping/diagonal = arah. TEROBOS: tap = datar, ↑ = lambung, ↓ = akurat, samping/diagonal = arah. TEMBAK: tahan = tenaga, ↑ = cungkil, ↓ = datar keras, samping/diagonal = arah. JURUS: tap/geser pilih skill. GANTI: tap/geser arah pemain. TEKAN: tahan = pressing, geser kiri/kanan = match-up.</p>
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
                    setGameSpeed((s) => (s === 0.75 ? 1 : s === 1 ? 1.25 : s === 1.25 ? 1.5 : 0.75))
                  }
                  className="px-2.5 py-1 text-xs rounded-md border border-[#F2C14E]/60 bg-[#2C2418] text-[#F2C14E] font-bold whitespace-nowrap cursor-pointer"
                >
                  Cepat {gameSpeed}x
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
        </div>
      )}
    </div>
  );
}

extends Node
## Autoload global: daftarkan di Project Settings -> Globals -> Autoload
## dengan nama node: GameConstants

# --- Collision Layer Bit Values (1-indexed di editor Godot) ---
const LAYER_WORLD: int        = 1 << 0  # Layer 1 (value 1)  : Pitch / Tanah
const LAYER_PLAYERS: int      = 1 << 1  # Layer 2 (value 2)  : Player & Kiper
const LAYER_BALL: int         = 1 << 2  # Layer 3 (value 4)  : Ball
const LAYER_GOAL_TRIGGER: int = 1 << 3  # Layer 4 (value 8)  : GoalTeam0 / GoalTeam1
const LAYER_SKILL_AREA: int   = 1 << 4  # Layer 5 (value 16) : SkillRing Area3D
const LAYER_WALL_BOUNDS: int  = 1 << 5  # Layer 6 (value 32) : Pagar Tak Terlihat

# --- Groups ---
const GROUP_BALL: StringName   = &"ball"
const GROUP_PLAYERS: StringName = &"players"
const GROUP_TEAM_0: StringName = &"team_0"
const GROUP_TEAM_1: StringName = &"team_1"
const GROUP_GOAL_0: StringName = &"GoalTeam0" # Gawang kiri milik Tim 0
const GROUP_GOAL_1: StringName = &"GoalTeam1" # Gawang kanan milik Tim 1

# --- Dimensi Lapangan (meter) — sinkron dengan Pitch.tscn ---
const PITCH_HALF_LENGTH: float = 18.0
const PITCH_HALF_WIDTH: float  = 11.0
const GOAL_HALF_WIDTH: float   = 3.2
const GOAL_HEIGHT: float       = 2.4
const BALL_RADIUS: float       = 0.28

# --- Tuning Gameplay Arcade ---
const MAX_BALL_SPEED: float        = 27.0
const DRIBBLE_MAGNET_DIST: float   = 1.45
const DRIBBLE_LOCK_DEFAULT: float  = 0.24
const PASS_BASE_SPEED: float       = 15.5
const SHOT_MIN_SPEED: float        = 15.0
const SHOT_MAX_SPEED: float        = 25.5
const SHOT_MAX_CHARGE_TIME: float  = 0.85
const SKILL_COOLDOWN_SEC: float    = 5.5
const SKILL_RADIUS: float          = 3.2
const SKILL_KNOCKBACK_SPEED: float = 10.5
const SKILL_STUN_SEC: float        = 1.35
const MATCH_END_AT_MAGHRIB: bool   = true # Transisi cahaya sore -> senja Maghrib saat timer habis

# --- Enumerasi Global ---
enum Role { KEEPER, DEFENDER, STRIKER, WINGER }
enum AIState { CHASE_BALL, SUPPORT_SPACE, GK_TRACK, STUNNED }
enum MatchState { KICKOFF, PLAYING, GOAL_CELEBRATION, PAUSED, ENDED }

# --- Data Tim Kampung (ganti ke "RT 03" / "RT 05" atau tambah lewat .tres di Fase F) ---
const TEAMS: Array[Dictionary] = [
	{
		"id": 0,
		"name": "KP. Manggis",
		"short": "MGS",
		"jersey": Color("#C83E2B"),
		"shorts": Color("#2A1D1B"),
		"accent": Color("#F2C14E"),
		"attack_dir": 1.0, # Menyerang ke +X (GoalTeam1)
	},
	{
		"id": 1,
		"name": "KP. Salak",
		"short": "SLK",
		"jersey": Color("#2E7D54"),
		"shorts": Color("#192920"),
		"accent": Color("#F3EFE8"),
		"attack_dir": -1.0, # Menyerang ke -X (GoalTeam0)
	},
]

func get_team_info(team_id: int) -> Dictionary:
	return TEAMS[clampi(team_id, 0, TEAMS.size() - 1)]

func get_goal_center(for_attacking_team: int) -> Vector3:
	var attack_dir: float = get_team_info(for_attacking_team)["attack_dir"]
	return Vector3(attack_dir * (PITCH_HALF_LENGTH + 0.35), 0.7, 0.0)

func get_own_goal_center(team_id: int) -> Vector3:
	var attack_dir: float = get_team_info(team_id)["attack_dir"]
	return Vector3(-attack_dir * (PITCH_HALF_LENGTH - 0.8), 0.0, 0.0)

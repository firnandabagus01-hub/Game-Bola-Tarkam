export interface GdScriptFile {
  id: string;
  filename: string;
  resPath: string;
  zipPath: string;
  role: string;
  nodeType: string;
  summary: string;
  dependencies: string[];
  code: string;
}

export const GODOT_SCRIPTS: GdScriptFile[] = [
  {
    id: 'game_constants',
    filename: 'GameConstants.gd',
    resPath: 'res://scripts/core/GameConstants.gd',
    zipPath: 'scripts/core/GameConstants.gd',
    role: 'Autoload (Project Settings → Autoload)',
    nodeType: 'Node',
    summary: 'Satu sumber kebenaran untuk collision layer bitmask, nama grup, dimensi lapangan, warna & nama tim kampung, serta tuning fisika arcade.',
    dependencies: ['Dipakai oleh semua skrip di scripts/gameplay/'],
    code: `extends Node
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
\t{
\t\t"id": 0,
\t\t"name": "KP. Manggis",
\t\t"short": "MGS",
\t\t"jersey": Color("#C83E2B"),
\t\t"shorts": Color("#2A1D1B"),
\t\t"accent": Color("#F2C14E"),
\t\t"attack_dir": 1.0, # Menyerang ke +X (GoalTeam1)
\t},
\t{
\t\t"id": 1,
\t\t"name": "KP. Salak",
\t\t"short": "SLK",
\t\t"jersey": Color("#2E7D54"),
\t\t"shorts": Color("#192920"),
\t\t"accent": Color("#F3EFE8"),
\t\t"attack_dir": -1.0, # Menyerang ke -X (GoalTeam0)
\t},
]

func get_team_info(team_id: int) -> Dictionary:
\treturn TEAMS[clampi(team_id, 0, TEAMS.size() - 1)]

func get_goal_center(for_attacking_team: int) -> Vector3:
\tvar attack_dir: float = get_team_info(for_attacking_team)["attack_dir"]
\treturn Vector3(attack_dir * (PITCH_HALF_LENGTH + 0.35), 0.7, 0.0)

func get_own_goal_center(team_id: int) -> Vector3:
\tvar attack_dir: float = get_team_info(team_id)["attack_dir"]
\treturn Vector3(-attack_dir * (PITCH_HALF_LENGTH - 0.8), 0.0, 0.0)
`,
  },
  {
    id: 'player_controller',
    filename: 'PlayerController.gd',
    resPath: 'res://scripts/gameplay/PlayerController.gd',
    zipPath: 'scripts/gameplay/PlayerController.gd',
    role: 'Prefab Player.tscn',
    nodeType: 'CharacterBody3D',
    summary: 'Mengatur pergerakan manual (virtual joystick + sprint tarik penuh), charge shoot, pass/switch, skill ring, dribble magnet, knockback/stun, serta state machine AI 4 kondisi (CHASE_BALL, SUPPORT_SPACE, GK_TRACK, STUNNED).',
    dependencies: ['GameConstants', 'BallController', 'SkillRing'],
    code: `class_name PlayerController
extends CharacterBody3D

## Sinyal ke MatchController & TouchHUD
signal skill_requested(caster: PlayerController, world_pos: Vector3, team_id: int)
signal shot_charge_changed(ratio: float)
signal pass_requested(passer: PlayerController)
signal state_changed(player: PlayerController, new_state: int)
signal player_stunned(player: PlayerController, duration: float)

@export_group("Identitas Pemain")
@export var team_id: int = 0
@export var role: GameConstants.Role = GameConstants.Role.STRIKER
@export var player_index: int = 0

@export_group("Tuning Gerak")
@export var walk_speed: float = 6.8
@export var sprint_speed: float = 9.2
@export var dribble_speed_mult: float = 0.88
@export var acceleration: float = 34.0
@export var friction: float = 26.0
@export var turn_speed: float = 13.0
@export var sprint_stick_threshold: float = 0.86

@export_group("Referensi Internal")
@onready var visual_root: Node3D = $VisualRoot
@onready var dribble_anchor: Marker3D = $DribbleAnchor
@onready var active_ring: MeshInstance3D = $ActiveRing
@onready var stun_indicator: Node3D = $StunIndicator
@onready var skill_ring: SkillRing = $SkillRing
@export var animation_driver: Node

# Referensi runtime yang di-inject oleh MatchController
var ball_ref: BallController = null
var match_ref: Node = null
var spawn_position: Vector3 = Vector3.ZERO
var home_anchor: Vector3 = Vector3.ZERO

# Status kontrol & input sentuh
var is_controlled: bool = false
var _touch_move: Vector2 = Vector2.ZERO
var _facing_dir: Vector3 = Vector3.RIGHT
var _is_charging_shot: bool = false
var _charge_time: float = 0.0

# Status AI & efek status
var ai_state: GameConstants.AIState = GameConstants.AIState.SUPPORT_SPACE
var _stun_timer: float = 0.0
var _knockback_velocity: Vector3 = Vector3.ZERO
var _ai_kick_cooldown: float = 0.0
var _gravity: float = float(ProjectSettings.get_setting("physics/3d/default_gravity", 9.8))

func _ready() -> void:
\tcollision_layer = GameConstants.LAYER_PLAYERS
\tcollision_mask = (
\t\tGameConstants.LAYER_WORLD
\t\t| GameConstants.LAYER_PLAYERS
\t\t| GameConstants.LAYER_BALL
\t\t| GameConstants.LAYER_SKILL_AREA
\t\t| GameConstants.LAYER_WALL_BOUNDS
\t)
\tadd_to_group(GameConstants.GROUP_PLAYERS)
\tadd_to_group(GameConstants.GROUP_TEAM_0 if team_id == 0 else GameConstants.GROUP_TEAM_1)

\tvar attack_dir: float = GameConstants.get_team_info(team_id)["attack_dir"]
\t_facing_dir = Vector3(attack_dir, 0.0, 0.0)
\t_update_visual_rotation(1.0)
\tactive_ring.visible = is_controlled
\tstun_indicator.visible = false

\tif skill_ring != null:
\t\tskill_ring.configure(self, team_id)

func _physics_process(delta: float) -> void:
\t_ai_kick_cooldown = maxf(0.0, _ai_kick_cooldown - delta)

\t# Jika sedang dalam stun, kunci input & biarkan knockback melambat
\tif _stun_timer > 0.0:
\t\t_stun_timer -= delta
\t\tstun_indicator.visible = true
\t\tstun_indicator.rotate_y(delta * 6.5)
\t\t_knockback_velocity = _knockback_velocity.move_toward(Vector3.ZERO, 20.0 * delta)
\t\tvelocity.x = _knockback_velocity.x
\t\tvelocity.z = _knockback_velocity.z
\t\t_apply_gravity(delta)
\t\tmove_and_slide()
\t\t_set_ai_state(GameConstants.AIState.STUNNED)
\t\tif _stun_timer <= 0.0:
\t\t\tstun_indicator.visible = false
\t\t\t_set_ai_state(GameConstants.AIState.SUPPORT_SPACE)
\t\treturn

\t# Jika pertandingan sedang jeda/kickoff/gol, tahan pemain
\tif match_ref != null and match_ref.has_method("is_gameplay_active") and not match_ref.is_gameplay_active():
\t\tvelocity.x = move_toward(velocity.x, 0.0, friction * delta)
\t\tvelocity.z = move_toward(velocity.z, 0.0, friction * delta)
\t\t_apply_gravity(delta)
\t\tmove_and_slide()
\t\treturn

\t# Proses charge tombol tembak (khusus pemain aktif)
\tif _is_charging_shot:
\t\t_charge_time = minf(_charge_time + delta, GameConstants.SHOT_MAX_CHARGE_TIME)
\t\tshot_charge_changed.emit(_charge_time / GameConstants.SHOT_MAX_CHARGE_TIME)

\tvar desired_dir := Vector3.ZERO
\tvar want_sprint := false

\tif is_controlled:
\t\tdesired_dir = _compute_player_input()
\t\twant_sprint = _touch_move.length() >= sprint_stick_threshold
\telse:
\t\tvar ai_result := _compute_ai_move(delta)
\t\tdesired_dir = ai_result["dir"]
\t\twant_sprint = ai_result["sprint"]

\t_apply_locomotion(desired_dir, want_sprint, delta)
\tif animation_driver != null and animation_driver.has_method("set_locomotion"):
\t\tanimation_driver.call("set_locomotion", Vector2(velocity.x, velocity.z).length(), want_sprint)
\t_apply_gravity(delta)
\tmove_and_slide()
\t_clamp_inside_pitch()
\t_update_visual_rotation(delta)
\t_try_dribble_magnet()

# --- API Kontrol Sentuh (dipanggil MatchController / TouchHUD) ---

func set_controlled(active: bool) -> void:
\tis_controlled = active
\tactive_ring.visible = active
\tif not active:
\t\t_touch_move = Vector2.ZERO
\t\t_cancel_shot_charge()

func set_touch_input(move_vec: Vector2) -> void:
\t_touch_move = move_vec.limit_length(1.0)

func start_shoot_charge() -> void:
\tif not is_controlled or _stun_timer > 0.0:
\t\treturn
\t_is_charging_shot = true
\t_charge_time = 0.0
\tshot_charge_changed.emit(0.0)

func release_shoot_charge() -> void:
\tif not _is_charging_shot:
\t\treturn
\tvar ratio := clampf(_charge_time / GameConstants.SHOT_MAX_CHARGE_TIME, 0.0, 1.0)
\t_cancel_shot_charge()

\tif ball_ref == null:
\t\treturn

\t# Bisa menendang jika sedang membawa bola atau cukup dekat untuk volley/tackle
\tvar dist := global_position.distance_to(ball_ref.global_position)
\tif ball_ref.get_owner_player() == self or dist <= 1.95:
\t\tvar kick_speed := lerpf(GameConstants.SHOT_MIN_SPEED, GameConstants.SHOT_MAX_SPEED, ratio)
\t\tvar lift := lerpf(2.2, 6.2, ratio)
\t\tvar dir := _facing_dir
\t\tif _touch_move.length() > 0.15:
\t\t\tdir = Vector3(_touch_move.x, 0.0, _touch_move.y).normalized()
\t\tball_ref.kick_towards(dir, kick_speed, lift, self, true)
\t\t_ai_kick_cooldown = 0.35

func trigger_pass_or_switch() -> void:
\tif _stun_timer > 0.0:
\t\treturn
\tif ball_ref != null and ball_ref.get_owner_player() == self:
\t\tpass_requested.emit(self)
\telif match_ref != null and match_ref.has_method("switch_to_best_player"):
\t\tmatch_ref.switch_to_best_player(team_id)

func trigger_skill() -> bool:
\tif _stun_timer > 0.0 or skill_ring == null:
\t\treturn false
\tif not skill_ring.can_cast():
\t\treturn false
\tvar casted := skill_ring.activate(global_position)
\tif casted:
\t\tskill_requested.emit(self, global_position, team_id)
\treturn casted

func apply_stun(duration: float, impulse: Vector3) -> void:
\t_stun_timer = maxf(_stun_timer, duration)
\t_knockback_velocity = Vector3(impulse.x, 0.0, impulse.z)
\t_cancel_shot_charge()
\tstun_indicator.visible = true
\t_set_ai_state(GameConstants.AIState.STUNNED)
\tif ball_ref != null and ball_ref.get_owner_player() == self:
\t\tball_ref.force_detach(0.45)
\t\tball_ref.apply_central_impulse(Vector3(impulse.x * 0.25, 1.8, impulse.z * 0.25))
\tplayer_stunned.emit(self, duration)

func reset_for_kickoff(pos: Vector3, face_dir: Vector3) -> void:
\tglobal_position = pos
\tspawn_position = pos
\thome_anchor = pos
\tvelocity = Vector3.ZERO
\t_knockback_velocity = Vector3.ZERO
\t_stun_timer = 0.0
\t_ai_kick_cooldown = 0.0
\t_touch_move = Vector2.ZERO
\t_facing_dir = Vector3(face_dir.x, 0.0, face_dir.z).normalized()
\tstun_indicator.visible = false
\t_cancel_shot_charge()
\t_set_ai_state(GameConstants.AIState.GK_TRACK if role == GameConstants.Role.KEEPER else GameConstants.AIState.SUPPORT_SPACE)
\t_update_visual_rotation(1.0)

func get_dribble_world_position() -> Vector3:
\treturn dribble_anchor.global_position

func get_facing_direction() -> Vector3:
\treturn _facing_dir

func get_ai_state_name() -> String:
\tmatch ai_state:
\t\tGameConstants.AIState.CHASE_BALL: return "CHASE_BALL"
\t\tGameConstants.AIState.SUPPORT_SPACE: return "SUPPORT_SPACE"
\t\tGameConstants.AIState.GK_TRACK: return "GK_TRACK"
\t\tGameConstants.AIState.STUNNED: return "STUNNED"
\treturn "UNKNOWN"

# --- Logika Internal Input & AI State Machine ---

func _compute_player_input() -> Vector3:
\tif _touch_move.length() < 0.08:
\t\treturn Vector3.ZERO
\treturn Vector3(_touch_move.x, 0.0, _touch_move.y).normalized()

func _compute_ai_move(_delta: float) -> Dictionary:
\tif ball_ref == null:
\t\treturn {"dir": Vector3.ZERO, "sprint": false}

\tvar ball_pos := ball_ref.global_position
\tvar owner_p := ball_ref.get_owner_player()
\tvar attack_dir: float = GameConstants.get_team_info(team_id)["attack_dir"]

\t# 1) Kiper selalu memakai state GK_TRACK
\tif role == GameConstants.Role.KEEPER:
\t\t_set_ai_state(GameConstants.AIState.GK_TRACK)
\t\tvar own_goal := GameConstants.get_own_goal_center(team_id)
\t\tvar target_z := clampf(ball_pos.z, -GameConstants.GOAL_HALF_WIDTH + 0.55, GameConstants.GOAL_HALF_WIDTH - 0.55)
\t\tvar gk_target := Vector3(own_goal.x + attack_dir * 0.9, 0.0, target_z)

\t\t# Jika bola sangat dekat kiper, ambil & tendang jauh
\t\tif owner_p == self and _ai_kick_cooldown <= 0.0:
\t\t\tball_ref.kick_towards(Vector3(attack_dir, 0.0, randf_range(-0.35, 0.35)), 19.0, 3.8, self, false)
\t\t\t_ai_kick_cooldown = 0.6
\t\telif global_position.distance_to(ball_pos) < 3.6 and ball_pos.x * attack_dir < -GameConstants.PITCH_HALF_LENGTH + 6.5:
\t\t\tgk_target = Vector3(ball_pos.x, 0.0, ball_pos.z)

\t\treturn _steer_to(gk_target, true)

\t# 2) Jika AI sedang membawa bola: lari ke gawang lawan atau menembak
\tif owner_p == self:
\t\t_set_ai_state(GameConstants.AIState.CHASE_BALL)
\t\tvar enemy_goal := GameConstants.get_goal_center(team_id)
\t\tvar dist_to_goal := global_position.distance_to(Vector3(enemy_goal.x, 0.0, enemy_goal.z))
\t\tif dist_to_goal < 11.5 and _ai_kick_cooldown <= 0.0:
\t\t\tvar shot_dir := (enemy_goal - global_position)
\t\t\tshot_dir.y = 0.0
\t\t\tball_ref.kick_towards(shot_dir.normalized(), 21.0, 3.4, self, true)
\t\t\t_ai_kick_cooldown = 1.1
\t\telif dist_to_goal > 12.0 and randf() < 0.008 and _ai_kick_cooldown <= 0.0:
\t\t\tpass_requested.emit(self)
\t\t\t_ai_kick_cooldown = 1.0
\t\treturn _steer_to(Vector3(enemy_goal.x, 0.0, enemy_goal.z * 0.25), true)

\t# 3) Tentukan apakah bot ini adalah pengejar bola terdekat di timnya
\tvar is_closest_chaser := _is_closest_teammate_to_ball(ball_pos)
\tif is_closest_chaser and (owner_p == null or owner_p.team_id != team_id):
\t\t_set_ai_state(GameConstants.AIState.CHASE_BALL)
\t\t# Sesekali aktifkan SkillRing bila sangat dekat lawan yang pegang bola
\t\tif owner_p != null and owner_p.team_id != team_id and global_position.distance_to(owner_p.global_position) < 2.6:
\t\t\ttrigger_skill()
\t\treturn _steer_to(Vector3(ball_pos.x, 0.0, ball_pos.z), true)

\t# 4) SUPPORT_SPACE: buka ruang serangan/bertahan sesuai posisi bola
\t_set_ai_state(GameConstants.AIState.SUPPORT_SPACE)
\tvar advance_bias := 3.5 if (owner_p != null and owner_p.team_id == team_id) else -2.0
\tvar support_x := clampf(home_anchor.x + attack_dir * advance_bias + ball_pos.x * 0.28, -GameConstants.PITCH_HALF_LENGTH + 2.5, GameConstants.PITCH_HALF_LENGTH - 2.5)
\tvar support_z := clampf(home_anchor.z + (ball_pos.z - home_anchor.z) * 0.3, -GameConstants.PITCH_HALF_WIDTH + 1.8, GameConstants.PITCH_HALF_WIDTH - 1.8)
\treturn _steer_to(Vector3(support_x, 0.0, support_z), false)

func _is_closest_teammate_to_ball(ball_pos: Vector3) -> bool:
\tvar my_dist := global_position.distance_to(ball_pos)
\tvar group_name := GameConstants.GROUP_TEAM_0 if team_id == 0 else GameConstants.GROUP_TEAM_1
\tfor node in get_tree().get_nodes_in_group(group_name):
\t\tif node == self or not (node is PlayerController):
\t\t\tcontinue
\t\tvar mate := node as PlayerController
\t\tif mate.role == GameConstants.Role.KEEPER or mate.ai_state == GameConstants.AIState.STUNNED:
\t\t\tcontinue
\t\tif mate.is_controlled:
\t\t\tcontinue
\t\tif mate.global_position.distance_to(ball_pos) < my_dist - 0.35:
\t\t\treturn false
\treturn true

func _steer_to(target: Vector3, allow_sprint: bool) -> Dictionary:
\tvar to_target := target - global_position
\tto_target.y = 0.0
\tvar dist := to_target.length()
\tif dist < 0.45:
\t\treturn {"dir": Vector3.ZERO, "sprint": false}
\treturn {"dir": to_target / dist, "sprint": allow_sprint and dist > 2.2}

func _apply_locomotion(desired_dir: Vector3, want_sprint: bool, delta: float) -> void:
\tvar has_ball := ball_ref != null and ball_ref.get_owner_player() == self
\tvar target_speed := sprint_speed if want_sprint else walk_speed
\tif has_ball:
\t\ttarget_speed *= dribble_speed_mult
\tif _is_charging_shot:
\t\ttarget_speed *= 0.65

\tvar target_vel := desired_dir * target_speed
\tvar rate := acceleration if desired_dir.length_squared() > 0.01 else friction
\tvelocity.x = move_toward(velocity.x, target_vel.x, rate * delta)
\tvelocity.z = move_toward(velocity.z, target_vel.z, rate * delta)

\tif desired_dir.length_squared() > 0.01:
\t\t_facing_dir = _facing_dir.slerp(desired_dir, clampf(turn_speed * delta, 0.0, 1.0)).normalized()

func _try_dribble_magnet() -> void:
\tif ball_ref == null or _ai_kick_cooldown > 0.0 or _stun_timer > 0.0:
\t\treturn
\tif ball_ref.is_locked_for(self):
\t\treturn
\tif ball_ref.global_position.y > 1.35:
\t\treturn

\tvar owner_p := ball_ref.get_owner_player()
\tif owner_p == self:
\t\treturn

\tvar flat_dist := Vector2(
\t\tglobal_position.x - ball_ref.global_position.x,
\t\tglobal_position.z - ball_ref.global_position.z
\t).length()
\tif flat_dist <= GameConstants.DRIBBLE_MAGNET_DIST:
\t\t# Rebutan bola jika lawan sedang menggiring sangat dekat
\t\tif owner_p == null or owner_p.team_id != team_id:
\t\t\tball_ref.try_attach(self)

func _apply_gravity(delta: float) -> void:
\tif not is_on_floor():
\t\tvelocity.y -= _gravity * delta
\telse:
\t\tvelocity.y = 0.0

func _clamp_inside_pitch() -> void:
\tglobal_position.x = clampf(global_position.x, -GameConstants.PITCH_HALF_LENGTH + 0.55, GameConstants.PITCH_HALF_LENGTH - 0.55)
\tglobal_position.z = clampf(global_position.z, -GameConstants.PITCH_HALF_WIDTH + 0.55, GameConstants.PITCH_HALF_WIDTH - 0.55)

func _update_visual_rotation(delta: float) -> void:
\tif _facing_dir.length_squared() < 0.001:
\t\treturn
\tvar target_yaw := atan2(-_facing_dir.x, -_facing_dir.z)
\tvisual_root.rotation.y = lerp_angle(visual_root.rotation.y, target_yaw, clampf(turn_speed * delta, 0.0, 1.0))

func _cancel_shot_charge() -> void:
\tif _is_charging_shot:
\t\t_is_charging_shot = false
\t\t_charge_time = 0.0
\t\tshot_charge_changed.emit(0.0)

func _set_ai_state(new_state: GameConstants.AIState) -> void:
\tif ai_state != new_state:
\t\tai_state = new_state
\t\tstate_changed.emit(self, new_state)
`,
  },
  {
    id: 'ball_controller',
    filename: 'BallController.gd',
    resPath: 'res://scripts/gameplay/BallController.gd',
    zipPath: 'scripts/gameplay/BallController.gd',
    role: 'Prefab Ball.tscn',
    nodeType: 'RigidBody3D',
    summary: 'Mengelola kepemilikan bola (attach/release), lock timer anti-rebut-instan, assist arah tendangan/umpan, hard velocity clamp, pantulan stabil, serta deteksi gol GoalTeam0/GoalTeam1 tanpa gol ganda.',
    dependencies: ['GameConstants', 'PlayerController'],
    code: `class_name BallController
extends RigidBody3D

signal owner_changed(new_owner: PlayerController, previous_owner: PlayerController)
signal goal_scored(scoring_team: int, goal_group: StringName)
signal ball_kicked(kicker: PlayerController, power_ratio: float)
signal ball_bounced(impact_speed: float)

@export_group("Tuning Fisika & Magnet")
@export var dribble_follow_speed: float = 18.0
@export var aim_assist_cone_deg: float = 28.0
@export var aim_assist_blend: float = 0.42
@export var pass_assist_cone_deg: float = 55.0
@export var ground_friction_damp: float = 1.15
@export var bounce_sfx_threshold: float = 2.8

var _owner_player: PlayerController = null
var _last_owner: PlayerController = null
var _lock_timer: float = 0.0
var _goal_guard_active: bool = false
var _last_speed_len: float = 0.0

func _ready() -> void:
\tcollision_layer = GameConstants.LAYER_BALL
\tcollision_mask = (
\t\tGameConstants.LAYER_WORLD
\t\t| GameConstants.LAYER_PLAYERS
\t\t| GameConstants.LAYER_GOAL_TRIGGER
\t\t| GameConstants.LAYER_WALL_BOUNDS
\t)
\tadd_to_group(GameConstants.GROUP_BALL)
\tcontinuous_cd = true
\tcontact_monitor = true
\tmax_contacts_reported = 4
\tlinear_damp = ground_friction_damp
\tbody_entered.connect(_on_body_entered)

func bind_goal_areas(goal_team_0: Area3D, goal_team_1: Area3D) -> void:
\tif goal_team_0 != null and not goal_team_0.body_entered.is_connected(_on_goal_team_0_entered):
\t\tgoal_team_0.body_entered.connect(_on_goal_team_0_entered)
\tif goal_team_1 != null and not goal_team_1.body_entered.is_connected(_on_goal_team_1_entered):
\t\tgoal_team_1.body_entered.connect(_on_goal_team_1_entered)

func _physics_process(delta: float) -> void:
\tif _lock_timer > 0.0:
\t\t_lock_timer = maxf(0.0, _lock_timer - delta)

\t# Jika sedang digiring, kunci bola halus di depan kaki pemilik (dribble magnet)
\tif _owner_player != null:
\t\tif not is_instance_valid(_owner_player):
\t\t\tforce_detach(0.1)
\t\telse:
\t\t\tvar anchor := _owner_player.get_dribble_world_position()
\t\t\tanchor.y = maxf(GameConstants.BALL_RADIUS, anchor.y)
\t\t\tglobal_position = global_position.lerp(anchor, clampf(dribble_follow_speed * delta, 0.0, 1.0))
\t\t\tlinear_velocity = _owner_player.velocity
\t\t\treturn

\t# Hard clamp kecepatan agar bola tidak pernah menembus collider di HP FPS rendah
\tvar speed := linear_velocity.length()
\tif speed > GameConstants.MAX_BALL_SPEED:
\t\tlinear_velocity = linear_velocity.normalized() * GameConstants.MAX_BALL_SPEED
\t_last_speed_len = speed

\t# Anti-stuck safeguard jika bola keluar sangat jauh atau tenggelam
\tif global_position.y < -1.0 or absf(global_position.x) > GameConstants.PITCH_HALF_LENGTH + 4.0 or absf(global_position.z) > GameConstants.PITCH_HALF_WIDTH + 4.0:
\t\tif not _goal_guard_active:
\t\t\treset_ball(Vector3(0.0, GameConstants.BALL_RADIUS + 0.35, 0.0))

# --- API Kepemilikan & Tendangan ---

func get_owner_player() -> PlayerController:
\treturn _owner_player

func is_locked_for(player: PlayerController) -> bool:
\treturn _lock_timer > 0.0 and player == _last_owner

func try_attach(player: PlayerController) -> bool:
\tif player == null or _goal_guard_active:
\t\treturn false
\tif is_locked_for(player):
\t\treturn false
\tif _owner_player == player:
\t\treturn true

\tvar prev := _owner_player
\t_owner_player = player
\t_last_owner = player
\t_lock_timer = 0.22 if prev != null else 0.08
\tfreeze = false
\tgravity_scale = 0.0
\towner_changed.emit(_owner_player, prev)
\treturn true

func force_detach(lock_duration: float = GameConstants.DRIBBLE_LOCK_DEFAULT) -> void:
\tvar prev := _owner_player
\t_owner_player = null
\tif prev != null:
\t\t_last_owner = prev
\t\t_lock_timer = maxf(_lock_timer, lock_duration)
\tgravity_scale = 1.0
\tif prev != null:
\t\towner_changed.emit(null, prev)

func kick_towards(
\tdirection: Vector3,
\tspeed: float,
\tlift: float,
\tkicker: PlayerController,
\tenable_aim_assist: bool = true
) -> void:
\tvar flat_dir := Vector3(direction.x, 0.0, direction.z)
\tif flat_dir.length_squared() < 0.001:
\t\tflat_dir = Vector3(GameConstants.get_team_info(kicker.team_id)["attack_dir"], 0.0, 0.0)
\tflat_dir = flat_dir.normalized()

\tif enable_aim_assist and kicker != null:
\t\tflat_dir = _apply_goal_aim_assist(flat_dir, kicker.team_id)

\tvar clamped_speed := clampf(speed, 4.0, GameConstants.MAX_BALL_SPEED)
\tforce_detach(GameConstants.DRIBBLE_LOCK_DEFAULT + 0.08)

\t# Posisikan sedikit di depan penendang agar tidak langsung kena capsule sendiri
\tglobal_position = Vector3(global_position.x, maxf(GameConstants.BALL_RADIUS + 0.04, global_position.y), global_position.z)
\tlinear_velocity = Vector3(flat_dir.x * clamped_speed, lift, flat_dir.z * clamped_speed)
\tangular_velocity = Vector3(flat_dir.z, 0.0, -flat_dir.x) * (clamped_speed * 1.4)

\tvar power_ratio := inverse_lerp(GameConstants.SHOT_MIN_SPEED, GameConstants.SHOT_MAX_SPEED, clamped_speed)
\tball_kicked.emit(kicker, clampf(power_ratio, 0.0, 1.0))

func pass_to_teammate(
\tpasser: PlayerController,
\tteammates: Array[PlayerController],
\taim_hint: Vector2
) -> PlayerController:
\tvar base_dir := passer.get_facing_direction()
\tif aim_hint.length() > 0.18:
\t\tbase_dir = Vector3(aim_hint.x, 0.0, aim_hint.y).normalized()

\tvar best_target: PlayerController = null
\tvar best_score := -INF
\tvar min_cos := cos(deg_to_rad(pass_assist_cone_deg))

\tfor mate in teammates:
\t\tif mate == passer or mate.ai_state == GameConstants.AIState.STUNNED:
\t\t\tcontinue
\t\tvar to_mate := mate.global_position - passer.global_position
\t\tto_mate.y = 0.0
\t\tvar dist := to_mate.length()
\t\tif dist < 1.8 or dist > 22.0:
\t\t\tcontinue
\t\tvar dir_norm := to_mate / dist
\t\tvar align := base_dir.dot(dir_norm)
\t\tif align < min_cos:
\t\t\tcontinue
\t\tvar score := align * 2.2 - (dist / 26.0)
\t\tif score > best_score:
\t\t\tbest_score = score
\t\t\tbest_target = mate

\tif best_target != null:
\t\tvar lead_pos := best_target.global_position + best_target.velocity * 0.22
\t\tvar pass_dir := (lead_pos - global_position)
\t\tpass_dir.y = 0.0
\t\tvar dist := pass_dir.length()
\t\tvar pass_speed := clampf(GameConstants.PASS_BASE_SPEED + dist * 0.28, 12.0, 21.0)
\t\tkick_towards(pass_dir.normalized(), pass_speed, 0.85, passer, false)
\t\treturn best_target

\t# Fallback umpan lurus ke arah hadap jika tidak ada rekan dalam kerucut
\tkick_towards(base_dir, GameConstants.PASS_BASE_SPEED, 0.75, passer, false)
\treturn null

func reset_ball(pos: Vector3) -> void:
\tvar prev := _owner_player
\t_owner_player = null
\t_last_owner = null
\t_lock_timer = 0.0
\t_goal_guard_active = false
\tgravity_scale = 1.0
\tlinear_velocity = Vector3.ZERO
\tangular_velocity = Vector3.ZERO
\tglobal_position = pos
\tif prev != null:
\t\towner_changed.emit(null, prev)

# --- Helper Internal Aim Assist & Deteksi Gol ---

func _apply_goal_aim_assist(raw_dir: Vector3, attacking_team: int) -> Vector3:
\tvar goal_center := GameConstants.get_goal_center(attacking_team)
\tvar to_goal := Vector3(goal_center.x - global_position.x, 0.0, goal_center.z - global_position.z)
\tif to_goal.length_squared() < 1.0:
\t\treturn raw_dir
\tto_goal = to_goal.normalized()
\tvar min_cos := cos(deg_to_rad(aim_assist_cone_deg))
\tif raw_dir.dot(to_goal) >= min_cos:
\t\treturn raw_dir.slerp(to_goal, aim_assist_blend).normalized()
\treturn raw_dir

func _on_body_entered(_body: Node) -> void:
\tif _last_speed_len >= bounce_sfx_threshold:
\t\tball_bounced.emit(_last_speed_len)

func _on_goal_team_0_entered(body: Node3D) -> void:
\tif body == self or body.is_in_group(GameConstants.GROUP_BALL):
\t\t_register_goal(1, GameConstants.GROUP_GOAL_0) # Bola masuk gawang Tim 0 -> skor Tim 1

func _on_goal_team_1_entered(body: Node3D) -> void:
\tif body == self or body.is_in_group(GameConstants.GROUP_BALL):
\t\t_register_goal(0, GameConstants.GROUP_GOAL_1) # Bola masuk gawang Tim 1 -> skor Tim 0

func _register_goal(scoring_team: int, goal_group: StringName) -> void:
\t# Anti-gol-ganda guard selama bola masih memantul di dalam jaring
\tif _goal_guard_active:
\t\treturn
\t_goal_guard_active = true
\tforce_detach(1.0)
\tgoal_scored.emit(scoring_team, goal_group)
`,
  },
  {
    id: 'match_controller',
    filename: 'MatchController.gd',
    resPath: 'res://scripts/gameplay/MatchController.gd',
    zipPath: 'scripts/gameplay/MatchController.gd',
    role: 'Node pengatur di Main.tscn',
    nodeType: 'Node',
    summary: 'Mengatur spawn 3v3 atau 5v5, skor, timer 60–120 detik, reset kickoff, switch pemain aktif pintar, jeda/rematch, serta meneruskan seluruh event TouchHUD.',
    dependencies: ['GameConstants', 'PlayerController', 'BallController', 'CameraFollow', 'MatchContracts'],
    code: `class_name MatchController
extends Node

## Sinyal menuju TouchHUD (Fase C) dan sistem Audio (Fase D)
signal score_updated(team_0_score: int, team_1_score: int)
signal timer_updated(seconds_left: float)
signal match_state_changed(new_state: int)
signal active_player_changed(player: PlayerController)
signal goal_banner_triggered(scoring_team: int, team_name: String)
signal skill_cooldown_changed(remaining: float, total: float)
signal shoot_charge_updated(ratio: float)
signal maghrib_progress_changed(progress: float) # 0.0 (sore) -> 1.0 (senja Maghrib)
signal match_ended(winner_team: int) # -1 = Seri

@export_group("Konfigurasi Match")
@export_enum("3v3", "5v5") var match_format: String = "3v3"
@export_range(60.0, 120.0, 10.0) var match_duration_sec: float = 90.0
@export var kickoff_delay_sec: float = 1.6
@export var goal_celebration_sec: float = 2.1
@export var player_team_id: int = 0

@export_group("Referensi Scene")
@export var player_scene: PackedScene
@export var players_container: Node3D
@export var ball_ref: BallController
@export var goal_team_0: Area3D
@export var goal_team_1: Area3D
@export var camera_follow: CameraFollow
@export var touch_hud: Node
@export var audio_pool: Node

var _score: PackedInt32Array = PackedInt32Array([0, 0])
var _time_left: float = 90.0
var _state: GameConstants.MatchState = GameConstants.MatchState.KICKOFF
var _state_timer: float = 0.0
var _players_by_team: Array[Array] = [[], []]
var _active_player: PlayerController = null
var _last_touch_input: Vector2 = Vector2.ZERO

func _ready() -> void:
\t# Resolve exported scene references defensively for packed-scene instances.
\tif players_container == null:
\t\tplayers_container = get_node_or_null("../Players") as Node3D
\tif ball_ref == null:
\t\tball_ref = get_node_or_null("../Ball") as BallController
\tif goal_team_0 == null:
\t\tgoal_team_0 = get_node_or_null("../Pitch/GoalTeam0") as Area3D
\tif goal_team_1 == null:
\t\tgoal_team_1 = get_node_or_null("../Pitch/GoalTeam1") as Area3D
\tif camera_follow == null:
\t\tcamera_follow = get_node_or_null("../CameraFollow") as CameraFollow
\tif touch_hud == null:
\t\ttouch_hud = get_node_or_null("../TouchHUD")
\tif audio_pool == null:
\t\taudio_pool = get_node_or_null("../AudioPool")

\tassert(player_scene != null, "Assign player_scene (Player.tscn) pada MatchController.")
\tassert(players_container != null, "Node Players tidak ditemukan pada Main.tscn.")
\tassert(ball_ref != null, "Assign ball_ref (Ball.tscn) pada MatchController.")
\tassert(goal_team_0 != null and goal_team_1 != null, "GoalTeam0/GoalTeam1 tidak ditemukan pada Pitch.tscn.")
\tball_ref.bind_goal_areas(goal_team_0, goal_team_1)
\tball_ref.goal_scored.connect(_on_ball_goal_scored)
\tball_ref.owner_changed.connect(_on_ball_owner_changed)
\tif camera_follow != null:
\t\tball_ref.ball_kicked.connect(camera_follow.on_ball_kicked)
\tball_ref.ball_kicked.connect(_on_ball_kicked)
\tball_ref.ball_bounced.connect(_on_ball_bounced)
\tif touch_hud != null:
\t\tMatchContracts.bind_touch_hud(touch_hud, self)

\t_spawn_teams()
\tstart_new_match()

func _process(delta: float) -> void:
\tmatch _state:
\t\tGameConstants.MatchState.KICKOFF:
\t\t\t_state_timer -= delta
\t\t\tif _state_timer <= 0.0:
\t\t\t\t_set_state(GameConstants.MatchState.PLAYING)

\t\tGameConstants.MatchState.PLAYING:
\t\t\t_time_left = maxf(0.0, _time_left - delta)
\t\t\ttimer_updated.emit(_time_left)
\t\t\tif GameConstants.MATCH_END_AT_MAGHRIB:
\t\t\t\tmaghrib_progress_changed.emit(1.0 - clampf(_time_left / maxf(1.0, match_duration_sec), 0.0, 1.0))
\t\t\tif _time_left <= 0.0:
\t\t\t\t_finish_match()

\t\tGameConstants.MatchState.GOAL_CELEBRATION:
\t\t\t_state_timer -= delta
\t\t\tif _state_timer <= 0.0:
\t\t\t\t_reset_kickoff_positions()
\t\t\t\t_set_state(GameConstants.MatchState.KICKOFF)
\t\t\t\t_state_timer = kickoff_delay_sec

func is_gameplay_active() -> bool:
\treturn _state == GameConstants.MatchState.PLAYING

# --- Lifecycle Match ---

func start_new_match() -> void:
\t_score[0] = 0
\t_score[1] = 0
\t_time_left = match_duration_sec
\tscore_updated.emit(0, 0)
\ttimer_updated.emit(_time_left)
\t_reset_kickoff_positions()
\tif audio_pool != null and audio_pool.has_method("play_whistle"):
\t\taudio_pool.call("play_whistle", ball_ref.global_position)
\t_set_state(GameConstants.MatchState.KICKOFF)
\t_state_timer = kickoff_delay_sec

func set_paused(paused: bool) -> void:
\tif _state == GameConstants.MatchState.ENDED:
\t\treturn
\tget_tree().paused = paused
\tif paused:
\t\tmatch_state_changed.emit(GameConstants.MatchState.PAUSED)
\telse:
\t\tmatch_state_changed.emit(_state)

func rematch() -> void:
\tget_tree().paused = false
\tstart_new_match()

# --- API Input dari TouchHUD (Fase C) ---

func on_joystick_changed(move_vec: Vector2) -> void:
\t_last_touch_input = move_vec.limit_length(1.0)
\tif _active_player != null:
\t\t_active_player.set_touch_input(_last_touch_input)

func on_pass_switch_pressed() -> void:
\tif _active_player == null:
\t\treturn
\t_active_player.trigger_pass_or_switch()

func on_shoot_pressed() -> void:
\tif _active_player != null:
\t\t_active_player.start_shoot_charge()

func on_shoot_released() -> void:
\tif _active_player != null:
\t\t_active_player.release_shoot_charge()

func on_skill_pressed() -> void:
\tif _active_player != null:
\t\t_active_player.trigger_skill()

# --- Smart Player Switching ---

func switch_to_best_player(team_id: int) -> void:
\tvar squad: Array = _players_by_team[team_id]
\tif squad.is_empty():
\t\treturn

\tvar best: PlayerController = null
\tvar best_score := -INF
\tvar ball_pos := ball_ref.global_position

\tfor p_node in squad:
\t\tvar p := p_node as PlayerController
\t\tif p == _active_player or p.ai_state == GameConstants.AIState.STUNNED:
\t\t\tcontinue
\t\tvar dist := p.global_position.distance_to(ball_pos)
\t\tvar role_bonus := -6.0 if p.role == GameConstants.Role.KEEPER else 0.0
\t\tvar candidate_score := -dist + role_bonus
\t\tif candidate_score > best_score:
\t\t\tbest_score = candidate_score
\t\t\tbest = p

\tif best != null:
\t\t_assign_active_player(best)

# --- Spawn Formasi 3v3 & 5v5 ---

func _spawn_teams() -> void:
\tfor child in players_container.get_children():
\t\tchild.queue_free()
\t_players_by_team = [[], []]

\tvar formations := _get_formation_offsets()
\tfor t_id in [0, 1]:
\t\tvar attack_dir: float = GameConstants.get_team_info(t_id)["attack_dir"]
\t\tfor i in formations.size():
\t\t\tvar entry: Dictionary = formations[i]
\t\t\tvar p := player_scene.instantiate() as PlayerController
\t\t\tp.team_id = t_id
\t\t\tp.role = entry["role"]
\t\t\tp.player_index = i
\t\t\tp.ball_ref = ball_ref
\t\t\tp.match_ref = self
\t\t\tp.name = "Team%d_P%d" % [t_id, i]
\t\t\tplayers_container.add_child(p)

\t\t\tp.pass_requested.connect(_on_player_pass_requested)
\t\t\tp.shot_charge_changed.connect(_on_player_shot_charge_changed.bind(p))
\t\t\tif p.skill_ring != null:
\t\t\t\tp.skill_ring.cooldown_updated.connect(_on_skill_cooldown_updated.bind(p))
\t\t\t\tif camera_follow != null:
\t\t\t\t\tp.skill_ring.skill_activated.connect(camera_follow.on_skill_activated)
\t\t\t\tp.skill_ring.skill_activated.connect(_on_skill_activated)

\t\t\tvar raw_pos: Vector3 = entry["pos"]
\t\t\tvar world_pos := Vector3(raw_pos.x * attack_dir, 0.0, raw_pos.z)
\t\t\tp.reset_for_kickoff(world_pos, Vector3(attack_dir, 0.0, 0.0))
\t\t\t_players_by_team[t_id].append(p)

\t# Pemain aktif awal: striker Tim 0
\tvar initial_squad: Array = _players_by_team[player_team_id]
\tvar initial_player := initial_squad[mini(2, initial_squad.size() - 1)] as PlayerController
\t_assign_active_player(initial_player)

func _get_formation_offsets() -> Array[Dictionary]:
\tif match_format == "5v5":
\t\treturn [
\t\t\t{"role": GameConstants.Role.KEEPER,   "pos": Vector3(-16.2, 0.0,  0.0)},
\t\t\t{"role": GameConstants.Role.DEFENDER, "pos": Vector3(-10.5, 0.0, -3.5)},
\t\t\t{"role": GameConstants.Role.DEFENDER, "pos": Vector3(-10.5, 0.0,  3.5)},
\t\t\t{"role": GameConstants.Role.WINGER,   "pos": Vector3( -5.0, 0.0, -5.8)},
\t\t\t{"role": GameConstants.Role.STRIKER,  "pos": Vector3( -2.8, 0.0,  0.0)},
\t\t]
\treturn [
\t\t{"role": GameConstants.Role.KEEPER,   "pos": Vector3(-16.2, 0.0,  0.0)},
\t\t{"role": GameConstants.Role.DEFENDER, "pos": Vector3( -8.5, 0.0,  2.2)},
\t\t{"role": GameConstants.Role.STRIKER,  "pos": Vector3( -3.0, 0.0, -0.8)},
\t]

func _reset_kickoff_positions() -> void:
\tvar formations := _get_formation_offsets()
\tfor t_id in [0, 1]:
\t\tvar attack_dir: float = GameConstants.get_team_info(t_id)["attack_dir"]
\t\tfor i in _players_by_team[t_id].size():
\t\t\tvar p := _players_by_team[t_id][i] as PlayerController
\t\t\tvar raw_pos: Vector3 = formations[i]["pos"]
\t\t\tp.reset_for_kickoff(Vector3(raw_pos.x * attack_dir, 0.0, raw_pos.z), Vector3(attack_dir, 0.0, 0.0))
\t\t\tif p.skill_ring != null:
\t\t\t\tp.skill_ring.reset_cooldown()

\tball_ref.reset_ball(Vector3(0.0, GameConstants.BALL_RADIUS + 0.35, 0.0))
\tvar squad: Array = _players_by_team[player_team_id]
\t_assign_active_player(squad[squad.size() - 1] as PlayerController)

func _assign_active_player(player: PlayerController) -> void:
\tif _active_player != null:
\t\t_active_player.set_controlled(false)
\t_active_player = player
\t_active_player.set_controlled(true)
\t_active_player.set_touch_input(_last_touch_input)
\tactive_player_changed.emit(_active_player)
\tif camera_follow != null:
\t\tcamera_follow.set_targets(_active_player, ball_ref)

# --- Signal Handlers ---

func _on_ball_goal_scored(scoring_team: int, _goal_group: StringName) -> void:
\tif _state != GameConstants.MatchState.PLAYING:
\t\treturn
\t_score[scoring_team] += 1
\tscore_updated.emit(_score[0], _score[1])
\tvar team_name: String = GameConstants.get_team_info(scoring_team)["name"]
\tgoal_banner_triggered.emit(scoring_team, team_name)
\tif audio_pool != null and audio_pool.has_method("play_goal"):
\t\taudio_pool.call("play_goal", ball_ref.global_position)
\tif camera_follow != null:
\t\tcamera_follow.add_trauma(0.75)
\t_set_state(GameConstants.MatchState.GOAL_CELEBRATION)
\t_state_timer = goal_celebration_sec

func _on_ball_kicked(kicker: PlayerController, power_ratio: float) -> void:
\tif kicker.animation_driver != null and kicker.animation_driver.has_method("play_kick"):
\t\tkicker.animation_driver.call("play_kick")
\tif audio_pool != null and audio_pool.has_method("play_kick"):
\t\taudio_pool.call("play_kick", kicker.global_position, power_ratio)

func _on_ball_bounced(impact_speed: float) -> void:
\tif audio_pool != null and audio_pool.has_method("play_bounce"):
\t\taudio_pool.call("play_bounce", ball_ref.global_position, impact_speed)

func _on_skill_activated(caster: PlayerController, _radius: float) -> void:
\tif caster.animation_driver != null and caster.animation_driver.has_method("play_skill"):
\t\tcaster.animation_driver.call("play_skill")
\tif audio_pool != null and audio_pool.has_method("play_skill"):
\t\taudio_pool.call("play_skill", caster.global_position)

func _on_ball_owner_changed(new_owner: PlayerController, _prev: PlayerController) -> void:
\tif new_owner != null and new_owner.team_id == player_team_id:
\t\tif new_owner != _active_player:
\t\t\t_assign_active_player(new_owner)

func _on_player_pass_requested(passer: PlayerController) -> void:
\tvar teammates: Array[PlayerController] = []
\tfor p in _players_by_team[passer.team_id]:
\t\tteammates.append(p as PlayerController)
\tvar receiver := ball_ref.pass_to_teammate(passer, teammates, _last_touch_input)
\tif receiver != null and passer.team_id == player_team_id:
\t\t_assign_active_player(receiver)

func _on_player_shot_charge_changed(ratio: float, sender: PlayerController) -> void:
\tif sender == _active_player:
\t\tshoot_charge_updated.emit(ratio)

func _on_skill_cooldown_updated(remaining: float, total: float, sender: PlayerController) -> void:
\tif sender == _active_player:
\t\tskill_cooldown_changed.emit(remaining, total)

func _set_state(new_state: GameConstants.MatchState) -> void:
\t_state = new_state
\tmatch_state_changed.emit(new_state)

func _finish_match() -> void:
\t_set_state(GameConstants.MatchState.ENDED)
\tvar winner := -1
\tif _score[0] > _score[1]:
\t\twinner = 0
\telif _score[1] > _score[0]:
\t\twinner = 1
\tmatch_ended.emit(winner)
`,
  },
  {
    id: 'skill_ring',
    filename: 'SkillRing.gd',
    resPath: 'res://scripts/gameplay/SkillRing.gd',
    zipPath: 'scripts/gameplay/SkillRing.gd',
    role: 'Prefab SkillRing.tscn',
    nodeType: 'Area3D',
    summary: 'Area3D jurus cincin/gelombang kejut dengan cooldown, animasi ekspansi Tween ramah mobile, partikel debu one-shot, serta knockback & stun untuk semua lawan dalam radius.',
    dependencies: ['GameConstants', 'PlayerController'],
    code: `class_name SkillRing
extends Area3D

signal skill_activated(caster: PlayerController, radius: float)
signal cooldown_updated(remaining: float, total: float)
signal enemy_hit(enemy: PlayerController, knockback_dir: Vector3)

@export var radius: float = GameConstants.SKILL_RADIUS
@export var cooldown_duration: float = GameConstants.SKILL_COOLDOWN_SEC
@export var knockback_speed: float = GameConstants.SKILL_KNOCKBACK_SPEED
@export var stun_duration: float = GameConstants.SKILL_STUN_SEC

@onready var collision_shape: CollisionShape3D = $CollisionShape3D
@onready var ring_mesh: MeshInstance3D = $RingMesh
@onready var dust_burst: GPUParticles3D = $DustBurst

var _caster: PlayerController = null
var _team_id: int = 0
var _cooldown_left: float = 0.0
var _active_tween: Tween = null
var _hit_cache: Dictionary = {} # Mencegah stun dobel pada 1 kali cast

func _ready() -> void:
\tcollision_layer = GameConstants.LAYER_SKILL_AREA
\tcollision_mask = GameConstants.LAYER_PLAYERS
\tmonitoring = false
\tmonitorable = false
\tring_mesh.visible = false
\t_sync_cylinder_radius()
\tbody_entered.connect(_on_body_entered)

func configure(caster: PlayerController, team_id: int) -> void:
\t_caster = caster
\t_team_id = team_id

func _process(delta: float) -> void:
\tif _cooldown_left > 0.0:
\t\t_cooldown_left = maxf(0.0, _cooldown_left - delta)
\t\tcooldown_updated.emit(_cooldown_left, cooldown_duration)

func can_cast() -> bool:
\treturn _cooldown_left <= 0.0

func get_cooldown_ratio() -> float:
\tif cooldown_duration <= 0.0:
\t\treturn 0.0
\treturn clampf(_cooldown_left / cooldown_duration, 0.0, 1.0)

func reset_cooldown() -> void:
\t_cooldown_left = 0.0
\tmonitoring = false
\tring_mesh.visible = false
\tif _active_tween != null and _active_tween.is_valid():
\t\t_active_tween.kill()
\tcooldown_updated.emit(0.0, cooldown_duration)

func activate(world_pos: Vector3) -> bool:
\tif not can_cast():
\t\treturn false

\t_cooldown_left = cooldown_duration
\t_hit_cache.clear()
\tglobal_position = Vector3(world_pos.x, 0.05, world_pos.z)
\tmonitoring = true

\t_play_ring_effect()
\t_scan_enemies_now()
\tskill_activated.emit(_caster, radius)
\tcooldown_updated.emit(_cooldown_left, cooldown_duration)

\t# Matikan area monitoring segera setelah gelombang selesai agar hemat CPU
\tget_tree().create_timer(0.32).timeout.connect(func():
\t\tmonitoring = false
\t)
\treturn true

func _scan_enemies_now() -> void:
\t# Fallback scan jarak agar musuh yang sudah berada di dalam ring tetap kena pada frame ke-0
\tfor node in get_tree().get_nodes_in_group(GameConstants.GROUP_PLAYERS):
\t\tif node is PlayerController:
\t\t\tvar candidate := node as PlayerController
\t\t\tif candidate.global_position.distance_to(global_position) <= radius:
\t\t\t\t_try_apply_impact(candidate)

func _on_body_entered(body: Node3D) -> void:
\tif body is PlayerController:
\t\t_try_apply_impact(body as PlayerController)

func _try_apply_impact(target: PlayerController) -> void:
\tif target == _caster or target.team_id == _team_id:
\t\treturn
\tvar id := target.get_instance_id()
\tif _hit_cache.has(id):
\t\treturn
\t_hit_cache[id] = true

\tvar push_dir := target.global_position - global_position
\tpush_dir.y = 0.0
\tif push_dir.length_squared() < 0.001:
\t\tpush_dir = Vector3.RIGHT
\tpush_dir = push_dir.normalized()

\tvar impulse := push_dir * knockback_speed
\ttarget.apply_stun(stun_duration, impulse)
\tenemy_hit.emit(target, push_dir)

func _play_ring_effect() -> void:
\tif _active_tween != null and _active_tween.is_valid():
\t\t_active_tween.kill()

\tring_mesh.visible = true
\tring_mesh.scale = Vector3(0.25, 1.0, 0.25)

\tvar mat := ring_mesh.get_active_material(0) as StandardMaterial3D
\tif mat != null:
\t\tvar team_accent: Color = GameConstants.get_team_info(_team_id)["accent"]
\t\tmat.albedo_color = Color(team_accent.r, team_accent.g, team_accent.b, 0.85)

\tif dust_burst != null:
\t\tdust_burst.restart()

\t_active_tween = create_tween().set_parallel(true)
\tvar target_scale := radius / 1.0
\t_active_tween.tween_property(ring_mesh, "scale", Vector3(target_scale, 1.0, target_scale), 0.34).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
\tif mat != null:
\t\t_active_tween.tween_property(mat, "albedo_color:a", 0.0, 0.38).set_ease(Tween.EASE_IN)
\t_active_tween.chain().tween_callback(func():
\t\tring_mesh.visible = false
\t)

func _sync_cylinder_radius() -> void:
\tif collision_shape != null and collision_shape.shape is CylinderShape3D:
\t\tvar cyl := collision_shape.shape as CylinderShape3D
\t\tcyl.radius = radius
`,
  },
  {
    id: 'camera_follow',
    filename: 'CameraFollow.gd',
    resPath: 'res://scripts/gameplay/CameraFollow.gd',
    zipPath: 'scripts/gameplay/CameraFollow.gd',
    role: 'Camera3D di Main.tscn',
    nodeType: 'Camera3D',
    summary: 'Kamera angled top-down/isometric dengan follow halus, look-ahead condong ke bola, batas area desa, FOV dynamic, dan trauma shake saat gol/skill.',
    dependencies: ['PlayerController', 'BallController'],
    code: `class_name CameraFollow
extends Camera3D

@export_group("Framing Isometric")
@export var offset: Vector3 = Vector3(0.0, 17.5, 20.5)
@export var ball_weight: float = 0.58
@export var look_ahead_factor: float = 0.28
@export var follow_damping: float = 6.5
@export var bounds_x: float = 10.5
@export var bounds_z: float = 6.0

@export_group("Dynamic Feel")
@export var base_fov: float = 48.0
@export var max_fov: float = 52.5
@export var shake_max_offset: float = 0.65
@export var trauma_decay: float = 1.9

var _player_target: PlayerController = null
var _ball_target: BallController = null
var _focus_point: Vector3 = Vector3.ZERO
var _trauma: float = 0.0
var _noise_time: float = 0.0

func _ready() -> void:
\tfov = base_fov
\tglobal_position = offset
\tlook_at(Vector3.ZERO, Vector3.UP)

func set_targets(player: PlayerController, ball: BallController) -> void:
\t_player_target = player
\t_ball_target = ball

func add_trauma(amount: float) -> void:
\t_trauma = clampf(_trauma + amount, 0.0, 1.0)

func on_ball_kicked(_kicker: PlayerController, power_ratio: float) -> void:
\tadd_trauma(0.14 + power_ratio * 0.26)

func on_skill_activated(_caster: PlayerController, _radius: float) -> void:
\tadd_trauma(0.32)

func _physics_process(delta: float) -> void:
\tvar desired_focus := Vector3.ZERO
\tvar ball_speed := 0.0

\tif _player_target != null and _ball_target != null:
\t\tvar player_pos := _player_target.global_position
\t\tvar ball_pos := _ball_target.global_position
\t\tball_speed = _ball_target.linear_velocity.length()
\t\tvar look_ahead := _ball_target.linear_velocity * look_ahead_factor
\t\tlook_ahead.y = 0.0
\t\tdesired_focus = player_pos.lerp(ball_pos + look_ahead.limit_length(4.5), ball_weight)
\telif _ball_target != null:
\t\tdesired_focus = _ball_target.global_position

\tdesired_focus.x = clampf(desired_focus.x, -bounds_x, bounds_x)
\tdesired_focus.z = clampf(desired_focus.z, -bounds_z, bounds_z)
\tdesired_focus.y = 0.0

\t# Exponential smoothing bebas framerate
\tvar alpha := 1.0 - exp(-follow_damping * delta)
\t_focus_point = _focus_point.lerp(desired_focus, alpha)

\t# Screen shake trauma berbasis sinus cepat (ringan di CPU mobile)
\tvar shake_vec := Vector3.ZERO
\tif _trauma > 0.0:
\t\t_trauma = maxf(0.0, _trauma - trauma_decay * delta)
\t\t_noise_time += delta * 42.0
\t\tvar strength := _trauma * _trauma * shake_max_offset
\t\tshake_vec.x = sin(_noise_time * 1.13) * strength
\t\tshake_vec.y = cos(_noise_time * 1.71) * strength * 0.65

\tglobal_position = _focus_point + offset + shake_vec
\tlook_at(_focus_point, Vector3.UP)

\t# FOV sedikit melebar saat bola melaju kencang
\tvar target_fov := lerpf(base_fov, max_fov, clampf(ball_speed / 24.0, 0.0, 1.0))
\tfov = lerpf(fov, target_fov, clampf(4.0 * delta, 0.0, 1.0))
`,
  },
  {
    id: 'match_contracts',
    filename: 'MatchContracts.gd',
    resPath: 'res://scripts/core/MatchContracts.gd',
    zipPath: 'scripts/core/MatchContracts.gd',
    role: 'Validasi kontrak & jembatan ke Fase C (TouchHUD)',
    nodeType: 'RefCounted',
    summary: 'Kontrak wiring sinyal antara MatchController dan TouchHUD.gd. Panggil verify_match_wiring() saat debug untuk memastikan tidak ada referensi/grup yang terlewat.',
    dependencies: ['GameConstants', 'MatchController'],
    code: `class_name MatchContracts
extends RefCounted

## Kontrak method yang wajib dimiliki TouchHUD.gd (Fase C):
## - signal joystick_moved(vec: Vector2)
## - signal pass_switch_pressed()
## - signal shoot_pressed()
## - signal shoot_released()
## - signal skill_pressed()
## - signal pause_toggled(paused: bool)
## - signal rematch_pressed()

static func bind_touch_hud(hud: Node, match_ctrl: MatchController) -> void:
\tif hud == null or match_ctrl == null:
\t\tpush_error("[MatchContracts] hud atau match_ctrl bernilai null.")
\t\treturn

\t# Input HUD -> MatchController
\tif hud.has_signal("joystick_moved"):
\t\thud.connect("joystick_moved", match_ctrl.on_joystick_changed)
\tif hud.has_signal("pass_switch_pressed"):
\t\thud.connect("pass_switch_pressed", match_ctrl.on_pass_switch_pressed)
\tif hud.has_signal("shoot_pressed"):
\t\thud.connect("shoot_pressed", match_ctrl.on_shoot_pressed)
\tif hud.has_signal("shoot_released"):
\t\thud.connect("shoot_released", match_ctrl.on_shoot_released)
\tif hud.has_signal("skill_pressed"):
\t\thud.connect("skill_pressed", match_ctrl.on_skill_pressed)
\tif hud.has_signal("pause_toggled"):
\t\thud.connect("pause_toggled", match_ctrl.set_paused)
\tif hud.has_signal("rematch_pressed"):
\t\thud.connect("rematch_pressed", match_ctrl.rematch)

\t# State MatchController -> HUD
\tif hud.has_method("update_score"):
\t\tmatch_ctrl.score_updated.connect(hud.update_score)
\tif hud.has_method("update_timer"):
\t\tmatch_ctrl.timer_updated.connect(hud.update_timer)
\tif hud.has_method("update_shoot_charge"):
\t\tmatch_ctrl.shoot_charge_updated.connect(hud.update_shoot_charge)
\tif hud.has_method("update_skill_cooldown"):
\t\tmatch_ctrl.skill_cooldown_changed.connect(hud.update_skill_cooldown)
\tif hud.has_method("show_goal_banner"):
\t\tmatch_ctrl.goal_banner_triggered.connect(hud.show_goal_banner)
\tif hud.has_method("show_match_end"):
\t\tmatch_ctrl.match_ended.connect(hud.show_match_end)

static func verify_scene_groups(tree: SceneTree) -> PackedStringArray:
\tvar missing := PackedStringArray()
\tfor group_name in [
\t\tGameConstants.GROUP_BALL,
\t\tGameConstants.GROUP_PLAYERS,
\t\tGameConstants.GROUP_GOAL_0,
\t\tGameConstants.GROUP_GOAL_1,
\t]:
\t\tif tree.get_nodes_in_group(group_name).is_empty():
\t\t\tmissing.append(String(group_name))
\treturn missing
`,
  },
];

export const SETUP_README_MD = `# Bola Tarkam 3D Arcade — Paket Fase A, B & C (Godot 4.3+)

## Langkah Pemasangan Cepat
1. Salin folder \`scripts/\` ke akar \`res://\` proyek Godot 4 kamu.
2. Buka **Project -> Project Settings -> Globals -> Autoload**.
3. Daftarkan \`res://scripts/core/GameConstants.gd\` dengan nama **GameConstants**.
4. Atur nama Collision Layer (Layer Names -> 3D Physics):
   - Layer 1: \`World/Pitch\`
   - Layer 2: \`Players\`
   - Layer 3: \`Ball\`
   - Layer 4: \`GoalTrigger\`
   - Layer 5: \`SkillArea\`
   - Layer 6: \`WallBounds\`
5. Susun scene \`Pitch.tscn\`, \`Player.tscn\`, \`Ball.tscn\`, \`SkillRing.tscn\`, dan \`Main.tscn\` sesuai tab **Fase A** pada Bola Tarkam 3D Studio.
6. Pasang \`GoalTeam0\` (gawang kiri) & \`GoalTeam1\` (gawang kanan) sebagai \`Area3D\` dengan Collision Layer 4 dan Mask 3.
7. Salin folder \`ui/\` dari paket Fase C ke \`res://ui/\` (termasuk \`TouchHUD.gd\`, \`TouchHUD.tscn\`, dan crest SVG).
8. Instance \`TouchHUD.tscn\` sebagai child scene \`Main.tscn\`, lalu drag node tersebut ke properti \`touch_hud\` pada MatchController.
9. Jalankan di Android landscape. HUD mengirim joystick, oper/ganti, charge tembak, jurus, pause, dan rematch melalui \`MatchContracts.bind_touch_hud()\`.
`;

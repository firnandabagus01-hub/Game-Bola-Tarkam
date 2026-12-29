class_name PlayerController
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
	collision_layer = GameConstants.LAYER_PLAYERS
	collision_mask = (
		GameConstants.LAYER_WORLD
		| GameConstants.LAYER_PLAYERS
		| GameConstants.LAYER_BALL
		| GameConstants.LAYER_SKILL_AREA
		| GameConstants.LAYER_WALL_BOUNDS
	)
	add_to_group(GameConstants.GROUP_PLAYERS)
	add_to_group(GameConstants.GROUP_TEAM_0 if team_id == 0 else GameConstants.GROUP_TEAM_1)

	var attack_dir: float = GameConstants.get_team_info(team_id)["attack_dir"]
	_facing_dir = Vector3(attack_dir, 0.0, 0.0)
	_update_visual_rotation(1.0)
	active_ring.visible = is_controlled
	stun_indicator.visible = false

	if skill_ring != null:
		skill_ring.configure(self, team_id)

func _physics_process(delta: float) -> void:
	_ai_kick_cooldown = maxf(0.0, _ai_kick_cooldown - delta)

	# Jika sedang dalam stun, kunci input & biarkan knockback melambat
	if _stun_timer > 0.0:
		_stun_timer -= delta
		stun_indicator.visible = true
		stun_indicator.rotate_y(delta * 6.5)
		_knockback_velocity = _knockback_velocity.move_toward(Vector3.ZERO, 20.0 * delta)
		velocity.x = _knockback_velocity.x
		velocity.z = _knockback_velocity.z
		_apply_gravity(delta)
		move_and_slide()
		_set_ai_state(GameConstants.AIState.STUNNED)
		if _stun_timer <= 0.0:
			stun_indicator.visible = false
			_set_ai_state(GameConstants.AIState.SUPPORT_SPACE)
		return

	# Jika pertandingan sedang jeda/kickoff/gol, tahan pemain
	if match_ref != null and match_ref.has_method("is_gameplay_active") and not match_ref.is_gameplay_active():
		velocity.x = move_toward(velocity.x, 0.0, friction * delta)
		velocity.z = move_toward(velocity.z, 0.0, friction * delta)
		_apply_gravity(delta)
		move_and_slide()
		return

	# Proses charge tombol tembak (khusus pemain aktif)
	if _is_charging_shot:
		_charge_time = minf(_charge_time + delta, GameConstants.SHOT_MAX_CHARGE_TIME)
		shot_charge_changed.emit(_charge_time / GameConstants.SHOT_MAX_CHARGE_TIME)

	var desired_dir := Vector3.ZERO
	var want_sprint := false

	if is_controlled:
		desired_dir = _compute_player_input()
		want_sprint = _touch_move.length() >= sprint_stick_threshold
	else:
		var ai_result := _compute_ai_move(delta)
		desired_dir = ai_result["dir"]
		want_sprint = ai_result["sprint"]

	_apply_locomotion(desired_dir, want_sprint, delta)
	if animation_driver != null and animation_driver.has_method("set_locomotion"):
		animation_driver.call("set_locomotion", Vector2(velocity.x, velocity.z).length(), want_sprint)
	_apply_gravity(delta)
	move_and_slide()
	_clamp_inside_pitch()
	_update_visual_rotation(delta)
	_try_dribble_magnet()

# --- API Kontrol Sentuh (dipanggil MatchController / TouchHUD) ---

func set_controlled(active: bool) -> void:
	is_controlled = active
	active_ring.visible = active
	if not active:
		_touch_move = Vector2.ZERO
		_cancel_shot_charge()

func set_touch_input(move_vec: Vector2) -> void:
	_touch_move = move_vec.limit_length(1.0)

func start_shoot_charge() -> void:
	if not is_controlled or _stun_timer > 0.0:
		return
	_is_charging_shot = true
	_charge_time = 0.0
	shot_charge_changed.emit(0.0)

func release_shoot_charge() -> void:
	if not _is_charging_shot:
		return
	var ratio := clampf(_charge_time / GameConstants.SHOT_MAX_CHARGE_TIME, 0.0, 1.0)
	_cancel_shot_charge()

	if ball_ref == null:
		return

	# Bisa menendang jika sedang membawa bola atau cukup dekat untuk volley/tackle
	var dist := global_position.distance_to(ball_ref.global_position)
	if ball_ref.get_owner_player() == self or dist <= 1.95:
		var kick_speed := lerpf(GameConstants.SHOT_MIN_SPEED, GameConstants.SHOT_MAX_SPEED, ratio)
		var lift := lerpf(2.2, 6.2, ratio)
		var dir := _facing_dir
		if _touch_move.length() > 0.15:
			dir = Vector3(_touch_move.x, 0.0, _touch_move.y).normalized()
		ball_ref.kick_towards(dir, kick_speed, lift, self, true)
		_ai_kick_cooldown = 0.35

func trigger_pass_or_switch() -> void:
	if _stun_timer > 0.0:
		return
	if ball_ref != null and ball_ref.get_owner_player() == self:
		pass_requested.emit(self)
	elif match_ref != null and match_ref.has_method("switch_to_best_player"):
		match_ref.switch_to_best_player(team_id)

func trigger_skill() -> bool:
	if _stun_timer > 0.0 or skill_ring == null:
		return false
	if not skill_ring.can_cast():
		return false
	var casted := skill_ring.activate(global_position)
	if casted:
		skill_requested.emit(self, global_position, team_id)
	return casted

func apply_stun(duration: float, impulse: Vector3) -> void:
	_stun_timer = maxf(_stun_timer, duration)
	_knockback_velocity = Vector3(impulse.x, 0.0, impulse.z)
	_cancel_shot_charge()
	stun_indicator.visible = true
	_set_ai_state(GameConstants.AIState.STUNNED)
	if ball_ref != null and ball_ref.get_owner_player() == self:
		ball_ref.force_detach(0.45)
		ball_ref.apply_central_impulse(Vector3(impulse.x * 0.25, 1.8, impulse.z * 0.25))
	player_stunned.emit(self, duration)

func reset_for_kickoff(pos: Vector3, face_dir: Vector3) -> void:
	global_position = pos
	spawn_position = pos
	home_anchor = pos
	velocity = Vector3.ZERO
	_knockback_velocity = Vector3.ZERO
	_stun_timer = 0.0
	_ai_kick_cooldown = 0.0
	_touch_move = Vector2.ZERO
	_facing_dir = Vector3(face_dir.x, 0.0, face_dir.z).normalized()
	stun_indicator.visible = false
	_cancel_shot_charge()
	_set_ai_state(GameConstants.AIState.GK_TRACK if role == GameConstants.Role.KEEPER else GameConstants.AIState.SUPPORT_SPACE)
	_update_visual_rotation(1.0)

func get_dribble_world_position() -> Vector3:
	return dribble_anchor.global_position

func get_facing_direction() -> Vector3:
	return _facing_dir

func get_ai_state_name() -> String:
	match ai_state:
		GameConstants.AIState.CHASE_BALL: return "CHASE_BALL"
		GameConstants.AIState.SUPPORT_SPACE: return "SUPPORT_SPACE"
		GameConstants.AIState.GK_TRACK: return "GK_TRACK"
		GameConstants.AIState.STUNNED: return "STUNNED"
	return "UNKNOWN"

# --- Logika Internal Input & AI State Machine ---

func _compute_player_input() -> Vector3:
	if _touch_move.length() < 0.08:
		return Vector3.ZERO
	return Vector3(_touch_move.x, 0.0, _touch_move.y).normalized()

func _compute_ai_move(_delta: float) -> Dictionary:
	if ball_ref == null:
		return {"dir": Vector3.ZERO, "sprint": false}

	var ball_pos := ball_ref.global_position
	var owner_p := ball_ref.get_owner_player()
	var attack_dir: float = GameConstants.get_team_info(team_id)["attack_dir"]

	# 1) Kiper selalu memakai state GK_TRACK
	if role == GameConstants.Role.KEEPER:
		_set_ai_state(GameConstants.AIState.GK_TRACK)
		var own_goal := GameConstants.get_own_goal_center(team_id)
		var target_z := clampf(ball_pos.z, -GameConstants.GOAL_HALF_WIDTH + 0.55, GameConstants.GOAL_HALF_WIDTH - 0.55)
		var gk_target := Vector3(own_goal.x + attack_dir * 0.9, 0.0, target_z)

		# Jika bola sangat dekat kiper, ambil & tendang jauh
		if owner_p == self and _ai_kick_cooldown <= 0.0:
			ball_ref.kick_towards(Vector3(attack_dir, 0.0, randf_range(-0.35, 0.35)), 19.0, 3.8, self, false)
			_ai_kick_cooldown = 0.6
		elif global_position.distance_to(ball_pos) < 3.6 and ball_pos.x * attack_dir < -GameConstants.PITCH_HALF_LENGTH + 6.5:
			gk_target = Vector3(ball_pos.x, 0.0, ball_pos.z)

		return _steer_to(gk_target, true)

	# 2) Jika AI sedang membawa bola: lari ke gawang lawan atau menembak
	if owner_p == self:
		_set_ai_state(GameConstants.AIState.CHASE_BALL)
		var enemy_goal := GameConstants.get_goal_center(team_id)
		var dist_to_goal := global_position.distance_to(Vector3(enemy_goal.x, 0.0, enemy_goal.z))
		if dist_to_goal < 11.5 and _ai_kick_cooldown <= 0.0:
			var shot_dir := (enemy_goal - global_position)
			shot_dir.y = 0.0
			ball_ref.kick_towards(shot_dir.normalized(), 21.0, 3.4, self, true)
			_ai_kick_cooldown = 1.1
		elif dist_to_goal > 12.0 and randf() < 0.008 and _ai_kick_cooldown <= 0.0:
			pass_requested.emit(self)
			_ai_kick_cooldown = 1.0
		return _steer_to(Vector3(enemy_goal.x, 0.0, enemy_goal.z * 0.25), true)

	# 3) Tentukan apakah bot ini adalah pengejar bola terdekat di timnya
	var is_closest_chaser := _is_closest_teammate_to_ball(ball_pos)
	if is_closest_chaser and (owner_p == null or owner_p.team_id != team_id):
		_set_ai_state(GameConstants.AIState.CHASE_BALL)
		# Sesekali aktifkan SkillRing bila sangat dekat lawan yang pegang bola
		if owner_p != null and owner_p.team_id != team_id and global_position.distance_to(owner_p.global_position) < 2.6:
			trigger_skill()
		return _steer_to(Vector3(ball_pos.x, 0.0, ball_pos.z), true)

	# 4) SUPPORT_SPACE: buka ruang serangan/bertahan sesuai posisi bola
	_set_ai_state(GameConstants.AIState.SUPPORT_SPACE)
	var advance_bias := 3.5 if (owner_p != null and owner_p.team_id == team_id) else -2.0
	var support_x := clampf(home_anchor.x + attack_dir * advance_bias + ball_pos.x * 0.28, -GameConstants.PITCH_HALF_LENGTH + 2.5, GameConstants.PITCH_HALF_LENGTH - 2.5)
	var support_z := clampf(home_anchor.z + (ball_pos.z - home_anchor.z) * 0.3, -GameConstants.PITCH_HALF_WIDTH + 1.8, GameConstants.PITCH_HALF_WIDTH - 1.8)
	return _steer_to(Vector3(support_x, 0.0, support_z), false)

func _is_closest_teammate_to_ball(ball_pos: Vector3) -> bool:
	var my_dist := global_position.distance_to(ball_pos)
	var group_name := GameConstants.GROUP_TEAM_0 if team_id == 0 else GameConstants.GROUP_TEAM_1
	for node in get_tree().get_nodes_in_group(group_name):
		if node == self or not (node is PlayerController):
			continue
		var mate := node as PlayerController
		if mate.role == GameConstants.Role.KEEPER or mate.ai_state == GameConstants.AIState.STUNNED:
			continue
		if mate.is_controlled:
			continue
		if mate.global_position.distance_to(ball_pos) < my_dist - 0.35:
			return false
	return true

func _steer_to(target: Vector3, allow_sprint: bool) -> Dictionary:
	var to_target := target - global_position
	to_target.y = 0.0
	var dist := to_target.length()
	if dist < 0.45:
		return {"dir": Vector3.ZERO, "sprint": false}
	return {"dir": to_target / dist, "sprint": allow_sprint and dist > 2.2}

func _apply_locomotion(desired_dir: Vector3, want_sprint: bool, delta: float) -> void:
	var has_ball := ball_ref != null and ball_ref.get_owner_player() == self
	var target_speed := sprint_speed if want_sprint else walk_speed
	if has_ball:
		target_speed *= dribble_speed_mult
	if _is_charging_shot:
		target_speed *= 0.65

	var target_vel := desired_dir * target_speed
	var rate := acceleration if desired_dir.length_squared() > 0.01 else friction
	velocity.x = move_toward(velocity.x, target_vel.x, rate * delta)
	velocity.z = move_toward(velocity.z, target_vel.z, rate * delta)

	if desired_dir.length_squared() > 0.01:
		_facing_dir = _facing_dir.slerp(desired_dir, clampf(turn_speed * delta, 0.0, 1.0)).normalized()

func _try_dribble_magnet() -> void:
	if ball_ref == null or _ai_kick_cooldown > 0.0 or _stun_timer > 0.0:
		return
	if ball_ref.is_locked_for(self):
		return
	if ball_ref.global_position.y > 1.35:
		return

	var owner_p := ball_ref.get_owner_player()
	if owner_p == self:
		return

	var flat_dist := Vector2(
		global_position.x - ball_ref.global_position.x,
		global_position.z - ball_ref.global_position.z
	).length()
	if flat_dist <= GameConstants.DRIBBLE_MAGNET_DIST:
		# Rebutan bola jika lawan sedang menggiring sangat dekat
		if owner_p == null or owner_p.team_id != team_id:
			ball_ref.try_attach(self)

func _apply_gravity(delta: float) -> void:
	if not is_on_floor():
		velocity.y -= _gravity * delta
	else:
		velocity.y = 0.0

func _clamp_inside_pitch() -> void:
	global_position.x = clampf(global_position.x, -GameConstants.PITCH_HALF_LENGTH + 0.55, GameConstants.PITCH_HALF_LENGTH - 0.55)
	global_position.z = clampf(global_position.z, -GameConstants.PITCH_HALF_WIDTH + 0.55, GameConstants.PITCH_HALF_WIDTH - 0.55)

func _update_visual_rotation(delta: float) -> void:
	if _facing_dir.length_squared() < 0.001:
		return
	var target_yaw := atan2(-_facing_dir.x, -_facing_dir.z)
	visual_root.rotation.y = lerp_angle(visual_root.rotation.y, target_yaw, clampf(turn_speed * delta, 0.0, 1.0))

func _cancel_shot_charge() -> void:
	if _is_charging_shot:
		_is_charging_shot = false
		_charge_time = 0.0
		shot_charge_changed.emit(0.0)

func _set_ai_state(new_state: GameConstants.AIState) -> void:
	if ai_state != new_state:
		ai_state = new_state
		state_changed.emit(self, new_state)

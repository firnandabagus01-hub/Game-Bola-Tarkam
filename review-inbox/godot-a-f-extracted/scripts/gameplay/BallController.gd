class_name BallController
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
	collision_layer = GameConstants.LAYER_BALL
	collision_mask = (
		GameConstants.LAYER_WORLD
		| GameConstants.LAYER_PLAYERS
		| GameConstants.LAYER_GOAL_TRIGGER
		| GameConstants.LAYER_WALL_BOUNDS
	)
	add_to_group(GameConstants.GROUP_BALL)
	continuous_cd = true
	contact_monitor = true
	max_contacts_reported = 4
	linear_damp = ground_friction_damp
	body_entered.connect(_on_body_entered)

func bind_goal_areas(goal_team_0: Area3D, goal_team_1: Area3D) -> void:
	if goal_team_0 != null and not goal_team_0.body_entered.is_connected(_on_goal_team_0_entered):
		goal_team_0.body_entered.connect(_on_goal_team_0_entered)
	if goal_team_1 != null and not goal_team_1.body_entered.is_connected(_on_goal_team_1_entered):
		goal_team_1.body_entered.connect(_on_goal_team_1_entered)

func _physics_process(delta: float) -> void:
	if _lock_timer > 0.0:
		_lock_timer = maxf(0.0, _lock_timer - delta)

	# Jika sedang digiring, kunci bola halus di depan kaki pemilik (dribble magnet)
	if _owner_player != null:
		if not is_instance_valid(_owner_player):
			force_detach(0.1)
		else:
			var anchor := _owner_player.get_dribble_world_position()
			anchor.y = maxf(GameConstants.BALL_RADIUS, anchor.y)
			global_position = global_position.lerp(anchor, clampf(dribble_follow_speed * delta, 0.0, 1.0))
			linear_velocity = _owner_player.velocity
			return

	# Hard clamp kecepatan agar bola tidak pernah menembus collider di HP FPS rendah
	var speed := linear_velocity.length()
	if speed > GameConstants.MAX_BALL_SPEED:
		linear_velocity = linear_velocity.normalized() * GameConstants.MAX_BALL_SPEED
	_last_speed_len = speed

	# Anti-stuck safeguard jika bola keluar sangat jauh atau tenggelam
	if global_position.y < -1.0 or absf(global_position.x) > GameConstants.PITCH_HALF_LENGTH + 4.0 or absf(global_position.z) > GameConstants.PITCH_HALF_WIDTH + 4.0:
		if not _goal_guard_active:
			reset_ball(Vector3(0.0, GameConstants.BALL_RADIUS + 0.35, 0.0))

# --- API Kepemilikan & Tendangan ---

func get_owner_player() -> PlayerController:
	return _owner_player

func is_locked_for(player: PlayerController) -> bool:
	return _lock_timer > 0.0 and player == _last_owner

func try_attach(player: PlayerController) -> bool:
	if player == null or _goal_guard_active:
		return false
	if is_locked_for(player):
		return false
	if _owner_player == player:
		return true

	var prev := _owner_player
	_owner_player = player
	_last_owner = player
	_lock_timer = 0.22 if prev != null else 0.08
	freeze = false
	gravity_scale = 0.0
	owner_changed.emit(_owner_player, prev)
	return true

func force_detach(lock_duration: float = GameConstants.DRIBBLE_LOCK_DEFAULT) -> void:
	var prev := _owner_player
	_owner_player = null
	if prev != null:
		_last_owner = prev
		_lock_timer = maxf(_lock_timer, lock_duration)
	gravity_scale = 1.0
	if prev != null:
		owner_changed.emit(null, prev)

func kick_towards(
	direction: Vector3,
	speed: float,
	lift: float,
	kicker: PlayerController,
	enable_aim_assist: bool = true
) -> void:
	var flat_dir := Vector3(direction.x, 0.0, direction.z)
	if flat_dir.length_squared() < 0.001:
		flat_dir = Vector3(GameConstants.get_team_info(kicker.team_id)["attack_dir"], 0.0, 0.0)
	flat_dir = flat_dir.normalized()

	if enable_aim_assist and kicker != null:
		flat_dir = _apply_goal_aim_assist(flat_dir, kicker.team_id)

	var clamped_speed := clampf(speed, 4.0, GameConstants.MAX_BALL_SPEED)
	force_detach(GameConstants.DRIBBLE_LOCK_DEFAULT + 0.08)

	# Posisikan sedikit di depan penendang agar tidak langsung kena capsule sendiri
	global_position = Vector3(global_position.x, maxf(GameConstants.BALL_RADIUS + 0.04, global_position.y), global_position.z)
	linear_velocity = Vector3(flat_dir.x * clamped_speed, lift, flat_dir.z * clamped_speed)
	angular_velocity = Vector3(flat_dir.z, 0.0, -flat_dir.x) * (clamped_speed * 1.4)

	var power_ratio := inverse_lerp(GameConstants.SHOT_MIN_SPEED, GameConstants.SHOT_MAX_SPEED, clamped_speed)
	ball_kicked.emit(kicker, clampf(power_ratio, 0.0, 1.0))

func pass_to_teammate(
	passer: PlayerController,
	teammates: Array[PlayerController],
	aim_hint: Vector2
) -> PlayerController:
	var base_dir := passer.get_facing_direction()
	if aim_hint.length() > 0.18:
		base_dir = Vector3(aim_hint.x, 0.0, aim_hint.y).normalized()

	var best_target: PlayerController = null
	var best_score := -INF
	var min_cos := cos(deg_to_rad(pass_assist_cone_deg))

	for mate in teammates:
		if mate == passer or mate.ai_state == GameConstants.AIState.STUNNED:
			continue
		var to_mate := mate.global_position - passer.global_position
		to_mate.y = 0.0
		var dist := to_mate.length()
		if dist < 1.8 or dist > 22.0:
			continue
		var dir_norm := to_mate / dist
		var align := base_dir.dot(dir_norm)
		if align < min_cos:
			continue
		var score := align * 2.2 - (dist / 26.0)
		if score > best_score:
			best_score = score
			best_target = mate

	if best_target != null:
		var lead_pos := best_target.global_position + best_target.velocity * 0.22
		var pass_dir := (lead_pos - global_position)
		pass_dir.y = 0.0
		var dist := pass_dir.length()
		var pass_speed := clampf(GameConstants.PASS_BASE_SPEED + dist * 0.28, 12.0, 21.0)
		kick_towards(pass_dir.normalized(), pass_speed, 0.85, passer, false)
		return best_target

	# Fallback umpan lurus ke arah hadap jika tidak ada rekan dalam kerucut
	kick_towards(base_dir, GameConstants.PASS_BASE_SPEED, 0.75, passer, false)
	return null

func reset_ball(pos: Vector3) -> void:
	var prev := _owner_player
	_owner_player = null
	_last_owner = null
	_lock_timer = 0.0
	_goal_guard_active = false
	gravity_scale = 1.0
	linear_velocity = Vector3.ZERO
	angular_velocity = Vector3.ZERO
	global_position = pos
	if prev != null:
		owner_changed.emit(null, prev)

# --- Helper Internal Aim Assist & Deteksi Gol ---

func _apply_goal_aim_assist(raw_dir: Vector3, attacking_team: int) -> Vector3:
	var goal_center := GameConstants.get_goal_center(attacking_team)
	var to_goal := Vector3(goal_center.x - global_position.x, 0.0, goal_center.z - global_position.z)
	if to_goal.length_squared() < 1.0:
		return raw_dir
	to_goal = to_goal.normalized()
	var min_cos := cos(deg_to_rad(aim_assist_cone_deg))
	if raw_dir.dot(to_goal) >= min_cos:
		return raw_dir.slerp(to_goal, aim_assist_blend).normalized()
	return raw_dir

func _on_body_entered(_body: Node) -> void:
	if _last_speed_len >= bounce_sfx_threshold:
		ball_bounced.emit(_last_speed_len)

func _on_goal_team_0_entered(body: Node3D) -> void:
	if body == self or body.is_in_group(GameConstants.GROUP_BALL):
		_register_goal(1, GameConstants.GROUP_GOAL_0) # Bola masuk gawang Tim 0 -> skor Tim 1

func _on_goal_team_1_entered(body: Node3D) -> void:
	if body == self or body.is_in_group(GameConstants.GROUP_BALL):
		_register_goal(0, GameConstants.GROUP_GOAL_1) # Bola masuk gawang Tim 1 -> skor Tim 0

func _register_goal(scoring_team: int, goal_group: StringName) -> void:
	# Anti-gol-ganda guard selama bola masih memantul di dalam jaring
	if _goal_guard_active:
		return
	_goal_guard_active = true
	force_detach(1.0)
	goal_scored.emit(scoring_team, goal_group)

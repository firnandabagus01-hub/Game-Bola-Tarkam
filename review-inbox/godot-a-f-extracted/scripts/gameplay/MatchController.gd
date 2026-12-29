class_name MatchController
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
	# Resolve exported scene references defensively for packed-scene instances.
	if players_container == null:
		players_container = get_node_or_null("../Players") as Node3D
	if ball_ref == null:
		ball_ref = get_node_or_null("../Ball") as BallController
	if goal_team_0 == null:
		goal_team_0 = get_node_or_null("../Pitch/GoalTeam0") as Area3D
	if goal_team_1 == null:
		goal_team_1 = get_node_or_null("../Pitch/GoalTeam1") as Area3D
	if camera_follow == null:
		camera_follow = get_node_or_null("../CameraFollow") as CameraFollow
	if touch_hud == null:
		touch_hud = get_node_or_null("../TouchHUD")
	if audio_pool == null:
		audio_pool = get_node_or_null("../AudioPool")

	assert(player_scene != null, "Assign player_scene (Player.tscn) pada MatchController.")
	assert(players_container != null, "Node Players tidak ditemukan pada Main.tscn.")
	assert(ball_ref != null, "Assign ball_ref (Ball.tscn) pada MatchController.")
	assert(goal_team_0 != null and goal_team_1 != null, "GoalTeam0/GoalTeam1 tidak ditemukan pada Pitch.tscn.")
	ball_ref.bind_goal_areas(goal_team_0, goal_team_1)
	ball_ref.goal_scored.connect(_on_ball_goal_scored)
	ball_ref.owner_changed.connect(_on_ball_owner_changed)
	if camera_follow != null:
		ball_ref.ball_kicked.connect(camera_follow.on_ball_kicked)
	ball_ref.ball_kicked.connect(_on_ball_kicked)
	ball_ref.ball_bounced.connect(_on_ball_bounced)
	if touch_hud != null:
		MatchContracts.bind_touch_hud(touch_hud, self)

	_spawn_teams()
	start_new_match()

func _process(delta: float) -> void:
	match _state:
		GameConstants.MatchState.KICKOFF:
			_state_timer -= delta
			if _state_timer <= 0.0:
				_set_state(GameConstants.MatchState.PLAYING)

		GameConstants.MatchState.PLAYING:
			_time_left = maxf(0.0, _time_left - delta)
			timer_updated.emit(_time_left)
			if GameConstants.MATCH_END_AT_MAGHRIB:
				maghrib_progress_changed.emit(1.0 - clampf(_time_left / maxf(1.0, match_duration_sec), 0.0, 1.0))
			if _time_left <= 0.0:
				_finish_match()

		GameConstants.MatchState.GOAL_CELEBRATION:
			_state_timer -= delta
			if _state_timer <= 0.0:
				_reset_kickoff_positions()
				_set_state(GameConstants.MatchState.KICKOFF)
				_state_timer = kickoff_delay_sec

func is_gameplay_active() -> bool:
	return _state == GameConstants.MatchState.PLAYING

# --- Lifecycle Match ---

func start_new_match() -> void:
	_score[0] = 0
	_score[1] = 0
	_time_left = match_duration_sec
	score_updated.emit(0, 0)
	timer_updated.emit(_time_left)
	_reset_kickoff_positions()
	if audio_pool != null and audio_pool.has_method("play_whistle"):
		audio_pool.call("play_whistle", ball_ref.global_position)
	_set_state(GameConstants.MatchState.KICKOFF)
	_state_timer = kickoff_delay_sec

func set_paused(paused: bool) -> void:
	if _state == GameConstants.MatchState.ENDED:
		return
	get_tree().paused = paused
	if paused:
		match_state_changed.emit(GameConstants.MatchState.PAUSED)
	else:
		match_state_changed.emit(_state)

func rematch() -> void:
	get_tree().paused = false
	start_new_match()

# --- API Input dari TouchHUD (Fase C) ---

func on_joystick_changed(move_vec: Vector2) -> void:
	_last_touch_input = move_vec.limit_length(1.0)
	if _active_player != null:
		_active_player.set_touch_input(_last_touch_input)

func on_pass_switch_pressed() -> void:
	if _active_player == null:
		return
	_active_player.trigger_pass_or_switch()

func on_shoot_pressed() -> void:
	if _active_player != null:
		_active_player.start_shoot_charge()

func on_shoot_released() -> void:
	if _active_player != null:
		_active_player.release_shoot_charge()

func on_skill_pressed() -> void:
	if _active_player != null:
		_active_player.trigger_skill()

# --- Smart Player Switching ---

func switch_to_best_player(team_id: int) -> void:
	var squad: Array = _players_by_team[team_id]
	if squad.is_empty():
		return

	var best: PlayerController = null
	var best_score := -INF
	var ball_pos := ball_ref.global_position

	for p_node in squad:
		var p := p_node as PlayerController
		if p == _active_player or p.ai_state == GameConstants.AIState.STUNNED:
			continue
		var dist := p.global_position.distance_to(ball_pos)
		var role_bonus := -6.0 if p.role == GameConstants.Role.KEEPER else 0.0
		var candidate_score := -dist + role_bonus
		if candidate_score > best_score:
			best_score = candidate_score
			best = p

	if best != null:
		_assign_active_player(best)

# --- Spawn Formasi 3v3 & 5v5 ---

func _spawn_teams() -> void:
	for child in players_container.get_children():
		child.queue_free()
	_players_by_team = [[], []]

	var formations := _get_formation_offsets()
	for t_id in [0, 1]:
		var attack_dir: float = GameConstants.get_team_info(t_id)["attack_dir"]
		for i in formations.size():
			var entry: Dictionary = formations[i]
			var p := player_scene.instantiate() as PlayerController
			p.team_id = t_id
			p.role = entry["role"]
			p.player_index = i
			p.ball_ref = ball_ref
			p.match_ref = self
			p.name = "Team%d_P%d" % [t_id, i]
			players_container.add_child(p)

			p.pass_requested.connect(_on_player_pass_requested)
			p.shot_charge_changed.connect(_on_player_shot_charge_changed.bind(p))
			if p.skill_ring != null:
				p.skill_ring.cooldown_updated.connect(_on_skill_cooldown_updated.bind(p))
				if camera_follow != null:
					p.skill_ring.skill_activated.connect(camera_follow.on_skill_activated)
				p.skill_ring.skill_activated.connect(_on_skill_activated)

			var raw_pos: Vector3 = entry["pos"]
			var world_pos := Vector3(raw_pos.x * attack_dir, 0.0, raw_pos.z)
			p.reset_for_kickoff(world_pos, Vector3(attack_dir, 0.0, 0.0))
			_players_by_team[t_id].append(p)

	# Pemain aktif awal: striker Tim 0
	var initial_squad: Array = _players_by_team[player_team_id]
	var initial_player := initial_squad[mini(2, initial_squad.size() - 1)] as PlayerController
	_assign_active_player(initial_player)

func _get_formation_offsets() -> Array[Dictionary]:
	if match_format == "5v5":
		return [
			{"role": GameConstants.Role.KEEPER,   "pos": Vector3(-16.2, 0.0,  0.0)},
			{"role": GameConstants.Role.DEFENDER, "pos": Vector3(-10.5, 0.0, -3.5)},
			{"role": GameConstants.Role.DEFENDER, "pos": Vector3(-10.5, 0.0,  3.5)},
			{"role": GameConstants.Role.WINGER,   "pos": Vector3( -5.0, 0.0, -5.8)},
			{"role": GameConstants.Role.STRIKER,  "pos": Vector3( -2.8, 0.0,  0.0)},
		]
	return [
		{"role": GameConstants.Role.KEEPER,   "pos": Vector3(-16.2, 0.0,  0.0)},
		{"role": GameConstants.Role.DEFENDER, "pos": Vector3( -8.5, 0.0,  2.2)},
		{"role": GameConstants.Role.STRIKER,  "pos": Vector3( -3.0, 0.0, -0.8)},
	]

func _reset_kickoff_positions() -> void:
	var formations := _get_formation_offsets()
	for t_id in [0, 1]:
		var attack_dir: float = GameConstants.get_team_info(t_id)["attack_dir"]
		for i in _players_by_team[t_id].size():
			var p := _players_by_team[t_id][i] as PlayerController
			var raw_pos: Vector3 = formations[i]["pos"]
			p.reset_for_kickoff(Vector3(raw_pos.x * attack_dir, 0.0, raw_pos.z), Vector3(attack_dir, 0.0, 0.0))
			if p.skill_ring != null:
				p.skill_ring.reset_cooldown()

	ball_ref.reset_ball(Vector3(0.0, GameConstants.BALL_RADIUS + 0.35, 0.0))
	var squad: Array = _players_by_team[player_team_id]
	_assign_active_player(squad[squad.size() - 1] as PlayerController)

func _assign_active_player(player: PlayerController) -> void:
	if _active_player != null:
		_active_player.set_controlled(false)
	_active_player = player
	_active_player.set_controlled(true)
	_active_player.set_touch_input(_last_touch_input)
	active_player_changed.emit(_active_player)
	if camera_follow != null:
		camera_follow.set_targets(_active_player, ball_ref)

# --- Signal Handlers ---

func _on_ball_goal_scored(scoring_team: int, _goal_group: StringName) -> void:
	if _state != GameConstants.MatchState.PLAYING:
		return
	_score[scoring_team] += 1
	score_updated.emit(_score[0], _score[1])
	var team_name: String = GameConstants.get_team_info(scoring_team)["name"]
	goal_banner_triggered.emit(scoring_team, team_name)
	if audio_pool != null and audio_pool.has_method("play_goal"):
		audio_pool.call("play_goal", ball_ref.global_position)
	if camera_follow != null:
		camera_follow.add_trauma(0.75)
	_set_state(GameConstants.MatchState.GOAL_CELEBRATION)
	_state_timer = goal_celebration_sec

func _on_ball_kicked(kicker: PlayerController, power_ratio: float) -> void:
	if kicker.animation_driver != null and kicker.animation_driver.has_method("play_kick"):
		kicker.animation_driver.call("play_kick")
	if audio_pool != null and audio_pool.has_method("play_kick"):
		audio_pool.call("play_kick", kicker.global_position, power_ratio)

func _on_ball_bounced(impact_speed: float) -> void:
	if audio_pool != null and audio_pool.has_method("play_bounce"):
		audio_pool.call("play_bounce", ball_ref.global_position, impact_speed)

func _on_skill_activated(caster: PlayerController, _radius: float) -> void:
	if caster.animation_driver != null and caster.animation_driver.has_method("play_skill"):
		caster.animation_driver.call("play_skill")
	if audio_pool != null and audio_pool.has_method("play_skill"):
		audio_pool.call("play_skill", caster.global_position)

func _on_ball_owner_changed(new_owner: PlayerController, _prev: PlayerController) -> void:
	if new_owner != null and new_owner.team_id == player_team_id:
		if new_owner != _active_player:
			_assign_active_player(new_owner)

func _on_player_pass_requested(passer: PlayerController) -> void:
	var teammates: Array[PlayerController] = []
	for p in _players_by_team[passer.team_id]:
		teammates.append(p as PlayerController)
	var receiver := ball_ref.pass_to_teammate(passer, teammates, _last_touch_input)
	if receiver != null and passer.team_id == player_team_id:
		_assign_active_player(receiver)

func _on_player_shot_charge_changed(ratio: float, sender: PlayerController) -> void:
	if sender == _active_player:
		shoot_charge_updated.emit(ratio)

func _on_skill_cooldown_updated(remaining: float, total: float, sender: PlayerController) -> void:
	if sender == _active_player:
		skill_cooldown_changed.emit(remaining, total)

func _set_state(new_state: GameConstants.MatchState) -> void:
	_state = new_state
	match_state_changed.emit(new_state)

func _finish_match() -> void:
	_set_state(GameConstants.MatchState.ENDED)
	var winner := -1
	if _score[0] > _score[1]:
		winner = 0
	elif _score[1] > _score[0]:
		winner = 1
	match_ended.emit(winner)

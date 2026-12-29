class_name CameraFollow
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
	fov = base_fov
	global_position = offset
	look_at(Vector3.ZERO, Vector3.UP)

func set_targets(player: PlayerController, ball: BallController) -> void:
	_player_target = player
	_ball_target = ball

func add_trauma(amount: float) -> void:
	_trauma = clampf(_trauma + amount, 0.0, 1.0)

func on_ball_kicked(_kicker: PlayerController, power_ratio: float) -> void:
	add_trauma(0.14 + power_ratio * 0.26)

func on_skill_activated(_caster: PlayerController, _radius: float) -> void:
	add_trauma(0.32)

func _physics_process(delta: float) -> void:
	var desired_focus := Vector3.ZERO
	var ball_speed := 0.0

	if _player_target != null and _ball_target != null:
		var player_pos := _player_target.global_position
		var ball_pos := _ball_target.global_position
		ball_speed = _ball_target.linear_velocity.length()
		var look_ahead := _ball_target.linear_velocity * look_ahead_factor
		look_ahead.y = 0.0
		desired_focus = player_pos.lerp(ball_pos + look_ahead.limit_length(4.5), ball_weight)
	elif _ball_target != null:
		desired_focus = _ball_target.global_position

	desired_focus.x = clampf(desired_focus.x, -bounds_x, bounds_x)
	desired_focus.z = clampf(desired_focus.z, -bounds_z, bounds_z)
	desired_focus.y = 0.0

	# Exponential smoothing bebas framerate
	var alpha := 1.0 - exp(-follow_damping * delta)
	_focus_point = _focus_point.lerp(desired_focus, alpha)

	# Screen shake trauma berbasis sinus cepat (ringan di CPU mobile)
	var shake_vec := Vector3.ZERO
	if _trauma > 0.0:
		_trauma = maxf(0.0, _trauma - trauma_decay * delta)
		_noise_time += delta * 42.0
		var strength := _trauma * _trauma * shake_max_offset
		shake_vec.x = sin(_noise_time * 1.13) * strength
		shake_vec.y = cos(_noise_time * 1.71) * strength * 0.65

	global_position = _focus_point + offset + shake_vec
	look_at(_focus_point, Vector3.UP)

	# FOV sedikit melebar saat bola melaju kencang
	var target_fov := lerpf(base_fov, max_fov, clampf(ball_speed / 24.0, 0.0, 1.0))
	fov = lerpf(fov, target_fov, clampf(4.0 * delta, 0.0, 1.0))

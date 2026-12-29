class_name SkillRing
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
	collision_layer = GameConstants.LAYER_SKILL_AREA
	collision_mask = GameConstants.LAYER_PLAYERS
	monitoring = false
	monitorable = false
	ring_mesh.visible = false
	_sync_cylinder_radius()
	body_entered.connect(_on_body_entered)

func configure(caster: PlayerController, team_id: int) -> void:
	_caster = caster
	_team_id = team_id

func _process(delta: float) -> void:
	if _cooldown_left > 0.0:
		_cooldown_left = maxf(0.0, _cooldown_left - delta)
		cooldown_updated.emit(_cooldown_left, cooldown_duration)

func can_cast() -> bool:
	return _cooldown_left <= 0.0

func get_cooldown_ratio() -> float:
	if cooldown_duration <= 0.0:
		return 0.0
	return clampf(_cooldown_left / cooldown_duration, 0.0, 1.0)

func reset_cooldown() -> void:
	_cooldown_left = 0.0
	monitoring = false
	ring_mesh.visible = false
	if _active_tween != null and _active_tween.is_valid():
		_active_tween.kill()
	cooldown_updated.emit(0.0, cooldown_duration)

func activate(world_pos: Vector3) -> bool:
	if not can_cast():
		return false

	_cooldown_left = cooldown_duration
	_hit_cache.clear()
	global_position = Vector3(world_pos.x, 0.05, world_pos.z)
	monitoring = true

	_play_ring_effect()
	_scan_enemies_now()
	skill_activated.emit(_caster, radius)
	cooldown_updated.emit(_cooldown_left, cooldown_duration)

	# Matikan area monitoring segera setelah gelombang selesai agar hemat CPU
	get_tree().create_timer(0.32).timeout.connect(func():
		monitoring = false
	)
	return true

func _scan_enemies_now() -> void:
	# Fallback scan jarak agar musuh yang sudah berada di dalam ring tetap kena pada frame ke-0
	for node in get_tree().get_nodes_in_group(GameConstants.GROUP_PLAYERS):
		if node is PlayerController:
			var candidate := node as PlayerController
			if candidate.global_position.distance_to(global_position) <= radius:
				_try_apply_impact(candidate)

func _on_body_entered(body: Node3D) -> void:
	if body is PlayerController:
		_try_apply_impact(body as PlayerController)

func _try_apply_impact(target: PlayerController) -> void:
	if target == _caster or target.team_id == _team_id:
		return
	var id := target.get_instance_id()
	if _hit_cache.has(id):
		return
	_hit_cache[id] = true

	var push_dir := target.global_position - global_position
	push_dir.y = 0.0
	if push_dir.length_squared() < 0.001:
		push_dir = Vector3.RIGHT
	push_dir = push_dir.normalized()

	var impulse := push_dir * knockback_speed
	target.apply_stun(stun_duration, impulse)
	enemy_hit.emit(target, push_dir)

func _play_ring_effect() -> void:
	if _active_tween != null and _active_tween.is_valid():
		_active_tween.kill()

	ring_mesh.visible = true
	ring_mesh.scale = Vector3(0.25, 1.0, 0.25)

	var mat := ring_mesh.get_active_material(0) as StandardMaterial3D
	if mat != null:
		var team_accent: Color = GameConstants.get_team_info(_team_id)["accent"]
		mat.albedo_color = Color(team_accent.r, team_accent.g, team_accent.b, 0.85)

	if dust_burst != null:
		dust_burst.restart()

	_active_tween = create_tween().set_parallel(true)
	var target_scale := radius / 1.0
	_active_tween.tween_property(ring_mesh, "scale", Vector3(target_scale, 1.0, target_scale), 0.34).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	if mat != null:
		_active_tween.tween_property(mat, "albedo_color:a", 0.0, 0.38).set_ease(Tween.EASE_IN)
	_active_tween.chain().tween_callback(func():
		ring_mesh.visible = false
	)

func _sync_cylinder_radius() -> void:
	if collision_shape != null and collision_shape.shape is CylinderShape3D:
		var cyl := collision_shape.shape as CylinderShape3D
		cyl.radius = radius

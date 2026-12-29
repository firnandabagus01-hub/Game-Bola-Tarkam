extends Node
class_name PlayerAnimationDriver

@export var animation_player_path: NodePath
@export var idle_animation: StringName = &"Idle"
@export var jog_animation: StringName = &"Jog"
@export var sprint_animation: StringName = &"Sprint"
@export var kick_animation: StringName = &"Kick"
@export var skill_animation: StringName = &"Skill"
@export var max_run_speed: float = 9.2

var _animation_player: AnimationPlayer
var _animation_tree: AnimationTree
var _has_kick_layer := false
var _has_skill_layer := false

func _ready() -> void:
	_animation_player = _resolve_animation_player()
	if _animation_player == null:
		push_warning("PlayerAnimationDriver: AnimationPlayer glTF belum dipasang; animasi dilewati dengan aman.")
		return
	_build_animation_tree()

func _resolve_animation_player() -> AnimationPlayer:
	if not animation_player_path.is_empty():
		return get_node_or_null(animation_player_path) as AnimationPlayer
	var owner := get_parent()
	if owner == null:
		return null
	return owner.find_child("AnimationPlayer", true, false) as AnimationPlayer

func _build_animation_tree() -> void:
	var available := _animation_player.get_animation_list()
	if available.is_empty():
		push_warning("PlayerAnimationDriver: AnimationPlayer belum memiliki klip.")
		return

	var fallback: StringName = available[0]
	var idle_clip := _pick_clip(idle_animation, fallback)
	var jog_clip := _pick_clip(jog_animation, idle_clip)
	var sprint_clip := _pick_clip(sprint_animation, jog_clip)

	var locomotion := AnimationNodeBlendSpace1D.new()
	locomotion.min_space = 0.0
	locomotion.max_space = 1.0
	_add_blend_point(locomotion, idle_clip, 0.0)
	_add_blend_point(locomotion, jog_clip, 0.55)
	_add_blend_point(locomotion, sprint_clip, 1.0)

	var blend_tree := AnimationNodeBlendTree.new()
	blend_tree.add_node("Locomotion", locomotion, Vector2(0.0, 0.0))
	var output_node := "Locomotion"

	if _animation_player.has_animation(kick_animation):
		_add_one_shot(blend_tree, "KickOneShot", "KickAnimation", kick_animation, Vector2(260.0, -100.0), output_node)
		output_node = "KickOneShot"
		_has_kick_layer = true

	if _animation_player.has_animation(skill_animation):
		_add_one_shot(blend_tree, "SkillOneShot", "SkillAnimation", skill_animation, Vector2(500.0, 100.0), output_node)
		output_node = "SkillOneShot"
		_has_skill_layer = true

	blend_tree.connect_node("output", 0, output_node)
	_animation_tree = AnimationTree.new()
	_animation_tree.name = "AnimationTree"
	_animation_tree.tree_root = blend_tree
	add_child(_animation_tree)
	_animation_tree.anim_player = _animation_tree.get_path_to(_animation_player)
	_animation_tree.active = true

func _pick_clip(preferred: StringName, fallback: StringName) -> StringName:
	return preferred if _animation_player.has_animation(preferred) else fallback

func _add_blend_point(space: AnimationNodeBlendSpace1D, clip_name: StringName, position: float) -> void:
	var clip := AnimationNodeAnimation.new()
	clip.animation = clip_name
	space.add_blend_point(clip, position)

func _add_one_shot(
	blend_tree: AnimationNodeBlendTree,
	node_name: String,
	animation_node_name: String,
	clip_name: StringName,
	position: Vector2,
	base_node: String
) -> void:
	var one_shot := AnimationNodeOneShot.new()
	var clip := AnimationNodeAnimation.new()
	clip.animation = clip_name
	blend_tree.add_node(node_name, one_shot, position)
	blend_tree.add_node(animation_node_name, clip, position + Vector2(0.0, 180.0))
	blend_tree.connect_node(node_name, 0, base_node)
	blend_tree.connect_node(node_name, 1, animation_node_name)

func set_locomotion(speed: float, sprinting: bool = false) -> void:
	if _animation_tree == null:
		return
	var ratio := clampf(speed / maxf(max_run_speed, 0.1), 0.0, 1.0)
	if speed <= 0.12:
		ratio = 0.0
	elif sprinting:
		ratio = maxf(ratio, 0.72)
	_animation_tree.set("parameters/Locomotion/blend_position", ratio)

func play_kick() -> void:
	if _animation_tree != null and _has_kick_layer:
		_animation_tree.set("parameters/KickOneShot/request", AnimationNodeOneShot.ONE_SHOT_REQUEST_FIRE)

func play_skill() -> void:
	if _animation_tree != null and _has_skill_layer:
		_animation_tree.set("parameters/SkillOneShot/request", AnimationNodeOneShot.ONE_SHOT_REQUEST_FIRE)

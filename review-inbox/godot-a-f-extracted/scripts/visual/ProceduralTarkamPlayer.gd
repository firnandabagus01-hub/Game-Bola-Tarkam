extends Node3D
class_name ProceduralTarkamPlayer

@export_range(0, 1, 1) var team_id: int = 0
@export_range(0.7, 1.3, 0.05) var model_scale: float = 1.0

var _animation_player: AnimationPlayer

func _ready() -> void:
	_sync_team_identity()
	scale = Vector3.ONE * model_scale
	_build_character()
	_build_animations()

func _sync_team_identity() -> void:
	# PlayerVisual adalah child langsung PlayerController; ambil identitas dari parent itu.
	var controller := get_parent()
	if controller == null:
		return
	for property in controller.get_property_list():
		if String(property.name) == "team_id":
			team_id = int(controller.get("team_id"))
			return

func _build_character() -> void:
	var jersey_color := Color("#c83e2b") if team_id == 0 else Color("#2e7d54")
	var shorts_color := Color("#292321") if team_id == 0 else Color("#192920")
	var skin_color := Color("#a96f48")
	var hair_color := Color("#211a17")
	var shoe_color := Color("#171615")
	var accent_color := Color("#f2c14e") if team_id == 0 else Color("#f3efe8")

	var body := Node3D.new()
	body.name = "BodyRoot"
	add_child(body)

	_add_capsule(body, "Torso", 0.27, 0.78, Vector3(0.0, 1.12, 0.0), jersey_color)
	_add_box(body, "Shorts", Vector3(0.48, 0.28, 0.32), Vector3(0.0, 0.69, 0.0), shorts_color)
	_add_box(body, "JerseyStripe", Vector3(0.055, 0.52, 0.025), Vector3(0.0, 1.12, -0.268), accent_color)

	var head := Node3D.new()
	head.name = "Head"
	head.position = Vector3(0.0, 1.68, 0.0)
	body.add_child(head)
	_add_sphere(head, "Face", 0.205, Vector3.ZERO, skin_color)
	_add_sphere(head, "Hair", 0.213, Vector3(0.0, 0.105, 0.015), hair_color)
	_add_sphere(head, "EyeLeft", 0.022, Vector3(-0.072, 0.018, -0.183), Color("#211b18"))
	_add_sphere(head, "EyeRight", 0.022, Vector3(0.072, 0.018, -0.183), Color("#211b18"))

	var left_arm := Node3D.new()
	left_arm.name = "LeftArm"
	left_arm.position = Vector3(-0.34, 1.34, 0.0)
	body.add_child(left_arm)
	_add_capsule(left_arm, "UpperArm", 0.105, 0.53, Vector3(0.0, -0.25, 0.0), jersey_color)
	_add_sphere(left_arm, "Hand", 0.09, Vector3(0.0, -0.52, 0.0), skin_color)

	var right_arm := Node3D.new()
	right_arm.name = "RightArm"
	right_arm.position = Vector3(0.34, 1.34, 0.0)
	body.add_child(right_arm)
	_add_capsule(right_arm, "UpperArm", 0.105, 0.53, Vector3(0.0, -0.25, 0.0), jersey_color)
	_add_sphere(right_arm, "Hand", 0.09, Vector3(0.0, -0.52, 0.0), skin_color)

	var left_leg := Node3D.new()
	left_leg.name = "LeftLeg"
	left_leg.position = Vector3(-0.14, 0.58, 0.0)
	body.add_child(left_leg)
	_add_capsule(left_leg, "LowerBody", 0.13, 0.62, Vector3(0.0, -0.30, 0.0), shorts_color)
	_add_box(left_leg, "Shoe", Vector3(0.22, 0.12, 0.36), Vector3(0.0, -0.59, -0.09), shoe_color)

	var right_leg := Node3D.new()
	right_leg.name = "RightLeg"
	right_leg.position = Vector3(0.14, 0.58, 0.0)
	body.add_child(right_leg)
	_add_capsule(right_leg, "LowerBody", 0.13, 0.62, Vector3(0.0, -0.30, 0.0), shorts_color)
	_add_box(right_leg, "Shoe", Vector3(0.22, 0.12, 0.36), Vector3(0.0, -0.59, -0.09), shoe_color)

func _add_capsule(parent: Node3D, node_name: String, radius: float, height: float, local_pos: Vector3, color: Color) -> void:
	var mesh := CapsuleMesh.new()
	mesh.radius = radius
	mesh.height = height
	mesh.radial_segments = 7
	mesh.rings = 3
	var instance := MeshInstance3D.new()
	instance.name = node_name
	instance.mesh = mesh
	instance.material_override = _make_material(color)
	instance.position = local_pos
	parent.add_child(instance)

func _add_sphere(parent: Node3D, node_name: String, radius: float, local_pos: Vector3, color: Color) -> void:
	var mesh := SphereMesh.new()
	mesh.radius = radius
	mesh.height = radius * 2.0
	mesh.radial_segments = 8
	mesh.rings = 4
	var instance := MeshInstance3D.new()
	instance.name = node_name
	instance.mesh = mesh
	instance.material_override = _make_material(color)
	instance.position = local_pos
	parent.add_child(instance)

func _add_box(parent: Node3D, node_name: String, dimensions: Vector3, local_pos: Vector3, color: Color) -> void:
	var mesh := BoxMesh.new()
	mesh.size = dimensions
	var instance := MeshInstance3D.new()
	instance.name = node_name
	instance.mesh = mesh
	instance.material_override = _make_material(color)
	instance.position = local_pos
	parent.add_child(instance)

func _make_material(color: Color) -> StandardMaterial3D:
	var material := StandardMaterial3D.new()
	material.albedo_color = color
	material.roughness = 0.86
	return material

func _build_animations() -> void:
	_animation_player = AnimationPlayer.new()
	_animation_player.name = "AnimationPlayer"
	_animation_player.root_node = NodePath("..")
	add_child(_animation_player)

	var library := AnimationLibrary.new()
	library.add_animation("Idle", _make_idle_animation())
	library.add_animation("Jog", _make_run_animation(0.64, 0.56, 0.44))
	library.add_animation("Sprint", _make_run_animation(0.46, 0.82, 0.68))
	library.add_animation("Kick", _make_kick_animation())
	library.add_animation("Skill", _make_skill_animation())
	_animation_player.add_animation_library("", library)

func _make_idle_animation() -> Animation:
	var animation := Animation.new()
	animation.length = 1.4
	animation.loop_mode = Animation.LOOP_LINEAR
	_add_euler_track(animation, "BodyRoot/LeftArm", [Vector4(0.0, 0.0, 0.0, 0.0), Vector4(0.7, 0.0, 0.0, 0.035), Vector4(1.4, 0.0, 0.0, 0.0)])
	_add_euler_track(animation, "BodyRoot/RightArm", [Vector4(0.0, 0.0, 0.0, 0.0), Vector4(0.7, 0.0, 0.0, -0.035), Vector4(1.4, 0.0, 0.0, 0.0)])
	_add_position_track(animation, "BodyRoot", [Vector4(0.0, 0.0, 0.0, 0.0), Vector4(0.7, 0.0, 0.025, 0.0), Vector4(1.4, 0.0, 0.0, 0.0)])
	return animation

func _make_run_animation(duration: float, leg_swing: float, arm_swing: float) -> Animation:
	var animation := Animation.new()
	animation.length = duration
	animation.loop_mode = Animation.LOOP_LINEAR
	var half := duration * 0.5
	_add_euler_track(animation, "BodyRoot/LeftLeg", [Vector4(0.0, -leg_swing, 0.0, 0.0), Vector4(half, leg_swing, 0.0, 0.0), Vector4(duration, -leg_swing, 0.0, 0.0)])
	_add_euler_track(animation, "BodyRoot/RightLeg", [Vector4(0.0, leg_swing, 0.0, 0.0), Vector4(half, -leg_swing, 0.0, 0.0), Vector4(duration, leg_swing, 0.0, 0.0)])
	_add_euler_track(animation, "BodyRoot/LeftArm", [Vector4(0.0, arm_swing, 0.0, 0.0), Vector4(half, -arm_swing, 0.0, 0.0), Vector4(duration, arm_swing, 0.0, 0.0)])
	_add_euler_track(animation, "BodyRoot/RightArm", [Vector4(0.0, -arm_swing, 0.0, 0.0), Vector4(half, arm_swing, 0.0, 0.0), Vector4(duration, -arm_swing, 0.0, 0.0)])
	_add_position_track(animation, "BodyRoot", [Vector4(0.0, 0.0, 0.0, 0.0), Vector4(half, 0.0, 0.055, 0.0), Vector4(duration, 0.0, 0.0, 0.0)])
	return animation

func _make_kick_animation() -> Animation:
	var animation := Animation.new()
	animation.length = 0.58
	_add_euler_track(animation, "BodyRoot/RightLeg", [Vector4(0.0, 0.0, 0.0, 0.0), Vector4(0.22, -1.18, 0.0, 0.0), Vector4(0.38, 0.16, 0.0, 0.0), Vector4(0.58, 0.0, 0.0, 0.0)])
	_add_euler_track(animation, "BodyRoot/LeftArm", [Vector4(0.0, 0.0, 0.0, 0.0), Vector4(0.22, 0.0, 0.0, 0.35), Vector4(0.58, 0.0, 0.0, 0.0)])
	return animation

func _make_skill_animation() -> Animation:
	var animation := Animation.new()
	animation.length = 0.72
	_add_euler_track(animation, "BodyRoot/LeftArm", [Vector4(0.0, 0.0, 0.0, 0.0), Vector4(0.24, 0.0, 0.0, 1.0), Vector4(0.52, 0.0, 0.0, 0.8), Vector4(0.72, 0.0, 0.0, 0.0)])
	_add_euler_track(animation, "BodyRoot/RightArm", [Vector4(0.0, 0.0, 0.0, 0.0), Vector4(0.24, 0.0, 0.0, -1.0), Vector4(0.52, 0.0, 0.0, -0.8), Vector4(0.72, 0.0, 0.0, 0.0)])
	_add_euler_track(animation, "BodyRoot", [Vector4(0.0, 0.0, 0.0, 0.0), Vector4(0.24, -0.12, 0.0, 0.0), Vector4(0.72, 0.0, 0.0, 0.0)])
	return animation

func _add_euler_track(animation: Animation, node_path: String, keys: Array[Vector4]) -> void:
	var track := animation.add_track(Animation.TYPE_VALUE)
	animation.track_set_path(track, NodePath(node_path + ":rotation"))
	for key in keys:
		animation.track_insert_key(track, key.x, Vector3(key.y, key.z, key.w))

func _add_position_track(animation: Animation, node_path: String, keys: Array[Vector4]) -> void:
	var track := animation.add_track(Animation.TYPE_VALUE)
	animation.track_set_path(track, NodePath(node_path + ":position"))
	for key in keys:
		animation.track_insert_key(track, key.x, Vector3(key.y, key.z, key.w))

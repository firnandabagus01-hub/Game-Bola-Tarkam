import type { GdScriptFile } from './godotScripts';

export const GODOT_PHASE_D_SCRIPTS: GdScriptFile[] = [
  {
    id: 'player_animation_driver',
    filename: 'PlayerAnimationDriver.gd',
    resPath: 'res://scripts/visual/PlayerAnimationDriver.gd',
    zipPath: 'scripts/visual/PlayerAnimationDriver.gd',
    role: 'Child PlayerController / VisualRoot',
    nodeType: 'Node',
    summary: 'Membangun AnimationTree BlendSpace1D untuk Idle/Jog/Sprint dan lapisan OneShot Kick/Skill dari klip AnimationPlayer glTF yang dipasang.',
    dependencies: ['PlayerController', 'AnimationPlayer dari model glTF'],
    code: String.raw`extends Node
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
`,
  },
  {
    id: 'match_audio_pool',
    filename: 'MatchAudioPool.gd',
    resPath: 'res://scripts/audio/MatchAudioPool.gd',
    zipPath: 'scripts/audio/MatchAudioPool.gd',
    role: 'Node audio pool pada Main.tscn',
    nodeType: 'Node',
    summary: 'Pool AudioStreamPlayer3D yang dapat dipakai ulang untuk peluit, tendangan, pantulan bola, jurus, dan sorakan gol tanpa membuat player audio baru saat pertandingan.',
    dependencies: ['MatchController', 'AudioStream .ogg/.wav yang dipasang melalui Inspector'],
    code: String.raw`extends Node
class_name MatchAudioPool

@export_range(1, 24, 1) var pool_size: int = 8
@export var max_distance: float = 42.0
@export var whistle_stream: AudioStream
@export var kick_stream: AudioStream
@export var bounce_stream: AudioStream
@export var skill_stream: AudioStream
@export var goal_stream: AudioStream

var _players: Array[AudioStreamPlayer3D] = []
var _started_at: Dictionary = {}

func _ready() -> void:
	_load_default_streams()
	for index in range(maxi(1, pool_size)):
		var player := AudioStreamPlayer3D.new()
		player.name = "SFXPlayer_%02d" % index
		player.max_distance = max_distance
		player.unit_size = 8.0
		add_child(player)
		_players.append(player)
		_started_at[player] = 0

func _load_default_streams() -> void:
	if whistle_stream == null and ResourceLoader.exists("res://assets/audio/whistle.wav"):
		whistle_stream = load("res://assets/audio/whistle.wav") as AudioStream
	if kick_stream == null and ResourceLoader.exists("res://assets/audio/kick.wav"):
		kick_stream = load("res://assets/audio/kick.wav") as AudioStream
	if bounce_stream == null and ResourceLoader.exists("res://assets/audio/bounce.wav"):
		bounce_stream = load("res://assets/audio/bounce.wav") as AudioStream
	if skill_stream == null and ResourceLoader.exists("res://assets/audio/skill.wav"):
		skill_stream = load("res://assets/audio/skill.wav") as AudioStream
	if goal_stream == null and ResourceLoader.exists("res://assets/audio/goal.wav"):
		goal_stream = load("res://assets/audio/goal.wav") as AudioStream

func play_whistle(world_position: Vector3) -> bool:
	return _play_stream(whistle_stream, world_position, -3.0, 1.0)

func play_kick(world_position: Vector3, power_ratio: float = 0.5) -> bool:
	var power := clampf(power_ratio, 0.0, 1.0)
	return _play_stream(kick_stream, world_position, lerpf(-10.0, -1.5, power), lerpf(0.96, 1.06, power))

func play_bounce(world_position: Vector3, impact_speed: float) -> bool:
	var intensity := clampf(impact_speed / 18.0, 0.0, 1.0)
	return _play_stream(bounce_stream, world_position, lerpf(-20.0, -7.0, intensity), lerpf(0.92, 1.12, intensity))

func play_skill(world_position: Vector3) -> bool:
	return _play_stream(skill_stream, world_position, -5.0, 1.0)

func play_goal(world_position: Vector3) -> bool:
	return _play_stream(goal_stream, world_position, -1.0, 1.0)

func _play_stream(stream: AudioStream, world_position: Vector3, volume_db: float, pitch: float) -> bool:
	if stream == null or _players.is_empty():
		return false

	var selected: AudioStreamPlayer3D = null
	for player in _players:
		if not player.playing:
			selected = player
			break

	if selected == null:
		selected = _players[0]
		for player in _players:
			if int(_started_at.get(player, 0)) < int(_started_at.get(selected, 0)):
				selected = player

	selected.stop()
	selected.stream = stream
	selected.global_position = world_position
	selected.volume_db = volume_db
	selected.pitch_scale = pitch
	_started_at[selected] = Time.get_ticks_msec()
	selected.play()
	return true
`,
  },
  {
    id: 'procedural_tarkam_player',
    filename: 'ProceduralTarkamPlayer.gd',
    resPath: 'res://scripts/visual/ProceduralTarkamPlayer.gd',
    zipPath: 'scripts/visual/ProceduralTarkamPlayer.gd',
    role: 'Scene PlayerVisual.tscn di bawah VisualRoot',
    nodeType: 'Node3D',
    summary: 'Model pemain kampung low-poly prosedural dengan warna jersey tim dan klip Idle/Jog/Sprint/Kick/Skill yang dibuat melalui AnimationPlayer.',
    dependencies: ['PlayerController.team_id', 'PlayerAnimationDriver'],
    code: String.raw`extends Node3D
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
`,
  },
];

export const GODOT_PHASE_D_FILES = [
  {
    path: 'scenes/PlayerVisual.tscn',
    content: `[gd_scene load_steps=2 format=3]

[ext_resource type="Script" path="res://scripts/visual/ProceduralTarkamPlayer.gd" id="1_visual"]

[node name="PlayerVisual" type="Node3D"]
script = ExtResource("1_visual")
`,
  },
];

export const GODOT_PHASE_D_README = `# Fase D — Visual, Animasi & Audio Tarkam

## Penggerak animasi pemain

1. Tambahkan scene res://scenes/PlayerVisual.tscn sebagai child VisualRoot pada PlayerController. Scene ini menyediakan karakter kampung low-poly prosedural dengan warna jersey sesuai team_id serta klip Idle/Jog/Sprint/Kick/Skill.
2. Tambahkan PlayerAnimationDriver.gd sebagai child PlayerController.
3. Biarkan animation_player_path kosong agar driver menemukan AnimationPlayer pada PlayerVisual, atau isi path jika memakai model glTF/GLB sendiri.
4. Jika memakai model glTF/GLB sendiri, sesuaikan nama klip Idle, Jog, Sprint, Kick, dan Skill pada Inspector.
5. Assign node driver ke properti PlayerController.animation_driver.

Driver membangun AnimationTree dengan BlendSpace1D untuk locomotion dan OneShot layer untuk tendangan/jurus. Model prosedural menjadi fallback siap pakai; model glTF/GLB tetap dapat menggantikannya.

## Audio pertandingan

1. Tambahkan MatchAudioPool.gd sebagai Node pada Main.tscn.
2. Assign stream SFX peluit, tendangan, pantulan bola, jurus, dan sorakan gol pada Inspector.
3. Assign node tersebut ke MatchController.audio_pool.

Pool membuat AudioStreamPlayer3D sekali saat _ready dan menggunakan ulang player yang tersedia. Jika stream belum diisi, pemanggilan SFX dilewati dengan aman.

## Aset SFX bawaan siap pakai

Paket ZIP kini sudah menyertakan 5 berkas SFX 16-bit PCM \`.wav\` di \`res://assets/audio/\` (\`whistle.wav\`, \`kick.wav\`, \`bounce.wav\`, \`skill.wav\`, dan \`goal.wav\`) yang langsung dihubungkan pada \`Main.tscn\` serta memiliki fallback \`ResourceLoader\` otomatis di \`MatchAudioPool.gd\`.

Karakter low-poly dan klip animasi prosedural juga sudah disertakan. Anda tetap dapat mengganti file \`.wav\` dengan rekaman \`.ogg\` final maupun model glTF/GLB kustom melalui Inspector kapan saja. Uji visual, mixing audio, dan performa akhir tetap perlu dilakukan di perangkat Android nyata.
`;

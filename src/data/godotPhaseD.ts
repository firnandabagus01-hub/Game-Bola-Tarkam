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
	for index in range(maxi(1, pool_size)):
		var player := AudioStreamPlayer3D.new()
		player.name = "SFXPlayer_%02d" % index
		player.max_distance = max_distance
		player.unit_size = 8.0
		add_child(player)
		_players.append(player)
		_started_at[player] = 0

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
];

export const GODOT_PHASE_D_README = `# Fase D — Visual, Animasi & Audio Tarkam

## Penggerak animasi pemain

1. Impor model karakter glTF/GLB yang memiliki node AnimationPlayer.
2. Tambahkan PlayerAnimationDriver.gd sebagai child PlayerController.
3. Isi animation_player_path menuju AnimationPlayer pada model, atau biarkan kosong jika node dapat ditemukan dengan nama AnimationPlayer.
4. Sesuaikan nama klip Idle, Jog, Sprint, Kick, dan Skill pada Inspector dengan nama klip dari model.
5. Assign node driver ke properti PlayerController.animation_driver.

Driver membangun AnimationTree dengan BlendSpace1D untuk locomotion dan OneShot layer untuk tendangan/jurus. Jika model atau klip belum tersedia, driver memberi warning dan gameplay tetap berjalan tanpa crash.

## Audio pertandingan

1. Tambahkan MatchAudioPool.gd sebagai Node pada Main.tscn.
2. Assign stream SFX peluit, tendangan, pantulan bola, jurus, dan sorakan gol pada Inspector.
3. Assign node tersebut ke MatchController.audio_pool.

Pool membuat AudioStreamPlayer3D sekali saat _ready dan menggunakan ulang player yang tersedia. Jika stream belum diisi, pemanggilan SFX dilewati dengan aman.

## Batas paket

Kode pipeline dan koneksi event disediakan di Fase D. Model glTF serta rekaman SFX asli belum disertakan; gunakan aset berlisensi/rekaman milik sendiri. Uji animasi, mixing audio, dan performa akhir tetap harus dilakukan di perangkat Android.
`;

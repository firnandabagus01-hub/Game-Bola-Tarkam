extends Node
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

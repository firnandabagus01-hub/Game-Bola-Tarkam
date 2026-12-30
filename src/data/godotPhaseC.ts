import type { GdScriptFile } from './godotScripts';

export const GODOT_PHASE_C_SCRIPTS: GdScriptFile[] = [
  {
    id: 'touch_hud',
    filename: 'TouchHUD.gd',
    resPath: 'res://ui/TouchHUD.gd',
    zipPath: 'ui/TouchHUD.gd',
    role: 'CanvasLayer pada Main.tscn',
    nodeType: 'CanvasLayer',
    summary: 'HUD Android responsif dengan joystick multi-touch, tombol OPER/GANTI, charge TEMBAK, JURUS, jeda, modal rematch, scoreboard, dan indikator cooldown.',
    dependencies: ['MatchContracts', 'MatchController'],
    code: String.raw`extends CanvasLayer
class_name TouchHUD

signal joystick_moved(vec: Vector2)
signal pass_switch_pressed()
signal shoot_pressed()
signal shoot_released()
signal skill_pressed()
signal pause_toggled(paused: bool)
signal rematch_pressed()

@export var safe_margin: float = 24.0
@export var joystick_size: float = 148.0
@export var action_button_size: float = 78.0

var _root: Control
var _joystick_base: Panel
var _joystick_knob: Panel
var _score_label: Label
var _timer_label: Label
var _crest_left: TextureRect
var _crest_right: TextureRect
var _charge_bar: ProgressBar
var _cooldown_bar: ProgressBar
var _goal_banner: Label
var _modal: Panel
var _modal_title: Label
var _resume_button: Panel
var _rematch_button: Panel
var _buttons: Dictionary = {}
var _pointer_targets: Dictionary = {}
var _paused := false
var _match_finished := false
var _mouse_down := false
var _team_0_short := "MANGGIS"
var _team_1_short := "SALAK"
var _last_score_0 := 0
var _last_score_1 := 0

func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	_build_hud()
	get_viewport().size_changed.connect(_layout_hud)
	_layout_hud()

func _notification(what: int) -> void:
	if what == NOTIFICATION_APPLICATION_FOCUS_OUT:
		for pointer_id in _pointer_targets.keys():
			_pointer_up(pointer_id)

func _build_hud() -> void:
	_root = Control.new()
	_root.name = "Root"
	_root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_root)

	_score_label = _make_label("Score", 22, HORIZONTAL_ALIGNMENT_CENTER)
	_crest_left = _make_crest("CrestManggis", "res://ui/Crests/kp_manggis.svg")
	_crest_right = _make_crest("CrestSalak", "res://ui/Crests/kp_salak.svg")
	_timer_label = _make_label("Timer", 20, HORIZONTAL_ALIGNMENT_CENTER)
	_goal_banner = _make_label("GoalBanner", 25, HORIZONTAL_ALIGNMENT_CENTER)
	_goal_banner.visible = false
	_charge_bar = _make_bar("ShootCharge")
	_cooldown_bar = _make_bar("SkillCooldown")

	_joystick_base = _make_panel("JoystickBase", Color(0.10, 0.09, 0.08, 0.48), 100)
	_root.add_child(_joystick_base)
	_joystick_knob = _make_panel("JoystickKnob", Color(0.92, 0.86, 0.75, 0.82), 100)
	_joystick_base.add_child(_joystick_knob)

	_add_action_button("pass", "OPER\n/GANTI", Color(0.18, 0.43, 0.31, 0.86))
	_add_action_button("shoot", "TEMBAK", Color(0.78, 0.25, 0.16, 0.92))
	_add_action_button("skill", "JURUS", Color(0.67, 0.43, 0.16, 0.90))
	_add_action_button("pause", "Ⅱ", Color(0.12, 0.12, 0.12, 0.78))

	_modal = _make_panel("MatchModal", Color(0.06, 0.055, 0.05, 0.96), 18)
	_root.add_child(_modal)
	_modal.visible = false
	_modal_title = Label.new()
	_modal_title.name = "ModalTitle"
	_modal_title.add_theme_font_size_override("font_size", 24)
	_modal_title.add_theme_color_override("font_color", Color(1.0, 0.96, 0.88))
	_modal_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_modal_title.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	_modal_title.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_modal.add_child(_modal_title)
	_resume_button = _make_panel("ResumeButton", Color(0.16, 0.43, 0.29, 1.0), 10)
	_modal.add_child(_resume_button)
	_add_panel_label(_resume_button, "LANJUT", 16)
	_rematch_button = _make_panel("RematchButton", Color(0.72, 0.25, 0.16, 1.0), 10)
	_modal.add_child(_rematch_button)
	_add_panel_label(_rematch_button, "MAIN LAGI", 16)

func _make_label(node_name: String, font_size: int, alignment: int) -> Label:
	var label := Label.new()
	label.name = node_name
	label.add_theme_font_size_override("font_size", font_size)
	label.add_theme_color_override("font_color", Color(1.0, 0.96, 0.88))
	label.horizontal_alignment = alignment
	label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_root.add_child(label)
	return label

func _make_crest(node_name: String, resource_path: String) -> TextureRect:
	var crest := TextureRect.new()
	crest.name = node_name
	crest.texture = load(resource_path) as Texture2D
	crest.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	crest.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	crest.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_root.add_child(crest)
	return crest

func _make_bar(node_name: String) -> ProgressBar:
	var bar := ProgressBar.new()
	bar.name = node_name
	bar.min_value = 0.0
	bar.max_value = 1.0
	bar.value = 0.0
	bar.show_percentage = false
	bar.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_root.add_child(bar)
	return bar

func _make_panel(node_name: String, color: Color, radius: int) -> Panel:
	var panel := Panel.new()
	panel.name = node_name
	panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var style := StyleBoxFlat.new()
	style.bg_color = color
	style.corner_radius_top_left = radius
	style.corner_radius_top_right = radius
	style.corner_radius_bottom_left = radius
	style.corner_radius_bottom_right = radius
	style.border_width_left = 1
	style.border_width_top = 1
	style.border_width_right = 1
	style.border_width_bottom = 1
	style.border_color = Color(1.0, 0.91, 0.76, 0.28)
	panel.add_theme_stylebox_override("panel", style)
	return panel

func _add_action_button(button_id: String, caption: String, color: Color) -> void:
	var panel := _make_panel("Button_" + button_id, color, 100)
	_root.add_child(panel)
	var label := Label.new()
	label.text = caption
	label.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	label.add_theme_font_size_override("font_size", 14)
	label.add_theme_color_override("font_color", Color.WHITE)
	label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	panel.add_child(label)
	_buttons[button_id] = panel

func _add_panel_label(panel: Panel, caption: String, font_size: int) -> void:
	var label := Label.new()
	label.text = caption
	label.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	label.add_theme_font_size_override("font_size", font_size)
	label.add_theme_color_override("font_color", Color.WHITE)
	label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	panel.add_child(label)

func _get_safe_insets(viewport_size: Vector2) -> Dictionary:
	var window_size := Vector2(DisplayServer.window_get_size())
	var safe := Rect2(DisplayServer.get_display_safe_area())
	if window_size.x <= 0.0 or window_size.y <= 0.0 or safe.size.x <= 0.0 or safe.size.y <= 0.0:
		return {"left": safe_margin, "right": safe_margin, "top": safe_margin * 0.55, "bottom": safe_margin}
	var sx := viewport_size.x / window_size.x
	var sy := viewport_size.y / window_size.y
	return {
		"left": maxf(safe_margin, safe.position.x * sx + 8.0),
		"right": maxf(safe_margin, (window_size.x - safe.end.x) * sx + 8.0),
		"top": maxf(safe_margin * 0.55, safe.position.y * sy + 6.0),
		"bottom": maxf(safe_margin, (window_size.y - safe.end.y) * sy + 8.0),
	}

func _layout_hud() -> void:
	if _root == null:
		return
	var size := get_viewport().get_visible_rect().size
	var insets := _get_safe_insets(size)
	var left_pad: float = insets["left"]
	var right_pad: float = insets["right"]
	var top_pad: float = insets["top"]
	var bottom_pad: float = insets["bottom"]
	var action := action_button_size
	_score_label.position = Vector2(size.x * 0.5 - 105.0, top_pad)
	_score_label.size = Vector2(210.0, 34.0)
	_crest_left.position = Vector2(size.x * 0.5 - 150.0, top_pad)
	_crest_right.position = Vector2(size.x * 0.5 + 120.0, top_pad)
	_crest_left.size = Vector2(28.0, 28.0)
	_crest_right.size = Vector2(28.0, 28.0)
	_score_label.text = "%s  %d  -  %d  %s" % [_team_0_short, _last_score_0, _last_score_1, _team_1_short]
	_timer_label.position = Vector2(size.x * 0.5 - 55.0, top_pad + 34.0)
	_timer_label.size = Vector2(110.0, 28.0)
	_goal_banner.position = Vector2(size.x * 0.5 - 180.0, size.y * 0.22)
	_goal_banner.size = Vector2(360.0, 42.0)

	var joy := minf(joystick_size, size.y * 0.27)
	_joystick_base.position = Vector2(left_pad, size.y - joy - bottom_pad)
	_joystick_base.size = Vector2(joy, joy)
	var knob := joy * 0.38
	_joystick_knob.size = Vector2(knob, knob)
	_joystick_knob.position = Vector2((joy - knob) * 0.5, (joy - knob) * 0.5)

	var right := size.x - right_pad
	var bottom := size.y - bottom_pad
	var pass_size := action * 0.88
	var shoot_size := action * 1.12
	var skill_size := action * 0.78
	_buttons["shoot"].size = Vector2(shoot_size, shoot_size)
	_buttons["shoot"].position = Vector2(right - shoot_size, bottom - shoot_size)
	_buttons["pass"].size = Vector2(pass_size, pass_size)
	_buttons["pass"].position = Vector2(right - shoot_size - pass_size * 0.64, bottom - pass_size * 0.72)
	_buttons["skill"].size = Vector2(skill_size, skill_size)
	_buttons["skill"].position = Vector2(right - shoot_size - skill_size * 0.60, bottom - shoot_size - skill_size * 0.82)
	_buttons["pause"].size = Vector2(48.0, 42.0)
	_buttons["pause"].position = Vector2(size.x - 48.0 - right_pad, top_pad)

	_charge_bar.position = Vector2(right - shoot_size, bottom - shoot_size - 14.0)
	_charge_bar.size = Vector2(shoot_size, 8.0)
	_cooldown_bar.position = Vector2(_buttons["skill"].position.x, _buttons["skill"].position.y - 10.0)
	_cooldown_bar.size = Vector2(skill_size, 6.0)

	var modal_size := Vector2(minf(340.0, size.x - 48.0), 190.0)
	_modal.size = modal_size
	_modal.position = (size - modal_size) * 0.5
	_modal_title.position = Vector2(12.0, 18.0)
	_modal_title.size = Vector2(modal_size.x - 24.0, 52.0)
	_resume_button.position = Vector2(20.0, 92.0)
	_resume_button.size = Vector2((modal_size.x - 52.0) * 0.5, 58.0)
	_rematch_button.position = Vector2(_resume_button.position.x + _resume_button.size.x + 12.0, 92.0)
	_rematch_button.size = _resume_button.size

func _input(event: InputEvent) -> void:
	if event is InputEventScreenTouch:
		var touch := event as InputEventScreenTouch
		var handled := _pointer_down(touch.index, touch.position) if touch.pressed else _pointer_up(touch.index)
		if handled:
			get_viewport().set_input_as_handled()
	elif event is InputEventScreenDrag:
		var drag := event as InputEventScreenDrag
		if _pointer_targets.has(drag.index):
			_pointer_move(drag.index, drag.position)
			get_viewport().set_input_as_handled()
	elif event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT:
		var mouse := event as InputEventMouseButton
		if mouse.pressed:
			_mouse_down = true
			_pointer_down(-1, mouse.position)
		else:
			_mouse_down = false
			_pointer_up(-1)
	elif event is InputEventMouseMotion and _mouse_down:
		_pointer_move(-1, (event as InputEventMouseMotion).position)

func get_active_pointer_count() -> int:
	return _pointer_targets.size()

func _is_target_held(target_name: String) -> bool:
	for held in _pointer_targets.values():
		if held == target_name:
			return true
	return false

func _pointer_down(pointer_id: int, position: Vector2) -> bool:
	if _pointer_targets.has(pointer_id):
		return true
	var target := _hit_test(position)
	if target.is_empty():
		return false
	if target == "joystick" and _is_target_held("joystick"):
		return true
	if target == "shoot" and _is_target_held("shoot"):
		return true
	_pointer_targets[pointer_id] = target
	match target:
		"joystick":
			_update_joystick(position)
		"shoot":
			_set_button_active("shoot", true)
			shoot_pressed.emit()
		"pass":
			_set_button_active("pass", true)
			pass_switch_pressed.emit()
		"skill":
			_set_button_active("skill", true)
			skill_pressed.emit()
		"pause":
			_set_button_active("pause", true)
			_paused = not _paused
			pause_toggled.emit(_paused)
			_show_modal("PERTANDINGAN DIJEDA" if _paused else "")
		"resume":
			_paused = false
			pause_toggled.emit(false)
			_show_modal("")
		"rematch":
			_paused = false
			_match_finished = false
			_resume_button.visible = true
			pause_toggled.emit(false)
			_show_modal("")
			rematch_pressed.emit()
	return true

func _pointer_move(pointer_id: int, position: Vector2) -> void:
	if _pointer_targets.get(pointer_id, "") == "joystick":
		_update_joystick(position)

func _pointer_up(pointer_id: int) -> bool:
	if not _pointer_targets.has(pointer_id):
		return false
	var target: String = _pointer_targets[pointer_id]
	_pointer_targets.erase(pointer_id)
	if target == "joystick":
		_joystick_knob.position = (_joystick_base.size - _joystick_knob.size) * 0.5
		joystick_moved.emit(Vector2.ZERO)
	elif target == "shoot":
		_set_button_active("shoot", false)
		shoot_released.emit()
	else:
		_set_button_active(target, false)
	return true

func _hit_test(position: Vector2) -> String:
	if _modal.visible:
		if _rematch_button.get_global_rect().has_point(position):
			return "rematch"
		if _resume_button.get_global_rect().has_point(position) and not _match_finished:
			return "resume"
		return ""
	if _joystick_base.get_global_rect().has_point(position):
		return "joystick"
	for button_id in ["shoot", "pass", "skill", "pause"]:
		if _buttons[button_id].get_global_rect().has_point(position):
			return button_id
	return ""

func _update_joystick(position: Vector2) -> void:
	var center := _joystick_base.global_position + _joystick_base.size * 0.5
	var radius := _joystick_base.size.x * 0.5
	var offset := (position - center).limit_length(radius * 0.78)
	var joystick_vector := (offset / (radius * 0.78)).limit_length(1.0)
	var knob_center := _joystick_base.size * 0.5 + offset
	_joystick_knob.position = knob_center - _joystick_knob.size * 0.5
	joystick_moved.emit(joystick_vector)

func _set_button_active(button_id: String, active: bool) -> void:
	if not _buttons.has(button_id):
		return
	var panel := _buttons[button_id] as Panel
	panel.modulate = Color(0.78, 0.78, 0.78, 1.0) if active else Color.WHITE

func _show_modal(title: String) -> void:
	_modal.visible = not title.is_empty()
	_modal_title.text = title
	if _modal.visible:
		_modal.move_to_front()

func set_team_labels(team_0_short: String, team_1_short: String) -> void:
	_team_0_short = team_0_short.to_upper()
	_team_1_short = team_1_short.to_upper()
	if _score_label != null:
		_score_label.text = "%s  %d  -  %d  %s" % [_team_0_short, _last_score_0, _last_score_1, _team_1_short]

func update_score(team_0_score: int, team_1_score: int) -> void:
	_last_score_0 = team_0_score
	_last_score_1 = team_1_score
	_score_label.text = "%s  %d  -  %d  %s" % [_team_0_short, team_0_score, team_1_score, _team_1_short]

func update_timer(seconds_left: float) -> void:
	var total := maxi(0, int(ceil(seconds_left)))
	_timer_label.text = "%02d:%02d" % [total / 60, total % 60]

func update_shoot_charge(ratio: float) -> void:
	_charge_bar.value = clampf(ratio, 0.0, 1.0)

func update_skill_cooldown(remaining: float, total: float) -> void:
	_cooldown_bar.value = 1.0 - clampf(remaining / maxf(total, 0.001), 0.0, 1.0)

func show_goal_banner(scoring_team: int, team_name: String) -> void:
	_goal_banner.text = "GOOOL!  " + team_name
	_goal_banner.visible = true
	_goal_banner.modulate = Color.WHITE
	var tween := create_tween()
	tween.tween_interval(1.9)
	tween.tween_property(_goal_banner, "modulate:a", 0.0, 0.25)
	tween.tween_callback(func() -> void:
		_goal_banner.visible = false
		_goal_banner.modulate = Color.WHITE
	)

func show_match_end(winner_team: int) -> void:
	_match_finished = true
	_paused = true
	_modal_title.text = "PERTANDINGAN SELESAI\n" + ("SERI" if winner_team < 0 else (_team_0_short + " MENANG" if winner_team == 0 else _team_1_short + " MENANG"))
	_resume_button.visible = false
	_modal.visible = true
	_modal.move_to_front()
`,
  },
];

export const GODOT_PHASE_C_FILES = [
  {
    path: 'ui/TouchHUD.tscn',
    content: `[gd_scene load_steps=2 format=3]

[ext_resource type="Script" path="res://ui/TouchHUD.gd" id="1_touch_hud"]

[node name="TouchHUD" type="CanvasLayer"]
layer = 10
script = ExtResource("1_touch_hud")
`,
  },
  {
    path: 'ui/Crests/kp_manggis.svg',
    content: `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
<path d="M128 12 224 48 210 158 128 238 46 158 32 48Z" fill="#245b3d" stroke="#e8d6a7" stroke-width="9"/>
<path d="M128 34 198 60 187 148 128 205 69 148 58 60Z" fill="none" stroke="#f2c14e" stroke-width="5"/>
<path d="M72 91h112M82 111h92" stroke="#e8d6a7" stroke-width="6" stroke-linecap="round"/>
<text x="128" y="157" text-anchor="middle" font-family="sans-serif" font-size="52" font-weight="700" fill="#fff4d8">KM</text>
<circle cx="128" cy="65" r="10" fill="#f2c14e"/>
</svg>`,
  },
  {
    path: 'ui/Crests/kp_salak.svg',
    content: `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
<path d="M128 12 224 48 210 158 128 238 46 158 32 48Z" fill="#8b3428" stroke="#e8d6a7" stroke-width="9"/>
<path d="M128 34 198 60 187 148 128 205 69 148 58 60Z" fill="none" stroke="#f2c14e" stroke-width="5"/>
<path d="M72 91h112M82 111h92" stroke="#e8d6a7" stroke-width="6" stroke-linecap="round"/>
<text x="128" y="157" text-anchor="middle" font-family="sans-serif" font-size="52" font-weight="700" fill="#fff4d8">KS</text>
<path d="M128 49 138 67 128 85 118 67Z" fill="#f2c14e"/>
</svg>`,
  },
];

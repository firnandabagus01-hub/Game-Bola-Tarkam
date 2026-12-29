class_name MatchContracts
extends RefCounted

## Kontrak method yang wajib dimiliki TouchHUD.gd (Fase C):
## - signal joystick_moved(vec: Vector2)
## - signal pass_switch_pressed()
## - signal shoot_pressed()
## - signal shoot_released()
## - signal skill_pressed()
## - signal pause_toggled(paused: bool)
## - signal rematch_pressed()

static func bind_touch_hud(hud: Node, match_ctrl: MatchController) -> void:
	if hud == null or match_ctrl == null:
		push_error("[MatchContracts] hud atau match_ctrl bernilai null.")
		return

	# Input HUD -> MatchController
	if hud.has_signal("joystick_moved"):
		hud.connect("joystick_moved", match_ctrl.on_joystick_changed)
	if hud.has_signal("pass_switch_pressed"):
		hud.connect("pass_switch_pressed", match_ctrl.on_pass_switch_pressed)
	if hud.has_signal("shoot_pressed"):
		hud.connect("shoot_pressed", match_ctrl.on_shoot_pressed)
	if hud.has_signal("shoot_released"):
		hud.connect("shoot_released", match_ctrl.on_shoot_released)
	if hud.has_signal("skill_pressed"):
		hud.connect("skill_pressed", match_ctrl.on_skill_pressed)
	if hud.has_signal("pause_toggled"):
		hud.connect("pause_toggled", match_ctrl.set_paused)
	if hud.has_signal("rematch_pressed"):
		hud.connect("rematch_pressed", match_ctrl.rematch)

	# State MatchController -> HUD
	if hud.has_method("update_score"):
		match_ctrl.score_updated.connect(hud.update_score)
	if hud.has_method("update_timer"):
		match_ctrl.timer_updated.connect(hud.update_timer)
	if hud.has_method("update_shoot_charge"):
		match_ctrl.shoot_charge_updated.connect(hud.update_shoot_charge)
	if hud.has_method("update_skill_cooldown"):
		match_ctrl.skill_cooldown_changed.connect(hud.update_skill_cooldown)
	if hud.has_method("show_goal_banner"):
		match_ctrl.goal_banner_triggered.connect(hud.show_goal_banner)
	if hud.has_method("show_match_end"):
		match_ctrl.match_ended.connect(hud.show_match_end)

static func verify_scene_groups(tree: SceneTree) -> PackedStringArray:
	var missing := PackedStringArray()
	for group_name in [
		GameConstants.GROUP_BALL,
		GameConstants.GROUP_PLAYERS,
		GameConstants.GROUP_GOAL_0,
		GameConstants.GROUP_GOAL_1,
	]:
		if tree.get_nodes_in_group(group_name).is_empty():
			missing.append(String(group_name))
	return missing

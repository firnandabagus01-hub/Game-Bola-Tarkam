import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { GODOT_SCRIPTS } from '../src/data/godotScripts';
import { GODOT_PHASE_C_FILES, GODOT_PHASE_C_SCRIPTS } from '../src/data/godotPhaseC';
import { GODOT_PHASE_D_FILES, GODOT_PHASE_D_SCRIPTS } from '../src/data/godotPhaseD';
import { GODOT_PHASE_E_FILES, GODOT_PHASE_E_PROJECT_SETTINGS } from '../src/data/godotPhaseE';
import { GODOT_PHASE_F_FILES } from '../src/data/godotPhaseF';

const scripts = [...GODOT_SCRIPTS, ...GODOT_PHASE_C_SCRIPTS, ...GODOT_PHASE_D_SCRIPTS];
const resources = [...GODOT_PHASE_C_FILES, ...GODOT_PHASE_D_FILES, ...GODOT_PHASE_E_FILES, ...GODOT_PHASE_F_FILES];
const projectDir = mkdtempSync(join(tmpdir(), 'tarkam-godot-validation-'));

function writeProjectFile(relativePath: string, content: string): void {
  const destination = join(projectDir, relativePath);
  mkdirSync(dirname(destination), { recursive: true });
  writeFileSync(destination, content, 'utf8');
}

function runGodot(label: string, args: string[]): void {
  const executable = process.env.GODOT4 || process.env.GODOT || 'godot';
  const result = spawnSync(executable, args, {
    cwd: projectDir,
    encoding: 'utf8',
    timeout: 120_000,
    maxBuffer: 8 * 1024 * 1024,
  });
  const output = [result.stdout, result.stderr].filter(Boolean).join('\n');
  process.stdout.write(`\\n--- ${label} ---\\n${output}\\n`);

  if (result.error) {
    throw new Error(`${label} could not start: ${result.error.message}`);
  }
  if (result.status !== 0) {
    throw new Error(`${label} exited with status ${String(result.status)}`);
  }
  if (/SCRIPT ERROR:|Parse Error:|Failed to load script|Assertion failed|ERROR:.*(?:parse|script|load)/i.test(output)) {
    throw new Error(`${label} reported a GDScript or resource-loading error`);
  }
  if (label === 'TouchHUD headless scene smoke test' && !output.includes('MOBILE_PROFILE_OK')) {
    throw new Error('Godot smoke scene did not confirm the Android mobile performance profile');
  }
  if (label === 'Main match scene wiring and roster smoke test' && !output.includes('MAIN_SCENE_WIRING_OK')) {
    throw new Error('Main scene smoke test did not confirm complete match wiring and roster spawn');
  }
  if (label === 'Main match gameplay smoke test' && !output.includes('MAIN_GAMEPLAY_OK')) {
    throw new Error('Main gameplay smoke test did not complete all gameplay assertions');
  }
}

try {
  for (const script of scripts) {
    writeProjectFile(script.resPath.replace(/^res:\/\//, ''), script.code);
  }
  for (const resource of resources) {
    writeProjectFile(resource.path, resource.content);
  }

  // Preload every exported script so Godot must parse the complete GDScript bundle,
  // not only scripts referenced by the HUD smoke scene.
  const registry = [
    'extends Node',
    '',
    ...scripts.map((script, index) =>
      `const SCRIPT_${index} = preload("res://${script.resPath.replace(/^res:\/\//, '')}")`,
    ),
    '',
    'func _ready() -> void:',
    '\tassert(int(ProjectSettings.get_setting("application/run/max_fps")) == 60, "Mobile profile max FPS must be 60")',
    '\tassert(int(ProjectSettings.get_setting("physics/common/physics_ticks_per_second")) == 60, "Mobile profile physics must be 60 Hz")',
    '\tassert(str(ProjectSettings.get_setting("rendering/renderer/rendering_method")) == "mobile", "Mobile renderer profile is missing")',
    '\tassert(int(ProjectSettings.get_setting("display/window/handheld/orientation")) == 0, "Landscape orientation profile is missing")',
    '\tassert(bool(ProjectSettings.get_setting("rendering/textures/vram_compression/import_etc2_astc")), "ETC2/ASTC texture import profile is missing")',
    '\tassert(int(ProjectSettings.get_setting("rendering/lights_and_shadows/directional_shadow/size.mobile")) == 2048, "Mobile directional shadow size must be 2048")',
    '\tassert(int(ProjectSettings.get_setting("rendering/lights_and_shadows/positional_shadow/atlas_size.mobile")) == 2048, "Mobile positional shadow atlas must be 2048")',
    '\tprint("MOBILE_PROFILE_OK")',
    '\tvar animation_driver := get_node_or_null("AnimationDriver")',
    '\tif animation_driver != null:',
    '\t\tanimation_driver.call("set_locomotion", 4.5, false)',
    '\t\tanimation_driver.call("play_kick")',
    '\t\tanimation_driver.call("play_skill")',
    '\tvar audio_pool := get_node_or_null("AudioPool")',
    '\tif audio_pool != null:',
    '\t\taudio_pool.call("play_whistle", Vector3.ZERO)',
    '\t\taudio_pool.call("play_kick", Vector3.ZERO, 0.5)',
    '\t\taudio_pool.call("play_bounce", Vector3.ZERO, 8.0)',
    '\t\taudio_pool.call("play_skill", Vector3.ZERO)',
    '\t\taudio_pool.call("play_goal", Vector3.ZERO)',
    '',
  ].join('\n');
  writeProjectFile('validation/ScriptRegistry.gd', registry);

  writeProjectFile(
    'validation/TouchHudSmoke.tscn',
    `[gd_scene load_steps=6 format=3]

[ext_resource type="PackedScene" path="res://ui/TouchHUD.tscn" id="1_touch_hud"]
[ext_resource type="Script" path="res://validation/ScriptRegistry.gd" id="2_registry"]
[ext_resource type="PackedScene" path="res://scenes/PlayerVisual.tscn" id="3_player_visual"]
[ext_resource type="Script" path="res://scripts/visual/PlayerAnimationDriver.gd" id="4_animation_driver"]
[ext_resource type="Script" path="res://scripts/audio/MatchAudioPool.gd" id="5_audio_pool"]

[node name="ValidationRoot" type="Node"]
script = ExtResource("2_registry")

[node name="TouchHUD" parent="." instance=ExtResource("1_touch_hud")]

[node name="PlayerVisual" parent="." instance=ExtResource("3_player_visual")]

[node name="AnimationDriver" type="Node" parent="."]
script = ExtResource("4_animation_driver")
animation_player_path = NodePath("../PlayerVisual/AnimationPlayer")

[node name="AudioPool" type="Node" parent="."]
script = ExtResource("5_audio_pool")
`
  );

  writeProjectFile(
    'project.godot',
    `; Engine configuration file.
config_version=5

[application]
config/name="Bola Tarkam GDScript Validation"
run/main_scene="res://validation/TouchHudSmoke.tscn"

[autoload]
GameConstants="*res://scripts/core/GameConstants.gd"

${GODOT_PHASE_E_PROJECT_SETTINGS}
`,
  );

  console.log(`Prepared ${scripts.length} GDScript files and ${resources.length} scene/config resources.`);
  runGodot('Godot editor import and script parse', [
    '--headless',
    '--editor',
    '--path',
    projectDir,
    '--quit',
  ]);
  runGodot('TouchHUD headless scene smoke test', [
    '--headless',
    '--path',
    projectDir,
    '--quit-after',
    '2',
  ]);
  writeProjectFile('validation/MainSceneSmoke.gd', "extends SceneTree\n\nfunc _initialize() -> void:\n\tcall_deferred(\"_run\")\n\nfunc _run() -> void:\n\tvar packed := load(\"res://scenes/Main.tscn\") as PackedScene\n\tassert(packed != null, \"Main.tscn must load as a PackedScene\")\n\tvar main := packed.instantiate()\n\tget_tree().root.add_child(main)\n\tawait get_tree().process_frame\n\n\tvar match_controller := main.get_node_or_null(\"MatchController\")\n\tvar players := main.get_node_or_null(\"Players\")\n\tvar ball := main.get_node_or_null(\"Ball\")\n\tvar pitch := main.get_node_or_null(\"Pitch\")\n\tvar hud := main.get_node_or_null(\"TouchHUD\")\n\tvar camera := main.get_node_or_null(\"CameraFollow\")\n\tvar audio := main.get_node_or_null(\"AudioPool\")\n\tassert(match_controller != null, \"MatchController node is missing\")\n\tassert(players != null, \"Players container is missing\")\n\tassert(ball != null, \"Ball node is missing\")\n\tassert(pitch != null, \"Pitch node is missing\")\n\tassert(hud != null, \"TouchHUD node is missing\")\n\tassert(camera != null, \"CameraFollow node is missing\")\n\tassert(audio != null, \"AudioPool node is missing\")\n\n\tvar squad_size := players.get_child_count()\n\tassert(squad_size == 6 or squad_size == 10, \"Expected complete 3v3 or 5v5 roster; got %d players\" % squad_size)\n\tvar team_counts := [0, 0]\n\tfor player in players.get_children():\n\t\tvar team_id := int(player.get(\"team_id\"))\n\t\tassert(team_id == 0 or team_id == 1, \"Every spawned player must belong to team 0 or 1\")\n\t\tteam_counts[team_id] += 1\n\tassert(team_counts[0] == team_counts[1], \"Both teams must spawn equal player counts\")\n\tassert(match_controller.get(\"players_container\") == players, \"MatchController Players reference is not wired\")\n\tassert(match_controller.get(\"ball_ref\") == ball, \"MatchController Ball reference is not wired\")\n\tassert(match_controller.get(\"goal_team_0\") == pitch.get_node_or_null(\"GoalTeam0\"), \"Team 0 goal reference is not wired\")\n\tassert(match_controller.get(\"goal_team_1\") == pitch.get_node_or_null(\"GoalTeam1\"), \"Team 1 goal reference is not wired\")\n\tassert(match_controller.get(\"touch_hud\") == hud, \"TouchHUD reference is not wired\")\n\tassert(match_controller.get(\"camera_follow\") == camera, \"CameraFollow reference is not wired\")\n\tassert(match_controller.get(\"audio_pool\") == audio, \"AudioPool reference is not wired\")\n\tassert(match_controller.get(\"_active_player\") != null, \"An initial controlled player must be assigned\")\n\tassert(ball.goal_scored.is_connected(Callable(match_controller, \"_on_ball_goal_scored\")), \"Goal signal is not connected\")\n\tassert(hud.has_signal(\"joystick_moved\"), \"TouchHUD joystick signal is missing\")\n\tprint(\"MAIN_SCENE_WIRING_OK roster=%d teams=%d:%d\" % [squad_size, team_counts[0], team_counts[1]])\n\tmain.queue_free()\n\tawait process_frame\n\tquit()\n");

  runGodot('Main match scene wiring and roster smoke test', [
    '--headless',
    '--path',
    projectDir,
    '--script',
    'res://validation/MainSceneSmoke.gd',
  ]);
  writeProjectFile('validation/MainGameplaySmoke.gd', `extends Node

func _ready() -> void:
\tcall_deferred("_run")

func _run() -> void:
\tvar packed := load("res://scenes/Main.tscn") as PackedScene
\tassert(packed != null, "Main.tscn must load for gameplay smoke test")
\tvar main := packed.instantiate()
\troot.add_child(main)
\tawait process_frame

\tvar match_controller := main.get_node("MatchController")
\tvar ball := main.get_node("Ball")
\tvar players := main.get_node("Players")
\tvar team_zero: Array[Node] = []
\tfor player in players.get_children():
\t\tif int(player.get("team_id")) == 0:
\t\t\tteam_zero.append(player)
\tassert(team_zero.size() >= 3, "Team 0 must have enough players for pass and shot tests")

\tvar passer := team_zero[1] as PlayerController
\tvar receiver := team_zero[2] as PlayerController
\tassert(passer.get_facing_direction().dot(Vector3.RIGHT) > 0.9, "Team 0 player must face its attack direction")

\tpasser.set_controlled(true)
\tpasser.set_touch_input(Vector2(0.0, 1.0))
\tvar input_direction: Vector3 = passer.call("_compute_player_input")
\tassert(input_direction.dot(Vector3(0.0, 0.0, 1.0)) > 0.99, "Touch joystick must produce player movement direction")
\tpasser.set_touch_input(Vector2.ZERO)

\tball.global_position = passer.global_position
\tassert(ball.try_attach(passer), "Player must be able to gain ball possession")
\tmatch_controller.call("_on_player_pass_requested", passer)
\tassert(ball.get_owner_player() == null, "A successful pass must release ball possession")
\tassert(ball.linear_velocity.x > 0.0, "Pass must travel toward the selected forward teammate")
\tassert(match_controller.get("_active_player") == receiver, "Pass must hand player control to the intended receiver")

\tball.linear_velocity = Vector3.ZERO
\tball.global_position = receiver.global_position
\tassert(ball.try_attach(receiver), "Receiver must be able to control the ball")
\treceiver.start_shoot_charge()
\treceiver.set("_charge_time", 0.45)
\treceiver.release_shoot_charge()
\tassert(ball.get_owner_player() == null, "A released shot must detach the ball")
\tassert(ball.linear_velocity.length() >= GameConstants.SHOT_MIN_SPEED, "A valid shot must apply the calibrated minimum shot speed")

\tmatch_controller.set("_state", GameConstants.MatchState.PLAYING)
\tball.call("_register_goal", 0, GameConstants.GROUP_GOAL_1)
\tvar score: PackedInt32Array = match_controller.get("_score")
\tassert(score[0] == 1, "Goal signal must update the scoring team's match score")
\tassert(int(match_controller.get("_state")) == GameConstants.MatchState.GOAL_CELEBRATION, "Scoring must enter goal celebration state")

\tmatch_controller.call("_reset_kickoff_positions")
\tassert(ball.get_owner_player() == null, "Kickoff reset must clear ball possession")
\tassert(ball.global_position.distance_to(Vector3(0.0, GameConstants.BALL_RADIUS + 0.35, 0.0)) < 0.05, "Kickoff reset must return ball to center")
\tprint("MAIN_GAMEPLAY_OK joystick=1 possession=1 pass=1 receiver_handoff=1 shot=1 goal=1 kickoff_reset=1")
\tget_tree().quit()
`);
  writeProjectFile('validation/MainGameplaySmoke.tscn', `[gd_scene load_steps=2 format=3]

[ext_resource type="Script" path="res://validation/MainGameplaySmoke.gd" id="1_smoke"]

[node name="MainGameplaySmoke" type="Node"]
script = ExtResource("1_smoke")
`);
  runGodot('Main match gameplay smoke test', [
    '--headless',
    '--path',
    projectDir,
    '--quit-after',
    '10',
    'res://validation/MainGameplaySmoke.tscn',
  ]);
  console.log('Godot scripts, mobile profile, and assembled match scene validation passed.');
} finally {
  rmSync(projectDir, { recursive: true, force: true });
}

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
  if (/SCRIPT ERROR:|Parse Error:|Failed to load script|Assertion failed|ERROR:.*(?:parse|script|load|Parameter "m" is null)/i.test(output)) {
    throw new Error(`${label} reported a GDScript or resource-loading error`);
  }
  if (label === 'TouchHUD headless scene smoke test' && !output.includes('MOBILE_PROFILE_OK')) {
    throw new Error('Godot smoke scene did not confirm the Android mobile performance profile');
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
  runGodot('Main match scene runtime smoke test', [
    '--headless',
    '--path',
    projectDir,
    '--quit-after',
    '3',
    'res://scenes/Main.tscn',
  ]);
  console.log('Godot scripts, mobile profile, and assembled match scene validation passed.');
} finally {
  rmSync(projectDir, { recursive: true, force: true });
}

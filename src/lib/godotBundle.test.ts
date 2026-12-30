import assert from 'node:assert/strict';
import test from 'node:test';
import { GODOT_SCRIPTS } from '../data/godotScripts';
import { GODOT_PHASE_C_FILES, GODOT_PHASE_C_SCRIPTS } from '../data/godotPhaseC';
import { GODOT_PHASE_D_FILES, GODOT_PHASE_D_SCRIPTS } from '../data/godotPhaseD';
import { GODOT_PHASE_E_FILES } from '../data/godotPhaseE';
import { GODOT_PHASE_F_FILES } from '../data/godotPhaseF';
import { getGodotAudioAssets } from './godotAudioAssets';

const allTextEntries = [
  ...GODOT_SCRIPTS.map((s) => ({ path: s.zipPath, content: s.code })),
  ...GODOT_PHASE_C_SCRIPTS.map((s) => ({ path: s.zipPath, content: s.code })),
  ...GODOT_PHASE_D_SCRIPTS.map((s) => ({ path: s.zipPath, content: s.code })),
  ...GODOT_PHASE_C_FILES,
  ...GODOT_PHASE_D_FILES,
  ...GODOT_PHASE_E_FILES,
  ...GODOT_PHASE_F_FILES,
];

const allPaths = new Set([
  ...allTextEntries.map((e) => e.path),
  ...getGodotAudioAssets().map((a) => a.path),
]);

test('every ext_resource res:// path in Godot .tscn and .tres files exists in the bundle', () => {
  const refRegex = /path="res:\/\/([^"]+)"/g;
  for (const entry of allTextEntries) {
    if (!entry.path.endsWith('.tscn') && !entry.path.endsWith('.tres')) continue;
    let match: RegExpExecArray | null;
    while ((match = refRegex.exec(entry.content)) !== null) {
      const target = match[1];
      assert.equal(
        allPaths.has(target),
        true,
        `${entry.path} references missing resource res://${target}`,
      );
    }
  }
});

test('every .tscn header load_steps matches ext_resource + sub_resource count + 1', () => {
  for (const entry of allTextEntries) {
    if (!entry.path.endsWith('.tscn')) continue;
    const header = entry.content.match(/\[gd_scene load_steps=(\d+) format=3\]/);
    assert.ok(header, `${entry.path} missing valid [gd_scene load_steps=... format=3] header`);
    const declared = Number(header[1]);
    const extCount = (entry.content.match(/^\[ext_resource /gm) ?? []).length;
    const subCount = (entry.content.match(/^\[sub_resource /gm) ?? []).length;
    assert.equal(
      declared,
      extCount + subCount + 1,
      `${entry.path} load_steps=${declared} but expected ${extCount + subCount + 1}`,
    );
  }
});

test('Main.tscn wires all 5 AudioPool SFX streams cleanly without stray properties', () => {
  const main = GODOT_PHASE_F_FILES.find((f) => f.path === 'scenes/Main.tscn');
  assert.ok(main, 'scenes/Main.tscn must exist');
  for (const prop of [
    'whistle_stream = ExtResource("10_whistle")',
    'kick_stream = ExtResource("11_kick")',
    'bounce_stream = ExtResource("12_bounce")',
    'skill_stream = ExtResource("13_skill")',
    'goal_stream = ExtResource("14_goal")',
  ]) {
    assert.equal(main.content.includes(prop), true, `Main.tscn missing ${prop}`);
  }
  assert.equal(main.content.includes('whick_unused'), false, 'Main.tscn must not contain stray properties');
});

test('all 5 procedural WAV SFX assets have valid RIFF/WAVE PCM headers and nonzero duration', () => {
  const assets = getGodotAudioAssets();
  assert.equal(assets.length, 5);
  for (const asset of assets) {
    assert.ok(asset.bytes.length > 44, `${asset.path} too small`);
    const view = new DataView(asset.bytes.buffer, asset.bytes.byteOffset, asset.bytes.byteLength);
    const riff = String.fromCharCode(...asset.bytes.slice(0, 4));
    const wave = String.fromCharCode(...asset.bytes.slice(8, 12));
    assert.equal(riff, 'RIFF');
    assert.equal(wave, 'WAVE');
    assert.equal(view.getUint16(20, true), 1, 'must be PCM format');
    assert.equal(view.getUint16(22, true), 1, 'must be mono');
    assert.equal(view.getUint16(34, true), 16, 'must be 16-bit');
    assert.ok(asset.durationSec >= 0.1, `${asset.path} duration too short`);
  }
});

test('all 4 kampung team .tres resources and export_presets.cfg are valid and secret-free', () => {
  const teams = GODOT_PHASE_F_FILES.filter((f) => f.path.startsWith('resources/teams/') && f.path.endsWith('.tres'));
  assert.equal(teams.length, 4);
  for (const team of teams) {
    assert.ok(team.content.includes('script_class="TeamData"'));
    assert.ok(team.content.includes('jersey_color = Color('));
  }
  const preset = GODOT_PHASE_E_FILES.find((f) => f.path === 'export_presets.cfg');
  assert.ok(preset, 'export_presets.cfg must exist');
  assert.ok(preset.content.includes('architectures/arm64-v8a=true'));
  assert.ok(preset.content.includes('keystore/release_password=""'));
});

export const GODOT_PHASE_E_PROJECT_SETTINGS = `[display/window/size]
viewport_width=1280
viewport_height=720

[display/window/handheld]
orientation=0

[display/window/energy_saving]
keep_screen_on=true

[application/run]
max_fps=60

[physics/common]
physics_ticks_per_second=60

[rendering/renderer]
rendering_method="mobile"

[rendering/textures/vram_compression]
import_etc2_astc=true

[rendering/lights_and_shadows/directional_shadow]
16_bits=true
size.mobile=2048
soft_shadow_filter_quality.mobile=0

[rendering/lights_and_shadows/positional_shadow]
atlas_16_bits=true
atlas_size.mobile=2048
soft_shadow_filter_quality.mobile=0

[rendering/lights_and_shadows]
tighter_shadow_caster_culling=true
`;

export const GODOT_PHASE_E_EXPORT_PRESETS = `[preset.0]

name="Android"
platform="Android"
runnable=true
dedicated_server=false
custom_features=""
export_filter="all_resources"
include_filter=""
exclude_filter=""
export_path="build/android/bola_tarkam_3d.apk"
encryption_include_filters=""
encryption_exclude_filters=""
encrypt_pck=false
encrypt_directory=false

[preset.0.options]

custom_template/debug=""
custom_template/release=""
gradle_build/use_gradle_build=false
gradle_build/export_format=0
gradle_build/min_sdk=""
gradle_build/target_sdk=""
architectures/armeabi-v7a=false
architectures/arm64-v8a=true
architectures/x86=false
architectures/x86_64=false
version/code=1
version/name="1.0.0"
package/unique_name="com.tarkamstudio.bolatarkam"
package/name="Bola Tarkam 3D"
package/signed=true
package/app_category=2
package/retain_data_on_uninstall=false
package/exclude_from_recents=false
package/show_in_android_tv=false
package/show_in_app_library=true
package/show_as_launcher_app=true
launcher_icons/main_192x192=""
launcher_icons/adaptive_foreground_432x432=""
launcher_icons/adaptive_background_432x432=""
graphics/opengl_debug=false
xr_features/xr_mode=0
screen/immersive_mode=true
screen/support_small=true
screen/support_normal=true
screen/support_large=true
screen/support_xlarge=true
user_data_backup/allow=false
command_line/extra_args=""
apk_expansion/enable=false
apk_expansion/SALT=""
apk_expansion/public_key=""
permissions/internet=false
permissions/access_network_state=false
permissions/android.permission.WAKE_LOCK=true
keystore/debug=""
keystore/debug_user=""
keystore/debug_password=""
keystore/release=""
keystore/release_user=""
keystore/release_password=""
`;

export const GODOT_PHASE_E_PERF_MONITOR = `extends CanvasLayer
class_name PerfMonitor

## Overlay ringan untuk mengukur FPS, frame-time, fisika, dan draw calls di Android menengah.
## Default tersembunyi agar HUD pertandingan tetap bersih. Tekan F3 atau panggil toggle_visible().

@export var start_visible: bool = false
@export var update_interval_sec: float = 0.35

var _label: Label
var _accum: float = 0.0
var _enabled: bool = false

func _ready() -> void:
	layer = 40
	process_mode = Node.PROCESS_MODE_ALWAYS
	_enabled = start_visible

	_label = Label.new()
	_label.name = "PerfLabel"
	_label.position = Vector2(14.0, 14.0)
	_label.add_theme_font_size_override("font_size", 13)
	_label.add_theme_color_override("font_color", Color(0.95, 0.85, 0.45, 0.95))
	_label.add_theme_color_override("font_shadow_color", Color(0.0, 0.0, 0.0, 0.85))
	_label.add_theme_constant_override("shadow_offset_x", 1)
	_label.add_theme_constant_override("shadow_offset_y", 1)
	_label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_label.visible = _enabled
	add_child(_label)

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and not event.echo and event.keycode == KEY_F3:
		toggle_visible()

func toggle_visible() -> void:
	_enabled = not _enabled
	if _label != null:
		_label.visible = _enabled

func _process(delta: float) -> void:
	if not _enabled or _label == null:
		return
	_accum += delta
	if _accum < update_interval_sec:
		return
	_accum = 0.0
	var fps := Engine.get_frames_per_second()
	var frame_ms := Performance.get_monitor(Performance.TIME_PROCESS) * 1000.0
	var phys_ms := Performance.get_monitor(Performance.TIME_PHYSICS_PROCESS) * 1000.0
	var draws := int(Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME))
	var mem_mb := Performance.get_monitor(Performance.MEMORY_STATIC) / (1024.0 * 1024.0)
	_label.text = "FPS %d | CPU %.1fms | PHYS %.1fms | DRAW %d | MEM %.1fMB" % [fps, frame_ms, phys_ms, draws, mem_mb]
`;

export const GODOT_PHASE_E_FILES = [
  { path: 'config/mobile-performance-settings.cfg', content: GODOT_PHASE_E_PROJECT_SETTINGS },
  { path: 'export_presets.cfg', content: GODOT_PHASE_E_EXPORT_PRESETS },
  { path: 'scripts/debug/PerfMonitor.gd', content: GODOT_PHASE_E_PERF_MONITOR },
];

export const GODOT_PHASE_E_README = `# Fase E — Profil Performa & Template Export Android (Godot 4.3+)

## Berkas yang sudah tersedia

- \`config/mobile-performance-settings.cfg\`: profil Mobile Renderer, 60 FPS cap, fisika 60 Hz, orientasi landscape, ETC2/ASTC, shadow atlas 2048 16-bit.
- \`export_presets.cfg\`: template export Android siap pakai (\`arm64-v8a\`, immersive landscape, package ID \`com.tarkamstudio.bolatarkam\`, kolom keystore kosong tanpa secret hardcoded).
- \`scripts/debug/PerfMonitor.gd\`: overlay profiler ringan (FPS, CPU ms, Physics ms, draw calls, memori statis) yang tersembunyi default dan bisa dibuka dengan \`F3\` atau \`toggle_visible()\`.

## Langkah export APK/AAB di mesin lokal

1. Pastikan Godot 4.3 stable dan **export templates** versi sama sudah terpasang.
2. Pasang Android SDK command-line tools, platform-tools, build-tools, platform Android, dan JDK 17.
3. Atur path SDK/JDK di **Editor Settings → Export → Android**.
4. Buat keystore rilis di luar repository dan isi path/password hanya di mesin lokal (jangan commit ke Git).
5. Jalankan **Project → Export → Android → Export Project** (APK debug atau AAB rilis).

## Batas verifikasi

Konfigurasi dan template export sudah lengkap di paket, tetapi proses build APK/AAB bertanda tangan serta pengukuran FPS, suhu, dan baterai di HP Android menengah nyata tetap harus dilakukan pada perangkat/mesin yang memiliki Android SDK dan keystore lokal.
`;

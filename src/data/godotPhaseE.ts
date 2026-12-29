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

export const GODOT_PHASE_E_FILES = [
  { path: 'config/mobile-performance-settings.cfg', content: GODOT_PHASE_E_PROJECT_SETTINGS },
];

export const GODOT_PHASE_E_README = `# Fase E — Profil Performa Android (Godot 4.3)

## Profil dasar perangkat Android menengah

Paket menyediakan `config/mobile-performance-settings.cfg`. Salin bagian-bagian setting tersebut ke `project.godot` proyek Godot yang sebenarnya. Jangan mengganti seluruh `project.godot`, karena nama aplikasi, autoload, input map, main scene, dan pengaturan proyek lain harus tetap dipertahankan.

Profil ini menetapkan:
- Renderer Mobile, bukan Forward+.
- Batas render 60 FPS dan fisika 60 tick/detik.
- Orientasi landscape, viewport dasar 1280×720, dan layar tetap menyala saat pertandingan.
- Import tekstur ETC2/ASTC.
- Shadow mobile 2048, depth 16-bit, filter shadow mobile rendah, dan tighter shadow-caster culling.

Batas 60 FPS adalah target/cap, bukan jaminan perangkat mampu mempertahankan 60 FPS. Beban scene, jumlah pemain, partikel, shader, resolusi layar, suhu perangkat, dan GPU tetap menentukan hasil nyata. Jangan mengurangi kualitas animasi atau frekuensi simulasi untuk menyamarkan bottleneck.

## Persiapan Android export (belum menjalankan build)

1. Gunakan Godot 4.3 stable dan pasang export templates versi yang sama.
2. Pasang Android SDK command-line tools, platform-tools, build-tools, Android platform, JDK 17, dan Gradle sesuai matriks kompatibilitas Godot 4.3.
3. Atur lokasi SDK/JDK di Editor Settings → Export → Android. Jangan menyimpan path lokal mesin ke repository.
4. Pada Export → Android, aktifkan hanya ABI `arm64-v8a` untuk target perangkat 64-bit.
5. Kunci orientasi ke Landscape dan pastikan package identifier resmi ditetapkan pemilik proyek sebelum rilis.
6. Buat release keystore di luar repository. Jangan commit keystore, password, SDK credentials, atau signing secrets.
7. Debug APK dan release AAB baru boleh dibuat setelah scene Main, aset, integrasi kontrol, dan validasi Android selesai.

## Status yang belum diklaim selesai

Paket saat ini masih berupa skrip/resource dan blueprint; scene pertandingan lengkap `Main.tscn` beserta seluruh scene gameplay belum tersedia sebagai proyek Godot mandiri. Profil ini dapat diterapkan ke proyek Godot yang sudah disusun, tetapi belum menjadikan bundle dapat langsung diekspor atau dimainkan. Validasi CI hanya memeriksa setting profile dan parser/headless smoke test; pengukuran FPS, panas, baterai, kualitas visual, dan audio wajib dilakukan pada perangkat Android nyata.
`
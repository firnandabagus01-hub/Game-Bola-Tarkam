# Fase E — Profil Performa Android (Godot 4.3)

## Profil dasar perangkat Android menengah

Paket menyediakan config/mobile-performance-settings.cfg. Salin bagian-bagian setting tersebut ke project.godot proyek Godot yang sebenarnya. Jangan mengganti seluruh project.godot, karena nama aplikasi, autoload, input map, main scene, dan pengaturan proyek lain harus tetap dipertahankan.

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
4. Pada Export → Android, aktifkan hanya ABI arm64-v8a untuk target perangkat 64-bit.
5. Kunci orientasi ke Landscape dan pastikan package identifier resmi ditetapkan pemilik proyek sebelum rilis.
6. Buat release keystore di luar repository. Jangan commit keystore, password, SDK credentials, atau signing secrets.
7. Debug APK dan release AAB baru boleh dibuat setelah scene Main, aset, integrasi kontrol, dan validasi Android selesai.

## Status yang belum diklaim selesai

File `project.godot` beserta scene dasar `Main.tscn`, `Pitch.tscn`, `Player.tscn`, `Ball.tscn`, dan `SkillRing.tscn` kini sudah dirakit dan terhubung di dalam paket Godot Fase A–F (lihat `README_FASE_F.md`). Profil performa Mobile juga sudah digabung ke `project.godot`, namun ekspor APK/AAB, konfigurasi `export_presets.cfg` + keystore rilis lokal, aset SFX final, dekorasi lingkungan desa, serta pengukuran FPS, panas, baterai, kualitas visual, dan audio wajib diselesaikan dan diuji pada perangkat Android nyata.

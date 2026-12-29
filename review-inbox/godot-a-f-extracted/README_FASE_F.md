# Fase F — Scene pertandingan Godot

## Scene & konfigurasi yang sudah dirakit
- project.godot: konfigurasi siap buka untuk Godot 4.3+ dengan Main Scene, Autoload GameConstants, dan profil performa Mobile Fase E.
- scenes/Main.tscn: menghubungkan Pitch, Ball, container Players, CameraFollow, MatchController, TouchHUD, dan MatchAudioPool.
- scenes/Pitch.tscn: lantai fisika, trigger gol dua sisi, dan batas samping/ujung.
- scenes/Player.tscn: controller, collider, procedural visual, dribble anchor, ring aktif, indikator stun, SkillRing, dan AnimationDriver.
- scenes/Ball.tscn: RigidBody3D dengan collider, mesh, dan material fisika.
- scenes/SkillRing.tscn: area skill, ring mesh, dan particle burst.

## Cara menjalankan proyek
1. Ekstrak seluruh ZIP ke folder proyek baru; jangan menimpa folder sumber lain.
2. Buka folder tersebut langsung dengan Godot 4.3 (file project.godot sudah siap pakai).
3. Profil config/mobile-performance-settings.cfg sudah digabung ke project.godot bersama Autoload GameConstants dan Main Scene res://scenes/Main.tscn.
4. Jalankan di editor atau perangkat Android setelah Android export templates, SDK/JDK, dan keystore lokal siap.

## Batas validasi
CI menjalankan parser/headless smoke test untuk scene utama dan memeriksa resource/node wiring yang dapat dideteksi saat startup. Ini belum menggantikan uji sentuh multi-touch, gameplay penuh, scoring, AI, visual, audio, suhu, baterai, dan FPS di Android nyata. SFX pool belum berisi rekaman audio; stream perlu diisi setelah aset audio final tersedia.

Lapangan yang disediakan adalah geometri gameplay dasar. Dekorasi desa, penonton, rumah, pepohonan, detail gawang, dan aset lingkungan tambahan belum termasuk dalam scene dasar ini.

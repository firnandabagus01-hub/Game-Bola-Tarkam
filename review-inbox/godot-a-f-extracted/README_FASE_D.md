# Fase D — Visual, Animasi & Audio Tarkam

## Penggerak animasi pemain

1. Tambahkan scene res://scenes/PlayerVisual.tscn sebagai child VisualRoot pada PlayerController. Scene ini menyediakan karakter kampung low-poly prosedural dengan warna jersey sesuai team_id serta klip Idle/Jog/Sprint/Kick/Skill.
2. Tambahkan PlayerAnimationDriver.gd sebagai child PlayerController.
3. Biarkan animation_player_path kosong agar driver menemukan AnimationPlayer pada PlayerVisual, atau isi path jika memakai model glTF/GLB sendiri.
4. Jika memakai model glTF/GLB sendiri, sesuaikan nama klip Idle, Jog, Sprint, Kick, dan Skill pada Inspector.
5. Assign node driver ke properti PlayerController.animation_driver.

Driver membangun AnimationTree dengan BlendSpace1D untuk locomotion dan OneShot layer untuk tendangan/jurus. Model prosedural menjadi fallback siap pakai; model glTF/GLB tetap dapat menggantikannya.

## Audio pertandingan

1. Tambahkan MatchAudioPool.gd sebagai Node pada Main.tscn.
2. Assign stream SFX peluit, tendangan, pantulan bola, jurus, dan sorakan gol pada Inspector.
3. Assign node tersebut ke MatchController.audio_pool.

Pool membuat AudioStreamPlayer3D sekali saat _ready dan menggunakan ulang player yang tersedia. Jika stream belum diisi, pemanggilan SFX dilewati dengan aman.

## Batas paket

Karakter low-poly dan klip animasi prosedural sudah disertakan; model glTF/GLB eksternal bersifat opsional. Rekaman SFX asli belum disertakan, jadi isi stream melalui Inspector dengan aset berlisensi/rekaman milik sendiri. Uji visual, mixing audio, dan performa akhir tetap harus dilakukan di perangkat Android.

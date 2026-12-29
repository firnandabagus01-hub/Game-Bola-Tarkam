# Bola Tarkam 3D Arcade — Paket Fase A, B & C (Godot 4.3+)

## Langkah Pemasangan Cepat
1. Salin folder `scripts/` ke akar `res://` proyek Godot 4 kamu.
2. Buka **Project -> Project Settings -> Globals -> Autoload**.
3. Daftarkan `res://scripts/core/GameConstants.gd` dengan nama **GameConstants**.
4. Atur nama Collision Layer (Layer Names -> 3D Physics):
   - Layer 1: `World/Pitch`
   - Layer 2: `Players`
   - Layer 3: `Ball`
   - Layer 4: `GoalTrigger`
   - Layer 5: `SkillArea`
   - Layer 6: `WallBounds`
5. Susun scene `Pitch.tscn`, `Player.tscn`, `Ball.tscn`, `SkillRing.tscn`, dan `Main.tscn` sesuai tab **Fase A** pada Bola Tarkam 3D Studio.
6. Pasang `GoalTeam0` (gawang kiri) & `GoalTeam1` (gawang kanan) sebagai `Area3D` dengan Collision Layer 4 dan Mask 3.
7. Salin folder `ui/` dari paket Fase C ke `res://ui/` (termasuk `TouchHUD.gd`, `TouchHUD.tscn`, dan crest SVG).
8. Instance `TouchHUD.tscn` sebagai child scene `Main.tscn`, lalu drag node tersebut ke properti `touch_hud` pada MatchController.
9. Jalankan di Android landscape. HUD mengirim joystick, oper/ganti, charge tembak, jurus, pause, dan rematch melalui `MatchContracts.bind_touch_hud()`.

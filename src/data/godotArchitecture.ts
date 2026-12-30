export interface ResNode {
  name: string;
  path: string;
  type: 'folder' | 'scene' | 'script' | 'resource' | 'audio' | 'ui';
  description: string;
  linkedScriptId?: string;
  children?: ResNode[];
}

export interface SceneTreeItem {
  id: string;
  name: string;
  nodeClass: string;
  script?: string;
  groups?: string[];
  collisionLayer?: string;
  collisionMask?: string;
  notes: string;
  children?: SceneTreeItem[];
}

export interface SceneBlueprint {
  id: string;
  title: string;
  path: string;
  summary: string;
  root: SceneTreeItem;
}

export interface CollisionLayerDef {
  bit: number;
  name: string;
  value: number;
  purpose: string;
  color: string;
}

export interface CollisionMatrixRow {
  entity: string;
  nodeType: string;
  layerBits: number[];
  maskBits: number[];
  notes: string;
}

export interface GroupDef {
  name: string;
  attachedTo: string;
  usage: string;
}

export interface SignalContract {
  emitter: string;
  signalName: string;
  receiver: string;
  purpose: string;
}

export type RoadmapStatus = 'siap' | 'parsial' | 'berikutnya';

export interface RoadmapPhase {
  phaseId: 'A' | 'B' | 'C' | 'D' | 'E' | 'F';
  code: string;
  title: string;
  status: RoadmapStatus;
  statusLabel: string;
  summary: string;
  deliverables: string[];
  pendingItems?: string[];
  actionLabel?: string;
  targetScriptId?: string;
}

export interface QaChecklistItem {
  id: string;
  category: 'Kontrol Sentuh' | 'Gameplay & Fisika' | 'AI & Kiper' | 'Visual, Audio & Performa';
  title: string;
  expected: string;
}

export const RES_FOLDER_TREE: ResNode = {
  name: 'res://',
  path: 'res://',
  type: 'folder',
  description: 'Akar proyek Godot 4.3+ (Mobile Renderer, orientasi landscape terkunci, arm64-v8a).',
  children: [
    {
      name: 'project.godot',
      path: 'res://project.godot',
      type: 'resource',
      description: 'Konfigurasi proyek Godot 4.3+ siap buka: Main Scene Main.tscn, autoload GameConstants, dan profil performa Mobile.',
    },
    {
      name: 'scenes/',
      path: 'res://scenes/',
      type: 'folder',
      description: 'Seluruh scene .tscn yang dipisah modular agar tim dapat iterasi tanpa konflik.',
      children: [
        {
          name: 'Main.tscn',
          path: 'res://scenes/Main.tscn',
          type: 'scene',
          description: 'Root scene pertandingan: WorldEnvironment, Sun, Pitch, Goal areas, Ball, Players, CameraFollow, MatchController, TouchHUD.',
          linkedScriptId: 'match_controller',
        },
        {
          name: 'Pitch.tscn',
          path: 'res://scenes/Pitch.tscn',
          type: 'scene',
          description: 'Lapangan dasar tanah, collision floor, trigger gol kedua sisi, dan side/end bounds. Dekorasi kampung dan detail gawang belum ditambahkan.',
        },
        {
          name: 'Player.tscn',
          path: 'res://scenes/Player.tscn',
          type: 'scene',
          description: 'Prefab CharacterBody3D dengan capsule collider, VisualRoot prosedural, DribbleAnchor, ActiveRing, StunIndicator, SkillRing, dan AnimationDriver.',
          linkedScriptId: 'player_controller',
        },
        {
          name: 'Ball.tscn',
          path: 'res://scenes/Ball.tscn',
          type: 'scene',
          description: 'Bola RigidBody3D dengan SphereShape3D (r=0.28m), SphereMesh, dan PhysicsMaterial bounce.',
          linkedScriptId: 'ball_controller',
        },
        {
          name: 'SkillRing.tscn',
          path: 'res://scenes/SkillRing.tscn',
          type: 'scene',
          description: 'Area3D efek jurus ring/gelombang kejut dengan CollisionShape3D silinder dan mesh cincin ground.',
          linkedScriptId: 'skill_ring',
        },
        {
          name: 'PlayerVisual.tscn',
          path: 'res://scenes/PlayerVisual.tscn',
          type: 'scene',
          description: 'Karakter kampung low-poly prosedural dengan jersey Manggis/Salak dan klip animasi bawaan.',
          linkedScriptId: 'procedural_tarkam_player',
        },
      ],
    },
    {
      name: 'scripts/',
      path: 'res://scripts/',
      type: 'folder',
      description: 'Seluruh skrip GDScript typed (Godot 4.x) dengan autoload konstanta terpusat.',
      children: [
        {
          name: 'core/',
          path: 'res://scripts/core/',
          type: 'folder',
          description: 'Autoload dan kontrak antarmuka global lintas scene.',
          children: [
            {
              name: 'GameConstants.gd',
              path: 'res://scripts/core/GameConstants.gd',
              type: 'script',
              description: 'Autoload tunggal: collision bitmasks, nama grup, dimensi lapangan, data tim kampung, dan tuning fisika.',
              linkedScriptId: 'game_constants',
            },
            {
              name: 'MatchContracts.gd',
              path: 'res://scripts/core/MatchContracts.gd',
              type: 'script',
              description: 'Helper validasi wiring sinyal & kontrak API untuk koneksi TouchHUD di Fase C.',
              linkedScriptId: 'match_contracts',
            },
          ],
        },
        {
          name: 'gameplay/',
          path: 'res://scripts/gameplay/',
          type: 'folder',
          description: 'Logika inti kontrol, AI, fisika bola, jurus, kamera, dan state match.',
          children: [
            {
              name: 'PlayerController.gd',
              path: 'res://scripts/gameplay/PlayerController.gd',
              type: 'script',
              description: 'Input sentuh virtual, sprint tarik penuh, charge shoot, dribble magnet, AI 4-state, stun & knockback.',
              linkedScriptId: 'player_controller',
            },
            {
              name: 'BallController.gd',
              path: 'res://scripts/gameplay/BallController.gd',
              type: 'script',
              description: 'Attach/release, lock timer, aim assist ke gawang/rekan, clamp kecepatan, anti-gol-ganda.',
              linkedScriptId: 'ball_controller',
            },
            {
              name: 'MatchController.gd',
              path: 'res://scripts/gameplay/MatchController.gd',
              type: 'script',
              description: 'Format 3v3/5v5, skor, timer 60–120 detik, reset kickoff, switch pemain pintar, pause/rematch.',
              linkedScriptId: 'match_controller',
            },
            {
              name: 'SkillRing.gd',
              path: 'res://scripts/gameplay/SkillRing.gd',
              type: 'script',
              description: 'Cooldown, animasi cincin ekspansi, knockback & stun musuh, lepas bola lawan.',
              linkedScriptId: 'skill_ring',
            },
            {
              name: 'CameraFollow.gd',
              path: 'res://scripts/gameplay/CameraFollow.gd',
              type: 'script',
              description: 'Kamera angled top-down/isometric dengan follow + look-ahead bola dan trauma shake.',
              linkedScriptId: 'camera_follow',
            },
          ],
        },
        {
          name: 'visual/',
          path: 'res://scripts/visual/',
          type: 'folder',
          description: 'Driver AnimationTree untuk klip karakter glTF/GLB dan transisi locomotion.',
          children: [
            {
              name: 'PlayerAnimationDriver.gd',
              path: 'res://scripts/visual/PlayerAnimationDriver.gd',
              type: 'script',
              description: 'BlendSpace1D Idle/Jog/Sprint dan OneShot Kick/Skill dari AnimationPlayer model.',
              linkedScriptId: 'player_animation_driver',
            },
            {
              name: 'ProceduralTarkamPlayer.gd',
              path: 'res://scripts/visual/ProceduralTarkamPlayer.gd',
              type: 'script',
              description: 'Karakter kampung low-poly prosedural dengan warna jersey tim dan klip animasi Idle/Jog/Sprint/Kick/Skill.',
              linkedScriptId: 'procedural_tarkam_player',
            },
          ],
        },
        {
          name: 'audio/',
          path: 'res://scripts/audio/',
          type: 'folder',
          description: 'Pool AudioStreamPlayer3D untuk SFX pertandingan yang dapat dipakai ulang.',
          children: [
            {
              name: 'MatchAudioPool.gd',
              path: 'res://scripts/audio/MatchAudioPool.gd',
              type: 'script',
              description: 'Pool SFX peluit, tendangan, pantulan bola, jurus, dan sorakan gol.',
              linkedScriptId: 'match_audio_pool',
            },
          ],
        },
      ],
    },
    {
      name: 'ui/',
      path: 'res://ui/',
      type: 'ui',
      description: 'Layer antarmuka sentuh Android (implementasi Fase C siap uji perangkat nyata).',
      children: [
        {
          name: 'TouchHUD.tscn',
          path: 'res://ui/TouchHUD.tscn',
          type: 'ui',
          description: 'CanvasLayer virtual joystick kiri, 3 tombol aksi kanan, scoreboard atas, modal pause/rematch.',
          linkedScriptId: 'touch_hud',
        },
        {
          name: 'TouchHUD.gd',
          path: 'res://ui/TouchHUD.gd',
          type: 'ui',
          description: 'Multi-touch InputEventScreenTouch/Drag handler berbasis pointer index, joystick, tombol aksi, modal pertandingan, dan indikator status (Fase C).',
          linkedScriptId: 'touch_hud',
        },
        {
          name: 'Crests/',
          path: 'res://ui/Crests/',
          type: 'resource',
          description: 'Logo vektor tim kampung (kp_manggis.svg, kp_salak.svg).',
          children: [
            { name: 'kp_manggis.svg', path: 'res://ui/Crests/kp_manggis.svg', type: 'resource', description: 'Lencana KP. Manggis untuk scoreboard HUD.' },
            { name: 'kp_salak.svg', path: 'res://ui/Crests/kp_salak.svg', type: 'resource', description: 'Lencana KP. Salak untuk scoreboard HUD.' },
          ],
        },
      ],
    },
    {
      name: 'assets/',
      path: 'res://assets/',
      type: 'resource',
      description: 'Pipeline aset ringan low-poly untuk performa stabil HP menengah (Fase D).',
      children: [
        {
          name: 'models/',
          path: 'res://assets/models/',
          type: 'resource',
          description: 'Karakter Mixamo glTF, rumah kampung, pohon mangga/pisang, tiang gawang.',
        },
        {
          name: 'textures/',
          path: 'res://assets/textures/',
          type: 'resource',
          description: 'Atlas tanah merah + garis kapur ETC2/ASTC 1024px dan palet warna jersey.',
        },
        {
          name: 'audio/',
          path: 'res://assets/audio/',
          type: 'audio',
          description: 'Peluit wasit, impact tendangan, skill ring bass, dan sorakan gol kampung (.ogg).',
        },
        {
          name: 'shaders/',
          path: 'res://assets/shaders/',
          type: 'resource',
          description: 'Shader cincin skill unshaded & partikel debu tanah merah mobile-friendly.',
        },
      ],
    },
    {
      name: 'config/',
      path: 'res://config/',
      type: 'resource',
      description: 'Profil konfigurasi rendering Mobile dan performa Android Fase E.',
      children: [
        { name: 'mobile-performance-settings.cfg', path: 'res://config/mobile-performance-settings.cfg', type: 'resource', description: 'Renderer Mobile, cap 60 FPS, fisika 60 Hz, landscape, kompresi ETC2/ASTC, dan shadow mobile.' },
      ],
    },
  ],
};

export const SCENE_BLUEPRINTS: SceneBlueprint[] = [
  {
    id: 'main',
    title: 'Main.tscn',
    path: 'res://scenes/Main.tscn',
    summary: 'Orkestrator utama pertandingan. Semua referensi penting dipasang lewat @export agar mudah diganti untuk turnamen kampung.',
    root: {
      id: 'main-root',
      name: 'Main',
      nodeClass: 'Node3D',
      notes: 'Root scene pertandingan.',
      children: [
        {
          id: 'main-env',
          name: 'WorldEnvironment',
          nodeClass: 'WorldEnvironment',
          notes: 'ProceduralSkyMaterial siang/sore + Tonemap ACES + Fog ringan horizon.',
        },
        {
          id: 'main-sun',
          name: 'SunLight',
          nodeClass: 'DirectionalLight3D',
          notes: 'Rotasi (-38°, -32°, 0°), shadow_enabled=true, DirectionalShadowMode=Orthogonal untuk mobile.',
        },
        {
          id: 'main-pitch',
          name: 'Pitch',
          nodeClass: 'Node3D (Instance Pitch.tscn)',
          notes: 'Menyimpan lantai tanah merah, WallBounds, serta GoalTeam0 & GoalTeam1.',
          children: [
            {
              id: 'main-goal0',
              name: 'GoalTeam0',
              nodeClass: 'Area3D',
              groups: ['GoalTeam0'],
              collisionLayer: '4 (GoalTrigger)',
              collisionMask: '3 (Ball)',
              notes: 'Gawang milik KP. Manggis (x = -18.5). Bola masuk sini => poin KP. Salak (Tim 1).',
            },
            {
              id: 'main-goal1',
              name: 'GoalTeam1',
              nodeClass: 'Area3D',
              groups: ['GoalTeam1'],
              collisionLayer: '4 (GoalTrigger)',
              collisionMask: '3 (Ball)',
              notes: 'Gawang milik KP. Salak (x = +18.5). Bola masuk sini => poin KP. Manggis (Tim 0).',
            },
          ],
        },
        {
          id: 'main-ball',
          name: 'Ball',
          nodeClass: 'RigidBody3D (Instance Ball.tscn)',
          script: 'res://scripts/gameplay/BallController.gd',
          groups: ['ball'],
          collisionLayer: '3 (Ball)',
          collisionMask: '1, 2, 4, 6 (43)',
          notes: 'Instance tunggal bola tarkam. Ditarget kamera dan AI.',
        },
        {
          id: 'main-players',
          name: 'Players',
          nodeClass: 'Node3D',
          notes: 'Wadah spawn dinamis 3v3 (6 pemain) atau 5v5 (10 pemain) oleh MatchController.',
        },
        {
          id: 'main-cam',
          name: 'CameraFollow',
          nodeClass: 'Camera3D',
          script: 'res://scripts/gameplay/CameraFollow.gd',
          notes: 'current=true, FOV 48°, angled top-down dengan look-ahead ke bola.',
        },
        {
          id: 'main-match',
          name: 'MatchController',
          nodeClass: 'Node',
          script: 'res://scripts/gameplay/MatchController.gd',
          notes: 'Mengatur timer, skor, kickoff, switch pemain, sinyal ke TouchHUD.',
        },
        {
          id: 'main-hud',
          name: 'TouchHUD',
          nodeClass: 'CanvasLayer (Instance TouchHUD.tscn)',
          script: 'res://ui/TouchHUD.gd',
          notes: 'Layer UI sentuh Android (terhubung ke sinyal MatchController).',
        },
        {
          id: 'main-audio',
          name: 'AudioPool',
          nodeClass: 'Node',
          script: 'res://scripts/audio/MatchAudioPool.gd',
          notes: 'Pool SFX AudioStreamPlayer3D yang dapat dipakai ulang untuk peluit, tendangan, pantulan, jurus, dan gol.',
        },
      ],
    },
  },
  {
    id: 'player',
    title: 'Player.tscn',
    path: 'res://scenes/Player.tscn',
    summary: 'Prefab pemain yang dipakai ulang untuk pemain aktif maupun AI bot (dibedakan oleh team_id, role, dan is_controlled).',
    root: {
      id: 'pl-root',
      name: 'Player',
      nodeClass: 'CharacterBody3D',
      script: 'res://scripts/gameplay/PlayerController.gd',
      groups: ['players'],
      collisionLayer: '2 (Players)',
      collisionMask: '1, 2, 3, 5, 6 (55)',
      notes: 'up_direction = Vector3.UP, floor_stop_on_slope = true.',
      children: [
        {
          id: 'pl-col',
          name: 'CollisionShape3D',
          nodeClass: 'CollisionShape3D',
          notes: 'CapsuleShape3D (radius = 0.42m, height = 1.75m), posisi Y = 0.875m.',
        },
        {
          id: 'pl-visual',
          name: 'VisualRoot',
          nodeClass: 'Node3D',
          notes: 'Rotasi Y mengikuti arah hadap. Menampung Mesh/glTF karakter & JerseyMaterial.',
        },
        {
          id: 'pl-dribble',
          name: 'DribbleAnchor',
          nodeClass: 'Marker3D',
          notes: 'Titik depan kaki (0, 0.28, -0.78) sebagai magnet posisi bola saat menggiring.',
        },
        {
          id: 'pl-ring',
          name: 'ActiveRing',
          nodeClass: 'MeshInstance3D',
          notes: 'Torus/Quad tipis di tanah (Y = 0.04) — hanya visible saat is_controlled == true.',
        },
        {
          id: 'pl-stun',
          name: 'StunIndicator',
          nodeClass: 'Node3D',
          notes: 'Bintang/ring putar di atas kepala (Y = 2.15) saat AIState == STUNNED.',
        },
        {
          id: 'pl-skill',
          name: 'SkillRing',
          nodeClass: 'Area3D (Instance SkillRing.tscn)',
          script: 'res://scripts/gameplay/SkillRing.gd',
          collisionLayer: '5 (SkillArea)',
          collisionMask: '2 (Players)',
          notes: 'Diaktifkan oleh trigger_skill(); cooldown dikelola di SkillRing.gd.',
        },
        {
          id: 'pl-anim',
          name: 'AnimationDriver',
          nodeClass: 'Node',
          script: 'res://scripts/visual/PlayerAnimationDriver.gd',
          notes: 'Membangun AnimationTree BlendSpace1D dan OneShot Kick/Skill dari VisualRoot/AnimationPlayer.',
        },
      ],
    },
  },
  {
    id: 'ball',
    title: 'Ball.tscn',
    path: 'res://scenes/Ball.tscn',
    summary: 'Bola arcade berbasis RigidBody3D dengan Continuous Collision Detection (CCD) agar tidak tembus gawang saat tendangan penuh.',
    root: {
      id: 'ball-root',
      name: 'Ball',
      nodeClass: 'RigidBody3D',
      script: 'res://scripts/gameplay/BallController.gd',
      groups: ['ball'],
      collisionLayer: '3 (Ball)',
      collisionMask: '1, 2, 4, 6 (43)',
      notes: 'continuous_cd = true, mass = 0.45, linear_damp = 1.15, angular_damp = 1.4, physics_material bounce = 0.62.',
      children: [
        {
          id: 'ball-col',
          name: 'CollisionShape3D',
          nodeClass: 'CollisionShape3D',
          notes: 'SphereShape3D (radius = 0.28m).',
        },
        {
          id: 'ball-mesh',
          name: 'BallMesh',
          nodeClass: 'MeshInstance3D',
          notes: 'SphereMesh 16x12 segmen + tekstur bola motif tarkam (atlas 256px).',
        },
        {
          id: 'ball-shadow',
          name: 'ContactShadow',
          nodeClass: 'Decal',
          notes: 'Bayangan lunak tepat di tanah di bawah bola agar posisi tinggi bola selalu terbaca.',
        },
      ],
    },
  },
  {
    id: 'skill',
    title: 'SkillRing.tscn',
    path: 'res://scenes/SkillRing.tscn',
    summary: 'Efek jurus area melingkar untuk tackle/ledakan tenaga khas Bola Tarkam.',
    root: {
      id: 'sr-root',
      name: 'SkillRing',
      nodeClass: 'Area3D',
      script: 'res://scripts/gameplay/SkillRing.gd',
      collisionLayer: '5 (SkillArea)',
      collisionMask: '2 (Players)',
      notes: 'monitoring = false saat idle; hanya aktif saat skill dieksekusi (hemat CPU mobile).',
      children: [
        {
          id: 'sr-col',
          name: 'CollisionShape3D',
          nodeClass: 'CollisionShape3D',
          notes: 'CylinderShape3D (radius = 3.2m, height = 1.4m).',
        },
        {
          id: 'sr-mesh',
          name: 'RingMesh',
          nodeClass: 'MeshInstance3D',
          notes: 'PlaneMesh/TorusMesh unshaded additive dengan alpha fade-out melalui Tween.',
        },
        {
          id: 'sr-particles',
          name: 'DustBurst',
          nodeClass: 'GPUParticles3D',
          notes: 'One-shot semburan debu tanah merah (16–24 partikel billboard, ramah HP menengah).',
        },
      ],
    },
  },
];

export const COLLISION_LAYERS: CollisionLayerDef[] = [
  { bit: 1, name: 'World/Pitch', value: 1, purpose: 'Tanah lapangan & properti lantai statis.', color: '#9E856B' },
  { bit: 2, name: 'Players', value: 2, purpose: 'CharacterBody3D semua pemain & kiper.', color: '#2E7D54' },
  { bit: 3, name: 'Ball', value: 4, purpose: 'RigidBody3D bola pertandingan.', color: '#F2C14E' },
  { bit: 4, name: 'GoalTrigger', value: 8, purpose: 'Area3D deteksi gol GoalTeam0 & GoalTeam1.', color: '#D95333' },
  { bit: 5, name: 'SkillArea', value: 16, purpose: 'Area3D ledakan cincin jurus & tackle.', color: '#E07A5F' },
  { bit: 6, name: 'WallBounds', value: 32, purpose: 'Dinding tak terlihat agar bola/pemain tidak keluar arena.', color: '#7D8A99' },
];

export const COLLISION_MATRIX: CollisionMatrixRow[] = [
  {
    entity: 'PitchFloor',
    nodeType: 'StaticBody3D',
    layerBits: [1],
    maskBits: [],
    notes: 'Pasif; ditabrak Players dan Ball.',
  },
  {
    entity: 'Player',
    nodeType: 'CharacterBody3D',
    layerBits: [2],
    maskBits: [1, 2, 3, 5, 6],
    notes: 'Dapat berdiri di tanah, tabrakan bahu, sentuh bola, terkena skill lawan, tertahan pagar.',
  },
  {
    entity: 'Ball',
    nodeType: 'RigidBody3D',
    layerBits: [3],
    maskBits: [1, 2, 4, 6],
    notes: 'Memantul di tanah/dinding, ditendang pemain, memicu GoalTrigger.',
  },
  {
    entity: 'GoalTeam0 / GoalTeam1',
    nodeType: 'Area3D',
    layerBits: [4],
    maskBits: [3],
    notes: 'Hanya mendeteksi bola — zero false positive dari pemain yang masuk ke jaring.',
  },
  {
    entity: 'SkillRing',
    nodeType: 'Area3D',
    layerBits: [5],
    maskBits: [2],
    notes: 'Hanya memindai pemain lawan dalam radius jurus.',
  },
  {
    entity: 'WallBounds',
    nodeType: 'StaticBody3D',
    layerBits: [6],
    maskBits: [],
    notes: 'Pagar transparan tinggi 6m di sekeliling lapangan.',
  },
];

export const GROUPS_REGISTRY: GroupDef[] = [
  { name: 'ball', attachedTo: 'Ball (RigidBody3D)', usage: 'Lookup cepat AI bot & validasi deteksi gol di GoalTeam0/1.' },
  { name: 'players', attachedTo: 'Player (CharacterBody3D)', usage: 'Iterasi switch pemain aktif, reset kickoff, dan scan SkillRing.' },
  { name: 'team_0', attachedTo: 'Player tim KP. Manggis', usage: 'Target umpan sesama rekan & filter anti-friendly-fire pada SkillRing.' },
  { name: 'team_1', attachedTo: 'Player tim KP. Salak', usage: 'Target umpan & AI defense khusus tim lawan.' },
  { name: 'GoalTeam0', attachedTo: 'Area3D gawang kiri (-X)', usage: 'Jika bola masuk sini, MatchController memberi poin kepada Tim 1 (KP. Salak).' },
  { name: 'GoalTeam1', attachedTo: 'Area3D gawang kanan (+X)', usage: 'Jika bola masuk sini, MatchController memberi poin kepada Tim 0 (KP. Manggis).' },
];

export const SIGNAL_CONTRACTS: SignalContract[] = [
  {
    emitter: 'BallController',
    signalName: 'goal_scored(scoring_team, goal_group)',
    receiver: 'MatchController',
    purpose: 'Menambah skor, mengunci timer sementara, memicu sorakan & reset kickoff.',
  },
  {
    emitter: 'BallController',
    signalName: 'owner_changed(new_owner, previous_owner)',
    receiver: 'MatchController',
    purpose: 'Auto-switch pemain aktif ke rekan yang baru menerima bola.',
  },
  {
    emitter: 'BallController',
    signalName: 'ball_kicked(kicker, power_ratio)',
    receiver: 'CameraFollow',
    purpose: 'Memberi impulse trauma shake ringan saat tendangan keras.',
  },
  {
    emitter: 'PlayerController',
    signalName: 'skill_requested(caster, world_pos, team_id)',
    receiver: 'MatchController',
    purpose: 'Memicu SkillRing aktif serta audio & efek partikel debu.',
  },
  {
    emitter: 'SkillRing',
    signalName: 'cooldown_updated(remaining, total)',
    receiver: 'MatchController -> TouchHUD',
    purpose: 'Memperbarui ring cooldown tombol Skill di layar sentuh Android.',
  },
  {
    emitter: 'PlayerController',
    signalName: 'shot_charge_changed(ratio)',
    receiver: 'MatchController -> TouchHUD',
    purpose: 'Mengisi charge bar tombol Shoot (0.0 → 1.0) secara real-time.',
  },
];

export const CAMERA_PARAMS = [
  { label: 'Sudut Elevasi', value: '38°', note: 'Terbaca jelas seperti broadcast tarkam namun tetap terasa kedalaman 3D.' },
  { label: 'Offset Default', value: '(0, 17.5, 20.5)', note: 'Jarak optimal untuk menampilkan setengah lapangan + arah serang.' },
  { label: 'Bobot Look-Ahead', value: '0.58 bola / 0.42 pemain', note: 'Kamera selalu mengutamakan jalur bola saat umpan panjang.' },
  { label: 'Smooth Damping', value: '6.5 / s', note: 'Interpolasi eksponensial bebas-jitter di 30–60 FPS Android.' },
  { label: 'Clamp X / Z', value: '±10.5m / ±6.0m', note: 'Mencegah kamera menyorot area kosong di luar desa.' },
  { label: 'FOV Kick/Sprint', value: '48° → 52°', note: 'Memberi rasa kecepatan arcade saat menendang penuh.' },
];

export const ROADMAP_PHASES: RoadmapPhase[] = [
  {
    phaseId: 'A',
    code: 'Fase A',
    title: 'Arsitektur & Scene Tree',
    status: 'siap',
    statusLabel: 'Lengkap siap pakai',
    actionLabel: 'Buka Fase A',
    summary: 'Struktur folder res://, hierarki seluruh scene .tscn (termasuk AudioPool, PerfMonitor, MiniTournament & AnimationDriver), Collision Layer/Mask 1–6, grup, sinyal, dan parameter CameraFollow.',
    deliverables: [
      'Struktur proyek Godot 4 modular beserta project.godot',
      'Matriks bitmask collision layer & mask lengkap',
      'Kontrak grup ball, players, GoalTeam0, GoalTeam1',
      'Diagram alur sinyal lintas node',
    ],
  },
  {
    phaseId: 'B',
    code: 'Fase B',
    title: 'Core Gameplay Scripts',
    status: 'siap',
    statusLabel: 'Lengkap siap pakai',
    actionLabel: 'Buka Skrip Inti',
    targetScriptId: 'player_controller',
    summary: '7 skrip inti GDScript 4.3+ bertipe ketat, konsisten antar-file, tanpa stub kosong pada logika gameplay.',
    deliverables: [
      'GameConstants.gd (Autoload) & MatchContracts.gd',
      'PlayerController.gd (Touch + AI 4-state + magnet)',
      'BallController.gd (Attach, lock timer, aim assist, gol)',
      'MatchController.gd, SkillRing.gd, CameraFollow.gd',
    ],
  },
  {
    phaseId: 'C',
    code: 'Fase C',
    title: 'Kontrol Sentuh & HUD Android',
    status: 'siap',
    statusLabel: 'Kode lengkap · siap uji HP',
    actionLabel: 'Lihat TouchHUD.gd',
    targetScriptId: 'touch_hud',
    summary: 'TouchHUD.gd, TouchHUD.tscn, inset area aman notch DisplayServer, proteksi konflik multi-touch, dukungan nama tim dinamis, serta crest SVG lengkap.',
    deliverables: [
      'InputEventScreenTouch/Drag berbasis pointer_index + guard konflik joystick/tembak',
      'Safe-area notch/cutout via DisplayServer.get_display_safe_area() (16:9–21:9)',
      'Crest SVG KP. Manggis & KP. Salak + label tim dinamis',
      'Modal jeda, waktu habis, & tombol rematch',
    ],
    pendingItems: [
      'Uji fisik di HP Android nyata (multi-touch + notch 16:9–21:9)',
    ],
  },
  {
    phaseId: 'D',
    code: 'Fase D',
    title: 'Visual, Animasi & Audio Tarkam',
    status: 'siap',
    statusLabel: 'Kode & SFX lengkap',
    actionLabel: 'Lihat Animasi & Audio',
    targetScriptId: 'player_animation_driver',
    summary: 'Karakter low-poly prosedural, driver AnimationTree, pool AudioStreamPlayer3D, dan 5 aset SFX .wav (16-bit PCM) siap pakai langsung terpasang di Main.tscn.',
    deliverables: [
      'PlayerVisual.tscn + ProceduralTarkamPlayer.gd (Idle/Jog/Sprint/Kick/Skill)',
      'PlayerAnimationDriver.gd (BlendSpace1D + OneShot Kick/Skill)',
      '5 berkas SFX asli .wav (whistle, kick, bounce, skill, goal) + auto-load di MatchAudioPool.gd',
      'SkillRing.tscn dilengkapi efek cincin & GPUParticles3D',
    ],
    pendingItems: [
      'Opsional: ganti .wav bawaan dengan rekaman .ogg studio atau model glTF/GLB final',
    ],
  },
  {
    phaseId: 'E',
    code: 'Fase E',
    title: 'Optimasi HP Menengah & Export Android',
    status: 'siap',
    statusLabel: 'Profil & template siap',
    summary: 'Profil Mobile Android sudah digabung ke project.godot, dilengkapi template export_presets.cfg (arm64-v8a, landscape) dan overlay profiler PerfMonitor.gd.',
    deliverables: [
      'Renderer Mobile, cap 60 FPS, fisika 60 Hz, ETC2/ASTC & shadow atlas 2048 (16-bit)',
      'Template export_presets.cfg Android arm64-v8a tanpa secret hardcoded',
      'PerfMonitor.gd (overlay FPS, CPU ms, Physics ms, draw calls, memori — tombol F3)',
      'Panduan setup Android SDK, JDK 17 & keystore rilis lokal',
    ],
    pendingItems: [
      'Isi path SDK/JDK & keystore lokal lalu ekspor APK/AAB di mesin lokal',
    ],
  },
  {
    phaseId: 'F',
    code: 'Fase F',
    title: 'QA & Iterasi Konten Kampung',
    status: 'parsial',
    statusLabel: 'Konten siap · tunggu QA HP',
    summary: 'Seluruh scene, dekorasi kampung low-poly (TarkamVillageProps.gd), 4 tim .tres, Mini-Turnamen 4 kampung, serta tes validasi bundel otomatis sudah lengkap.',
    deliverables: [
      'Paket ZIP siap buka langsung di Godot 4.3+ (project.godot + 6 scene + 5 SFX .wav)',
      'Dekorasi kampung di Pitch.tscn: gawang berjaring, garis kapur, bambu, kelapa, rumah, bangku, penonton & lampu',
      'TeamData.gd + 4 resource .tres (KP. Manggis, Salak, Durian, Rambutan) & MiniTournament.gd',
      'Tes otomatis kontrak resource, header .tscn, WAV, dan export_presets.cfg (npm test)',
    ],
    pendingItems: [
      'Jalankan & centang seluruh 16 skenario QA pada perangkat Android nyata',
    ],
  },
];

export const ANDROID_QA_CHECKLIST: QaChecklistItem[] = [
  {
    id: 'qa-touch-multi',
    category: 'Kontrol Sentuh',
    title: 'Multi-touch joystick + tombol aksi bersamaan',
    expected: 'Menggeser joystick kiri sambil menahan TEMBAK atau menekan OPER/JURUS tidak saling memutuskan pointer.',
  },
  {
    id: 'qa-touch-focus',
    category: 'Kontrol Sentuh',
    title: 'Fokus hilang / notifikasi masuk',
    expected: 'Saat aplikasi di-minimize atau terkena gesture sistem, tidak ada tombol atau joystick yang nyangkut.',
  },
  {
    id: 'qa-touch-notch',
    category: 'Kontrol Sentuh',
    title: 'Rasio layar 16:9 hingga 21:9 & notch',
    expected: 'Joystick, tombol aksi, scoreboard, dan modal jeda tetap terbaca serta mudah dijangkau ibu jari.',
  },
  {
    id: 'qa-touch-landscape',
    category: 'Kontrol Sentuh',
    title: 'Orientasi landscape & rotasi perangkat',
    expected: 'Orientasi terkunci landscape tanpa terpotong atau berubah ke portrait saat pertandingan.',
  },
  {
    id: 'qa-gp-kickoff',
    category: 'Gameplay & Fisika',
    title: 'Kickoff 3v3 & 5v5 seimbang',
    expected: 'Semua pemain muncul di posisi formasi benar, bola di titik tengah, dan pemain aktif ditandai ActiveRing.',
  },
  {
    id: 'qa-gp-dribble',
    category: 'Gameplay & Fisika',
    title: 'Dribble magnet & lepas bola bersih',
    expected: 'Bola mengikuti DribbleAnchor saat berlari dan langsung terlepas halus saat oper, tembak, atau terkena stun.',
  },
  {
    id: 'qa-gp-shot',
    category: 'Gameplay & Fisika',
    title: 'Charge TEMBAK tanpa tembus gawang',
    expected: 'Tembakan penuh ter-clamp pada MAX_BALL_SPEED, memicu trauma kamera ringan, dan tidak menembus batas gawang.',
  },
  {
    id: 'qa-gp-goal',
    category: 'Gameplay & Fisika',
    title: 'Deteksi gol tunggal & reset kickoff',
    expected: 'Satu gol hanya menambah +1 skor, memunculkan banner GOOOL!, lalu mereset posisi tanpa gol ganda.',
  },
  {
    id: 'qa-gp-timer',
    category: 'Gameplay & Fisika',
    title: 'Timer habis, pause, resume & rematch',
    expected: 'Modal jeda menghentikan simulasi dengan bersih; rematch mereset skor, timer, bola, dan posisi pemain.',
  },
  {
    id: 'qa-ai-pass',
    category: 'AI & Kiper',
    title: 'Penerimaan operan & perpindahan kontrol',
    expected: 'Rekan yang dituju menjemput bola tanpa rebutan berlebih dan auto-switch bekerja tepat waktu.',
  },
  {
    id: 'qa-ai-def',
    category: 'AI & Kiper',
    title: 'Koordinasi pressing & bek pelapis',
    expected: 'Pemain bertahan terdekat menekan pembawa bola sementara bek kedua menjaga jalur berbahaya.',
  },
  {
    id: 'qa-ai-gk',
    category: 'AI & Kiper',
    title: 'Posisi & penyelamatan kiper',
    expected: 'Kiper bergerak mengikuti ancaman bola dan tidak membeku atau keluar jauh tanpa alasan.',
  },
  {
    id: 'qa-perf-fps',
    category: 'Visual, Audio & Performa',
    title: 'Stabilitas frame rate (HP menengah)',
    expected: 'Pertandingan 5v5 berjalan stabil mendekati 60 FPS tanpa lonjakan frame-time berat saat SkillRing aktif.',
  },
  {
    id: 'qa-perf-anim',
    category: 'Visual, Audio & Performa',
    title: 'Transisi animasi Idle/Jog/Sprint/Kick/Skill',
    expected: 'Animasi berpindah halus tanpa T-pose, error node AnimationPlayer, atau kaki terbenam jauh.',
  },
  {
    id: 'qa-perf-audio',
    category: 'Visual, Audio & Performa',
    title: 'Audio SFX & tidak clipping saat event beruntun',
    expected: 'Setelah SFX .ogg dipasang di MatchAudioPool, suara peluit, tendangan, jurus, dan gol seimbang.',
  },
  {
    id: 'qa-perf-thermal',
    category: 'Visual, Audio & Performa',
    title: 'Suhu & konsumsi baterai 10 menit main',
    expected: 'Tidak terjadi throttling drastis, crash memori, atau penurunan respons sentuh setelah beberapa laga.',
  },
];


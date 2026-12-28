export interface DraftControlRow {
  mode: 'Serang' | 'Bertahan' | 'Global';
  buttonLabel: string;
  keyBind: string;
  inputType: string;
  exactBehavior: string;
  edgeCaseGuard: string;
  status: 'aktif' | 'godot';
}

export interface DraftStateRow {
  phase: string;
  entryTrigger: string;
  activeSystems: string;
  exitTransition: string;
}

export interface DraftRuleRow {
  rule: string;
  condition: string;
  resolution: string;
  antiBugNote: string;
}

export interface DraftQaItem {
  id: string;
  area: string;
  scenario: string;
  expected: string;
}

export interface DraftMilestone {
  step: string;
  title: string;
  goal: string;
  items: string[];
  state: 'selesai' | 'aktif' | 'rencana';
}

export const DRAFT_MILESTONES: DraftMilestone[] = [
  {
    step: 'Tahap 1',
    title: 'Spesifikasi Loop & State Machine',
    goal: 'Mengunci alur pertandingan dari buka aplikasi hingga peluit panjang tanpa state buntu.',
    items: [
      'MENU → KICKOFF (3-2-1) → PLAYING → GOAL / OUT_EVENT → PLAYING → ENDED',
      'Pause kapan saja tanpa membocorkan input tombol yang masih tertahan',
      'Reset skor, stamina, cooldown, dan posisi seluruh pemain saat Ulangi Match',
    ],
    state: 'selesai',
  },
  {
    step: 'Tahap 2',
    title: 'Sistem Kontrol Ganda (Serang vs Bertahan)',
    goal: 'Meniru kenyamanan tombol kontekstual Total Football VNG dengan kontrol bertahan lengkap.',
    items: [
      'Mode Serang: OPER, TEROBOS, TEMBAK (charge), LARI, JURUS (Skill Ring)',
      'Mode Bertahan: TEKAN (Pressing aktif), GANTI pemain, TEKEL (slide), PRES 2 (rekan bantu), LARI',
      'Semua tombol mendukung hold/release, pointercancel, dan blur reset agar tidak nyangkut',
    ],
    state: 'aktif',
  },
  {
    step: 'Tahap 3',
    title: 'Aturan Lapangan, Fisika & Anti-Bug',
    goal: 'Menjamin bola, kiper, dan aturan tarkam terasa adil serta bebas bug nyangkut.',
    items: [
      'Dribble magnet + lock timer 0.28 dtk mencegah rebutan bola bolak-balik di frame yang sama',
      'Aturan Gol (anti gol ganda), Lemparan ke Dalam, Tendangan Gawang, Tendangan Sudut',
      'Clamping kecepatan bola (27.5 m/s) dan batas lapangan agar tidak pernah keluar dunia',
    ],
    state: 'selesai',
  },
  {
    step: 'Tahap 4',
    title: 'Karakter Anak Kampung & Dunia Kebun Bambu',
    goal: 'Visual khas anak desa Indonesia dari ujung rambut sampai kaki, bukan manekin polos.',
    items: [
      'Wajah ekspresif menghadap tepat ke depan (+Z), telinga, 6 variasi rambut/topi/peci',
      'Jersey bernomor & bernama punggung, celana strip samping, sandal jepit/nyeker/sepatu kiper',
      'Kebun bambu bergoyang, gawang bambu ikat tali, bendera 17-an, penonton bersorak, Mode Maghrib',
    ],
    state: 'selesai',
  },
  {
    step: 'Tahap 5',
    title: 'Porting TouchHUD & Optimasi Android (Godot 4)',
    goal: 'Memindahkan seluruh kontrak tombol & aturan ini ke TouchHUD.tscn + build APK/AAB arm64-v8a.',
    items: [
      'Fase C: TouchHUD.tscn & multi-touch pointer_index untuk semua 5 tombol Serang/Bertahan',
      'Fase D: Mixamo/glTF low-poly, AnimationTree, GPUParticles3D & AudioStreamPlayer pooling',
      'Fase E–F: Mobile renderer optimization, export APK/AAB, QA 16 skenario perangkat nyata',
    ],
    state: 'rencana',
  },
];

export const DRAFT_CONTROLS: DraftControlRow[] = [
  {
    mode: 'Global',
    buttonLabel: 'Joystick Kiri',
    keyBind: 'WASD / Panah',
    inputType: 'Drag analog 360°',
    exactBehavior: 'Mengatur arah lari, arah dribbling, dan arah bidik operan/tembakan. Tarik ≥92% memicu sprint otomatis.',
    edgeCaseGuard: 'Reset ke (0,0) pada pointerup, pointercancel, pause, atau kehilangan fokus window.',
    status: 'aktif',
  },
  {
    mode: 'Global',
    buttonLabel: 'LARI',
    keyBind: 'Shift',
    inputType: 'Tahan (Hold)',
    exactBehavior: 'Meningkatkan kecepatan pemain 6.9 → 9.5 m/s, memicu kepulan debu tanah merah, dan menguras stamina.',
    edgeCaseGuard: 'Jika stamina <5%, lari melambat otomatis hingga stamina pulih saat tidak menahan tombol.',
    status: 'aktif',
  },
  {
    mode: 'Serang',
    buttonLabel: 'OPER',
    keyBind: 'Space / J',
    inputType: 'Tekan (Tap)',
    exactBehavior: 'Mengoper bola pendek ke rekan terbaik dalam kerucut arah hadap (dengan lead gerakan) lalu otomatis berpindah kontrol ke penerima.',
    edgeCaseGuard: 'Jika tidak ada rekan di depan, mengoper lurus ke arah hadap dengan kecepatan standar 16 m/s.',
    status: 'aktif',
  },
  {
    mode: 'Serang',
    buttonLabel: 'TEROBOS',
    keyBind: 'Q / U',
    inputType: 'Tekan (Tap)',
    exactBehavior: 'Umpan terobosan (through pass) ke ruang kosong di depan rekan yang berlari ke arah gawang lawan, dilengkapi indikator target lingkaran.',
    edgeCaseGuard: 'Titik target di-clamp ke dalam lapangan agar tidak langsung menghasilkan Lemparan Out.',
    status: 'aktif',
  },
  {
    mode: 'Serang',
    buttonLabel: 'TEMBAK',
    keyBind: 'K',
    inputType: 'Tahan & Lepas',
    exactBehavior: 'Mengisi power bar (0–100% dalam 0.8 dtk) tepat di tombol dan samping pemain. Melepas tombol menendang ke sudut gawang terbuka dengan aim assist tipis.',
    edgeCaseGuard: 'Jika charge dibatalkan saat pause/stun/kehilangan bola, power langsung direset ke 0%.',
    status: 'aktif',
  },
  {
    mode: 'Serang',
    buttonLabel: 'JURUS',
    keyBind: 'E / L',
    inputType: 'Tekan (Tap)',
    exactBehavior: 'Mengaktifkan Skill Ring gelombang tanah merah (radius 3.25m, cooldown 5 dtk) yang mendorong & membuat stun lawan di sekitar pembawa bola.',
    edgeCaseGuard: 'Cooldown dirender langsung di tombol dan direset saat kickoff baru.',
    status: 'aktif',
  },
  {
    mode: 'Bertahan',
    buttonLabel: 'TEKAN',
    keyBind: 'Space / J',
    inputType: 'Tahan (Hold)',
    exactBehavior: 'Pressing aktif! Pemain aktif otomatis mengejar pembawa bola lawan dengan sprint agresif, memunculkan garis bantu kuning, dan langsung merebut bola (standing tackle) saat jarak ≤1.55m.',
    edgeCaseGuard: 'Berhenti otomatis bila bola berhasil direbut atau stamina habis; tidak bertabrakan dengan arah manual jika joystick digerakkan penuh.',
    status: 'aktif',
  },
  {
    mode: 'Bertahan',
    buttonLabel: 'GANTI',
    keyBind: 'Q / Tab',
    inputType: 'Tekan (Tap)',
    exactBehavior: 'Berpindah kontrol ke pemain satu tim terdekat dengan bola (mengutamakan non-kiper agar kiper tetap menjaga gawang).',
    edgeCaseGuard: 'Pemain yang sedang stun tidak pernah dipilih sebagai target switch.',
    status: 'aktif',
  },
  {
    mode: 'Bertahan',
    buttonLabel: 'TEKEL',
    keyBind: 'K',
    inputType: 'Tekan (Tap)',
    exactBehavior: 'Slide tackle meluncur ke depan (0.34 dtk) disertai kepulan debu. Jika mengenai pembawa bola (≤2.3m), lawan jatuh (stun 0.95 dtk) dan bola langsung berpindah kaki.',
    edgeCaseGuard: 'Cooldown 1.6 dtk dan animasi slide mengunci input gerak selama luncuran agar terasa mantap.',
    status: 'aktif',
  },
  {
    mode: 'Bertahan',
    buttonLabel: 'PRES 2',
    keyBind: 'E / L',
    inputType: 'Tahan (Hold)',
    exactBehavior: 'Memanggil 1 rekan AI terdekat untuk ikut melakukan pressing ganda (double-team) ke pembawa bola lawan dengan garis penghubung hijau di lapangan.',
    edgeCaseGuard: 'Kiper tidak pernah ditarik keluar gawang untuk PRES 2 agar gawang tidak kosong.',
    status: 'aktif',
  },
];

export const DRAFT_STATES: DraftStateRow[] = [
  {
    phase: 'MENU',
    entryTrigger: 'Buka aplikasi / klik Menu Utama',
    activeSystems: 'Kamera orbit kebun bambu, animasi angin bambu, pemilih tim/format/waktu',
    exitTransition: 'Klik MULAI MAIN → KICKOFF',
  },
  {
    phase: 'KICKOFF',
    entryTrigger: 'Mulai match baru / selesai selebrasi GOL',
    activeSystems: 'Formasi direset, hitung mundur 3-2-1, peluit pendek, bola terkunci di titik tengah',
    exitTransition: 'Timer countdown habis → PLAYING',
  },
  {
    phase: 'PLAYING',
    entryTrigger: 'Countdown selesai / restart OUT selesai',
    activeSystems: 'Kontrol penuh Serang/Bertahan, AI 4-state, stamina, pressing, transisi Maghrib',
    exitTransition: 'Gol → GOAL · Out → OUT_EVENT · Waktu 0 → ENDED',
  },
  {
    phase: 'OUT_EVENT',
    entryTrigger: 'Bola melewati garis samping atau garis belakang di luar gawang',
    activeSystems: 'Peluit, banner LEMPARAN / TENDANGAN GAWANG / SUDUT, penempatan ulang bola otomatis',
    exitTransition: 'Setelah 1.15 dtk → PLAYING dengan penguasaan bola di tim penerima',
  },
  {
    phase: 'GOAL',
    entryTrigger: 'Bola masuk mulut gawang (Z < ±3.04, Y < 2.4)',
    activeSystems: 'Anti-gol-ganda lock, sorakan, penonton melompat, banner nama pencetak gol, trauma kamera',
    exitTransition: 'Setelah 2.15 dtk → KICKOFF',
  },
  {
    phase: 'ENDED',
    entryTrigger: 'Timer 0:00 (WAKTU MAGHRIB atau Peluit Panjang)',
    activeSystems: 'Peluit panjang, modal skor akhir, statistik (Tembakan, Operan, Tekel/Jurus)',
    exitTransition: 'MAIN LAGI → KICKOFF · MENU UTAMA → MENU',
  },
];

export const DRAFT_RULES: DraftRuleRow[] = [
  {
    rule: 'Deteksi Gol',
    condition: '|X| > 18.18m, |Z| < 3.04m, Y < 2.4m',
    resolution: 'Skor +1 untuk tim lawan pemilik gawang, banner pencetak gol muncul.',
    antiBugNote: 'Flag goalGuard langsung dikunci sampai kickoff berikutnya agar bola memantul tidak bikin gol ganda.',
  },
  {
    rule: 'Lemparan ke Dalam (Out Samping)',
    condition: '|Z| > 11.12m saat PLAYING',
    resolution: 'Penguasaan diberikan ke tim lawan dari penyentuh terakhir tepat di garis samping.',
    antiBugNote: 'Posisi spawn di-clamp 0.8m masuk ke lapangan agar pemain tidak terlempar keluar pagar.',
  },
  {
    rule: 'Tendangan Gawang',
    condition: '|X| > 18.2m di luar gawang, disentuh terakhir penyerang',
    resolution: 'Bola dikembalikan ke area kiper tim bertahan (3m di depan gawang).',
    antiBugNote: 'Pemain bertahan terdekat (utamakan kiper) langsung menerima bola untuk mulai bangun serangan.',
  },
  {
    rule: 'Tendangan Sudut (Corner)',
    condition: '|X| > 18.2m di luar gawang, disentuh terakhir tim bertahan',
    resolution: 'Bola dipindah ke titik sudut terdekat untuk tim penyerang.',
    antiBugNote: 'Mengambil tanda Z dari posisi bola sehingga sudut kiri/kanan selalu akurat.',
  },
  {
    rule: 'Rebutan & Pressing',
    condition: 'TEKAN aktif atau Slide TEKEL mengenai pembawa bola',
    resolution: 'Bola berpindah kepemilikan + lockTimer 0.28–0.36 dtk mencegah rebutan instan.',
    antiBugNote: 'Kiper tidak pernah ditarik untuk PRES 2 dan stun tidak membiarkan bola langsung ditempel kembali.',
  },
  {
    rule: 'Batas Waktu Maghrib',
    condition: 'Timer mencapai 0:00 pada mode Maghrib',
    resolution: 'Pencahayaan berubah progresif sore → jingga → senja lalu peluit panjang berbunyi.',
    antiBugNote: 'Mode Siang & Sore tetap bisa dipilih di menu atau pengaturan bawah.',
  },
];

export const DRAFT_QA_CHECKLIST: DraftQaItem[] = [
  { id: 'QA-01', area: 'Karakter', scenario: 'Arah wajah & rambut anak kampung saat lari 4 arah', expected: 'Wajah selalu menghadap arah hadap (+Z), punggung menampilkan nama & nomor.' },
  { id: 'QA-02', area: 'Pressing', scenario: 'Tahan tombol TEKAN saat lawan membawa bola', expected: 'Pemain aktif otomatis berlari ke pembawa bola dengan garis kuning & merebut saat dekat.' },
  { id: 'QA-03', area: 'Team Press', scenario: 'Tahan tombol PRES 2 saat bertahan', expected: '1 rekan AI terdekat (bukan kiper) membantu menekan lawan dengan garis hijau.' },
  { id: 'QA-04', area: 'Tekel', scenario: 'Tekan TEKEL saat jarak dekat dengan pembawa bola', expected: 'Animasi meluncur + debu + stun lawan 0.95 dtk + bola pindah kaki.' },
  { id: 'QA-05', area: 'Terobos', scenario: 'Tekan TEROBOS saat membawa bola dengan rekan di depan', expected: 'Bola diarahkan ke ruang kosong depan rekan dengan penanda lingkaran target.' },
  { id: 'QA-06', area: 'Charge Shoot', scenario: 'Tahan TEMBAK lalu buka Pause sebelum melepas', expected: 'Charge reset ke 0%, bola tidak tertendang sendiri saat lanjut.' },
  { id: 'QA-07', area: 'Anti Gol Ganda', scenario: 'Tendang bola keras memantul di dalam jaring', expected: 'Skor hanya bertambah +1 per gol.' },
  { id: 'QA-08', area: 'Aturan Out', scenario: 'Oper bola keluar garis samping & belakang', expected: 'Banner LEMPARAN / TENDANGAN GAWANG / SUDUT tampil & match berlanjut normal.' },
];

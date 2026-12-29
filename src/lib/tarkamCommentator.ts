import { tarkamAudio } from './tarkamAudio';

// Expressive Indonesian Tarkam commentary engine:
// - Instant GPU-composited text ticker with player names
// - Real pre-generated neural Indonesian broadcast commentator voice clips (/audio/commentary/*.mp3)
//   decoded into Web Audio AudioBuffer RAM cache (zero robotic TTS, zero API quota limits, zero 60fps stutter!)

export type CommentaryEvent =
  | 'kickoff'
  | 'dribble'
  | 'sprint'
  | 'steal'
  | 'tackle'
  | 'pass'
  | 'through'
  | 'header'
  | 'longshot'
  | 'shot'
  | 'curve'
  | 'skill'
  | 'save'
  | 'post'
  | 'goal'
  | 'throwIn'
  | 'corner'
  | 'goalKick'
  | 'foul'
  | 'halftime'
  | 'fulltime';

export interface CommentaryLine {
  text: string;
  accent: string;
  priority: number;
  tag: string;
}

const LINES: Record<CommentaryEvent, string[]> = {
  kickoff: [
    'Peluit berbunyi! Pertandingan tarkam dimulai!',
    'Kickoff! Siapa yang bakal jadi raja lapangan sore ini?',
    'Mulai! Sorak warga kampung sudah menggema!',
  ],
  dribble: [
    '{name} menggiring bola tenang melewati tengah lapangan...',
    'Kontrol rapat! Bola seakan lengket di kaki {name}!',
    '{name} membawa bola santai sambil membaca celah lawan.',
    'Lihai sekali {name} menjaga bola di bawah tekanan!',
  ],
  sprint: [
    '{name} berlari kencang! Ngebut menyisir sisi lapangan!',
    'Sprint cepat dari {name}! Bek lawan mulai tertinggal!',
    'Adu kecepatan! {name} tancap gas menuju area berbahaya!',
    'Wah, kencang sekali larinya {name}!',
  ],
  steal: [
    'Direbut bersih oleh {name}! Pergerakan yang cerdas!',
    'Bola berhasil dicuri {name}! Serangan balik dimulai!',
    'Cakep! {name} memotong bola tepat waktu!',
    'Pengambilan bola rapi dari {name}! Langsung kuasai tengah!',
  ],
  tackle: [
    'Tekel bersih menyapu tanah merah dari {name}!',
    'Sliding mantap dari {name}! Bola langsung diamankan!',
    'Berani sekali {name} turun menyapu bola!',
  ],
  pass: [
    'Operan pendek rapi dari {name}!',
    '{name} melepas umpan datar yang enak diterima!',
    'Permainan satu-dua yang manis dari {name}!',
  ],
  through: [
    'Umpan terobosan membelah barisan bek! Kejar!',
    '{name} melepas bola ke ruang kosong! Peluang terbuka!',
    'Visi tajam dari {name}! Umpan terobosan berbahaya!',
  ],
  header: [
    'SUNDULAN KERAS dari {name}! Mengancam gawang!',
    'Lompatan tinggi {name} menyambut umpan lambung!',
    'Tandukan maut dari kaki... eh kepala {name}!',
  ],
  longshot: [
    'TENDANGAN JARAK JAUH SPEKTAKULER dari {name}!',
    'Meriam dari luar kotak oleh {name}! Meluncur deras!',
    'Berani sekali {name} melepas roket dari jauh!',
  ],
  shot: [
    '{name} melepaskan tendangan keras ke arah gawang!',
    'TEMBAKAN dari {name}! Kita lihat hasilnya!',
    'Sepakan geledek dilepaskan {name}!',
    'Ancaman serius dari kaki {name}!',
  ],
  curve: [
    'Tendangan pisang melengkung indah dari {name}!',
    'Melengkung tajam! Bola berbelok membelah udara!',
  ],
  skill: [
    'Gaya kampung keluar! {name} mengecoh lawan!',
    'Jurus kelas wahid dari {name} di tanah merah!',
    'Aksi memukau {name}! Penonton langsung heboh!',
  ],
  save: [
    'TEPISAN GEMILANG! Kiper terbang menyelamatkan gawang!',
    'Penyelamatan akrobatik! Gawang masih aman!',
    'Tangan cepat kiper berhasil menepis bola berbahaya!',
  ],
  post: [
    'KLOK! Bola membentur tiang bambu! Nyaris saja!',
    'Ya ampun kena mistar! Nasib baik masih berpihak!',
    'Duar! Tiang gawang bergetar menyelamatkan gawang!',
  ],
  goal: [
    'GOOOOOL! Jaring gawang bergetar hebat! {name} mencetak angka!',
    'GOL CANTIK! Bola melesat deras dari kaki {name}!',
    'MELEDAK! Warga kampung bersorak menyambut gol {name}!',
    'Luar biasa! Penyelesaian mematikan dari {name}!',
  ],
  throwIn: [
    'Bola keluar garis samping! Lemparan ke dalam.',
    'Throw-in! Rekan setim bersiap membuka ruang.',
  ],
  corner: [
    'Tendangan sudut! Kesempatan emas di depan gawang!',
    'Corner kick! Semua pemain bersiap berebut bola!',
  ],
  goalKick: [
    'Bola melewati garis belakang. Tendangan gawang!',
    'Kiper bersiap membangun serangan dari belakang.',
  ],
  foul: [
    'Pelanggaran! Wasit meniup peluit, tendangan bebas diberikan.',
    'Tekel terlambat! Tendangan bebas untuk tim yang dilanggar.',
    'Ada kontak keras di lapangan! Wasit menghentikan permainan.',
  ],
  halftime: [
    'Turun minum dulu! Waktunya tarik napas sejenak.',
    'Babak pertama usai! Siapkan tenaga untuk babak kedua!',
  ],
  fulltime: [
    'Peluit panjang berbunyi! Pertandingan selesai!',
    'Laga seru telah berakhir! Terima kasih atas sportivitasnya!',
  ],
};

const EVENT_META: Record<CommentaryEvent, { accent: string; priority: number; tag: string; cooldownMs: number }> = {
  kickoff: { accent: '#F2C14E', priority: 3, tag: 'MULAI', cooldownMs: 1200 },
  dribble: { accent: '#9AD4B5', priority: 0, tag: 'GIRING', cooldownMs: 5600 },
  sprint: { accent: '#FFE066', priority: 1, tag: 'NGEBUT', cooldownMs: 4600 },
  steal: { accent: '#74E3B0', priority: 2, tag: 'REBUT', cooldownMs: 2600 },
  tackle: { accent: '#F59B82', priority: 2, tag: 'TEKEL', cooldownMs: 2800 },
  pass: { accent: '#89B7E5', priority: 0, tag: 'OPER', cooldownMs: 4800 },
  through: { accent: '#66D9B8', priority: 2, tag: 'TEROBOS', cooldownMs: 2800 },
  header: { accent: '#FFE066', priority: 3, tag: 'SUNDUL', cooldownMs: 1900 },
  longshot: { accent: '#FF7B54', priority: 3, tag: 'ROKET', cooldownMs: 2000 },
  shot: { accent: '#F06444', priority: 2, tag: 'TEMBAK', cooldownMs: 2000 },
  curve: { accent: '#F2C14E', priority: 3, tag: 'PISANG', cooldownMs: 2200 },
  skill: { accent: '#F2C14E', priority: 2, tag: 'JURUS', cooldownMs: 2800 },
  save: { accent: '#74E3B0', priority: 3, tag: 'TEPIS', cooldownMs: 1600 },
  post: { accent: '#F2C14E', priority: 3, tag: 'TIANG', cooldownMs: 1600 },
  goal: { accent: '#FFE066', priority: 4, tag: 'GOL!', cooldownMs: 900 },
  throwIn: { accent: '#D4B483', priority: 2, tag: 'OUT', cooldownMs: 2000 },
  corner: { accent: '#F2C14E', priority: 2, tag: 'SUDUT', cooldownMs: 2000 },
  goalKick: { accent: '#89B7E5', priority: 2, tag: 'GAWANG', cooldownMs: 2000 },
  foul: { accent: '#F59B82', priority: 3, tag: 'PELANGGARAN', cooldownMs: 1800 },
  halftime: { accent: '#F2C14E', priority: 4, tag: 'JEDA', cooldownMs: 1200 },
  fulltime: { accent: '#F2C14E', priority: 4, tag: 'USAI', cooldownMs: 1200 },
};

// Map events directly to bundled natural Indonesian commentator voice clips in /public/audio/commentary/
const VOICE_CLIPS: Partial<Record<CommentaryEvent, string[]>> = {
  kickoff: ['/audio/commentary/kickoff.mp3'],
  goal: ['/audio/commentary/goal_1.mp3', '/audio/commentary/goal_2.mp3'],
  shot: ['/audio/commentary/shot.mp3'],
  longshot: ['/audio/commentary/longshot.mp3'],
  header: ['/audio/commentary/header.mp3'],
  curve: ['/audio/commentary/curve.mp3'],
  save: ['/audio/commentary/save.mp3'],
  post: ['/audio/commentary/post.mp3'],
  steal: ['/audio/commentary/steal.mp3'],
  tackle: ['/audio/commentary/tackle.mp3'],
  pass: ['/audio/commentary/pass.mp3'],
  through: ['/audio/commentary/through.mp3'],
  sprint: ['/audio/commentary/sprint.mp3'],
  skill: ['/audio/commentary/skill.mp3'],
  corner: ['/audio/commentary/corner.mp3'],
  throwIn: ['/audio/commentary/throwin.mp3'],
  halftime: ['/audio/commentary/halftime.mp3'],
  fulltime: ['/audio/commentary/fulltime.mp3'],
};

const ALL_CLIP_URLS: string[] = Array.from(
  new Set(Object.values(VOICE_CLIPS).flatMap((list) => list ?? []))
);

class TarkamCommentator {
  private lastEmitAt = 0;
  private lastEventAt: Partial<Record<CommentaryEvent, number>> = {};
  private lastPriority = -1;
  private lastIndex: Partial<Record<CommentaryEvent, number>> = {};
  private lastVoiceIndex: Partial<Record<CommentaryEvent, number>> = {};

  private audioCache = new Map<string, AudioBuffer>();
  private inFlight = new Map<string, Promise<AudioBuffer | null>>();
  private activeSource: AudioBufferSourceNode | null = null;
  private activeGain: GainNode | null = null;
  private activePriority = -1;
  private lastVoiceAt = 0;
  private isSpeaking = false;
  private preloadStarted = false;
  private voiceSeq = 0;

  public enabled = true;
  public voiceEnabled = true;

  public trigger(event: CommentaryEvent, playerName = 'Pemain'): CommentaryLine | null {
    const now = performance.now();
    const meta = EVENT_META[event];
    const prevEventAt = this.lastEventAt[event] ?? 0;

    if (!this.enabled && !this.voiceEnabled) return null;
    if (now - prevEventAt < meta.cooldownMs) return null;

    const elapsedSinceLast = now - this.lastEmitAt;
    if (meta.priority < this.lastPriority && elapsedSinceLast < 2200) return null;
    if (meta.priority <= 1 && elapsedSinceLast < 1900) return null;

    const pool = LINES[event];
    let idx = Math.floor(Math.random() * pool.length);
    if (pool.length > 1 && idx === this.lastIndex[event]) {
      idx = (idx + 1) % pool.length;
    }
    this.lastIndex[event] = idx;
    this.lastEventAt[event] = now;
    this.lastEmitAt = now;
    this.lastPriority = meta.priority;

    if (this.voiceEnabled) {
      this.speakEvent(event, meta.priority, now);
    }

    if (!this.enabled) return null;

    const cleanName = playerName.trim() || 'Pemain';
    const text = pool[idx].replace(/\{name\}/g, cleanName);

    return {
      text,
      accent: meta.accent,
      priority: meta.priority,
      tag: meta.tag,
    };
  }

  // Silently preload & decode all 19 small MP3 clips (~260KB total) straight into RAM cache
  public prefetchEssentials(): void {
    if (
      this.preloadStarted ||
      typeof window === 'undefined' ||
      !this.voiceEnabled ||
      tarkamAudio.muted
    ) return;

    // Only mark preloading as started after Web Audio is actually available.
    // If audio is muted or unavailable during the first call, a later user
    // gesture can safely retry instead of permanently skipping the warm-up.
    if (!tarkamAudio.getContext()) return;
    this.preloadStarted = true;

    // Avoid starting every network request and MP3 decode at once on mobile.
    // A small worker pool warms the cache without creating a burst of CPU work.
    const concurrency = Math.min(3, ALL_CLIP_URLS.length);
    let nextIndex = 0;
    const preloadWorker = async () => {
      while (nextIndex < ALL_CLIP_URLS.length) {
        const url = ALL_CLIP_URLS[nextIndex++];
        await this.loadClipBuffer(url);
      }
    };

    void Promise.all(
      Array.from({ length: concurrency }, () => preloadWorker())
    );
  }

  public stopVoice(): void {
    this.voiceSeq++;
    if (this.activeSource && this.activeGain) {
      const src = this.activeSource;
      const gain = this.activeGain;
      this.activeSource = null;
      this.activeGain = null;
      const ctx = tarkamAudio.getContext();
      if (ctx) {
        try {
          const t = ctx.currentTime;
          gain.gain.cancelScheduledValues(t);
          gain.gain.setValueAtTime(gain.gain.value, t);
          gain.gain.linearRampToValueAtTime(0.001, t + 0.04);
          src.stop(t + 0.05);
        } catch {
          try {
            src.stop();
          } catch {
            // already stopped
          }
        }
      } else {
        try {
          src.stop();
        } catch {
          // already stopped
        }
      }
    }
    this.isSpeaking = false;
    this.activePriority = -1;
  }

  private speakEvent(event: CommentaryEvent, priority: number, now: number): void {
    if (typeof window === 'undefined' || tarkamAudio.muted) return;
    const clips = VOICE_CLIPS[event];
    if (!clips || clips.length === 0) return;

    // Never drown out a higher-priority call (e.g. don't interrupt GOAL with PASS)
    if (this.isSpeaking && priority < Math.max(3, this.activePriority + 1)) return;
    if (priority <= 1 && now - this.lastVoiceAt < 4000) return;
    if (priority === 2 && now - this.lastVoiceAt < 2500) return;

    let vIdx = Math.floor(Math.random() * clips.length);
    if (clips.length > 1 && vIdx === this.lastVoiceIndex[event]) {
      vIdx = (vIdx + 1) % clips.length;
    }
    this.lastVoiceIndex[event] = vIdx;
    const url = clips[vIdx];

    this.lastVoiceAt = now;
    const mySeq = ++this.voiceSeq;
    const requestedAt = now;

    const cached = this.audioCache.get(url);
    if (cached) {
      this.playBuffer(cached, priority, mySeq);
      return;
    }

    void this.loadClipBuffer(url).then((buf) => {
      if (!buf || !this.voiceEnabled || tarkamAudio.muted) return;
      if (mySeq !== this.voiceSeq) return;
      if (priority < 3 && performance.now() - requestedAt > 2000) return;
      this.playBuffer(buf, priority, mySeq);
    });
  }

  private playBuffer(buf: AudioBuffer, priority: number, mySeq: number): void {
    const ctx = tarkamAudio.getContext();
    const dest = tarkamAudio.getOutput();
    if (!ctx || !dest || tarkamAudio.muted) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    if (this.activeSource && this.activeGain) {
      const oldSrc = this.activeSource;
      const oldGain = this.activeGain;
      try {
        const t = ctx.currentTime;
        oldGain.gain.cancelScheduledValues(t);
        oldGain.gain.setValueAtTime(oldGain.gain.value, t);
        oldGain.gain.linearRampToValueAtTime(0.001, t + 0.04);
        oldSrc.stop(t + 0.05);
      } catch {
        // ignore already stopped
      }
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;
    const gain = ctx.createGain();
    gain.gain.value = 1.0;
    src.connect(gain);
    gain.connect(dest);

    this.activeSource = src;
    this.activeGain = gain;
    this.activePriority = priority;
    this.isSpeaking = true;

    src.onended = () => {
      if (this.voiceSeq === mySeq) {
        this.isSpeaking = false;
        this.activePriority = -1;
        this.activeSource = null;
        this.activeGain = null;
      }
      try {
        src.disconnect();
        gain.disconnect();
      } catch {
        // ignore disconnect errors
      }
    };

    try {
      src.start(0);
    } catch {
      this.isSpeaking = false;
      this.activeSource = null;
      this.activeGain = null;
    }
  }

  private async loadClipBuffer(url: string): Promise<AudioBuffer | null> {
    const hit = this.audioCache.get(url);
    if (hit) return hit;

    const pending = this.inFlight.get(url);
    if (pending) return pending;

    const task = (async () => {
      try {
        const res = await fetch(url);
        if (!res.ok) return null;
        const arrayBuf = await res.arrayBuffer();
        const ctx = tarkamAudio.getContext();
        if (!ctx) return null;
        const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
        this.audioCache.set(url, decoded);
        return decoded;
      } catch {
        return null;
      } finally {
        this.inFlight.delete(url);
      }
    })();

    this.inFlight.set(url, task);
    return task;
  }

  public reset(): void {
    this.lastEmitAt = 0;
    this.lastEventAt = {};
    this.lastPriority = -1;
    this.lastVoiceAt = 0;
    this.stopVoice();
  }
}

export const tarkamCommentator = new TarkamCommentator();

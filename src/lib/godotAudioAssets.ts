// Deterministic 16-bit mono PCM WAV generator for the Godot 4.3+ Fase D audio pool.
// Zero external dependencies; Godot imports these natively as AudioStreamWAV.

export interface GodotAudioAsset {
  id: 'whistle' | 'kick' | 'bounce' | 'skill' | 'goal';
  path: string;
  resPath: string;
  label: string;
  durationSec: number;
  bytes: Uint8Array;
}

const SAMPLE_RATE = 22050;

function seededNoise(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return (state / 0xffffffff) * 2 - 1;
  };
}

function encodeWavPcm16(samples: Float32Array, sampleRate = SAMPLE_RATE): Uint8Array {
  const dataLength = samples.length * 2;
  const buffer = new ArrayBuffer(44 + dataLength);
  const view = new DataView(buffer);

  const writeStr = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) {
      view.setUint8(offset + i, text.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataLength, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // AudioFormat = PCM
  view.setUint16(22, 1, true); // NumChannels = mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // ByteRate
  view.setUint16(32, 2, true); // BlockAlign
  view.setUint16(34, 16, true); // BitsPerSample
  writeStr(36, 'data');
  view.setUint32(40, dataLength, true);

  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
  }
  return new Uint8Array(buffer);
}

function synthWhistle(): Float32Array {
  const duration = 0.52;
  const len = Math.floor(SAMPLE_RATE * duration);
  const out = new Float32Array(len);
  const noise = seededNoise(101);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const attack = Math.min(1, t / 0.02);
    const release = t > 0.42 ? Math.max(0, 1 - (t - 0.42) / 0.1) : 1;
    const peaTrill = 0.72 + 0.28 * Math.sin(2 * Math.PI * 36 * t);
    const freq = 2680 + Math.sin(2 * Math.PI * 36 * t) * 140;
    phase += (2 * Math.PI * freq) / SAMPLE_RATE;
    const tone = Math.sin(phase) * 0.65 + Math.sin(phase * 1.98) * 0.12 + noise() * 0.08;
    out[i] = tone * attack * release * peaTrill * 0.55;
  }
  return out;
}

function synthKick(): Float32Array {
  const duration = 0.22;
  const len = Math.floor(SAMPLE_RATE * duration);
  const out = new Float32Array(len);
  const noise = seededNoise(202);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const freq = 180 * Math.exp(-t * 16) + 52;
    phase += (2 * Math.PI * freq) / SAMPLE_RATE;
    const thud = Math.sin(phase) * Math.exp(-t * 18);
    const snap = noise() * Math.exp(-t * 48) * 0.42;
    out[i] = (thud * 0.9 + snap) * 0.8;
  }
  return out;
}

function synthBounce(): Float32Array {
  const duration = 0.13;
  const len = Math.floor(SAMPLE_RATE * duration);
  const out = new Float32Array(len);
  const noise = seededNoise(303);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const freq = 145 * Math.exp(-t * 20) + 64;
    phase += (2 * Math.PI * freq) / SAMPLE_RATE;
    out[i] = (Math.sin(phase) * Math.exp(-t * 26) * 0.72 + noise() * Math.exp(-t * 55) * 0.2) * 0.68;
  }
  return out;
}

function synthSkill(): Float32Array {
  const duration = 0.36;
  const len = Math.floor(SAMPLE_RATE * duration);
  const out = new Float32Array(len);
  const noise = seededNoise(404);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const u = t / duration;
    const env = Math.sin(Math.PI * Math.min(1, u)) * (1 - u * 0.25);
    const freq = 260 + 620 * u * u;
    phase += (2 * Math.PI * freq) / SAMPLE_RATE;
    const whoosh = noise() * Math.sin(Math.PI * u) * 0.22;
    const sub = Math.sin(2 * Math.PI * 110 * t) * Math.exp(-t * 10) * 0.32;
    out[i] = (Math.sin(phase) * 0.35 + whoosh + sub) * env * 0.78;
  }
  return out;
}

function synthGoal(): Float32Array {
  const duration = 1.15;
  const len = Math.floor(SAMPLE_RATE * duration);
  const out = new Float32Array(len);
  const noise = seededNoise(505);
  let lp = 0;
  const chord = [523.25, 659.25, 783.99, 1046.5];
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const attack = Math.min(1, t / 0.06);
    const decay = t > 0.7 ? Math.max(0, 1 - (t - 0.7) / 0.45) : 1;
    // Soft low-passed crowd swell
    lp = lp * 0.86 + noise() * 0.14;
    const crowd = lp * Math.min(1, t / 0.18) * decay * 0.55;
    let fanfare = 0;
    for (let c = 0; c < chord.length; c++) {
      const start = c * 0.065;
      if (t >= start) {
        const dt = t - start;
        fanfare += Math.sin(2 * Math.PI * chord[c] * dt) * Math.exp(-dt * 2.8) * 0.14;
      }
    }
    out[i] = Math.max(-1, Math.min(1, (crowd + fanfare) * attack * 0.9));
  }
  return out;
}

let cachedAssets: GodotAudioAsset[] | null = null;

export function getGodotAudioAssets(): GodotAudioAsset[] {
  if (cachedAssets) return cachedAssets;
  const make = (
    id: GodotAudioAsset['id'],
    label: string,
    samples: Float32Array,
  ): GodotAudioAsset => ({
    id,
    path: `assets/audio/${id}.wav`,
    resPath: `res://assets/audio/${id}.wav`,
    label,
    durationSec: Number((samples.length / SAMPLE_RATE).toFixed(2)),
    bytes: encodeWavPcm16(samples),
  });

  cachedAssets = [
    make('whistle', 'Peluit Wasit', synthWhistle()),
    make('kick', 'Tendangan Bola', synthKick()),
    make('bounce', 'Pantulan Tanah', synthBounce()),
    make('skill', 'Jurus / SkillRing', synthSkill()),
    make('goal', 'Sorakan & Fanfare Gol', synthGoal()),
  ];
  return cachedAssets;
}

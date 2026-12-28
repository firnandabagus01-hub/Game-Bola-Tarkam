// Clean, loud, warm & familiar Web Audio football SFX engine (zero robotic voice, zero compressor crushing, zero GC stalls).

class TarkamAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private crowdBuf: AudioBuffer | null = null;
  private goalWhistleTimer: ReturnType<typeof setTimeout> | null = null;
  public muted = false;

  public cancelGoalWhistle(): void {
    if (this.goalWhistleTimer !== null) {
      clearTimeout(this.goalWhistleTimer);
      this.goalWhistleTimer = null;
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtor) return null;
        this.ctx = new AudioCtor();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 1.0;
        this.masterGain.connect(this.ctx.destination);
        this.buildReusableBuffers(this.ctx);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private get out(): AudioNode | null {
    if (!this.ctx) return null;
    return this.masterGain ?? this.ctx.destination;
  }

  // Pre-allocate noise buffers ONCE so kicks, whistles, slides & crowd roar cause zero GC hitches
  private buildReusableBuffers(ctx: AudioContext): void {
    const nLen = Math.floor(ctx.sampleRate * 0.35);
    const nBuf = ctx.createBuffer(1, nLen, ctx.sampleRate);
    const nData = nBuf.getChannelData(0);
    for (let i = 0; i < nLen; i++) {
      nData[i] = Math.random() * 2 - 1;
    }
    this.noiseBuf = nBuf;

    const cLen = Math.floor(ctx.sampleRate * 2.4);
    const cBuf = ctx.createBuffer(1, cLen, ctx.sampleRate);
    const cData = cBuf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < cLen; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.09 * w) / 1.09;
      cData[i] = Math.max(-1, Math.min(1, last * 3.0));
    }
    this.crowdBuf = cBuf;
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  public getContext(): AudioContext | null {
    return this.ensureContext();
  }

  public getOutput(): AudioNode | null {
    return this.out;
  }

  // Clear, punchy, familiar leather ball kick (audible harmonics on both phone & desktop speakers!)
  public playKick(powerRatio = 0.5): void {
    const ctx = this.ensureContext();
    const dest = this.out;
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    const p = Math.max(0, Math.min(1, powerRatio));

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190 + p * 95, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.14);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.42 + p * 0.25, now + 0.007);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.17);

    // Crisp boot-on-ball slap transient
    if (this.noiseBuf) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1100 + p * 750, now);
      bp.Q.value = 1.0;
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.28 + p * 0.22, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      src.connect(bp);
      bp.connect(sg);
      sg.connect(dest);
      src.start(now, 0, 0.06);
    }
  }

  // Familiar crisp ground pass tap
  public playPass(): void {
    const ctx = this.ensureContext();
    const dest = this.out;
    if (!ctx || !dest) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.085);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.32, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.105);

    if (this.noiseBuf) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1250, now);
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.14, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.038);
      src.connect(lp);
      lp.connect(sg);
      sg.connect(dest);
      src.start(now, 0, 0.045);
    }
  }

  // Distinct clean ball steal snap
  public playSteal(): void {
    const ctx = this.ensureContext();
    const dest = this.out;
    if (!ctx || !dest) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(310, now);
    osc.frequency.exponentialRampToValueAtTime(115, now + 0.08);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.34, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.1);

    if (this.noiseBuf) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1400, now);
      bp.Q.value = 1.1;
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.2, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      src.connect(bp);
      bp.connect(sg);
      sg.connect(dest);
      src.start(now, 0, 0.055);
    }
  }

  // Familiar goalpost/crossbar resonant knock ("KLOK!")
  public playPostHit(): void {
    const ctx = this.ensureContext();
    const dest = this.out;
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    const tones: [number, number, number][] = [
      [320, 0.42, 0.25],
      [540, 0.24, 0.18],
    ];
    for (const [freq, amp, dur] of tones) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.78, now + dur);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(amp, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }
    this.playCrowdOoh(0.5);
  }

  private playCrowdOoh(volume = 0.45): void {
    const ctx = this.ensureContext();
    const dest = this.out;
    if (!ctx || !dest || !this.crowdBuf) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.crowdBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(720, now);
    bp.frequency.exponentialRampToValueAtTime(440, now + 0.65);
    bp.Q.value = 0.9;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume * 0.45, now + 0.07);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
    src.connect(bp);
    bp.connect(gain);
    gain.connect(dest);
    src.start(now, 0, 0.72);
  }

  // Goalkeeper glove parry + crowd reaction
  public playSaveParry(): void {
    const ctx = this.ensureContext();
    const dest = this.out;
    if (!ctx || !dest) return;
    const now = ctx.currentTime;

    if (this.noiseBuf) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1600, now);
      lp.frequency.exponentialRampToValueAtTime(420, now + 0.1);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.38, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      src.connect(lp);
      lp.connect(gain);
      gain.connect(dest);
      src.start(now, 0, 0.12);
    }

    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(86, now + 0.1);
    oGain.gain.setValueAtTime(0.3, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(oGain);
    oGain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.12);

    this.playCrowdOoh(0.55);
  }

  // Natural grass/dirt slide scrape
  public playSlideScrape(): void {
    const ctx = this.ensureContext();
    const dest = this.out;
    if (!ctx || !dest || !this.noiseBuf) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(860, now);
    bp.frequency.linearRampToValueAtTime(380, now + 0.24);
    bp.Q.value = 0.85;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.32, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    src.connect(bp);
    bp.connect(gain);
    gain.connect(dest);
    src.start(now, 0, 0.26);
  }

  // Familiar airy footwork whoosh + clean arcade chime
  public playSkillRing(): void {
    const ctx = this.ensureContext();
    const dest = this.out;
    if (!ctx || !dest) return;
    const now = ctx.currentTime;

    if (this.noiseBuf) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(480, now);
      bp.frequency.exponentialRampToValueAtTime(1450, now + 0.12);
      bp.frequency.exponentialRampToValueAtTime(520, now + 0.25);
      bp.Q.value = 1.2;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.28, now + 0.045);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      src.connect(bp);
      bp.connect(gain);
      gain.connect(dest);
      src.start(now, 0, 0.27);
    }

    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(440, now + 0.02);
    osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.18);
    og.gain.setValueAtTime(0.001, now + 0.02);
    og.gain.linearRampToValueAtTime(0.18, now + 0.05);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
    osc.connect(og);
    og.connect(dest);
    osc.start(now + 0.02);
    osc.stop(now + 0.23);
  }

  // Loud, unmistakable football referee pea-whistle
  public playWhistle(long = false): void {
    const ctx = this.ensureContext();
    const dest = this.out;
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    const dur = long ? 0.62 : 0.28;

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.setValueAtTime(34, now);
    lfoGain.gain.setValueAtTime(105, now);
    lfo.connect(lfoGain);

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();
    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(2650, now);
    osc2.frequency.setValueAtTime(2820, now);
    lfoGain.connect(osc1.frequency);
    lfoGain.connect(osc2.frequency);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.022);
    gain.gain.setValueAtTime(0.19, now + dur - 0.07);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(dest);

    osc1.start(now);
    osc2.start(now);
    lfo.start(now);
    osc1.stop(now + dur + 0.03);
    osc2.stop(now + dur + 0.03);
    lfo.stop(now + dur + 0.03);

    if (this.noiseBuf) {
      const air = ctx.createBufferSource();
      air.buffer = this.noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 2750;
      bp.Q.value = 2.6;
      const ag = ctx.createGain();
      ag.gain.setValueAtTime(0.001, now);
      ag.gain.linearRampToValueAtTime(0.14, now + 0.02);
      ag.gain.exponentialRampToValueAtTime(0.001, now + Math.min(0.32, dur));
      air.connect(bp);
      bp.connect(ag);
      ag.connect(dest);
      air.start(now, 0, Math.min(0.33, dur));
    }
  }

  public playThrowIn(): void {
    const ctx = this.ensureContext();
    const dest = this.out;
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.12);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playNetRipple(): void {
    const ctx = this.ensureContext();
    const dest = this.out;
    if (!ctx || !dest || !this.noiseBuf) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(680, now);
    bp.frequency.exponentialRampToValueAtTime(260, now + 0.24);
    bp.Q.value = 0.85;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    src.connect(bp);
    bp.connect(gain);
    gain.connect(dest);
    src.start(now, 0, 0.27);
  }

  // Loud, joyful stadium goal celebration (net swish + drum + roaring crowd + warm fanfare chord!)
  public playGoalCheer(): void {
    const ctx = this.ensureContext();
    const dest = this.out;
    if (!ctx || !dest) return;
    const now = ctx.currentTime;

    this.playNetRipple();

    [0, 0.2].forEach((offset) => {
      const kick = ctx.createOscillator();
      const kg = ctx.createGain();
      kick.type = 'triangle';
      kick.frequency.setValueAtTime(150, now + offset);
      kick.frequency.exponentialRampToValueAtTime(48, now + offset + 0.22);
      kg.gain.setValueAtTime(0.45, now + offset);
      kg.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.24);
      kick.connect(kg);
      kg.connect(dest);
      kick.start(now + offset);
      kick.stop(now + offset + 0.26);
    });

    if (this.crowdBuf) {
      const cSrc = ctx.createBufferSource();
      cSrc.buffer = this.crowdBuf;
      const cBand = ctx.createBiquadFilter();
      cBand.type = 'bandpass';
      cBand.frequency.setValueAtTime(760, now);
      cBand.frequency.linearRampToValueAtTime(1050, now + 0.45);
      cBand.frequency.exponentialRampToValueAtTime(520, now + 2.35);
      cBand.Q.value = 0.65;
      const cGain = ctx.createGain();
      cGain.gain.setValueAtTime(0.001, now);
      cGain.gain.linearRampToValueAtTime(0.62, now + 0.14);
      cGain.gain.setValueAtTime(0.52, now + 1.0);
      cGain.gain.exponentialRampToValueAtTime(0.001, now + 2.35);
      cSrc.connect(cBand);
      cBand.connect(cGain);
      cGain.connect(dest);
      cSrc.start(now, 0, 2.38);
    }

    const fanfare: [number, number, number][] = [
      [523.25, 0.06, 0.18], // C5
      [659.25, 0.22, 0.18], // E5
      [783.99, 0.38, 0.22], // G5
      [1046.5, 0.56, 0.92], // C6
      [659.25, 0.56, 0.92], // E5 harmony
    ];
    for (const [freq, delay, dur] of fanfare) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + delay);
      gain.gain.setValueAtTime(0.001, now + delay);
      gain.gain.linearRampToValueAtTime(0.22, now + delay + 0.035);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.04);
    }

    this.cancelGoalWhistle();
    this.goalWhistleTimer = setTimeout(() => {
      this.goalWhistleTimer = null;
      if (!this.muted) this.playWhistle(false);
    }, 150);
  }
}

export const tarkamAudio = new TarkamAudioEngine();

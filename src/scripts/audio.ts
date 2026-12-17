/**
 * Lightweight generative Web Audio engine (0 KB external audio assets).
 * Plays a warm ambient harmonic pad when toggled on, plus soft micro-chimes on hover/click.
 */
class StudioAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private oscs: OscillatorNode[] = [];
  private active = false;

  isOn() {
    return this.active;
  }

  toggle(): boolean {
    if (!this.active) {
      this.start();
    } else {
      this.stop();
    }
    return this.active;
  }

  private ensureContext() {
    if (this.ctx) return this.ctx;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    this.ctx = new AudioCtx();
    return this.ctx;
  }

  private start() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === "suspended") ctx.resume();

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.gain.exponentialRampToValueAtTime(0.045, ctx.currentTime + 1.2);

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(420, ctx.currentTime);

    filter.connect(master);
    master.connect(ctx.destination);

    // Warm editorial major-9th drone (D2, A2, F#3, E4)
    const freqs = [73.42, 110.0, 185.0, 329.63];
    this.oscs = freqs.map((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = i % 2 === 0 ? "sine" : "triangle";
      osc.frequency.setValueAtTime(f, ctx.currentTime);
      const g = ctx.createGain();
      g.gain.setValueAtTime(i === 0 ? 0.42 : 0.18 / (i + 0.5), ctx.currentTime);
      osc.connect(g);
      g.connect(filter);
      osc.start();
      return osc;
    });

    this.master = master;
    this.active = true;
    this.playTick(520);
  }

  private stop() {
    if (!this.ctx || !this.master) {
      this.active = false;
      return;
    }
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(Math.max(0.0001, this.master.gain.value), now);
    this.master.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
    const oldOscs = this.oscs;
    this.oscs = [];
    this.active = false;
    window.setTimeout(() => {
      oldOscs.forEach(o => {
        try {
          o.stop();
          o.disconnect();
        } catch {
          // ignore
        }
      });
    }, 500);
  }

  playTick(freq = 440) {
    if (!this.active || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.18, now + 0.07);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.025, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }
}

export const studioAudio = new StudioAudio();

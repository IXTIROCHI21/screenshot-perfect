export class ArcadeAudio {
  private context: AudioContext | null = null;
  private enabled = true;
  private paused = false;
  unlock() { if (!this.context) this.context = new AudioContext(); if (!this.paused) void this.context.resume(); }
  setEnabled(value: boolean) { this.enabled = value; }
  setPaused(value: boolean) { this.paused = value; if (this.context) void (value ? this.context.suspend() : this.context.resume()); }
  play(kind: 'tap' | 'hit' | 'win' | 'start' | 'tick') {
    if (!this.enabled || this.paused || !this.context) return;
    const ctx = this.context;
    const frequencies = kind === 'win' ? [523, 659, 784, 1047] : kind === 'hit' ? [120, 70] : kind === 'start' ? [440, 880] : kind === 'tick' ? [700] : [380, 620];
    frequencies.forEach((frequency, i) => {
      const oscillator = ctx.createOscillator(); const gain = ctx.createGain();
      oscillator.type = kind === 'hit' ? 'sawtooth' : 'square';
      oscillator.frequency.setValueAtTime(frequency, ctx.currentTime + i * 0.09);
      gain.gain.setValueAtTime(0.035, ctx.currentTime + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.09 + 0.13);
      oscillator.connect(gain); gain.connect(ctx.destination);
      oscillator.start(ctx.currentTime + i * 0.09); oscillator.stop(ctx.currentTime + i * 0.09 + 0.14);
    });
  }
  dispose() { void this.context?.close(); }
}

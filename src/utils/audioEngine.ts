/**
 * Web Audio API 10-band Equalizer Graph for JitPlayer
 * Connects an HTMLAudioElement / HTMLVideoElement through real BiquadFilterNode bands
 * so EQ presets and sliders audibly shape playback in real time.
 */

export const EQ_FREQUENCIES = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
export const EQ_LABELS = ['31', '62', '125', '250', '500', '1K', '2K', '4K', '8K', '16K'];

export const EQ_PRESETS: Record<string, number[]> = {
  Flat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  'Bass Boost': [6, 5, 4, 2, 0, 0, 0, 0, 0, 0],
  Vocal: [-2, -1, 0, 2, 4, 4, 3, 1, 0, -1],
  Electronic: [5, 4, 1, 0, -2, 1, 2, 4, 5, 4],
  Rock: [4, 3, 2, 0, -1, 0, 2, 3, 4, 4],
  Acoustic: [3, 2, 1, 1, 2, 1, 2, 3, 2, 1],
  'Late Night': [-3, -1, 0, 1, 2, 2, 1, 0, -2, -3],
};

class AudioEqualizerEngine {
  private ctx: AudioContext | null = null;
  private source: MediaElementAudioSourceNode | null = null;
  private filters: BiquadFilterNode[] = [];
  private gainNode: GainNode | null = null;
  private connectedElement: HTMLMediaElement | null = null;
  private enabled = false;
  private bands: number[] = [...EQ_PRESETS.Flat];

  ensureConnected(el: HTMLMediaElement | null) {
    if (!el || this.connectedElement === el) return;
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      this.ctx = new AudioCtx();
      this.source = this.ctx.createMediaElementSource(el);
      this.gainNode = this.ctx.createGain();
      this.gainNode.gain.value = 1;

      this.filters = EQ_FREQUENCIES.map((freq, idx) => {
        const filter = this.ctx!.createBiquadFilter();
        filter.type = idx === 0 ? 'lowshelf' : idx === EQ_FREQUENCIES.length - 1 ? 'highshelf' : 'peaking';
        filter.frequency.value = freq;
        filter.Q.value = 1.2;
        filter.gain.value = this.enabled ? this.bands[idx] || 0 : 0;
        return filter;
      });

      let node: AudioNode = this.source;
      for (const filter of this.filters) {
        node.connect(filter);
        node = filter;
      }
      node.connect(this.gainNode);
      this.gainNode.connect(this.ctx.destination);
      this.connectedElement = el;
    } catch {
      // Some media elements (e.g., already routed) cannot be re-attached
    }
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  update(enabled: boolean, bands: number[]) {
    this.enabled = enabled;
    this.bands = [...bands];
    this.filters.forEach((filter, idx) => {
      const targetGain = enabled ? Math.max(-12, Math.min(12, bands[idx] || 0)) : 0;
      if (this.ctx) {
        filter.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.03);
      } else {
        filter.gain.value = targetGain;
      }
    });
  }

  setFadeMultiplier(value: number) {
    if (this.gainNode && this.ctx) {
      const safe = Math.max(0.001, Math.min(1, value));
      this.gainNode.gain.setTargetAtTime(safe, this.ctx.currentTime, 0.05);
    }
  }
}

export const audioEqualizer = new AudioEqualizerEngine();

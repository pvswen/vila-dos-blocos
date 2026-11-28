import type { AudioSettings } from '../learning/types';

class AudioManager {
  private ctx: AudioContext | null = null;
  private settings: AudioSettings = {
    muted: false,
    voiceEnabled: true,
    sfxEnabled: true,
    volume: 0.75,
  };
  private lastSpokenText = '';
  private lastSpokenTime = 0;

  updateSettings(settings: AudioSettings): void {
    this.settings = { ...settings };
    if (settings.muted && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.settings.muted || !this.settings.sfxEnabled) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainLevel = 0.16,
    delay = 0,
    slideToFreq?: number
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const vol = Math.max(0.01, Math.min(0.35, gainLevel * this.settings.volume));

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideToFreq) {
      osc.frequency.exponentialRampToValueAtTime(slideToFreq, now + duration);
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playClick(): void {
    this.playTone(520, 0.07, 'triangle', 0.12, 0, 620);
  }

  playPop(): void {
    const jitter = 0.94 + Math.random() * 0.12;
    this.playTone(360 * jitter, 0.11, 'sine', 0.18, 0, 720 * jitter);
  }

  playStep(): void {
    const jitter = 0.92 + Math.random() * 0.16;
    this.playTone(180 * jitter, 0.05, 'triangle', 0.05, 0, 140);
  }

  playJump(): void {
    this.playTone(280, 0.14, 'sine', 0.14, 0, 520);
  }

  playSuccess(): void {
    this.playTone(523.25, 0.14, 'triangle', 0.15, 0);
    this.playTone(659.25, 0.16, 'triangle', 0.16, 0.08);
    this.playTone(783.99, 0.22, 'sine', 0.17, 0.16);
  }

  playGentleBoop(): void {
    // Soft, non-punitive warm wooden note
    this.playTone(260, 0.14, 'sine', 0.09, 0, 220);
  }

  playCelebration(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.25, 'triangle', 0.16, idx * 0.09);
    });
  }

  playMusicalNote(freq: number): void {
    this.playTone(freq, 0.36, 'triangle', 0.2, 0);
    this.playTone(freq * 2, 0.18, 'sine', 0.06, 0.02);
  }

  speak(text: string, interrupt = true): void {
    if (this.settings.muted || !this.settings.voiceEnabled) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    const now = Date.now();
    if (!interrupt && text === this.lastSpokenText && now - this.lastSpokenTime < 1500) {
      return;
    }

    try {
      const synth = window.speechSynthesis;
      if (interrupt) {
        synth.cancel();
      }
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'pt-BR';
      utter.rate = 0.92; // Gentle pace for children 3-8
      utter.pitch = 1.08;
      utter.volume = Math.max(0, Math.min(1, this.settings.volume));

      const voices = synth.getVoices();
      const ptBrVoice =
        voices.find((v) => v.lang.toLowerCase() === 'pt-br') ||
        voices.find((v) => v.lang.toLowerCase().startsWith('pt'));
      if (ptBrVoice) {
        utter.voice = ptBrVoice;
      }

      this.lastSpokenText = text;
      this.lastSpokenTime = now;
      synth.speak(utter);
    } catch {
      // Ignore synthesis errors on unsupported environments
    }
  }

  stopSpeech(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }
}

export const audioManager = new AudioManager();

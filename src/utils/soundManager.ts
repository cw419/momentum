/**
 * Sound Manager for playing notification sounds using Web Audio API
 */

import { logger } from './logger';

interface ToneStep {
  frequency: number;
  startOffsetSec: number;
  durationSec: number;
  volume?: number;
  type?: OscillatorType;
}

class SoundManager {
  private audioContext: AudioContext | null = null;

  constructor() {
    this.ensureContext();
  }

  private ensureContext(): AudioContext | null {
    if (this.audioContext) return this.audioContext;
    if (typeof window === 'undefined') return null;

    try {
      const AudioContextClass =
        window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        this.audioContext = new AudioContextClass();
      }
    } catch (e) {
      const err = e instanceof Error ? e : new Error(String(e));
      logger.warn('SOUND', 'Failed to initialize AudioContext', undefined, err);
    }

    return this.audioContext;
  }

  /**
   * Unlock / resume AudioContext inside a user gesture handler so later
   * timer-driven notifications are not silently blocked by browser autoplay policies.
   */
  public unlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      void ctx.resume().catch((e) => {
        const err = e instanceof Error ? e : new Error(String(e));
        logger.warn('SOUND', 'Failed to resume AudioContext', undefined, err);
      });
    }
  }

  private scheduleToneSteps(ctx: AudioContext, steps: ToneStep[]): void {
    const baseTime = ctx.currentTime;

    for (const step of steps) {
      const oscillator = ctx.createOscillator();
      const gainNode = ctx.createGain();
      const startTime = baseTime + step.startOffsetSec;
      const peakGain = step.volume ?? 0.45;
      const attackEnd = startTime + Math.min(0.03, step.durationSec * 0.25);
      const stopTime = startTime + step.durationSec;

      oscillator.type = step.type ?? 'sine';
      oscillator.frequency.setValueAtTime(step.frequency, startTime);

      gainNode.gain.setValueAtTime(0.0001, startTime);
      gainNode.gain.linearRampToValueAtTime(peakGain, attackEnd);
      gainNode.gain.exponentialRampToValueAtTime(0.001, stopTime);

      oscillator.connect(gainNode);
      gainNode.connect(ctx.destination);

      oscillator.start(startTime);
      oscillator.stop(stopTime);
    }
  }

  private playSequence(steps: ToneStep[]): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      void ctx
        .resume()
        .then(() => {
          this.scheduleToneSteps(ctx, steps);
        })
        .catch((e) => {
          const err = e instanceof Error ? e : new Error(String(e));
          logger.warn('SOUND', 'AudioContext resume blocked', undefined, err);
        });
      return;
    }

    this.scheduleToneSteps(ctx, steps);
  }

  /**
   * Play a simple beep sound
   * @param frequency Frequency in Hz (default: 880)
   * @param duration Duration in seconds (default: 0.5)
   * @param type Oscillator type (default: 'sine')
   */
  public playBeep(
    frequency: number = 880,
    duration: number = 0.5,
    type: OscillatorType = 'sine',
  ) {
    this.playSequence([
      {
        frequency,
        startOffsetSec: 0,
        durationSec: duration,
        volume: 0.5,
        type,
      },
    ]);
  }

  /**
   * Play a "Timer Finished" sound (Double beep)
   */
  public playTimerFinished() {
    this.playBeep(880, 0.2);
    setTimeout(() => {
      this.playBeep(880, 0.4);
    }, 250);
  }

  /**
   * Crisp ascending two-note chime when a booking countdown starts.
   */
  public playBookingStarted(): void {
    this.unlock();
    this.playSequence([
      {
        frequency: 587.33,
        startOffsetSec: 0,
        durationSec: 0.14,
        volume: 0.35,
        type: 'triangle',
      },
      {
        frequency: 880,
        startOffsetSec: 0.13,
        durationSec: 0.24,
        volume: 0.4,
        type: 'triangle',
      },
    ]);
  }

  /**
   * Gentle two-note reminder when 1 minute remains before booking expiry.
   */
  public playBookingWarning(): void {
    this.playSequence([
      {
        frequency: 659.25,
        startOffsetSec: 0,
        durationSec: 0.18,
        volume: 0.4,
        type: 'sine',
      },
      {
        frequency: 783.99,
        startOffsetSec: 0.2,
        durationSec: 0.26,
        volume: 0.42,
        type: 'sine',
      },
    ]);
  }

  /**
   * Distinct rhythmic triple chime during the 30-second grace window.
   */
  public playBookingGraceAlert(): void {
    this.playSequence([
      {
        frequency: 880,
        startOffsetSec: 0,
        durationSec: 0.16,
        volume: 0.55,
        type: 'triangle',
      },
      {
        frequency: 1046.5,
        startOffsetSec: 0.18,
        durationSec: 0.16,
        volume: 0.55,
        type: 'triangle',
      },
      {
        frequency: 880,
        startOffsetSec: 0.36,
        durationSec: 0.28,
        volume: 0.55,
        type: 'triangle',
      },
    ]);
  }

  /**
   * Low descending tone when a booking hard-expires and fails.
   */
  public playBookingFailed(): void {
    this.playSequence([
      {
        frequency: 440,
        startOffsetSec: 0,
        durationSec: 0.22,
        volume: 0.45,
        type: 'sine',
      },
      {
        frequency: 311.13,
        startOffsetSec: 0.24,
        durationSec: 0.42,
        volume: 0.45,
        type: 'sine',
      },
    ]);
  }
}

export const soundManager = new SoundManager();

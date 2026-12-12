import type {AudioEngineSettings, Track} from '../types/audio';
import {EQ_BANDS} from './eqPresets';

export interface EngineCallbacks {
  onTimeUpdate?: (currentTime: number, duration: number) => void;
  onTrackEnded?: () => void;
  onCrossfadeStart?: (nextTrackId: string) => void;
  onPlayStateChange?: (isPlaying: boolean) => void;
  onError?: (message: string) => void;
}

interface Deck {
  audio: HTMLAudioElement;
  source: MediaElementAudioSourceNode | null;
  gain: GainNode | null;
  track: Track | null;
}

class VesperAudioEngine {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private preampNode: GainNode | null = null;
  private eqFilters: BiquadFilterNode[] = [];
  private bassBoostFilter: BiquadFilterNode | null = null;
  private splitter: ChannelSplitterNode | null = null;
  private merger: ChannelMergerNode | null = null;
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private spatialDelayL: DelayNode | null = null;
  private spatialDelayR: DelayNode | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;

  private decks: [Deck, Deck];
  private activeDeckIndex: 0 | 1 = 0;
  private isCrossfading = false;
  private crossfadeRafId: number | null = null;
  private crossfadeQueuedNext: Track | null = null;

  private abLoop: {a: number | null; b: number | null} = {a: null, b: null};
  private sleepFadeMultiplier = 1;
  private callbacks: EngineCallbacks = {};

  private settings: AudioEngineSettings = {
    eqEnabled: true,
    preamp: 0,
    gains: new Array(10).fill(0),
    activePresetId: 'audiophile',
    bassBoost: 1.5,
    spatialWidth: 18,
    limiterEnabled: true,
    crossfadeSeconds: 4,
    gaplessEnabled: true,
    playbackSpeed: 1,
    volume: 0.85,
    muted: false,
    visualizerMode: 'spectrum',
  };

  private freqData: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(1024));
  private timeData: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(2048));

  constructor() {
    this.decks = [this.createDeck(0), this.createDeck(1)];
  }

  private createDeck(index: 0 | 1): Deck {
    const audio = new Audio();
    audio.preload = 'auto';
    audio.crossOrigin = 'anonymous';
    (audio as HTMLAudioElement & {preservesPitch?: boolean}).preservesPitch = true;

    audio.addEventListener('timeupdate', () => {
      if (this.activeDeckIndex !== index) return;
      const cur = audio.currentTime;
      const dur = Number.isFinite(audio.duration)
        ? audio.duration
        : this.decks[index].track?.duration || 0;

      // Enforce A-B loop if active
      if (
        this.abLoop.a !== null &&
        this.abLoop.b !== null &&
        this.abLoop.b > this.abLoop.a &&
        cur >= this.abLoop.b
      ) {
        audio.currentTime = this.abLoop.a;
        return;
      }

      this.callbacks.onTimeUpdate?.(cur, dur);
      this.checkAutoCrossfade(cur, dur);
    });

    audio.addEventListener('ended', () => {
      if (this.activeDeckIndex !== index) return;
      if (!this.isCrossfading) {
        this.callbacks.onTrackEnded?.();
      }
    });

    audio.addEventListener('play', () => {
      if (this.activeDeckIndex === index) {
        this.callbacks.onPlayStateChange?.(true);
        if ('mediaSession' in navigator) {
          navigator.mediaSession.playbackState = 'playing';
        }
      }
    });

    audio.addEventListener('pause', () => {
      if (this.activeDeckIndex === index && !this.isCrossfading) {
        this.callbacks.onPlayStateChange?.(false);
        if ('mediaSession' in navigator) {
          navigator.mediaSession.playbackState = 'paused';
        }
      }
    });

    audio.addEventListener('error', () => {
      if (this.activeDeckIndex === index && audio.src) {
        this.callbacks.onError?.(
          `Unable to decode "${this.decks[index].track?.title || 'audio file'}" on this browser.`,
        );
      }
    });

    return {
      audio,
      source: null,
      gain: null,
      track: null,
    };
  }

  public setCallbacks(cb: EngineCallbacks): void {
    this.callbacks = cb;
  }

  public setPreloadedNextTrack(track: Track | null): void {
    this.crossfadeQueuedNext = track;
  }

  public setAbLoop(a: number | null, b: number | null): void {
    this.abLoop = {a, b};
  }

  public setSleepFadeMultiplier(mult: number): void {
    this.sleepFadeMultiplier = Math.max(0, Math.min(1, mult));
    this.applyVolume();
  }

  private ensureAudioGraph(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as {webkitAudioContext: typeof AudioContext})
          .webkitAudioContext;
      this.ctx = new AudioCtx({latencyHint: 'playback'});

      this.preampNode = this.ctx.createGain();
      this.eqFilters = EQ_BANDS.map((band, idx) => {
        const filter = this.ctx!.createBiquadFilter();
        filter.type =
          idx === 0
            ? 'lowshelf'
            : idx === EQ_BANDS.length - 1
              ? 'highshelf'
              : 'peaking';
        filter.frequency.value = band.frequency;
        filter.Q.value = 1.35;
        filter.gain.value = 0;
        return filter;
      });

      this.bassBoostFilter = this.ctx.createBiquadFilter();
      this.bassBoostFilter.type = 'lowshelf';
      this.bassBoostFilter.frequency.value = 92;
      this.bassBoostFilter.gain.value = 0;

      // Stereo spatializer (subtle Haas cross-stereo width)
      this.dryGain = this.ctx.createGain();
      this.wetGain = this.ctx.createGain();
      this.splitter = this.ctx.createChannelSplitter(2);
      this.merger = this.ctx.createChannelMerger(2);
      this.spatialDelayL = this.ctx.createDelay(0.05);
      this.spatialDelayR = this.ctx.createDelay(0.05);
      this.spatialDelayL.delayTime.value = 0.008;
      this.spatialDelayR.delayTime.value = 0.013;

      this.limiter = this.ctx.createDynamicsCompressor();
      this.limiter.threshold.value = -1.5;
      this.limiter.knee.value = 6;
      this.limiter.ratio.value = 12;
      this.limiter.attack.value = 0.003;
      this.limiter.release.value = 0.12;

      this.masterGain = this.ctx.createGain();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 2048;
      this.analyser.smoothingTimeConstant = 0.8;

      this.freqData = new Uint8Array(
        new ArrayBuffer(this.analyser.frequencyBinCount),
      );
      this.timeData = new Uint8Array(new ArrayBuffer(this.analyser.fftSize));

      // Chain: preamp -> 10 EQ filters -> bassBoost -> dry/wet spatial -> limiter -> masterGain -> analyser -> destination
      let tail: AudioNode = this.preampNode;
      for (const filter of this.eqFilters) {
        tail.connect(filter);
        tail = filter;
      }
      tail.connect(this.bassBoostFilter);

      // Dry path
      this.bassBoostFilter.connect(this.dryGain);
      this.dryGain.connect(this.limiter);

      // Wet spatializer path
      this.bassBoostFilter.connect(this.splitter);
      this.splitter.connect(this.spatialDelayL, 1);
      this.splitter.connect(this.spatialDelayR, 0);
      this.spatialDelayL.connect(this.merger, 0, 0);
      this.spatialDelayR.connect(this.merger, 0, 1);
      this.merger.connect(this.wetGain);
      this.wetGain.connect(this.limiter);

      this.limiter.connect(this.masterGain);
      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
    }

    // Wire both decks into preampNode
    for (const deck of this.decks) {
      if (!deck.source) {
        deck.source = this.ctx.createMediaElementSource(deck.audio);
        deck.gain = this.ctx.createGain();
        deck.source.connect(deck.gain);
        deck.gain.connect(this.preampNode!);
      }
    }

    this.applyAllSettings();
  }

  public async resumeContext(): Promise<void> {
    this.ensureAudioGraph();
    if (this.ctx && this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
  }

  public updateSettings(next: AudioEngineSettings): void {
    this.settings = {...next};
    this.applyAllSettings();
  }

  private applyAllSettings(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    if (this.preampNode) {
      const preampDb = this.settings.eqEnabled ? this.settings.preamp : 0;
      const linear = Math.pow(10, preampDb / 20);
      this.preampNode.gain.setTargetAtTime(linear, now, 0.015);
    }

    this.eqFilters.forEach((filter, idx) => {
      const gainDb = this.settings.eqEnabled
        ? this.settings.gains[idx] ?? 0
        : 0;
      filter.gain.setTargetAtTime(gainDb, now, 0.015);
    });

    if (this.bassBoostFilter) {
      this.bassBoostFilter.gain.setTargetAtTime(
        this.settings.bassBoost,
        now,
        0.02,
      );
    }

    if (this.dryGain && this.wetGain) {
      const wet = Math.max(0, Math.min(0.45, (this.settings.spatialWidth / 100) * 0.45));
      this.dryGain.gain.setTargetAtTime(1 - wet * 0.35, now, 0.02);
      this.wetGain.gain.setTargetAtTime(wet, now, 0.02);
    }

    if (this.limiter) {
      this.limiter.ratio.setTargetAtTime(
        this.settings.limiterEnabled ? 12 : 1,
        now,
        0.02,
      );
    }

    for (const deck of this.decks) {
      deck.audio.playbackRate = this.settings.playbackSpeed;
    }

    this.applyVolume();
  }

  private applyVolume(): void {
    if (!this.masterGain || !this.ctx) return;
    const target = this.settings.muted
      ? 0
      : this.settings.volume * this.sleepFadeMultiplier;
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.015);
  }

  private checkAutoCrossfade(currentTime: number, duration: number): void {
    if (this.isCrossfading) return;
    if (!this.crossfadeQueuedNext || !this.crossfadeQueuedNext.streamUrl) return;
    if (duration <= 4) return;

    const cf = this.settings.crossfadeSeconds;
    const remaining = duration - currentTime;

    if (cf > 0 && remaining > 0.1 && remaining <= cf) {
      const next = this.crossfadeQueuedNext;
      this.crossfadeQueuedNext = null;
      this.callbacks.onCrossfadeStart?.(next.id);
      void this.crossfadeToTrack(next, cf);
    }
  }

  public async playTrack(track: Track, startTime = 0, useCrossfade = false): Promise<void> {
    if (!track.streamUrl) {
      this.callbacks.onError?.('Track has no playable audio source.');
      return;
    }

    await this.resumeContext();

    const activeDeck = this.decks[this.activeDeckIndex];
    if (
      useCrossfade &&
      this.settings.crossfadeSeconds > 0 &&
      activeDeck.track &&
      !activeDeck.audio.paused
    ) {
      await this.crossfadeToTrack(track, Math.min(this.settings.crossfadeSeconds, 4));
      return;
    }

    this.cancelCrossfade();
    this.abLoop = {a: null, b: null};

    // Stop standby deck
    const standbyIndex: 0 | 1 = this.activeDeckIndex === 0 ? 1 : 0;
    const standby = this.decks[standbyIndex];
    standby.audio.pause();
    standby.audio.currentTime = 0;

    activeDeck.track = track;
    if (activeDeck.gain && this.ctx) {
      activeDeck.gain.gain.cancelScheduledValues(this.ctx.currentTime);
      activeDeck.gain.gain.setValueAtTime(1, this.ctx.currentTime);
    }

    if (activeDeck.audio.src !== track.streamUrl) {
      activeDeck.audio.src = track.streamUrl;
    }
    activeDeck.audio.playbackRate = this.settings.playbackSpeed;
    if (startTime > 0) {
      activeDeck.audio.currentTime = startTime;
    }

    await activeDeck.audio.play();
    this.updateMediaSession(track);
  }

  public async crossfadeToTrack(track: Track, durationSec: number): Promise<void> {
    if (!track.streamUrl) return;
    await this.resumeContext();

    this.cancelCrossfade();
    this.isCrossfading = true;
    this.abLoop = {a: null, b: null};

    const outgoingIndex = this.activeDeckIndex;
    const incomingIndex: 0 | 1 = outgoingIndex === 0 ? 1 : 0;
    const outgoing = this.decks[outgoingIndex];
    const incoming = this.decks[incomingIndex];

    incoming.track = track;
    incoming.audio.src = track.streamUrl;
    incoming.audio.currentTime = 0;
    incoming.audio.playbackRate = this.settings.playbackSpeed;

    if (incoming.gain && this.ctx) {
      incoming.gain.gain.cancelScheduledValues(this.ctx.currentTime);
      incoming.gain.gain.setValueAtTime(0, this.ctx.currentTime);
    }

    this.activeDeckIndex = incomingIndex;
    await incoming.audio.play();
    this.updateMediaSession(track);

    const startMs = performance.now();
    const totalMs = Math.max(400, durationSec * 1000);

    const tick = (nowMs: number) => {
      const progress = Math.min(1, (nowMs - startMs) / totalMs);
      // Equal-power cosine crossfade curve
      const outGain = Math.cos(progress * Math.PI * 0.5);
      const inGain = Math.sin(progress * Math.PI * 0.5);

      if (this.ctx) {
        const t = this.ctx.currentTime;
        outgoing.gain?.gain.setValueAtTime(outGain, t);
        incoming.gain?.gain.setValueAtTime(inGain, t);
      }

      if (progress < 1) {
        this.crossfadeRafId = requestAnimationFrame(tick);
      } else {
        outgoing.audio.pause();
        outgoing.audio.currentTime = 0;
        if (outgoing.gain && this.ctx) {
          outgoing.gain.gain.setValueAtTime(1, this.ctx.currentTime);
        }
        this.isCrossfading = false;
        this.crossfadeRafId = null;
      }
    };

    this.crossfadeRafId = requestAnimationFrame(tick);
  }

  private cancelCrossfade(): void {
    if (this.crossfadeRafId !== null) {
      cancelAnimationFrame(this.crossfadeRafId);
      this.crossfadeRafId = null;
    }
    this.isCrossfading = false;
  }

  public async togglePlayPause(): Promise<boolean> {
    await this.resumeContext();
    const active = this.decks[this.activeDeckIndex];
    if (!active.audio.src) return false;
    if (active.audio.paused) {
      await active.audio.play();
      return true;
    }
    active.audio.pause();
    return false;
  }

  public pause(): void {
    this.decks[this.activeDeckIndex].audio.pause();
  }

  public seek(seconds: number): void {
    const active = this.decks[this.activeDeckIndex];
    if (!active.audio.src) return;
    const dur = Number.isFinite(active.audio.duration)
      ? active.audio.duration
      : active.track?.duration || 0;
    const clamped = Math.max(0, Math.min(dur || seconds, seconds));
    active.audio.currentTime = clamped;
    this.callbacks.onTimeUpdate?.(clamped, dur);
  }

  public getCurrentTime(): number {
    return this.decks[this.activeDeckIndex].audio.currentTime || 0;
  }

  public getIsPlaying(): boolean {
    return !this.decks[this.activeDeckIndex].audio.paused;
  }

  public getIsCrossfading(): boolean {
    return this.isCrossfading;
  }

  public getSampleRate(): number {
    return this.ctx?.sampleRate || 44100;
  }

  public getFrequencyData(): Uint8Array<ArrayBuffer> {
    if (!this.analyser) return this.freqData;
    this.analyser.getByteFrequencyData(this.freqData);
    return this.freqData;
  }

  public getTimeDomainData(): Uint8Array<ArrayBuffer> {
    if (!this.analyser) return this.timeData;
    this.analyser.getByteTimeDomainData(this.timeData);
    return this.timeData;
  }

  private updateMediaSession(track: Track): void {
    if (!('mediaSession' in navigator)) return;
    const artwork: MediaImage[] = track.coverArtUrl
      ? [{src: track.coverArtUrl, sizes: '512x512', type: 'image/jpeg'}]
      : [{src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png'}];

    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title,
      artist: track.artist,
      album: track.album,
      artwork,
    });
  }
}

export const audioEngine = new VesperAudioEngine();

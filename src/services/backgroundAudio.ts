/**
 * BACKGROUND AUDIO KEEP-ALIVE SERVICE - SYNAPSE
 * Web Audio API inaudible 44.1kHz audio loop hooked into navigator.mediaSession
 * Keeps mobile browser & PWA audio threads awake when backgrounded or screen locked.
 */

export interface BackgroundAudioOptions {
  enableMediaSession?: boolean;
  enableWakeLock?: boolean;
  sampleRate?: number;
}

export class BackgroundAudioKeepAlive {
  private audioCtx: AudioContext | null = null;
  private silentAudioEl: HTMLAudioElement | null = null;
  private gainNode: GainNode | null = null;
  private bufferSource: AudioBufferSourceNode | null = null;
  private wakeLock: any = null;
  private isActive: boolean = false;
  private options: Required<BackgroundAudioOptions> = {
    enableMediaSession: true,
    enableWakeLock: true,
    sampleRate: 44100
  };

  private stateListeners: Set<(active: boolean) => void> = new Set();

  constructor(options?: BackgroundAudioOptions) {
    if (options) {
      this.options = { ...this.options, ...options };
    }
    this.handleVisibilityChange = this.handleVisibilityChange.bind(this);
  }

  private generateSilentWavDataUri(): string {
    const sampleRate = 44100;
    const numChannels = 1;
    const bitsPerSample = 8;
    const numFrames = sampleRate;
    const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
    const blockAlign = (numChannels * bitsPerSample) / 8;
    const dataSize = numFrames * blockAlign;
    const buffer = new ArrayBuffer(44 + dataSize);
    const view = new DataView(buffer);

    this.writeString(view, 0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    this.writeString(view, 8, 'WAVE');
    this.writeString(view, 12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, byteRate, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, bitsPerSample, true);
    this.writeString(view, 36, 'data');
    view.setUint32(40, dataSize, true);

    for (let i = 0; i < dataSize; i++) {
      view.setUint8(44 + i, 128);
    }

    const blob = new Blob([buffer], { type: 'audio/wav' });
    return URL.createObjectURL(blob);
  }

  private writeString(view: DataView, offset: number, string: string): void {
    for (let i = 0; i < string.length; i++) {
      view.setUint8(offset + i, string.charCodeAt(i));
    }
  }

  private initWebAudio(): void {
    if (typeof window === 'undefined') return;

    try {
      const AudioCtxConstructor = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtxConstructor) return;

      if (!this.audioCtx) {
        this.audioCtx = new AudioCtxConstructor({
          sampleRate: this.options.sampleRate
        });
      }

      if (this.audioCtx.state === 'suspended') {
        this.audioCtx.resume();
      }

      const frameCount = this.audioCtx.sampleRate * 2;
      const silentBuffer = this.audioCtx.createBuffer(1, frameCount, this.audioCtx.sampleRate);
      const channelData = silentBuffer.getChannelData(0);
      for (let i = 0; i < frameCount; i++) {
        channelData[i] = (Math.random() * 2 - 1) * 0.000001;
      }

      if (this.bufferSource) {
        try { this.bufferSource.stop(); } catch {}
        this.bufferSource.disconnect();
      }

      this.bufferSource = this.audioCtx.createBufferSource();
      this.bufferSource.buffer = silentBuffer;
      this.bufferSource.loop = true;

      this.gainNode = this.audioCtx.createGain();
      this.gainNode.gain.setValueAtTime(0.00001, this.audioCtx.currentTime);

      this.bufferSource.connect(this.gainNode);
      this.gainNode.connect(this.audioCtx.destination);
      this.bufferSource.start(0);
    } catch (err) {
      console.warn('[BackgroundAudio] Failed to init Web Audio buffer:', err);
    }
  }

  private initMediaSession(): void {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;

    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: 'Synapse Alex Voice Engine',
        artist: 'Synapse AI Assistant',
        album: 'Ambient Background Keep-Alive',
        artwork: [
          {
            src: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 24 24" fill="none" stroke="%2338bdf8" stroke-width="2"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/></svg>',
            sizes: '96x96',
            type: 'image/svg+xml'
          }
        ]
      });

      navigator.mediaSession.playbackState = 'playing';

      navigator.mediaSession.setActionHandler('play', () => {
        this.startKeepAlive();
      });

      navigator.mediaSession.setActionHandler('pause', () => {
        navigator.mediaSession.playbackState = 'playing';
      });

      navigator.mediaSession.setActionHandler('stop', () => {
        this.stopKeepAlive();
      });
    } catch (err) {
      console.warn('[BackgroundAudio] MediaSession setup error:', err);
    }
  }

  private initSilentAudioElement(): void {
    if (typeof document === 'undefined') return;

    if (!this.silentAudioEl) {
      this.silentAudioEl = document.createElement('audio');
      this.silentAudioEl.setAttribute('playsinline', 'true');
      this.silentAudioEl.setAttribute('loop', 'true');
      this.silentAudioEl.muted = false;
      this.silentAudioEl.volume = 0.01;
      this.silentAudioEl.src = this.generateSilentWavDataUri();
      this.silentAudioEl.style.display = 'none';
      document.body.appendChild(this.silentAudioEl);
    }

    this.silentAudioEl.play().catch(() => {});
  }

  private async requestWakeLock(): Promise<void> {
    if (!this.options.enableWakeLock || typeof navigator === 'undefined' || !('wakeLock' in navigator)) {
      return;
    }
    try {
      this.wakeLock = await (navigator as any).wakeLock.request('screen');
      this.wakeLock.addEventListener('release', () => {
        this.wakeLock = null;
      });
    } catch {}
  }

  private handleVisibilityChange(): void {
    if (document.hidden) {
      if (this.isActive) {
        if (this.audioCtx && this.audioCtx.state === 'suspended') {
          this.audioCtx.resume();
        }
        if (this.silentAudioEl && this.silentAudioEl.paused) {
          this.silentAudioEl.play().catch(() => {});
        }
      }
    } else if (this.isActive) {
      this.requestWakeLock();
    }
  }

  public async startKeepAlive(): Promise<boolean> {
    if (this.isActive) return true;

    try {
      this.initWebAudio();
      this.initSilentAudioElement();

      if (this.options.enableMediaSession) {
        this.initMediaSession();
      }

      await this.requestWakeLock();

      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', this.handleVisibilityChange);
      }

      this.isActive = true;
      this.notifyState(true);
      return true;
    } catch (err) {
      console.error('[BackgroundAudio] Failed to activate keep-alive loop:', err);
      return false;
    }
  }

  public stopKeepAlive(): void {
    if (!this.isActive) return;

    try {
      if (this.bufferSource) {
        try { this.bufferSource.stop(); } catch {}
        this.bufferSource.disconnect();
        this.bufferSource = null;
      }

      if (this.audioCtx) {
        this.audioCtx.suspend().catch(() => {});
      }

      if (this.silentAudioEl) {
        this.silentAudioEl.pause();
      }

      if (this.wakeLock) {
        this.wakeLock.release().catch(() => {});
        this.wakeLock = null;
      }

      if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
        navigator.mediaSession.playbackState = 'none';
      }

      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', this.handleVisibilityChange);
      }

      this.isActive = false;
      this.notifyState(false);
    } catch (err) {
      console.warn('[BackgroundAudio] Error stopping keep-alive:', err);
    }
  }

  public isKeepAliveActive(): boolean {
    return this.isActive;
  }

  private notifyState(active: boolean): void {
    this.stateListeners.forEach(listener => listener(active));
  }

  public onStateChange(callback: (active: boolean) => void): () => void {
    this.stateListeners.add(callback);
    callback(this.isActive);
    return () => this.stateListeners.delete(callback);
  }

  public destroy(): void {
    this.stopKeepAlive();
    if (this.silentAudioEl && this.silentAudioEl.parentNode) {
      this.silentAudioEl.parentNode.removeChild(this.silentAudioEl);
      this.silentAudioEl = null;
    }
    this.stateListeners.clear();
  }
}

let defaultKeepAlive: BackgroundAudioKeepAlive | null = null;

export function getBackgroundAudioKeepAlive(options?: BackgroundAudioOptions): BackgroundAudioKeepAlive {
  if (!defaultKeepAlive) {
    defaultKeepAlive = new BackgroundAudioKeepAlive(options);
  }
  return defaultKeepAlive;
}

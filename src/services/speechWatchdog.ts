/**
 * SPEECH WATCHDOG SERVICE - SYNAPSE
 * Continuous, self-healing Speech Recognition watchdog for browsers and mobile PWAs.
 * Catches browser silence timeouts, disconnects, background stalls, and auto-re-arms.
 */

// Web Speech API interface declarations for TypeScript compatibility
export interface IWindowWithSpeech extends Window {
  SpeechRecognition?: any;
  webkitSpeechRecognition?: any;
}

export type SpeechWatchdogState = 
  | 'idle' 
  | 'starting' 
  | 'listening' 
  | 'restarting' 
  | 'error' 
  | 'unsupported';

export interface SpeechResultPayload {
  transcript: string;
  isFinal: boolean;
  confidence: number;
}

export interface SpeechWatchdogOptions {
  lang?: string;
  continuous?: boolean;
  interimResults?: boolean;
  watchdogIntervalMs?: number;
  restartDelayMs?: number;
  maxConsecutiveErrors?: number;
}

export class SpeechWatchdog {
  private recognition: any = null;
  private isSupported: boolean = false;
  private shouldListen: boolean = false;
  private isListening: boolean = false;
  private isRestarting: boolean = false;
  private state: SpeechWatchdogState = 'idle';
  private lastActivity: number = Date.now();
  private restartCount: number = 0;
  private consecutiveErrors: number = 0;
  private watchdogTimer: any = null;
  private restartTimeout: any = null;

  private options: Required<SpeechWatchdogOptions> = {
    lang: 'en-US',
    continuous: true,
    interimResults: true,
    watchdogIntervalMs: 2000,
    restartDelayMs: 250,
    maxConsecutiveErrors: 8
  };

  // Event Listeners
  private onResultListeners: Set<(payload: SpeechResultPayload) => void> = new Set();
  private onStateChangeListeners: Set<(state: SpeechWatchdogState) => void> = new Set();
  private onErrorListeners: Set<(error: string, fatal: boolean) => void> = new Set();

  constructor(options?: SpeechWatchdogOptions) {
    if (options) {
      this.options = { ...this.options, ...options };
    }
    this.initSpeechRecognition();
  }

  private initSpeechRecognition(): boolean {
    if (typeof window === 'undefined') {
      this.setState('unsupported');
      return false;
    }

    const win = window as IWindowWithSpeech;
    const SpeechConstructor = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechConstructor) {
      this.isSupported = false;
      this.setState('unsupported');
      return false;
    }

    this.isSupported = true;

    try {
      if (this.recognition) {
        this.cleanupRecognition();
      }

      this.recognition = new SpeechConstructor();
      this.recognition.continuous = this.options.continuous;
      this.recognition.interimResults = this.options.interimResults;
      this.recognition.lang = this.options.lang;
      this.recognition.maxAlternatives = 1;

      this.bindEvents();
      return true;
    } catch (err: any) {
      console.error('[SpeechWatchdog] Failed to initialize recognition engine:', err);
      this.setState('error');
      return false;
    }
  }

  private bindEvents(): void {
    if (!this.recognition) return;

    this.recognition.onstart = () => {
      this.isListening = true;
      this.isRestarting = false;
      this.lastActivity = Date.now();
      this.consecutiveErrors = 0;
      this.setState('listening');
    };

    this.recognition.onaudiostart = () => {
      this.lastActivity = Date.now();
    };

    this.recognition.onspeechstart = () => {
      this.lastActivity = Date.now();
    };

    this.recognition.onresult = (event: any) => {
      this.lastActivity = Date.now();
      if (!event.results || event.results.length === 0) return;

      const lastIndex = event.results.length - 1;
      const result = event.results[lastIndex];
      const alternative = result[0];

      if (!alternative) return;

      const transcript = alternative.transcript;
      const confidence = alternative.confidence || 0.9;
      const isFinal = result.isFinal;

      this.notifyResult({
        transcript: transcript.trim(),
        isFinal,
        confidence
      });
    };

    this.recognition.onerror = (event: any) => {
      this.lastActivity = Date.now();
      const error = event.error || 'unknown-error';

      if (error === 'no-speech' || error === 'aborted') {
        return;
      }

      this.consecutiveErrors++;
      const isFatal = error === 'not-allowed' || error === 'service-not-allowed';

      this.notifyError(`Speech error: ${error}`, isFatal);

      if (isFatal) {
        this.shouldListen = false;
        this.stop();
        this.setState('error');
      } else if (this.consecutiveErrors >= this.options.maxConsecutiveErrors) {
        console.warn('[SpeechWatchdog] Too many consecutive errors. Backing off...');
        this.stopWatchdog();
        this.setState('error');
      }
    };

    this.recognition.onend = () => {
      this.isListening = false;

      if (this.shouldListen && !this.isRestarting) {
        this.scheduleAutoRestart();
      } else if (!this.shouldListen) {
        this.setState('idle');
      }
    };
  }

  private scheduleAutoRestart(delayMs?: number): void {
    if (this.isRestarting || !this.shouldListen) return;

    this.isRestarting = true;
    this.setState('restarting');

    if (this.restartTimeout) {
      clearTimeout(this.restartTimeout);
    }

    const delay = delayMs ?? (this.options.restartDelayMs + Math.random() * 80);
    this.restartTimeout = setTimeout(() => {
      this.restartTimeout = null;
      if (this.shouldListen) {
        this.restartCount++;
        this.startInstance();
      } else {
        this.isRestarting = false;
        this.setState('idle');
      }
    }, delay);
  }

  private startInstance(): void {
    if (!this.isSupported) {
      this.initSpeechRecognition();
      if (!this.isSupported) {
        this.setState('unsupported');
        return;
      }
    }

    try {
      this.setState('starting');
      this.recognition.start();
    } catch (err: any) {
      if (err.name === 'InvalidStateError') {
        this.isListening = true;
        this.setState('listening');
      } else {
        console.warn('[SpeechWatchdog] Error executing start():', err.message);
        this.initSpeechRecognition();
        this.scheduleAutoRestart(400);
      }
    }
  }

  private startWatchdog(): void {
    this.stopWatchdog();
    this.watchdogTimer = setInterval(() => {
      if (!this.shouldListen) return;

      const now = Date.now();
      const timeSinceActivity = now - this.lastActivity;

      if (!this.isListening && !this.isRestarting) {
        this.scheduleAutoRestart(100);
      } else if (this.isListening && timeSinceActivity > 18000) {
        try {
          this.recognition.stop();
        } catch {
          this.scheduleAutoRestart(200);
        }
      }
    }, this.options.watchdogIntervalMs);
  }

  private stopWatchdog(): void {
    if (this.watchdogTimer) {
      clearInterval(this.watchdogTimer);
      this.watchdogTimer = null;
    }
    if (this.restartTimeout) {
      clearTimeout(this.restartTimeout);
      this.restartTimeout = null;
    }
  }

  private cleanupRecognition(): void {
    if (!this.recognition) return;
    try {
      this.recognition.onstart = null;
      this.recognition.onaudiostart = null;
      this.recognition.onspeechstart = null;
      this.recognition.onresult = null;
      this.recognition.onerror = null;
      this.recognition.onend = null;
      this.recognition.abort();
    } catch {}
    this.recognition = null;
  }

  public start(): boolean {
    this.shouldListen = true;
    this.consecutiveErrors = 0;

    this.startWatchdog();
    this.startInstance();
    return true;
  }

  public stop(): void {
    this.shouldListen = false;
    this.isListening = false;
    this.isRestarting = false;
    this.stopWatchdog();

    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch {}
    }
    this.setState('idle');
  }

  public restart(): void {
    if (this.recognition) {
      try {
        this.recognition.abort();
      } catch {}
    }
    this.isListening = false;
    this.scheduleAutoRestart(100);
  }

  public setLanguage(lang: string): void {
    this.options.lang = lang;
    if (this.recognition) {
      this.recognition.lang = lang;
    }
    if (this.isListening) {
      this.restart();
    }
  }

  public getStatus(): {
    isSupported: boolean;
    isListening: boolean;
    shouldListen: boolean;
    state: SpeechWatchdogState;
    restartCount: number;
  } {
    return {
      isSupported: this.isSupported,
      isListening: this.isListening,
      shouldListen: this.shouldListen,
      state: this.state,
      restartCount: this.restartCount
    };
  }

  private setState(state: SpeechWatchdogState): void {
    if (this.state !== state) {
      this.state = state;
      this.onStateChangeListeners.forEach(listener => listener(state));
    }
  }

  private notifyResult(payload: SpeechResultPayload): void {
    this.onResultListeners.forEach(listener => listener(payload));
  }

  private notifyError(error: string, fatal: boolean): void {
    this.onErrorListeners.forEach(listener => listener(error, fatal));
  }

  public onResult(callback: (payload: SpeechResultPayload) => void): () => void {
    this.onResultListeners.add(callback);
    return () => this.onResultListeners.delete(callback);
  }

  public onStateChange(callback: (state: SpeechWatchdogState) => void): () => void {
    this.onStateChangeListeners.add(callback);
    callback(this.state);
    return () => this.onStateChangeListeners.delete(callback);
  }

  public onError(callback: (error: string, fatal: boolean) => void): () => void {
    this.onErrorListeners.add(callback);
    return () => this.onErrorListeners.delete(callback);
  }

  public destroy(): void {
    this.stop();
    this.cleanupRecognition();
    this.onResultListeners.clear();
    this.onStateChangeListeners.clear();
    this.onErrorListeners.clear();
  }
}

let defaultWatchdog: SpeechWatchdog | null = null;

export function getSpeechWatchdog(options?: SpeechWatchdogOptions): SpeechWatchdog {
  if (!defaultWatchdog) {
    defaultWatchdog = new SpeechWatchdog(options);
  }
  return defaultWatchdog;
}

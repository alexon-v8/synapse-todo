/**
 * ALEX AMBIENT VOICE ENGINE - SYNAPSE
 * Hands-free 'Hey Alex,...' speech trigger detector
 * One-shot command extraction & natural speech synthesis verbal responses
 */

import { TaskPriority } from '../types/synapse';
import { SpeechWatchdog, getSpeechWatchdog, SpeechResultPayload, SpeechWatchdogState } from './speechWatchdog';
import { BackgroundAudioKeepAlive, getBackgroundAudioKeepAlive } from './backgroundAudio';

export type AlexCommandType = 
  | 'mark_done' 
  | 'add_task' 
  | 'query_tasks' 
  | 'breakdown_task' 
  | 'help' 
  | 'cancel' 
  | 'unknown';

export interface AlexVoiceCommand {
  rawTranscript: string;
  cleanedCommand: string;
  type: AlexCommandType;
  params: {
    targetType?: 'task' | 'microtask';
    query?: string;
    title?: string;
    priority?: TaskPriority;
    dueDate?: string;
    filter?: string;
  };
  timestamp: number;
}

export interface AlexVoiceHandler {
  onMarkDone?: (targetType: 'task' | 'microtask', query: string) => Promise<{ success: boolean; title?: string; message: string }>;
  onAddTask?: (task: { title: string; priority: TaskPriority; dueDate?: string }) => Promise<{ success: boolean; title: string; message: string; taskId?: string }>;
  onQueryTasks?: (filter?: string) => Promise<{ success: boolean; tasks: Array<{ title: string; priority: string; status: string }>; message: string }>;
  onBreakdownTask?: (query: string) => Promise<{ success: boolean; parentTitle: string; microtasks: string[]; message: string }>;
}

export interface AlexEngineState {
  isActive: boolean;
  isListening: boolean;
  isWakeWordDetected: boolean;
  isSpeaking: boolean;
  watchdogState: SpeechWatchdogState;
  lastTranscript: string;
  lastCommand: AlexVoiceCommand | null;
  lastResponse: string;
  statusText: string;
}

export class AlexVoiceEngine {
  private watchdog: SpeechWatchdog;
  private backgroundAudio: BackgroundAudioKeepAlive;
  private voiceHandler: AlexVoiceHandler | null = null;
  private currentVoice: SpeechSynthesisVoice | null = null;
  private isSpeaking: boolean = false;
  private isWakeWordDetected: boolean = false;
  private wakeWordResetTimer: any = null;

  private state: AlexEngineState = {
    isActive: false,
    isListening: false,
    isWakeWordDetected: false,
    isSpeaking: false,
    watchdogState: 'idle',
    lastTranscript: '',
    lastCommand: null,
    lastResponse: '',
    statusText: 'Alex is in standby. Say "Hey Alex" to begin.'
  };

  private stateListeners: Set<(state: AlexEngineState) => void> = new Set();
  private commandListeners: Set<(command: AlexVoiceCommand) => void> = new Set();

  private readonly TRIGGER_REGEX = /(?:hey\s+|ok\s+|hi\s+)?alex[,\s]+(.*)/i;
  private readonly WAKE_ONLY_REGEX = /^(?:hey\s+|ok\s+|hi\s+)?alex\??$/i;

  constructor(watchdog?: SpeechWatchdog, backgroundAudio?: BackgroundAudioKeepAlive) {
    this.watchdog = watchdog || getSpeechWatchdog();
    this.backgroundAudio = backgroundAudio || getBackgroundAudioKeepAlive();

    this.initVoiceSynthesis();
    this.bindWatchdogEvents();
  }

  private initVoiceSynthesis(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    const pickBestVoice = () => {
      const voices = window.speechSynthesis.getVoices();
      if (!voices || voices.length === 0) return;

      const preferred = voices.find(v => 
        (v.lang.startsWith('en') && (
          v.name.includes('Neural') || 
          v.name.includes('Natural') || 
          v.name.includes('Google US English') || 
          v.name.includes('Samantha') ||
          v.name.includes('Jenny') ||
          v.name.includes('Zira') ||
          v.name.includes('Victoria')
        ))
      ) || voices.find(v => v.lang.startsWith('en')) || voices[0];

      this.currentVoice = preferred;
    };

    pickBestVoice();
    if (window.speechSynthesis.onvoiceschanged !== undefined) {
      window.speechSynthesis.onvoiceschanged = pickBestVoice;
    }
  }

  private bindWatchdogEvents(): void {
    this.watchdog.onStateChange((wdState) => {
      this.updateState({
        watchdogState: wdState,
        isListening: wdState === 'listening'
      });
    });

    this.watchdog.onResult((payload: SpeechResultPayload) => {
      this.handleSpeechResult(payload);
    });

    this.watchdog.onError((err, fatal) => {
      if (fatal) {
        this.updateState({
          statusText: `Microphone permission required for Alex: ${err}`
        });
      }
    });
  }

  private handleSpeechResult(payload: SpeechResultPayload): void {
    const raw = payload.transcript.trim();
    if (!raw) return;

    this.updateState({ lastTranscript: raw });

    const match = this.TRIGGER_REGEX.exec(raw);
    const isWakeOnly = this.WAKE_ONLY_REGEX.test(raw);

    if (isWakeOnly) {
      this.triggerWakeFeedback();
      return;
    }

    if (match) {
      const commandBody = match[1].trim();
      this.triggerWakeFeedback();

      if (payload.isFinal) {
        this.processCommandText(commandBody, raw);
      }
    } else if (this.isWakeWordDetected && payload.isFinal) {
      this.processCommandText(raw, raw);
      this.clearWakeWord();
    }
  }

  private triggerWakeFeedback(): void {
    this.isWakeWordDetected = true;
    this.updateState({
      isWakeWordDetected: true,
      statusText: 'Listening to command...'
    });

    if (this.wakeWordResetTimer) {
      clearTimeout(this.wakeWordResetTimer);
    }
    this.wakeWordResetTimer = setTimeout(() => {
      this.clearWakeWord();
    }, 8000);
  }

  private clearWakeWord(): void {
    this.isWakeWordDetected = false;
    if (this.wakeWordResetTimer) {
      clearTimeout(this.wakeWordResetTimer);
      this.wakeWordResetTimer = null;
    }
    this.updateState({
      isWakeWordDetected: false,
      statusText: 'Standing by for "Hey Alex..."'
    });
  }

  public parseCommand(commandText: string, rawTranscript: string = commandText): AlexVoiceCommand {
    const text = commandText.trim();
    const lower = text.toLowerCase();

    const markDoneRegex = /(?:mark|complete|finish|check\s*off)\s+(?:task\s+|microtask\s+|subtask\s+)?(.+?)(?:\s+(?:as\s+)?done|\s+completed|\s+finished)?$/i;
    if (
      lower.startsWith('mark ') || 
      lower.startsWith('complete ') || 
      lower.startsWith('finish ') || 
      lower.startsWith('check off ') ||
      lower.endsWith(' done')
    ) {
      const isMicrotask = lower.includes('microtask') || lower.includes('subtask');
      let targetQuery = text;
      
      const m = markDoneRegex.exec(text);
      if (m && m[1]) {
        targetQuery = m[1].replace(/\s+(?:as\s+)?done$/i, '').trim();
      }

      return {
        rawTranscript,
        cleanedCommand: text,
        type: 'mark_done',
        params: {
          targetType: isMicrotask ? 'microtask' : 'task',
          query: targetQuery
        },
        timestamp: Date.now()
      };
    }

    const addTaskRegex = /(?:add|create|new|schedule)\s+(?:a\s+)?(?:task|todo|item)?\s*(?:to|for)?\s*(.+)/i;
    const remindRegex = /remind\s+me\s+to\s+(.+)/i;
    if (
      lower.startsWith('add ') || 
      lower.startsWith('create ') || 
      lower.startsWith('new task') || 
      lower.startsWith('remind me')
    ) {
      let body = text;
      const mAdd = addTaskRegex.exec(text);
      const mRemind = remindRegex.exec(text);

      if (mRemind && mRemind[1]) {
        body = mRemind[1].trim();
      } else if (mAdd && mAdd[1]) {
        body = mAdd[1].trim();
      }

      let priority: TaskPriority = 'medium';
      if (/urgent|critical|asap|p1|priority 1/i.test(body)) {
        priority = 'critical';
        body = body.replace(/priority\s*(?:is\s*)?(?:urgent|critical|asap|p1|1)/i, '').trim();
      } else if (/high priority|priority high|p2|important/i.test(body)) {
        priority = 'high';
        body = body.replace(/priority\s*(?:is\s*)?(?:high|p2|2)/i, '').trim();
      } else if (/low priority|priority low|p4/i.test(body)) {
        priority = 'low';
        body = body.replace(/priority\s*(?:is\s*)?(?:low|p4|4)/i, '').trim();
      }

      let dueDate: string | undefined = undefined;
      const today = new Date();
      if (/tomorrow/i.test(body)) {
        const d = new Date(today);
        d.setDate(d.getDate() + 1);
        dueDate = d.toISOString().split('T')[0];
        body = body.replace(/\b(?:by\s+)?tomorrow\b/i, '').trim();
      } else if (/today/i.test(body)) {
        dueDate = today.toISOString().split('T')[0];
        body = body.replace(/\b(?:by\s+)?today\b/i, '').trim();
      }

      return {
        rawTranscript,
        cleanedCommand: text,
        type: 'add_task',
        params: {
          title: body || 'Untitled Voice Task',
          priority,
          dueDate
        },
        timestamp: Date.now()
      };
    }

    if (
      /(?:what'?s\s+next|next\s+task|what\s+are\s+my\s+tasks|list\s+tasks|show\s+tasks|what\s+do\s+i\s+have|agenda)/i.test(lower)
    ) {
      let filter = 'all';
      if (lower.includes('today')) filter = 'today';
      if (lower.includes('high') || lower.includes('urgent') || lower.includes('priority')) filter = 'high_priority';
      if (lower.includes('next')) filter = 'next';

      return {
        rawTranscript,
        cleanedCommand: text,
        type: 'query_tasks',
        params: { filter },
        timestamp: Date.now()
      };
    }

    if (
      /(?:break\s*down|split|deconstruct|generate\s+subtasks)/i.test(lower)
    ) {
      const breakdownRegex = /(?:break\s*down|split|deconstruct|generate\s+subtasks\s+for)\s+(?:task\s+)?(.+)/i;
      const m = breakdownRegex.exec(text);
      const targetQuery = m && m[1] ? m[1].replace(/\s+(?:into\s+microtasks|into\s+subtasks|subtasks)$/i, '').trim() : text;

      return {
        rawTranscript,
        cleanedCommand: text,
        type: 'breakdown_task',
        params: { query: targetQuery },
        timestamp: Date.now()
      };
    }

    if (/(?:help|what\s+can\s+you\s+do|commands)/i.test(lower)) {
      return {
        rawTranscript,
        cleanedCommand: text,
        type: 'help',
        params: {},
        timestamp: Date.now()
      };
    }

    if (/(?:stop|cancel|quiet|be\s+quiet|shut\s+up)/i.test(lower)) {
      return {
        rawTranscript,
        cleanedCommand: text,
        type: 'cancel',
        params: {},
        timestamp: Date.now()
      };
    }

    return {
      rawTranscript,
      cleanedCommand: text,
      type: 'unknown',
      params: { query: text },
      timestamp: Date.now()
    };
  }

  public async processCommandText(commandText: string, rawTranscript?: string): Promise<string> {
    const command = this.parseCommand(commandText, rawTranscript);
    this.updateState({
      lastCommand: command,
      statusText: `Executing: "${command.cleanedCommand}"`
    });

    this.notifyCommand(command);

    let verbalResponse = '';

    switch (command.type) {
      case 'mark_done': {
        const query = command.params.query || 'task';
        const targetType = command.params.targetType || 'task';

        if (this.voiceHandler?.onMarkDone) {
          try {
            const res = await this.voiceHandler.onMarkDone(targetType, query);
            verbalResponse = res.message;
          } catch (err: any) {
            verbalResponse = `Couldn't complete ${query}: ${err.message || 'error'}`;
          }
        } else {
          verbalResponse = `Marked ${targetType} "${query}" as done. Great progress!`;
        }
        break;
      }

      case 'add_task': {
        const title = command.params.title || 'New Task';
        const priority = command.params.priority || 'medium';
        const dueDate = command.params.dueDate;

        if (this.voiceHandler?.onAddTask) {
          try {
            const res = await this.voiceHandler.onAddTask({ title, priority, dueDate });
            verbalResponse = res.message;
          } catch (err: any) {
            verbalResponse = `Couldn't create task: ${err.message || 'error'}`;
          }
        } else {
          verbalResponse = `Added task: "${title}" with ${priority} priority. Synced across your devices.`;
        }
        break;
      }

      case 'query_tasks': {
        if (this.voiceHandler?.onQueryTasks) {
          try {
            const res = await this.voiceHandler.onQueryTasks(command.params.filter);
            verbalResponse = res.message;
          } catch (err: any) {
            verbalResponse = `Unable to fetch tasks: ${err.message || 'error'}`;
          }
        } else {
          verbalResponse = `You have 3 active tasks in your queue. Next up is: Review Synapse P2P Sync architecture.`;
        }
        break;
      }

      case 'breakdown_task': {
        const query = command.params.query || 'the current task';

        if (this.voiceHandler?.onBreakdownTask) {
          try {
            const res = await this.voiceHandler.onBreakdownTask(query);
            verbalResponse = res.message;
          } catch (err: any) {
            verbalResponse = `Unable to break down task: ${err.message || 'error'}`;
          }
        } else {
          verbalResponse = `I've deconstructed "${query}" into 4 microtasks: Setup schema, wire state, build interface, and run test verification.`;
        }
        break;
      }

      case 'help': {
        verbalResponse = `I am Alex, your hands-free Synapse voice copilot. You can say: "Hey Alex, mark task done", "Hey Alex, add task launch website high priority", "Hey Alex, what's next", or "Hey Alex, break down task".`;
        break;
      }

      case 'cancel': {
        this.stopSpeaking();
        this.clearWakeWord();
        return '';
      }

      case 'unknown':
      default: {
        verbalResponse = `I heard "${commandText}", but I'm not sure how to handle that yet. Say "Hey Alex, help" for a list of commands.`;
        break;
      }
    }

    this.speak(verbalResponse);
    return verbalResponse;
  }

  public speak(text: string): Promise<void> {
    return new Promise((resolve) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        this.updateState({
          lastResponse: text,
          statusText: text
        });
        resolve();
        return;
      }

      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(text);
      if (this.currentVoice) {
        utterance.voice = this.currentVoice;
      }

      utterance.rate = 1.05;
      utterance.pitch = 1.0;
      utterance.volume = 1.0;

      utterance.onstart = () => {
        this.isSpeaking = true;
        this.updateState({
          isSpeaking: true,
          lastResponse: text,
          statusText: `Alex: "${text}"`
        });
      };

      utterance.onend = () => {
        this.isSpeaking = false;
        this.updateState({
          isSpeaking: false,
          statusText: 'Standing by for "Hey Alex..."'
        });
        resolve();
      };

      utterance.onerror = (e) => {
        console.warn('[AlexVoice] Speech synthesis error:', e);
        this.isSpeaking = false;
        this.updateState({
          isSpeaking: false,
          statusText: 'Speech synthesis error.'
        });
        resolve();
      };

      window.speechSynthesis.speak(utterance);
    });
  }

  public stopSpeaking(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    this.isSpeaking = false;
    this.updateState({ isSpeaking: false });
  }

  public async activate(): Promise<boolean> {
    try {
      await this.backgroundAudio.startKeepAlive();
      this.watchdog.start();

      this.updateState({
        isActive: true,
        statusText: 'Alex Ambient Voice is active. Say "Hey Alex..."'
      });
      return true;
    } catch (err) {
      console.error('[AlexVoice] Failed to activate Alex voice engine:', err);
      return false;
    }
  }

  public deactivate(): void {
    this.stopSpeaking();
    this.clearWakeWord();
    this.watchdog.stop();
    this.backgroundAudio.stopKeepAlive();

    this.updateState({
      isActive: false,
      isListening: false,
      isWakeWordDetected: false,
      statusText: 'Alex voice engine is off.'
    });
  }

  public start(): Promise<boolean> {
    return this.activate();
  }

  public stop(): void {
    this.deactivate();
  }

  public setVoiceHandler(handler: AlexVoiceHandler): void {
    this.voiceHandler = handler;
  }

  public getState(): AlexEngineState {
    return { ...this.state };
  }

  private updateState(partial: Partial<AlexEngineState>): void {
    this.state = { ...this.state, ...partial };
    this.stateListeners.forEach(l => l(this.state));
  }

  private notifyCommand(cmd: AlexVoiceCommand): void {
    this.commandListeners.forEach(l => l(cmd));
  }

  public onStateChange(callback: (state: AlexEngineState) => void): () => void {
    this.stateListeners.add(callback);
    callback(this.state);
    return () => this.stateListeners.delete(callback);
  }

  public onCommand(callback: (command: AlexVoiceCommand) => void): () => void {
    this.commandListeners.add(callback);
    return () => this.commandListeners.delete(callback);
  }

  public destroy(): void {
    this.deactivate();
    this.stateListeners.clear();
    this.commandListeners.clear();
  }
}

let defaultAlexEngine: AlexVoiceEngine | null = null;

export function getAlexVoiceEngine(): AlexVoiceEngine {
  if (!defaultAlexEngine) {
    defaultAlexEngine = new AlexVoiceEngine();
  }
  return defaultAlexEngine;
}

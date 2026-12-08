import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  Mic, 
  MicOff, 
  Volume2, 
  Radio, 
  Sparkles, 
  ChevronUp, 
  ChevronDown, 
  Activity, 
  Zap,
  Play
} from 'lucide-react';
import { getAlexVoiceEngine, AlexEngineState, AlexVoiceCommand } from '../../services/voiceAlex';

interface AlexVoiceIndicatorProps {
  className?: string;
  defaultExpanded?: boolean;
  onCommandExecuted?: (command: AlexVoiceCommand) => void;
}

export const AlexVoiceIndicator: React.FC<AlexVoiceIndicatorProps> = ({
  className = '',
  defaultExpanded = false,
  onCommandExecuted
}) => {
  const [engineState, setEngineState] = useState<AlexEngineState>(() => getAlexVoiceEngine().getState());
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const [testInput, setTestInput] = useState('');
  const waveCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const engine = useMemo(() => getAlexVoiceEngine(), []);

  useEffect(() => {
    const unsubState = engine.onStateChange((newState) => {
      setEngineState({ ...newState });
    });

    const unsubCmd = engine.onCommand((cmd) => {
      if (onCommandExecuted) {
        onCommandExecuted(cmd);
      }
    });

    return () => {
      unsubState();
      unsubCmd();
    };
  }, [engine, onCommandExecuted]);

  useEffect(() => {
    const canvas = waveCanvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let phase = 0;

    const renderWave = () => {
      const width = canvas.width;
      const height = canvas.height;
      ctx.clearRect(0, 0, width, height);

      const isActive = engineState.isActive;
      const isWake = engineState.isWakeWordDetected;
      const isSpeaking = engineState.isSpeaking;
      const isListening = engineState.isListening;

      let waveSpeed = 0.04;
      let waveAmplitude = 4;
      let barColor = 'rgba(56, 189, 248, 0.4)';

      if (isWake) {
        waveSpeed = 0.12;
        waveAmplitude = 16;
        barColor = 'rgba(234, 179, 8, 0.85)';
      } else if (isSpeaking) {
        waveSpeed = 0.09;
        waveAmplitude = 14;
        barColor = 'rgba(168, 85, 247, 0.85)';
      } else if (isListening) {
        waveSpeed = 0.05;
        waveAmplitude = 8;
        barColor = 'rgba(56, 189, 248, 0.75)';
      } else if (!isActive) {
        waveSpeed = 0.01;
        waveAmplitude = 1.5;
        barColor = 'rgba(100, 116, 139, 0.3)';
      }

      phase += waveSpeed;

      const barCount = 28;
      const barSpacing = width / barCount;

      for (let i = 0; i < barCount; i++) {
        const x = i * barSpacing + barSpacing / 2;
        const normalizedX = (i / barCount) * Math.PI * 2;
        const wave1 = Math.sin(normalizedX * 1.5 + phase);
        const wave2 = Math.cos(normalizedX * 2.5 - phase * 0.7);
        const heightMultiplier = (wave1 + wave2) / 2;
        const currentBarHeight = Math.max(3, Math.abs(heightMultiplier * waveAmplitude));
        const yTop = (height / 2) - (currentBarHeight / 2);

        ctx.fillStyle = barColor;
        ctx.beginPath();
        ctx.roundRect(x - 2, yTop, 3.5, currentBarHeight, 2);
        ctx.fill();
      }

      animationFrameId = requestAnimationFrame(renderWave);
    };

    renderWave();

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [engineState.isActive, engineState.isWakeWordDetected, engineState.isSpeaking, engineState.isListening]);

  const toggleEngine = async () => {
    if (engineState.isActive) {
      engine.deactivate();
    } else {
      await engine.activate();
    }
  };

  const handleRunSample = (sample: string) => {
    engine.processCommandText(sample, `Hey Alex, ${sample}`);
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!testInput.trim()) return;
    engine.processCommandText(testInput, `Hey Alex, ${testInput}`);
    setTestInput('');
  };

  const statusMeta = useMemo(() => {
    if (!engineState.isActive) {
      return {
        label: 'Ambient Off',
        color: 'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400 border-slate-200 dark:border-zinc-700',
      };
    }
    if (engineState.isSpeaking) {
      return {
        label: 'Alex Speaking',
        color: 'bg-purple-50 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300 border-purple-300 dark:border-purple-500/40',
      };
    }
    if (engineState.isWakeWordDetected) {
      return {
        label: 'Wake Word Triggered',
        color: 'bg-amber-50 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-500/40',
      };
    }
    if (engineState.isListening) {
      return {
        label: 'Listening for "Hey Alex"',
        color: 'bg-cyan-50 dark:bg-cyan-950/80 text-cyan-700 dark:text-cyan-300 border-cyan-300 dark:border-cyan-500/40',
      };
    }
    return {
      label: 'Standby',
      color: 'bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 border-slate-200 dark:border-zinc-700',
    };
  }, [engineState]);

  return (
    <div className={`relative z-40 transition-all duration-300 font-sans ${className}`}>
      <div className={`
        relative rounded-2xl border backdrop-blur-xl transition-all duration-300 shadow-2xl overflow-hidden
        ${engineState.isActive 
          ? 'bg-white/95 dark:bg-zinc-950/90 border-cyan-500/40' 
          : 'bg-white/95 dark:bg-zinc-900/90 border-slate-200 dark:border-zinc-800'}
      `}>
        <div className={`h-[2px] w-full transition-all duration-500 ${
          engineState.isWakeWordDetected
            ? 'bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-600 animate-pulse'
            : engineState.isSpeaking
            ? 'bg-gradient-to-r from-purple-500 via-pink-400 to-indigo-500 animate-pulse'
            : engineState.isActive
            ? 'bg-gradient-to-r from-cyan-500 via-teal-400 to-sky-500'
            : 'bg-slate-200 dark:bg-zinc-800'
        }`} />

        <div className="p-3">
          <div className="flex items-center justify-between gap-3">
            <button
              onClick={toggleEngine}
              title={engineState.isActive ? 'Deactivate Alex Voice' : 'Activate Hands-Free Alex'}
              className="relative group flex items-center justify-center p-1 focus:outline-none"
            >
              <div className={`absolute -inset-1 rounded-full opacity-40 blur-sm transition-all duration-500 ${
                engineState.isWakeWordDetected 
                  ? 'bg-amber-500 scale-125 animate-ping'
                  : engineState.isSpeaking
                  ? 'bg-purple-600 scale-110'
                  : engineState.isActive
                  ? 'bg-cyan-500/80 group-hover:scale-110'
                  : 'bg-slate-300 dark:bg-zinc-700'
              }`} />

              <div className={`relative flex items-center justify-center w-10 h-10 rounded-full border transition-all duration-300 shadow-inner ${
                engineState.isWakeWordDetected
                  ? 'bg-amber-50 dark:bg-amber-950 border-amber-400 text-amber-600 dark:text-amber-300'
                  : engineState.isSpeaking
                  ? 'bg-purple-50 dark:bg-purple-950 border-purple-400 text-purple-600 dark:text-purple-300'
                  : engineState.isActive
                  ? 'bg-cyan-50 dark:bg-cyan-950/90 border-cyan-400/80 text-cyan-600 dark:text-cyan-300'
                  : 'bg-slate-100 dark:bg-zinc-800 border-slate-200 dark:border-zinc-700 text-slate-500 dark:text-zinc-400 group-hover:text-slate-800 dark:group-hover:text-zinc-200'
              }`}>
                {engineState.isActive ? (
                  engineState.isSpeaking ? (
                    <Volume2 className="w-5 h-5 animate-pulse" />
                  ) : (
                    <Mic className="w-5 h-5" />
                  )
                ) : (
                  <MicOff className="w-5 h-5" />
                )}
              </div>
            </button>

            <div className="flex-1 min-w-0 flex flex-col justify-center">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xs font-semibold tracking-wider uppercase text-slate-800 dark:text-zinc-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                  Alex Voice
                </span>
                <span className={`text-[10px] px-2 py-0.5 rounded-full border font-medium transition-all ${statusMeta.color}`}>
                  {statusMeta.label}
                </span>
                {engineState.isActive && (
                  <span className="text-[10px] text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/40 px-1.5 py-0.2 rounded flex items-center gap-1">
                    <Radio className="w-2.5 h-2.5 animate-pulse" /> Live
                  </span>
                )}
              </div>

              <div className="h-6 w-full max-w-[240px] flex items-center">
                <canvas ref={waveCanvasRef} width={240} height={24} className="w-full h-full block" />
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={() => setIsExpanded(!isExpanded)}
                className="p-1.5 rounded-lg text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 hover:bg-slate-100 dark:hover:bg-zinc-800/80 transition-colors focus:outline-none"
                title={isExpanded ? 'Collapse voice control' : 'Expand voice control'}
              >
                {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {(engineState.lastTranscript || engineState.lastResponse) && (
            <div className="mt-2.5 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-zinc-900/90 border border-slate-200 dark:border-zinc-800/80 text-xs flex items-center justify-between gap-2 overflow-hidden">
              <div className="flex items-center gap-2 truncate">
                <Activity className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400 shrink-0" />
                <span className="text-slate-600 dark:text-zinc-400 truncate">
                  {engineState.lastTranscript ? (
                    <span className="text-slate-900 dark:text-zinc-200 font-mono">"{engineState.lastTranscript}"</span>
                  ) : (
                    <span>{engineState.statusText}</span>
                  )}
                </span>
              </div>
              {engineState.isSpeaking && (
                <button
                  onClick={() => engine.stopSpeaking()}
                  className="text-[10px] text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200 px-1.5 py-0.5 rounded bg-slate-200 dark:bg-zinc-800 shrink-0"
                >
                  Mute
                </button>
              )}
            </div>
          )}

          {isExpanded && (
            <div className="mt-3 pt-3 border-t border-slate-200 dark:border-zinc-800/80 text-xs space-y-3 animate-in fade-in slide-in-from-top-1 duration-200">
              <div className="text-[11px] text-slate-600 dark:text-zinc-400 flex items-center justify-between bg-slate-50 dark:bg-zinc-950/60 p-2 rounded-lg border border-slate-200 dark:border-zinc-800">
                <span className="text-slate-700 dark:text-zinc-300">{engineState.statusText}</span>
                <span className="text-[10px] font-mono text-slate-500">
                  Restarts: {engineState.watchdogState}
                </span>
              </div>

              <div>
                <div className="text-[10px] font-semibold tracking-wider text-slate-500 dark:text-zinc-400 uppercase mb-1.5 flex items-center gap-1">
                  <Zap className="w-3 h-3 text-amber-500 dark:text-amber-400" />
                  Quick Voice Commands (Click or Speak)
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    "what's next",
                    'add task Deploy Synapse high priority',
                    'mark task review done',
                    'break down task launch marketing campaign'
                  ].map((phrase, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleRunSample(phrase)}
                      className="text-left px-2.5 py-1.5 rounded bg-slate-50 dark:bg-zinc-800/60 hover:bg-slate-100 dark:hover:bg-zinc-800 border border-slate-200 dark:border-zinc-700/50 hover:border-cyan-500/50 text-slate-700 dark:text-zinc-300 text-[11px] truncate flex items-center gap-1.5 transition-colors"
                      title={phrase}
                    >
                      <Play className="w-2.5 h-2.5 text-cyan-600 dark:text-cyan-400 shrink-0" />
                      <span className="truncate">{phrase}</span>
                    </button>
                  ))}
                </div>
              </div>

              <form onSubmit={handleCustomSubmit} className="flex gap-1.5">
                <input
                  type="text"
                  value={testInput}
                  onChange={(e) => setTestInput(e.target.value)}
                  placeholder="Simulate speech (e.g. 'add task test P1')..."
                  className="flex-1 bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 dark:text-zinc-200 placeholder-slate-400 dark:placeholder-zinc-600 focus:outline-none focus:border-cyan-500"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white font-semibold rounded-lg text-xs transition-colors"
                >
                  Simulate
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
export default AlexVoiceIndicator;

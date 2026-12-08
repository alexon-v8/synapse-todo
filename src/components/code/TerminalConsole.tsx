import React, { useState, useEffect, useRef } from 'react';
import {
  Terminal,
  CheckCircle2,
  XCircle,
  Clock,
  Copy,
  Check,
  Trash2,
  AlertTriangle,
  Code2,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import type { CodeExecutionResult } from '../../services/codeRunner';

interface TerminalConsoleProps {
  result: CodeExecutionResult | null;
  isRunning?: boolean;
  onClear?: () => void;
  className?: string;
  defaultTab?: 'logs' | 'tests';
}

export const TerminalConsole: React.FC<TerminalConsoleProps> = ({
  result,
  isRunning = false,
  onClear,
  className = '',
  defaultTab = 'logs',
}) => {
  const [activeTab, setActiveTab] = useState<'logs' | 'tests'>(defaultTab);
  const [copied, setCopied] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const logsEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (result && result.testResults.length > 0) {
      if (result.stderr.length > 0 && result.testResults.every((t) => !t.passed)) {
        setActiveTab('logs');
      }
    }
  }, [result]);

  useEffect(() => {
    if (logsEndRef.current) {
      logsEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [result?.stdout, result?.stderr, isRunning]);

  const handleCopyLogs = () => {
    if (!result) return;
    const lines = [
      '=== SYNAPSE TERMINAL LOGS ===',
      `Timestamp: ${new Date(result.timestamp || Date.now()).toISOString()}`,
      `Execution Time: ${result.executionTime}ms`,
      `Progress: ${result.progressPercent}% (${result.passedTests}/${result.totalTests} tests passed)`,
      '',
      '--- STDOUT ---',
      ...result.stdout,
      '',
      '--- STDERR ---',
      ...result.stderr,
    ].join('\n');

    navigator.clipboard.writeText(lines);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const statusBadge = () => {
    if (isRunning) {
      return (
        <span className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-mono font-medium bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 animate-pulse">
          <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-ping" />
          EXECUTING
        </span>
      );
    }
    if (!result) {
      return (
        <span className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-mono font-medium bg-slate-800/80 text-slate-400 border border-slate-700">
          IDLE
        </span>
      );
    }
    if (result.status === 'timeout') {
      return (
        <span className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-mono font-medium bg-amber-500/10 text-amber-400 border border-amber-500/30">
          <AlertTriangle className="w-3.5 h-3.5" />
          TIMEOUT
        </span>
      );
    }
    if (result.success) {
      return (
        <span className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-mono font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 shadow-glow-emerald/20">
          <CheckCircle2 className="w-3.5 h-3.5" />
          PASSED ({result.progressPercent}%)
        </span>
      );
    }
    return (
      <span className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-mono font-medium bg-rose-500/10 text-rose-400 border border-rose-500/30 shadow-glow-rose/20">
        <XCircle className="w-3.5 h-3.5" />
        FAILED ({result.passedTests}/{result.totalTests})
      </span>
    );
  };

  return (
    <div
      className={`flex flex-col bg-slate-50 dark:bg-[#090b10] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-xl ${
        isExpanded ? 'fixed inset-4 z-50' : 'h-80'
      } ${className}`}
    >
      <div className="flex items-center justify-between px-3 py-2 bg-slate-100 dark:bg-[#10141d] border-b border-slate-200 dark:border-slate-800 select-none">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 mr-2">
            <div className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
            <div className="w-2.5 h-2.5 rounded-full bg-amber-500/80" />
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
          </div>

          <Terminal className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
          <span className="text-xs font-mono font-semibold tracking-wider text-slate-800 dark:text-slate-200">
            SANDBOX CONSOLE
          </span>

          {result?.executionTime !== undefined && (
            <span className="flex items-center gap-1 text-[11px] font-mono text-slate-600 dark:text-slate-400 bg-white dark:bg-slate-800 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700">
              <Clock className="w-3 h-3 text-cyan-600 dark:text-cyan-400" />
              {result.executionTime}ms
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {statusBadge()}

          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-1 rounded text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors"
            title={isExpanded ? 'Restore size' : 'Expand full terminal'}
          >
            {isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between px-3 py-1.5 bg-slate-50 dark:bg-[#0d1017] border-b border-slate-200 dark:border-slate-800 text-xs font-mono">
        <div className="flex items-center gap-1">
          <button
            onClick={() => setActiveTab('logs')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-md transition-colors ${
              activeTab === 'logs'
                ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-500/30 font-medium'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/50'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            Console Stream
            {result && result.stdout.length + result.stderr.length > 0 && (
              <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                {result.stdout.length + result.stderr.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('tests')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-md transition-colors ${
              activeTab === 'tests'
                ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-500/30 font-medium'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/50'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Test Assertions
            {result && result.totalTests > 0 && (
              <span
                className={`ml-1 px-1.5 py-0.2 rounded-full text-[10px] ${
                  result.success
                    ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                    : 'bg-rose-500/20 text-rose-700 dark:text-rose-300'
                }`}
              >
                {result.passedTests}/{result.totalTests}
              </span>
            )}
          </button>
        </div>

        <div className="flex items-center gap-2">
          {result && (
            <button
              onClick={handleCopyLogs}
              className="flex items-center gap-1 px-2 py-1 rounded text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800/60 transition-colors"
              title="Copy output to clipboard"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                  <span className="text-emerald-600 dark:text-emerald-400 text-[11px]">Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span className="text-[11px]">Copy</span>
                </>
              )}
            </button>
          )}

          {onClear && (
            <button
              onClick={onClear}
              className="flex items-center gap-1 px-2 py-1 rounded text-slate-500 dark:text-slate-400 hover:text-rose-500 hover:bg-slate-200/60 dark:hover:bg-slate-800/60 transition-colors"
              title="Clear terminal stream"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="text-[11px]">Clear</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 font-mono text-xs leading-relaxed select-text bg-white dark:bg-[#090b10]">
        {isRunning && (
          <div className="flex items-center gap-2 text-cyan-600 dark:text-cyan-400 mb-2 p-2 rounded bg-cyan-50 dark:bg-cyan-950/30 border border-cyan-200 dark:border-cyan-800/40">
            <span className="w-2 h-2 rounded-full bg-cyan-500 animate-ping" />
            <span>Spawning sandboxed Web Worker runtime...</span>
          </div>
        )}

        {activeTab === 'logs' ? (
          <div>
            {!result && !isRunning && (
              <div className="flex flex-col items-center justify-center h-48 text-slate-500 space-y-2">
                <Terminal className="w-8 h-8 opacity-40 text-cyan-500" />
                <p>Sandboxed terminal ready. Click "Run Code" or press Ctrl+Enter.</p>
              </div>
            )}

            {result && result.stdout.length === 0 && result.stderr.length === 0 && (
              <div className="text-slate-500 italic py-2">
                // Execution finished with 0 output logs.
              </div>
            )}

            {result?.stdout.map((line, idx) => (
              <div key={`out-${idx}`} className="flex items-start gap-2 py-0.5 text-slate-800 dark:text-slate-200">
                <span className="text-slate-400 dark:text-slate-600 select-none w-7 text-right shrink-0">{idx + 1}</span>
                <span className="text-cyan-600 dark:text-cyan-400 font-bold select-none">[OUT]</span>
                <span className="whitespace-pre-wrap break-all">{line}</span>
              </div>
            ))}

            {result?.stderr.map((line, idx) => (
              <div
                key={`err-${idx}`}
                className="flex items-start gap-2 py-0.5 text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/20 px-1 rounded my-0.5 border-l-2 border-rose-500"
              >
                <span className="text-rose-500/70 select-none w-7 text-right shrink-0">!</span>
                <span className="text-rose-600 dark:text-rose-400 font-bold select-none">[ERR]</span>
                <span className="whitespace-pre-wrap break-all">{line}</span>
              </div>
            ))}

            <div ref={logsEndRef} />
          </div>
        ) : (
          <div className="space-y-3">
            {result && (
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#10141d] border border-slate-200 dark:border-slate-800 flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-slate-700 dark:text-slate-300">Task Completion Progress</span>
                  <span
                    className={
                      result.progressPercent === 100
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : result.progressPercent > 0
                        ? 'text-cyan-600 dark:text-cyan-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }
                  >
                    {result.progressPercent}% ({result.passedTests}/{result.totalTests} Passed)
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-[#090b10] overflow-hidden border border-slate-300 dark:border-slate-800">
                  <div
                    className={`h-full transition-all duration-500 ${
                      result.progressPercent === 100
                        ? 'bg-gradient-to-r from-emerald-500 to-cyan-400'
                        : 'bg-gradient-to-r from-cyan-500 to-violet-500'
                    }`}
                    style={{ width: `${result.progressPercent}%` }}
                  />
                </div>
              </div>
            )}

            {!result?.testResults || result.testResults.length === 0 ? (
              <div className="text-slate-500 italic text-center py-6">
                No test assertions configured for this task.
              </div>
            ) : (
              <div className="space-y-2">
                {result.testResults.map((tc, idx) => (
                  <div
                    key={tc.id || idx}
                    className={`p-2.5 rounded-lg border transition-all ${
                      tc.passed
                        ? 'bg-emerald-50 dark:bg-emerald-950/15 border-emerald-200 dark:border-emerald-800/40 text-slate-800 dark:text-slate-200'
                        : 'bg-rose-50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-800/40 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {tc.passed ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                        ) : (
                          <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
                        )}
                        <span className="font-semibold text-xs text-slate-900 dark:text-slate-100">{tc.name}</span>
                      </div>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                        {tc.durationMs}ms
                      </span>
                    </div>

                    {!tc.passed && tc.error && (
                      <div className="mt-2 p-2 rounded bg-rose-100/70 dark:bg-black/50 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 text-[11px] font-mono whitespace-pre-wrap">
                        {tc.error}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

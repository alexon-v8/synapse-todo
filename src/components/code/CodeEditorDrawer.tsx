import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Play,
  Save,
  Code2,
  FileCode,
  Plus,
  Trash2,
  BookOpen,
  Check,
  ChevronDown,
  Layers,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { TerminalConsole } from './TerminalConsole';
import {
  executeCodeInWorker,
  CODE_TEMPLATES,
  type TestCase,
  type CodeExecutionResult,
} from '../../services/codeRunner';
import { upsertTask } from '../../services/crdt';
import type { Task, CodeTaskPayload } from '../../types/synapse';

interface CodeEditorDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  task: Task | null;
  onSave?: (updatedTask: Task) => void;
  onProgressUpdate?: (taskId: string, progressPercent: number) => void;
}

export const CodeEditorDrawer: React.FC<CodeEditorDrawerProps> = ({
  isOpen,
  onClose,
  task,
  onSave,
  onProgressUpdate,
}) => {
  const [code, setCode] = useState('');
  const [language, setLanguage] = useState<'typescript' | 'javascript' | 'python' | 'bash'>('typescript');
  const [filename, setFilename] = useState('solution.ts');
  const [testCases, setTestCases] = useState<TestCase[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [executionResult, setExecutionResult] = useState<CodeExecutionResult | null>(null);
  const [activeSubTab, setActiveSubTab] = useState<'editor' | 'tests'>('editor');
  const [isSavedRecently, setIsSavedRecently] = useState(false);

  const [newTestName, setNewTestName] = useState('');
  const [newTestCode, setNewTestCode] = useState('');
  const [showAddTest, setShowAddTest] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (task) {
      const payload: CodeTaskPayload | undefined = task.codePayload;
      if (payload && payload.code) {
        setCode(payload.code);
        setLanguage((payload.language as any) || 'typescript');
        setFilename(payload.filename || 'solution.ts');
      } else {
        const defaultTmpl = CODE_TEMPLATES['two-sum'];
        setCode(defaultTmpl.starterCode);
        setLanguage(defaultTmpl.language);
        setFilename('solution.ts');
        setTestCases(defaultTmpl.testCases);
      }

      const matchedTmpl = Object.values(CODE_TEMPLATES).find(
        (t) => t.title.toLowerCase() === task.title.toLowerCase() || t.id === task.id
      );
      if (matchedTmpl) {
        setTestCases(matchedTmpl.testCases);
      } else if (!testCases || testCases.length === 0) {
        setTestCases(CODE_TEMPLATES['two-sum'].testCases);
      }

      setExecutionResult(null);
    }
  }, [task?.id, isOpen]);

  if (!isOpen || !task) return null;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      handleRunCode();
      return;
    }

    if (e.key === 'Tab') {
      e.preventDefault();
      const textarea = textareaRef.current;
      if (!textarea) return;

      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;

      const newCode = code.substring(0, start) + '  ' + code.substring(end);
      setCode(newCode);

      setTimeout(() => {
        textarea.selectionStart = textarea.selectionEnd = start + 2;
      }, 0);
    }
  };

  const handleRunCode = async () => {
    if (isRunning) return;
    setIsRunning(true);

    try {
      const result = await executeCodeInWorker(code, testCases, language);
      setExecutionResult(result);

      if (onProgressUpdate) {
        onProgressUpdate(task.id, result.progressPercent);
      }

      if (result.progressPercent === 100) {
        confetti({
          particleCount: 80,
          spread: 60,
          origin: { y: 0.6 },
          colors: ['#00f2fe', '#05ffa1', '#a855f7'],
        });
      }

      const updatedTask: Task = {
        ...task,
        status: result.progressPercent === 100 ? 'done' : 'in_progress',
        completedAt: result.progressPercent === 100 ? Date.now() : undefined,
        codePayload: {
          language,
          filename,
          code,
          testStatus: result.progressPercent === 100 ? 'passing' : 'failing',
          lastExecutedAt: Date.now(),
          runOutput: result.stdout.slice(-10).join('\n'),
        },
        updatedAt: Date.now(),
      };

      upsertTask(updatedTask);
      if (onSave) onSave(updatedTask);
    } finally {
      setIsRunning(false);
    }
  };

  const handleSave = () => {
    const updatedTask: Task = {
      ...task,
      codePayload: {
        ...(task.codePayload || {}),
        language,
        filename,
        code,
        updatedAt: Date.now(),
      } as any,
      updatedAt: Date.now(),
    };

    upsertTask(updatedTask);
    if (onSave) onSave(updatedTask);

    setIsSavedRecently(true);
    setTimeout(() => setIsSavedRecently(false), 2000);
  };

  const handleLoadTemplate = (templateKey: string) => {
    const tmpl = CODE_TEMPLATES[templateKey];
    if (tmpl) {
      setCode(tmpl.starterCode);
      setLanguage(tmpl.language);
      setTestCases(tmpl.testCases);
      setExecutionResult(null);
      setFilename(
        tmpl.language === 'typescript'
          ? 'solution.ts'
          : tmpl.language === 'python'
          ? 'solution.py'
          : tmpl.language === 'bash'
          ? 'script.sh'
          : 'solution.js'
      );
    }
  };

  const handleAddTestCase = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTestName.trim() || !newTestCode.trim()) return;

    const newCase: TestCase = {
      id: `tc-${Date.now()}`,
      name: newTestName.trim(),
      testCode: newTestCode.trim(),
      isCustom: true,
    };

    setTestCases([...testCases, newCase]);
    setNewTestName('');
    setNewTestCode('');
    setShowAddTest(false);
  };

  const handleDeleteTestCase = (id: string) => {
    setTestCases(testCases.filter((tc) => tc.id !== id));
  };

  const lineCount = code.split('\n').length;
  const lineNumbers = Array.from({ length: Math.max(lineCount, 12) }, (_, i) => i + 1);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-sm animate-fadeIn">
      <div className="w-full max-w-4xl h-full bg-white dark:bg-[#090b10] border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden animate-slideLeft">
        <div className="flex items-center justify-between px-5 py-3.5 bg-slate-50 dark:bg-[#10141d] border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30">
              <FileCode className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 font-sans tracking-wide">
                  {task.title}
                </h2>
                <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-cyan-700 dark:text-cyan-400 border border-slate-300 dark:border-slate-700">
                  CODE
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                {task.priority.toUpperCase()} PRIORITY // ESTIMATE: {task.estimateMinutes || 30} MIN
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative group">
              <button className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-mono rounded bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-colors">
                <BookOpen className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                <span>Templates</span>
                <ChevronDown className="w-3 h-3 text-slate-400" />
              </button>
              <div className="absolute right-0 mt-1 w-56 py-1 bg-white dark:bg-[#10141d] border border-slate-200 dark:border-slate-700 rounded-lg shadow-xl hidden group-hover:block z-50">
                <div className="px-3 py-1 text-[10px] uppercase font-mono text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  Select Code Problem
                </div>
                {Object.entries(CODE_TEMPLATES).map(([key, tmpl]) => (
                  <button
                    key={key}
                    onClick={() => handleLoadTemplate(key)}
                    className="w-full text-left px-3 py-1.5 text-xs font-mono text-slate-700 dark:text-slate-300 hover:bg-cyan-500/15 hover:text-cyan-700 dark:hover:text-cyan-300 flex items-center justify-between"
                  >
                    <span>{tmpl.title}</span>
                    <span className="text-[10px] text-slate-400">{tmpl.language}</span>
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={handleSave}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono font-medium bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors"
            >
              {isSavedRecently ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                  <span className="text-emerald-600 dark:text-emerald-400">Saved</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5 text-slate-400" />
                  <span>Save</span>
                </>
              )}
            </button>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between px-5 py-2.5 bg-slate-50 dark:bg-[#0d1017] border-b border-slate-200 dark:border-slate-800 text-xs font-mono flex-wrap gap-2">
          <div className="flex items-center gap-3 flex-wrap">
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as any)}
              className="bg-white dark:bg-[#10141d] border border-slate-200 dark:border-slate-700 rounded-md px-2.5 py-1 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-cyan-500"
            >
              <option value="typescript">TypeScript</option>
              <option value="javascript">JavaScript</option>
              <option value="python">Python</option>
              <option value="bash">Shell / Bash</option>
            </select>

            <input
              type="text"
              value={filename}
              onChange={(e) => setFilename(e.target.value)}
              className="w-36 bg-white dark:bg-[#10141d] border border-slate-200 dark:border-slate-700 rounded-md px-2.5 py-1 text-slate-800 dark:text-slate-300 focus:outline-none focus:border-cyan-500"
              placeholder="filename.ts"
            />

            <div className="flex items-center bg-slate-200/70 dark:bg-[#10141d] rounded-lg p-0.5 border border-slate-200 dark:border-slate-800">
              <button
                onClick={() => setActiveSubTab('editor')}
                className={`flex items-center gap-1 px-3 py-1 rounded text-xs transition-colors ${
                  activeSubTab === 'editor'
                    ? 'bg-white dark:bg-slate-800 text-cyan-700 dark:text-cyan-400 font-semibold shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <Code2 className="w-3.5 h-3.5" />
                Code Editor
              </button>
              <button
                onClick={() => setActiveSubTab('tests')}
                className={`flex items-center gap-1 px-3 py-1 rounded text-xs transition-colors ${
                  activeSubTab === 'tests'
                    ? 'bg-white dark:bg-slate-800 text-cyan-700 dark:text-cyan-400 font-semibold shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                Test Suite ({testCases.length})
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-[11px] text-slate-500 hidden sm:inline">
              Shortcut: <kbd className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">Ctrl+Enter</kbd>
            </span>

            <button
              onClick={handleRunCode}
              disabled={isRunning}
              className={`flex items-center gap-2 px-4 py-1.5 rounded-lg text-xs font-mono font-bold tracking-wider transition-all duration-300 ${
                isRunning
                  ? 'bg-cyan-500/20 text-cyan-600 dark:text-cyan-400 cursor-wait'
                  : 'bg-gradient-to-r from-cyan-500 to-emerald-400 text-black hover:opacity-90'
              }`}
            >
              {isRunning ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin" />
                  EVALUATING...
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-black" />
                  RUN CODE & TESTS
                </>
              )}
            </button>
          </div>
        </div>

        <div className="flex-1 flex flex-col min-h-0 bg-white dark:bg-[#090b10]">
          {activeSubTab === 'editor' ? (
            <div className="flex-1 flex overflow-hidden font-mono text-xs">
              <div className="w-12 py-3 bg-slate-50 dark:bg-[#090b10] border-r border-slate-200 dark:border-slate-800 select-none text-right pr-3 text-slate-400 dark:text-slate-600 shrink-0 overflow-hidden">
                {lineNumbers.map((num) => (
                  <div key={num} className="leading-6">
                    {num}
                  </div>
                ))}
              </div>

              <div className="flex-1 relative overflow-auto bg-white dark:bg-[#090b10]">
                <textarea
                  ref={textareaRef}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  onKeyDown={handleKeyDown}
                  spellCheck={false}
                  placeholder="// Write your algorithm or code here..."
                  className="w-full h-full p-3 font-mono text-xs leading-6 bg-transparent text-slate-800 dark:text-emerald-300/90 resize-none focus:outline-none selection:bg-cyan-500/30"
                  style={{
                    tabSize: 2,
                    fontFamily: '"JetBrains Mono", "Fira Code", monospace',
                  }}
                />
              </div>
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto p-5 font-mono text-xs space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 font-sans">
                    Automated Test Suite Assertions
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Each test asserts expected behavior and contributes to task completion progress: (passed / total) * 100%.
                  </p>
                </div>

                <button
                  onClick={() => setShowAddTest(!showAddTest)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-500/40 hover:bg-cyan-500/25 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Test Case
                </button>
              </div>

              {showAddTest && (
                <form
                  onSubmit={handleAddTestCase}
                  className="p-4 rounded-xl bg-slate-50 dark:bg-[#10141d] border border-slate-200 dark:border-slate-700 space-y-3"
                >
                  <div className="text-xs font-semibold text-cyan-600 dark:text-cyan-400">New Test Assertion</div>
                  <div>
                    <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">Test Name</label>
                    <input
                      type="text"
                      value={newTestName}
                      onChange={(e) => setNewTestName(e.target.value)}
                      placeholder="e.g. Verify handles negative inputs"
                      className="w-full px-3 py-1.5 bg-white dark:bg-[#090b10] border border-slate-200 dark:border-slate-700 rounded text-slate-900 dark:text-slate-200 focus:outline-none focus:border-cyan-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                      Assertion Code (use assertEqual, assert, or expect)
                    </label>
                    <textarea
                      value={newTestCode}
                      onChange={(e) => setNewTestCode(e.target.value)}
                      placeholder="assertEqual(myFunc(-5), 0, 'Negative value should reset');"
                      rows={3}
                      className="w-full p-2 bg-white dark:bg-[#090b10] border border-slate-200 dark:border-slate-700 rounded text-slate-900 dark:text-slate-200 focus:outline-none focus:border-cyan-500 resize-none"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAddTest(false)}
                      className="px-3 py-1 rounded text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-3 py-1 rounded bg-cyan-600 text-white font-semibold hover:bg-cyan-500"
                    >
                      Save Test
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-3">
                {testCases.map((tc, idx) => (
                  <div
                    key={tc.id}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-[#10141d] border border-slate-200 dark:border-slate-800 flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-slate-200 dark:bg-slate-800 text-cyan-700 dark:text-cyan-400 flex items-center justify-center text-[10px] font-bold">
                          {idx + 1}
                        </span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">{tc.name}</span>
                      </div>
                      <button
                        onClick={() => handleDeleteTestCase(tc.id)}
                        className="text-slate-400 hover:text-rose-500 transition-colors p-1"
                        title="Delete test case"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="p-2.5 rounded-lg bg-white dark:bg-[#090b10] border border-slate-200 dark:border-slate-800 text-emerald-700 dark:text-emerald-400 text-xs whitespace-pre-wrap">
                      {tc.testCode}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="h-72 border-t border-slate-200 dark:border-slate-800">
          <TerminalConsole
            result={executionResult}
            isRunning={isRunning}
            onClear={() => setExecutionResult(null)}
            className="h-full rounded-none border-none"
          />
        </div>
      </div>
    </div>
  );
};

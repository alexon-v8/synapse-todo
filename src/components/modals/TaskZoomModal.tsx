import React, { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import {
  X,
  CheckCircle2,
  Circle,
  Plus,
  Trash2,
  Calendar,
  Code,
} from 'lucide-react';
import type { Task, Microtask, TaskPriority, TaskStatus } from '../../types/synapse';

interface TaskZoomModalProps {
  task: Task | null;
  microtasks: Record<string, Microtask>;
  isOpen: boolean;
  onClose: () => void;
  onUpdateTask: (task: Task) => void;
  onAddMicrotask: (taskId: string, title: string) => void;
  onToggleMicrotask: (microtaskId: string) => void;
  onDeleteMicrotask: (microtaskId: string) => void;
  onOpenCodeEditor?: (task: Task) => void;
}

export const TaskZoomModal: React.FC<TaskZoomModalProps> = ({
  task,
  microtasks,
  isOpen,
  onClose,
  onUpdateTask,
  onAddMicrotask,
  onToggleMicrotask,
  onDeleteMicrotask,
  onOpenCodeEditor,
}) => {
  const [newMicrotaskTitle, setNewMicrotaskTitle] = useState('');
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [hasTriggeredConfetti, setHasTriggeredConfetti] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (task) {
      setTaskTitle(task.title);
      setTaskDesc(task.description || '');
      setHasTriggeredConfetti(false);
    }
  }, [task]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !task) return null;

  const taskMicrotasks: Microtask[] = (task.microtaskIds || [])
    .map((id) => microtasks[id])
    .filter(Boolean)
    .sort((a, b) => a.order - b.order);

  const totalCount = taskMicrotasks.length;
  const completedCount = taskMicrotasks.filter((m) => m.completed).length;
  const progressPercent =
    totalCount > 0
      ? Math.round((completedCount / totalCount) * 100)
      : task.status === 'done'
      ? 100
      : 0;

  const handleToggle = (microId: string) => {
    const target = microtasks[microId];
    const willBeCompleted = target ? !target.completed : false;
    const currentCompleted = taskMicrotasks.filter((m) => m.id !== microId && m.completed).length;
    const nextCompleted = currentCompleted + (willBeCompleted ? 1 : 0);

    if (totalCount > 0 && nextCompleted === totalCount && !hasTriggeredConfetti) {
      setHasTriggeredConfetti(true);
      try {
        confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
      } catch {}
    }
    onToggleMicrotask(microId);
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMicrotaskTitle.trim()) return;
    onAddMicrotask(task.id, newMicrotaskTitle.trim());
    setNewMicrotaskTitle('');
    inputRef.current?.focus();
  };

  const handleTitleBlur = () => {
    setIsEditingTitle(false);
    if (taskTitle.trim() && taskTitle !== task.title) {
      onUpdateTask({ ...task, title: taskTitle.trim() });
    }
  };

  const handleDescBlur = () => {
    if (taskDesc !== task.description) {
      onUpdateTask({ ...task, description: taskDesc });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white dark:bg-[#10141d] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <span className="text-xs font-medium text-slate-400">Task Details</span>
          <div className="flex items-center gap-2">
            {onOpenCodeEditor && (
              <button
                onClick={() => onOpenCodeEditor(task)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[#141923] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 text-xs hover:border-cyan-500/50 transition-colors"
              >
                <Code className="w-3.5 h-3.5" />
                <span>Code Sandbox</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-4">
              {isEditingTitle ? (
                <input
                  type="text"
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  onBlur={handleTitleBlur}
                  onKeyDown={(e) => e.key === 'Enter' && handleTitleBlur()}
                  autoFocus
                  className="flex-1 bg-slate-50 dark:bg-[#090b10] border border-cyan-500 text-slate-900 dark:text-slate-100 px-3 py-1.5 rounded-xl text-xl font-bold focus:outline-none"
                />
              ) : (
                <h2
                  onClick={() => setIsEditingTitle(true)}
                  className="text-2xl font-bold text-slate-900 dark:text-slate-100 hover:text-cyan-600 dark:hover:text-cyan-400 cursor-pointer flex-1"
                  title="Click to edit"
                >
                  {task.title}
                </h2>
              )}

              <select
                value={task.status}
                onChange={(e) =>
                  onUpdateTask({
                    ...task,
                    status: e.target.value as TaskStatus,
                    completedAt: e.target.value === 'done' ? Date.now() : undefined,
                  })
                }
                className="bg-slate-100 dark:bg-[#141923] border border-slate-200 dark:border-slate-800 text-xs rounded-xl px-3 py-2 text-slate-800 dark:text-slate-200 focus:outline-none"
              >
                <option value="backlog">Backlog</option>
                <option value="todo">To Do</option>
                <option value="in_progress">In Progress</option>
                <option value="review">In Review</option>
                <option value="done">Done</option>
              </select>
            </div>

            <textarea
              value={taskDesc}
              onChange={(e) => setTaskDesc(e.target.value)}
              onBlur={handleDescBlur}
              placeholder="Add notes or details..."
              rows={2}
              className="w-full bg-slate-50 dark:bg-[#090b10] border border-slate-200 dark:border-slate-800 rounded-xl p-3 text-sm text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:border-cyan-500 resize-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-[#141923] border border-slate-200 dark:border-slate-800 p-1 rounded-xl">
              {(['critical', 'high', 'medium', 'low'] as TaskPriority[]).map((p) => (
                <button
                  key={p}
                  onClick={() => onUpdateTask({ ...task, priority: p })}
                  className={`px-2.5 py-1 rounded-lg capitalize font-medium transition-colors ${
                    task.priority === p
                      ? 'bg-white dark:bg-[#1d2433] text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>

            {task.dueDate && (
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[#141923] text-slate-600 dark:text-slate-300">
                <Calendar className="w-3.5 h-3.5" />
                <span>{task.dueDate.split('T')[0]}</span>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Progress</span>
              <span>{progressPercent}%</span>
            </div>
            <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-cyan-500 transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Subtasks ({completedCount}/{totalCount})
            </h3>

            <div className="space-y-2">
              {taskMicrotasks.map((micro) => (
                <div
                  key={micro.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-[#141923] border border-slate-200/80 dark:border-slate-800/80"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <button
                      onClick={() => handleToggle(micro.id)}
                      className="text-slate-400 hover:text-emerald-500 shrink-0"
                    >
                      {micro.completed ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      ) : (
                        <Circle className="w-4 h-4" />
                      )}
                    </button>
                    <span
                      onClick={() => handleToggle(micro.id)}
                      className={`text-sm cursor-pointer truncate ${
                        micro.completed
                          ? 'line-through text-slate-400'
                          : 'text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {micro.title}
                    </span>
                  </div>
                  <button
                    onClick={() => onDeleteMicrotask(micro.id)}
                    className="p-1 text-slate-400 hover:text-rose-500"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddSubmit} className="flex items-center gap-2 pt-1">
              <input
                ref={inputRef}
                type="text"
                value={newMicrotaskTitle}
                onChange={(e) => setNewMicrotaskTitle(e.target.value)}
                placeholder="Add a subtask..."
                className="flex-1 bg-slate-50 dark:bg-[#090b10] border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-cyan-500"
              />
              <button
                type="submit"
                disabled={!newMicrotaskTitle.trim()}
                className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 text-white font-medium text-xs flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TaskZoomModal;

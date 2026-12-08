import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  Circle,
  Clock,
  AlertTriangle,
  Newspaper,
  ExternalLink,
  Plus,
  RefreshCw,
  Calendar,
} from 'lucide-react';
import type { Task, Microtask, Project, TaskPriority } from '../../types/synapse';

interface BriefingItem {
  id: number;
  title: string;
  url?: string;
  score: number;
  by: string;
  time: number;
}

interface DashboardViewProps {
  tasks: Task[];
  microtasks: Record<string, Microtask>;
  projects: Record<string, Project>;
  peerCount: number;
  onSelectTask: (task: Task) => void;
  onToggleTaskComplete: (taskId: string) => void;
  onConvertBriefingToTask?: (title: string, sourceUrl?: string) => void;
  onQuickAddTask?: (title: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  tasks,
  projects,
  onSelectTask,
  onToggleTaskComplete,
  onConvertBriefingToTask,
  onQuickAddTask,
}) => {
  const [briefings, setBriefings] = useState<BriefingItem[]>([]);
  const [isLoadingBriefing, setIsLoadingBriefing] = useState(false);
  const [quickTitle, setQuickTitle] = useState('');

  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.status === 'done').length;
  const inProgressTasks = tasks.filter((t) => t.status === 'in_progress').length;
  const criticalTasks = tasks.filter((t) => t.status !== 'done' && t.priority === 'critical');
  const completionPercent = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const fetchMorningBriefing = async () => {
    setIsLoadingBriefing(true);
    try {
      const res = await fetch('https://hacker-news.firebaseio.com/v0/topstories.json');
      if (!res.ok) throw new Error('Failed to fetch');
      const storyIds: number[] = await res.json();
      const items = await Promise.all(
        storyIds.slice(0, 4).map(async (id) => {
          const itemRes = await fetch(`https://hacker-news.firebaseio.com/v0/item/${id}.json`);
          return itemRes.json();
        })
      );
      setBriefings(items.filter(Boolean));
    } catch {
      setBriefings([]);
    } finally {
      setIsLoadingBriefing(false);
    }
  };

  useEffect(() => {
    void fetchMorningBriefing();
  }, []);

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim() || !onQuickAddTask) return;
    onQuickAddTask(quickTitle.trim());
    setQuickTitle('');
  };

  const activeTasks = tasks
    .filter((t) => t.status !== 'done')
    .sort((a, b) => {
      const pWeight: Record<TaskPriority, number> = {
        critical: 4,
        high: 3,
        medium: 2,
        low: 1,
      };
      return (pWeight[b.priority] || 0) - (pWeight[a.priority] || 0);
    })
    .slice(0, 8);

  return (
    <div className="flex-1 overflow-y-auto p-6 md:p-8 max-w-6xl w-full mx-auto space-y-8 select-none">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">Overview</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {totalTasks === 0
              ? 'Your workspace is clear. Add your first task below.'
              : `${completedTasks} of ${totalTasks} tasks completed`}
          </p>
        </div>

        {onQuickAddTask && (
          <form onSubmit={handleQuickAdd} className="flex items-center gap-2 w-full sm:w-auto">
            <input
              type="text"
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder="Add a quick task..."
              className="flex-1 sm:w-64 bg-white dark:bg-[#10141d] border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-cyan-500 transition-colors"
            />
            <button
              type="submit"
              disabled={!quickTitle.trim()}
              className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 text-white text-sm font-medium flex items-center gap-1.5 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Add</span>
            </button>
          </form>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white dark:bg-[#10141d] border border-slate-200 dark:border-slate-800/80 p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Completion</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-3xl font-bold text-slate-900 dark:text-slate-100">
            {completionPercent}%
          </div>
          <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
            <div
              className="bg-emerald-500 h-full rounded-full transition-all duration-500"
              style={{ width: `${completionPercent}%` }}
            />
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#10141d] border border-slate-200 dark:border-slate-800/80 p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>In Progress</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-3xl font-bold text-slate-900 dark:text-slate-100">
            {inProgressTasks}
          </div>
          <p className="text-xs text-slate-400">Currently active</p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#10141d] border border-slate-200 dark:border-slate-800/80 p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>High Priority</span>
            <AlertTriangle className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-3xl font-bold text-slate-900 dark:text-slate-100">
            {criticalTasks.length}
          </div>
          <p className="text-xs text-slate-400">Critical items</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-2xl bg-white dark:bg-[#10141d] border border-slate-200 dark:border-slate-800/80 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Focus Queue</h2>
            <span className="text-xs text-slate-400">{activeTasks.length} active</span>
          </div>

          {activeTasks.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
              No active tasks yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {activeTasks.map((task) => {
                const project = projects[task.projectId];
                const priorityDot: Record<TaskPriority, string> = {
                  critical: 'bg-rose-500',
                  high: 'bg-amber-500',
                  medium: 'bg-sky-500',
                  low: 'bg-emerald-500',
                };

                return (
                  <div
                    key={task.id}
                    onClick={() => onSelectTask(task)}
                    className="py-3.5 flex items-center justify-between gap-4 cursor-pointer group hover:bg-slate-50 dark:hover:bg-slate-800/30 -mx-2 px-2 rounded-xl transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleTaskComplete(task.id);
                        }}
                        className="text-slate-400 hover:text-emerald-500 transition-colors shrink-0"
                      >
                        <Circle className="w-4 h-4" />
                      </button>
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-200 group-hover:text-cyan-600 dark:group-hover:text-cyan-400 truncate">
                        {task.title}
                      </span>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0 text-xs text-slate-400">
                      {task.dueDate && (
                        <span className="hidden sm:flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {task.dueDate.split('T')[0]}
                        </span>
                      )}
                      {project && (
                        <span className="hidden sm:inline px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 truncate max-w-[100px]">
                          {project.title}
                        </span>
                      )}
                      <span
                        className={`w-2 h-2 rounded-full ${priorityDot[task.priority] || 'bg-slate-400'}`}
                        title={`Priority: ${task.priority}`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#10141d] border border-slate-200 dark:border-slate-800/80 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Newspaper className="w-4 h-4 text-slate-400" />
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Briefing</h2>
            </div>
            <button
              onClick={() => void fetchMorningBriefing()}
              disabled={isLoadingBriefing}
              title="Refresh feed"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingBriefing ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <div className="space-y-3">
            {isLoadingBriefing ? (
              <p className="text-xs text-slate-400 py-6 text-center">Loading headlines...</p>
            ) : briefings.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">
                Headlines unavailable offline.
              </p>
            ) : (
              briefings.map((item) => (
                <div
                  key={item.id}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-[#141923] border border-slate-200/70 dark:border-slate-800/70 space-y-2"
                >
                  <a
                    href={item.url || `https://news.ycombinator.com/item?id=${item.id}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-medium text-slate-800 dark:text-slate-200 hover:text-cyan-600 dark:hover:text-cyan-400 line-clamp-2 flex items-start gap-1.5"
                  >
                    <span className="flex-1">{item.title}</span>
                    <ExternalLink className="w-3 h-3 shrink-0 mt-0.5 text-slate-400" />
                  </a>
                  {onConvertBriefingToTask && (
                    <button
                      onClick={() => onConvertBriefingToTask(item.title, item.url)}
                      className="text-[11px] text-cyan-600 dark:text-cyan-400 hover:underline flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Save as task</span>
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default DashboardView;

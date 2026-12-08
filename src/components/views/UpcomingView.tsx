import React from 'react';
import { Calendar, Clock, AlertTriangle, Circle, CalendarDays, Sparkles } from 'lucide-react';
import type { Task, Microtask, Project } from '../../types/synapse';

interface UpcomingViewProps {
  tasks: Task[];
  microtasks: Record<string, Microtask>;
  projects: Record<string, Project>;
  onSelectTask: (task: Task) => void;
  onToggleTaskComplete: (taskId: string) => void;
}

export const UpcomingView: React.FC<UpcomingViewProps> = ({
  tasks,
  onSelectTask,
  onToggleTaskComplete,
}) => {
  const now = new Date();
  const todayStr = now.toISOString().split('T')[0];

  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowStr = tomorrow.toISOString().split('T')[0];

  const inSevenDays = new Date(now);
  inSevenDays.setDate(inSevenDays.getDate() + 7);
  const inSevenDaysStr = inSevenDays.toISOString().split('T')[0];

  const overdue: Task[] = [];
  const today: Task[] = [];
  const tomorrowTasks: Task[] = [];
  const thisWeek: Task[] = [];
  const later: Task[] = [];

  tasks.forEach((t) => {
    if (t.status === 'done' || !t.dueDate) return;
    const d = t.dueDate.split('T')[0];
    if (d < todayStr) overdue.push(t);
    else if (d === todayStr) today.push(t);
    else if (d === tomorrowStr) tomorrowTasks.push(t);
    else if (d <= inSevenDaysStr) thisWeek.push(t);
    else later.push(t);
  });

  const buckets = [
    { id: 'overdue', title: 'Overdue', tasks: overdue, icon: AlertTriangle, accent: 'text-rose-500' },
    { id: 'today', title: 'Today', tasks: today, icon: Clock, accent: 'text-cyan-500' },
    { id: 'tomorrow', title: 'Tomorrow', tasks: tomorrowTasks, icon: Calendar, accent: 'text-sky-500' },
    { id: 'thisWeek', title: 'This Week', tasks: thisWeek, icon: CalendarDays, accent: 'text-purple-500' },
    { id: 'later', title: 'Later', tasks: later, icon: Sparkles, accent: 'text-slate-400' },
  ];

  return (
    <div className="flex-1 overflow-y-auto p-6 md:p-8 max-w-5xl w-full mx-auto space-y-6 select-none">
      <div className="pb-4 border-b border-slate-200 dark:border-slate-800/80">
        <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">Timeline</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Scheduled tasks grouped by due date.
        </p>
      </div>

      <div className="space-y-5">
        {buckets.map((bucket) => {
          const Icon = bucket.icon;
          return (
            <div
              key={bucket.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#10141d] p-5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Icon className={`w-4 h-4 ${bucket.accent}`} />
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    {bucket.title}
                  </h2>
                </div>
                <span className="text-xs text-slate-400">{bucket.tasks.length}</span>
              </div>

              {bucket.tasks.length === 0 ? (
                <p className="text-xs text-slate-400 py-2">Nothing scheduled</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {bucket.tasks.map((task) => (
                    <div
                      key={task.id}
                      onClick={() => onSelectTask(task)}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-[#141923] border border-slate-200/80 dark:border-slate-800/80 hover:border-cyan-500/40 cursor-pointer flex items-center justify-between gap-3 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleTaskComplete(task.id);
                          }}
                          className="text-slate-400 hover:text-emerald-500 shrink-0"
                        >
                          <Circle className="w-4 h-4" />
                        </button>
                        <span className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
                          {task.title}
                        </span>
                      </div>
                      {task.dueDate && (
                        <span className="text-[11px] text-slate-400 shrink-0">
                          {task.dueDate.split('T')[0]}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default UpcomingView;

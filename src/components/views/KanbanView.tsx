import React, { useState } from 'react';
import { Plus, ListTodo, ArrowRight, ArrowLeft, Calendar } from 'lucide-react';
import type { Task, Microtask, Project, TaskStatus, TaskPriority } from '../../types/synapse';

interface KanbanViewProps {
  tasks: Task[];
  microtasks: Record<string, Microtask>;
  projects: Record<string, Project>;
  onSelectTask: (task: Task) => void;
  onUpdateTaskStatus: (taskId: string, newStatus: TaskStatus) => void;
  onQuickAddTask: (columnStatus: TaskStatus, title: string) => void;
}

const COLUMNS: { id: TaskStatus; title: string; dotColor: string }[] = [
  { id: 'backlog', title: 'Backlog', dotColor: 'bg-slate-400' },
  { id: 'todo', title: 'To Do', dotColor: 'bg-cyan-500' },
  { id: 'in_progress', title: 'In Progress', dotColor: 'bg-amber-500' },
  { id: 'review', title: 'Review', dotColor: 'bg-purple-500' },
  { id: 'done', title: 'Done', dotColor: 'bg-emerald-500' },
];

export const KanbanView: React.FC<KanbanViewProps> = ({
  tasks,
  microtasks,
  onSelectTask,
  onUpdateTaskStatus,
  onQuickAddTask,
}) => {
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [activeColumnAdd, setActiveColumnAdd] = useState<TaskStatus | null>(null);
  const [newTitle, setNewTitle] = useState('');

  const handleDragStart = (e: React.DragEvent, taskId: string) => {
    e.dataTransfer.setData('text/plain', taskId);
    setDraggedTaskId(taskId);
  };

  const handleDrop = (e: React.DragEvent, columnId: TaskStatus) => {
    e.preventDefault();
    const taskId = e.dataTransfer.getData('text/plain') || draggedTaskId;
    if (taskId) onUpdateTaskStatus(taskId, columnId);
    setDraggedTaskId(null);
  };

  const handleAddSubmit = (status: TaskStatus) => {
    if (!newTitle.trim()) return;
    onQuickAddTask(status, newTitle.trim());
    setNewTitle('');
    setActiveColumnAdd(null);
  };

  const moveTask = (task: Task, direction: 'prev' | 'next') => {
    const colOrder: TaskStatus[] = ['backlog', 'todo', 'in_progress', 'review', 'done'];
    const idx = colOrder.indexOf(task.status);
    if (direction === 'prev' && idx > 0) {
      onUpdateTaskStatus(task.id, colOrder[idx - 1]);
    } else if (direction === 'next' && idx < colOrder.length - 1) {
      onUpdateTaskStatus(task.id, colOrder[idx + 1]);
    }
  };

  const priorityDot: Record<TaskPriority, string> = {
    critical: 'bg-rose-500',
    high: 'bg-amber-500',
    medium: 'bg-sky-500',
    low: 'bg-emerald-500',
  };

  return (
    <div className="flex-1 overflow-x-auto overflow-y-hidden p-6 md:p-8 select-none flex flex-col">
      <div className="flex items-center justify-between mb-6 shrink-0">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">Board</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Drag cards between stages to update progress.
          </p>
        </div>
        <span className="text-xs text-slate-400">{tasks.length} cards</span>
      </div>

      <div className="flex-1 flex gap-4 min-h-0 overflow-x-auto pb-4">
        {COLUMNS.map((column) => {
          const colTasks = tasks.filter((t) => t.status === column.id);
          const isAdding = activeColumnAdd === column.id;

          return (
            <div
              key={column.id}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => handleDrop(e, column.id)}
              className="w-72 shrink-0 flex flex-col rounded-2xl bg-slate-100/70 dark:bg-[#10141d] border border-slate-200 dark:border-slate-800/80 overflow-hidden"
            >
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800/70 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${column.dotColor}`} />
                  <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    {column.title}
                  </span>
                  <span className="text-xs text-slate-400">{colTasks.length}</span>
                </div>
                <button
                  onClick={() => {
                    setActiveColumnAdd(isAdding ? null : column.id);
                    setNewTitle('');
                  }}
                  className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              {isAdding && (
                <div className="p-3 border-b border-slate-200 dark:border-slate-800/70 bg-white dark:bg-[#141923] space-y-2">
                  <input
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleAddSubmit(column.id)}
                    placeholder="Task title..."
                    autoFocus
                    className="w-full bg-slate-50 dark:bg-[#090b10] border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
                  />
                  <div className="flex justify-end gap-2 text-xs">
                    <button
                      onClick={() => setActiveColumnAdd(null)}
                      className="px-2 py-1 text-slate-400"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={() => handleAddSubmit(column.id)}
                      className="px-3 py-1 rounded-lg bg-cyan-600 text-white font-medium"
                    >
                      Add
                    </button>
                  </div>
                </div>
              )}

              <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
                {colTasks.length === 0 ? (
                  <div className="h-24 flex items-center justify-center border border-dashed border-slate-300 dark:border-slate-800 rounded-xl text-slate-400 text-xs">
                    Empty
                  </div>
                ) : (
                  colTasks.map((task) => {
                    const taskMicros = (task.microtaskIds || [])
                      .map((id) => microtasks[id])
                      .filter(Boolean);
                    const completedMicro = taskMicros.filter((m) => m.completed).length;

                    return (
                      <div
                        key={task.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, task.id)}
                        onClick={() => onSelectTask(task)}
                        className="p-3.5 rounded-xl bg-white dark:bg-[#141923] border border-slate-200 dark:border-slate-800/80 hover:border-cyan-500/50 transition-all cursor-grab active:cursor-grabbing group space-y-2.5 shadow-sm"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="text-sm font-medium text-slate-900 dark:text-slate-100 line-clamp-2">
                            {task.title}
                          </h4>
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 mt-1.5 ${
                              priorityDot[task.priority]
                            }`}
                          />
                        </div>

                        <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                          <div className="flex items-center gap-2.5">
                            {taskMicros.length > 0 && (
                              <span className="flex items-center gap-1">
                                <ListTodo className="w-3 h-3" />
                                {completedMicro}/{taskMicros.length}
                              </span>
                            )}
                            {task.dueDate && (
                              <span className="flex items-center gap-1">
                                <Calendar className="w-3 h-3" />
                                {task.dueDate.split('T')[0]}
                              </span>
                            )}
                          </div>

                          <div className="opacity-0 group-hover:opacity-100 flex items-center gap-1 transition-opacity">
                            {column.id !== 'backlog' && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  moveTask(task, 'prev');
                                }}
                                className="p-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                <ArrowLeft className="w-3 h-3" />
                              </button>
                            )}
                            {column.id !== 'done' && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  moveTask(task, 'next');
                                }}
                                className="p-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                <ArrowRight className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default KanbanView;

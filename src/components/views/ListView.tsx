import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Plus,
  CheckCircle2,
  Circle,
  Calendar,
  Trash2,
} from 'lucide-react';
import type {
  Project,
  Section,
  TaskGroup,
  Task,
  Microtask,
  TaskPriority,
} from '../../types/synapse';

interface ListViewProps {
  project?: Project;
  sections: Section[];
  groups: TaskGroup[];
  tasks: Task[];
  microtasks: Record<string, Microtask>;
  onSelectTask: (task: Task) => void;
  onToggleTaskComplete: (taskId: string) => void;
  onToggleMicrotask: (microtaskId: string) => void;
  onAddSection?: (title: string) => void;
  onAddGroup?: (sectionId: string, title: string) => void;
  onAddTask?: (groupId: string, title: string, priority?: TaskPriority) => void;
  onAddMicrotask?: (taskId: string, title: string) => void;
  onDeleteMicrotask?: (microtaskId: string) => void;
}

export const ListView: React.FC<ListViewProps> = ({
  project,
  sections,
  groups,
  tasks,
  microtasks,
  onSelectTask,
  onToggleTaskComplete,
  onToggleMicrotask,
  onAddGroup,
  onAddTask,
  onAddMicrotask,
  onDeleteMicrotask,
}) => {
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [expandedTaskMicro, setExpandedTaskMicro] = useState<Record<string, boolean>>({});

  const [addingGroupToSec, setAddingGroupToSec] = useState<string | null>(null);
  const [newGroupTitle, setNewGroupTitle] = useState('');
  const [addingTaskToGrp, setAddingTaskToGrp] = useState<string | null>(null);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [addingMicroToTask, setAddingMicroToTask] = useState<string | null>(null);
  const [newMicroTitle, setNewMicroTitle] = useState('');

  const handleGroupSubmit = (secId: string) => {
    if (!newGroupTitle.trim() || !onAddGroup) return;
    onAddGroup(secId, newGroupTitle.trim());
    setNewGroupTitle('');
    setAddingGroupToSec(null);
  };

  const handleTaskSubmit = (grpId: string) => {
    if (!newTaskTitle.trim() || !onAddTask) return;
    onAddTask(grpId, newTaskTitle.trim());
    setNewTaskTitle('');
    setAddingTaskToGrp(null);
  };

  const handleMicroSubmit = (tId: string) => {
    if (!newMicroTitle.trim() || !onAddMicrotask) return;
    onAddMicrotask(tId, newMicroTitle.trim());
    setNewMicroTitle('');
    setAddingMicroToTask(null);
    setExpandedTaskMicro((prev) => ({ ...prev, [tId]: true }));
  };

  const priorityDot: Record<TaskPriority, string> = {
    critical: 'bg-rose-500',
    high: 'bg-amber-500',
    medium: 'bg-sky-500',
    low: 'bg-emerald-500',
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 md:p-8 max-w-5xl w-full mx-auto space-y-6 select-none">
      <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800/80">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">
            {project?.title || 'Tasks'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Organize sections, groups, and subtasks.
          </p>
        </div>
      </div>

      <div className="space-y-5">
        {sections.length === 0 ? (
          <div className="p-10 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 text-center text-sm text-slate-400">
            No sections yet. Create a section from the sidebar to get started.
          </div>
        ) : (
          sections.map((section) => {
            const isSecCollapsed = collapsedSections[section.id];
            const sectionGroups = groups.filter((g) => g.sectionId === section.id);
            const sectionTasks = tasks.filter((t) => t.sectionId === section.id);

            return (
              <div
                key={section.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#10141d] overflow-hidden"
              >
                <div
                  onClick={() =>
                    setCollapsedSections((p) => ({ ...p, [section.id]: !p[section.id] }))
                  }
                  className="px-5 py-3.5 bg-slate-50 dark:bg-[#141923] border-b border-slate-200 dark:border-slate-800/70 flex items-center justify-between cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    {isSecCollapsed ? (
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400" />
                    )}
                    <span className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      {section.title}
                    </span>
                    <span className="text-xs text-slate-400">{sectionTasks.length}</span>
                  </div>

                  {onAddGroup && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setAddingGroupToSec(section.id);
                      }}
                      title="Add Group"
                      className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {!isSecCollapsed && (
                  <div className="p-5 space-y-4">
                    {addingGroupToSec === section.id && (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={newGroupTitle}
                          onChange={(e) => setNewGroupTitle(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && handleGroupSubmit(section.id)}
                          placeholder="Group name..."
                          autoFocus
                          className="flex-1 bg-slate-50 dark:bg-[#090b10] border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
                        />
                        <button
                          onClick={() => setAddingGroupToSec(null)}
                          className="px-3 py-2 text-xs text-slate-400"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={() => handleGroupSubmit(section.id)}
                          className="px-3.5 py-2 bg-cyan-600 text-white font-medium rounded-xl text-xs"
                        >
                          Add Group
                        </button>
                      </div>
                    )}

                    {sectionGroups.map((group) => {
                      const isGrpCollapsed = collapsedGroups[group.id];
                      const groupTasks = tasks.filter((t) => t.groupId === group.id);

                      return (
                        <div key={group.id} className="space-y-2">
                          <div className="flex items-center justify-between px-2 py-1">
                            <button
                              onClick={() =>
                                setCollapsedGroups((p) => ({ ...p, [group.id]: !p[group.id] }))
                              }
                              className="flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-300"
                            >
                              {isGrpCollapsed ? (
                                <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                              )}
                              <span>{group.title}</span>
                              <span className="text-xs font-normal text-slate-400">
                                ({groupTasks.length})
                              </span>
                            </button>

                            {onAddTask && (
                              <button
                                onClick={() => setAddingTaskToGrp(group.id)}
                                className="text-xs text-cyan-600 dark:text-cyan-400 hover:underline flex items-center gap-1"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>Add task</span>
                              </button>
                            )}
                          </div>

                          {!isGrpCollapsed && (
                            <div className="space-y-1.5 pl-4">
                              {addingTaskToGrp === group.id && (
                                <div className="flex items-center gap-2 pb-2">
                                  <input
                                    type="text"
                                    value={newTaskTitle}
                                    onChange={(e) => setNewTaskTitle(e.target.value)}
                                    onKeyDown={(e) =>
                                      e.key === 'Enter' && handleTaskSubmit(group.id)
                                    }
                                    placeholder="Task title..."
                                    autoFocus
                                    className="flex-1 bg-slate-50 dark:bg-[#090b10] border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
                                  />
                                  <button
                                    onClick={() => setAddingTaskToGrp(null)}
                                    className="px-2 py-1.5 text-xs text-slate-400"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    onClick={() => handleTaskSubmit(group.id)}
                                    className="px-3 py-1.5 bg-cyan-600 text-white font-medium rounded-xl text-xs"
                                  >
                                    Add
                                  </button>
                                </div>
                              )}

                              {groupTasks.map((task) => {
                                const isDone = task.status === 'done';
                                const isExpanded = expandedTaskMicro[task.id];
                                const taskMicros = (task.microtaskIds || [])
                                  .map((id) => microtasks[id])
                                  .filter(Boolean);
                                const completedMicro = taskMicros.filter((m) => m.completed).length;

                                return (
                                  <div
                                    key={task.id}
                                    className={`rounded-xl border transition-colors ${
                                      isDone
                                        ? 'bg-slate-50/60 dark:bg-[#0c1018]/60 border-slate-200/60 dark:border-slate-800/40 opacity-70'
                                        : 'bg-slate-50/80 dark:bg-[#141923] border-slate-200/80 dark:border-slate-800/80 hover:border-cyan-500/40'
                                    }`}
                                  >
                                    <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                                      <div className="flex items-center gap-3 min-w-0 flex-1">
                                        <button
                                          onClick={() => onToggleTaskComplete(task.id)}
                                          className="text-slate-400 hover:text-emerald-500 shrink-0"
                                        >
                                          {isDone ? (
                                            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                                          ) : (
                                            <Circle className="w-4 h-4" />
                                          )}
                                        </button>
                                        <span
                                          onClick={() => onSelectTask(task)}
                                          className={`text-sm font-medium cursor-pointer truncate ${
                                            isDone
                                              ? 'line-through text-slate-400'
                                              : 'text-slate-900 dark:text-slate-100 hover:text-cyan-600 dark:hover:text-cyan-400'
                                          }`}
                                        >
                                          {task.title}
                                        </span>
                                      </div>

                                      <div className="flex items-center gap-2.5 shrink-0 text-xs text-slate-400">
                                        {taskMicros.length > 0 && (
                                          <button
                                            onClick={() =>
                                              setExpandedTaskMicro((p) => ({
                                                ...p,
                                                [task.id]: !p[task.id],
                                              }))
                                            }
                                            className="px-2 py-0.5 rounded-md bg-white dark:bg-[#10141d] border border-slate-200 dark:border-slate-800 text-[11px]"
                                          >
                                            {completedMicro}/{taskMicros.length}
                                          </button>
                                        )}
                                        {task.dueDate && (
                                          <span className="hidden sm:flex items-center gap-1 text-[11px]">
                                            <Calendar className="w-3 h-3" />
                                            {task.dueDate.split('T')[0]}
                                          </span>
                                        )}
                                        <span
                                          className={`w-2 h-2 rounded-full ${priorityDot[task.priority]}`}
                                          title={task.priority}
                                        />
                                      </div>
                                    </div>

                                    {isExpanded && (
                                      <div className="px-4 pb-3 pt-2 border-t border-slate-200/70 dark:border-slate-800/60 space-y-1.5">
                                        {taskMicros.map((micro) => (
                                          <div
                                            key={micro.id}
                                            className="flex items-center justify-between text-xs py-1"
                                          >
                                            <div className="flex items-center gap-2 truncate">
                                              <button
                                                onClick={() => onToggleMicrotask(micro.id)}
                                                className="text-slate-400 hover:text-emerald-500"
                                              >
                                                {micro.completed ? (
                                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                                                ) : (
                                                  <Circle className="w-3.5 h-3.5" />
                                                )}
                                              </button>
                                              <span
                                                className={
                                                  micro.completed
                                                    ? 'line-through text-slate-400'
                                                    : 'text-slate-700 dark:text-slate-300'
                                                }
                                              >
                                                {micro.title}
                                              </span>
                                            </div>
                                            {onDeleteMicrotask && (
                                              <button
                                                onClick={() => onDeleteMicrotask(micro.id)}
                                                className="text-slate-400 hover:text-rose-500 p-0.5"
                                              >
                                                <Trash2 className="w-3 h-3" />
                                              </button>
                                            )}
                                          </div>
                                        ))}

                                        {addingMicroToTask === task.id ? (
                                          <div className="flex items-center gap-2 pt-1">
                                            <input
                                              type="text"
                                              value={newMicroTitle}
                                              onChange={(e) => setNewMicroTitle(e.target.value)}
                                              onKeyDown={(e) =>
                                                e.key === 'Enter' && handleMicroSubmit(task.id)
                                              }
                                              placeholder="Subtask..."
                                              autoFocus
                                              className="flex-1 bg-white dark:bg-[#090b10] border border-slate-200 dark:border-slate-800 rounded-lg px-2.5 py-1 text-xs"
                                            />
                                            <button
                                              onClick={() => handleMicroSubmit(task.id)}
                                              className="px-2.5 py-1 bg-cyan-600 text-white rounded-lg text-xs"
                                            >
                                              Add
                                            </button>
                                          </div>
                                        ) : (
                                          <button
                                            onClick={() => setAddingMicroToTask(task.id)}
                                            className="text-[11px] text-cyan-600 dark:text-cyan-400 hover:underline flex items-center gap-1 pt-1"
                                          >
                                            <Plus className="w-3 h-3" />
                                            <span>Add subtask</span>
                                          </button>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default ListView;

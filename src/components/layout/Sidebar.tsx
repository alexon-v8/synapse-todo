import React, { useState } from 'react';
import {
  FolderKanban,
  CheckCircle2,
  Calendar,
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Plus,
  Layers,
  Check,
  X,
} from 'lucide-react';
import type { Project, Section, Task, UserProfile } from '../../types/synapse';

export type QuickFilterType =
  | 'all'
  | 'today'
  | 'overdue'
  | 'p1'
  | 'p2'
  | 'p3'
  | 'p4'
  | 'completed';

interface SidebarProps {
  projects: Project[];
  activeProjectId: string;
  onSelectProject: (projectId: string) => void;
  sections: Section[];
  activeSectionId?: string;
  onSelectSection?: (sectionId: string | undefined) => void;
  tasks: Task[];
  activeFilter: QuickFilterType;
  onSelectFilter: (filter: QuickFilterType) => void;
  users: UserProfile[];
  activeProfileId?: string;
  onSelectProfile?: (profileId: string) => void;
  onNewProject?: () => void;
  onNewSection?: () => void;
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
  accountName?: string;
}

export const Sidebar: React.FC<SidebarProps> = ({
  projects,
  activeProjectId,
  onSelectProject,
  sections,
  activeSectionId,
  onSelectSection,
  tasks,
  activeFilter,
  onSelectFilter,
  onNewProject,
  onNewSection,
  isMobileOpen = false,
  onCloseMobile,
  accountName,
}) => {
  const [projectsExpanded, setProjectsExpanded] = useState(true);
  const [sectionsExpanded, setSectionsExpanded] = useState(true);

  const todayStr = new Date().toISOString().split('T')[0];

  const counts = {
    all: tasks.filter((t) => t.status !== 'done').length,
    today: tasks.filter((t) => t.status !== 'done' && t.dueDate?.startsWith(todayStr)).length,
    overdue: tasks.filter((t) => {
      if (t.status === 'done' || !t.dueDate) return false;
      return new Date(t.dueDate).getTime() < new Date(todayStr).getTime();
    }).length,
    completed: tasks.filter((t) => t.status === 'done').length,
  };

  const quickFilterItems: {
    id: QuickFilterType;
    label: string;
    icon: React.FC<{ className?: string }>;
    count: number;
  }[] = [
    { id: 'all', label: 'All Active', icon: Layers, count: counts.all },
    { id: 'today', label: 'Due Today', icon: Calendar, count: counts.today },
    { id: 'overdue', label: 'Overdue', icon: AlertTriangle, count: counts.overdue },
    { id: 'completed', label: 'Completed', icon: Check, count: counts.completed },
  ];

  const content = (
    <aside className="w-64 bg-white dark:bg-[#0d1017] border-r border-slate-200 dark:border-slate-800/80 flex flex-col h-full select-none shrink-0 transition-colors">
      <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800/70 flex items-center justify-between">
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-wider text-slate-400 font-medium">Workspace</p>
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
            {accountName || 'Personal'}
          </p>
        </div>
        {onCloseMobile && (
          <button
            onClick={onCloseMobile}
            className="md:hidden p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6 text-xs">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider px-2 mb-1.5">
            Views
          </p>
          {quickFilterItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeFilter === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onSelectFilter(item.id);
                  onCloseMobile?.();
                }}
                className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl transition-colors ${
                  isActive
                    ? 'bg-cyan-50 dark:bg-cyan-950/40 text-cyan-700 dark:text-cyan-300 font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <div className="flex items-center gap-2.5 truncate">
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </div>
                {item.count > 0 && (
                  <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="pt-3 border-t border-slate-200 dark:border-slate-800/70">
          <div className="flex items-center justify-between px-2 mb-1.5">
            <button
              onClick={() => setProjectsExpanded(!projectsExpanded)}
              className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 uppercase tracking-wider hover:text-slate-700 dark:hover:text-slate-200"
            >
              <FolderKanban className="w-3.5 h-3.5" />
              <span>Projects</span>
              {projectsExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
            </button>
            {onNewProject && (
              <button
                onClick={onNewProject}
                title="New Project"
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {projectsExpanded && (
            <div className="space-y-0.5">
              {projects.length === 0 ? (
                <p className="text-xs text-slate-400 px-2.5 py-1.5">No projects yet</p>
              ) : (
                projects.map((proj) => {
                  const isSelected = proj.id === activeProjectId;
                  const projTasks = tasks.filter((t) => t.projectId === proj.id);
                  return (
                    <button
                      key={proj.id}
                      onClick={() => {
                        onSelectProject(proj.id);
                        onSelectSection?.(undefined);
                        onCloseMobile?.();
                      }}
                      className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl transition-colors ${
                        isSelected
                          ? 'bg-slate-100 dark:bg-[#171c28] text-slate-900 dark:text-white font-semibold'
                          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 truncate">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: proj.color || '#06b6d4' }}
                        />
                        <span className="truncate">{proj.title}</span>
                      </div>
                      <span className="text-[11px] text-slate-400 ml-1">{projTasks.length}</span>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>

        {sections.length > 0 && (
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800/70">
            <div className="flex items-center justify-between px-2 mb-1.5">
              <button
                onClick={() => setSectionsExpanded(!sectionsExpanded)}
                className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 uppercase tracking-wider hover:text-slate-700 dark:hover:text-slate-200"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Sections</span>
                {sectionsExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
              </button>
              {onNewSection && (
                <button
                  onClick={onNewSection}
                  title="New Section"
                  className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {sectionsExpanded && (
              <div className="space-y-0.5">
                <button
                  onClick={() => {
                    onSelectSection?.(undefined);
                    onCloseMobile?.();
                  }}
                  className={`w-full text-left px-2.5 py-1.5 rounded-xl transition-colors ${
                    !activeSectionId
                      ? 'bg-slate-100 dark:bg-[#171c28] text-slate-900 dark:text-white font-medium'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  All Sections
                </button>
                {sections.map((sec) => {
                  const isSelected = sec.id === activeSectionId;
                  const secTasks = tasks.filter((t) => t.sectionId === sec.id);
                  return (
                    <button
                      key={sec.id}
                      onClick={() => {
                        onSelectSection?.(sec.id);
                        onCloseMobile?.();
                      }}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl transition-colors ${
                        isSelected
                          ? 'bg-slate-100 dark:bg-[#171c28] text-slate-900 dark:text-white font-medium'
                          : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <span className="truncate">{sec.title}</span>
                      <span className="text-[11px] text-slate-400 ml-1">{secTasks.length}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden md:flex h-[calc(100vh-56px)] sticky top-14">{content}</div>
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden bg-black/50 backdrop-blur-sm flex"
          onClick={onCloseMobile}
        >
          <div className="h-full" onClick={(e) => e.stopPropagation()}>
            {content}
          </div>
        </div>
      )}
    </>
  );
};

export default Sidebar;

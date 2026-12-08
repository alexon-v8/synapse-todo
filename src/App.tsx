import React, { useEffect, useState, useMemo } from 'react';
import {
  subscribeToDoc,
  toggleMicrotask,
  upsertMicrotask,
  upsertTask,
  getCRDTSnapshot,
  ensureWorkspaceInitialized,
  clearLocalWorkspace,
  sectionsMap,
  groupsMap,
  tasksMap,
  microtasksMap,
  projectsMap,
  doc,
} from './services/crdt';
import {
  connectToRoom,
  disconnectRoom,
  subscribeToSyncStatus,
  subscribeToPeers,
  type SyncStatus,
} from './services/sync';
import { initSavedFont } from './services/fontStore';
import type {
  CRDTSnapshot,
  PeerPresence,
  TaskPriority,
  TaskStatus,
} from './types/synapse';

import { Header, type AppView } from './components/layout/Header';
import { Sidebar, type QuickFilterType } from './components/layout/Sidebar';
import { TaskZoomModal } from './components/modals/TaskZoomModal';
import { SyncModal } from './components/modals/SyncModal';
import { AppearanceModal } from './components/modals/AppearanceModal';
import { DashboardView } from './components/views/DashboardView';
import { ListView } from './components/views/ListView';
import { KanbanView } from './components/views/KanbanView';
import { UpcomingView } from './components/views/UpcomingView';
import { FlowView } from './components/views/FlowView';
import { AlexVoiceIndicator } from './components/ai/AlexVoiceIndicator';
import { CodeEditorDrawer } from './components/code/CodeEditorDrawer';
import { StartupGate, type StoredAccount } from './components/auth/StartupGate';

const ACCOUNT_STORAGE_KEY = 'synapse_account_v1';
const THEME_STORAGE_KEY = 'synapse_theme_v1';

function loadStoredAccount(): StoredAccount | null {
  try {
    const raw = localStorage.getItem(ACCOUNT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.roomId && parsed.roomPassword) {
      return parsed as StoredAccount;
    }
    return null;
  } catch {
    return null;
  }
}

function loadSavedTheme(): 'dark' | 'light' {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export default function App() {
  const [account, setAccount] = useState<StoredAccount | null>(() => loadStoredAccount());
  const [theme, setTheme] = useState<'dark' | 'light'>(() => loadSavedTheme());

  const [snapshot, setSnapshot] = useState<CRDTSnapshot>(getCRDTSnapshot());
  const [activeView, setActiveView] = useState<AppView>('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<QuickFilterType>('all');
  const [activeProjectId, setActiveProjectId] = useState<string>('');
  const [activeSectionId, setActiveSectionId] = useState<string | undefined>(undefined);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // Modals & On-Demand Drawers
  const [zoomTaskId, setZoomTaskId] = useState<string | null>(null);
  const [codeTaskId, setCodeTaskId] = useState<string | null>(null);
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);
  const [isAppearanceOpen, setIsAppearanceOpen] = useState(false);
  const [isVoiceDrawerOpen, setIsVoiceDrawerOpen] = useState(false);

  // Sync state
  const [syncStatus, setSyncStatus] = useState<SyncStatus>({
    connected: false,
    roomId: account?.roomId || '',
    peerCount: 0,
    encrypted: true,
    signalingServers: [],
  });
  const [peers, setPeers] = useState<PeerPresence[]>([]);

  // Apply Theme & Font on mount/change
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.style.colorScheme = theme;
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    initSavedFont();
  }, []);

  // Subscriptions when authenticated
  useEffect(() => {
    const unsubscribeDoc = subscribeToDoc((newSnapshot) => {
      setSnapshot(newSnapshot);
    });

    const unsubscribeSync = subscribeToSyncStatus((status) => {
      setSyncStatus(status);
    });

    const unsubscribePeers = subscribeToPeers((peerList) => {
      setPeers(peerList);
    });

    return () => {
      unsubscribeDoc();
      unsubscribeSync();
      unsubscribePeers();
    };
  }, []);

  useEffect(() => {
    if (account?.roomId) {
      connectToRoom({
        roomId: account.roomId,
        password: account.roomPassword,
      });
    } else {
      disconnectRoom();
    }
  }, [account?.roomId, account?.roomPassword]);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleStartupComplete = (newAccount: StoredAccount, mode: 'create' | 'connect') => {
    try {
      localStorage.setItem(ACCOUNT_STORAGE_KEY, JSON.stringify(newAccount));
    } catch {
      // ignore
    }
    if (mode === 'create') {
      ensureWorkspaceInitialized(newAccount.roomId, newAccount.displayName);
    }
    setAccount(newAccount);
  };

  const handleSignOut = () => {
    disconnectRoom();
    clearLocalWorkspace();
    try {
      localStorage.removeItem(ACCOUNT_STORAGE_KEY);
    } catch {
      // ignore
    }
    setAccount(null);
    setActiveProjectId('');
    setActiveSectionId(undefined);
  };

  const handleUpdateSyncConfig = (config: { roomId: string; password?: string }) => {
    if (!account) return;
    const updated: StoredAccount = {
      ...account,
      roomId: config.roomId,
      roomPassword: config.password || account.roomPassword,
    };
    try {
      localStorage.setItem(ACCOUNT_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // ignore
    }
    setAccount(updated);
    disconnectRoom();
    connectToRoom({ roomId: updated.roomId, password: updated.roomPassword });
  };

  // Active collections
  const projects = Object.values(snapshot.projects);
  const activeProject = snapshot.projects[activeProjectId] || projects[0] || undefined;

  const allSections = Object.values(snapshot.sections).sort((a, b) => a.order - b.order);
  const projectSections = allSections.filter((s) => s.projectId === activeProject?.id);
  const displaySections = activeSectionId
    ? projectSections.filter((s) => s.id === activeSectionId)
    : projectSections;

  const allGroups = Object.values(snapshot.taskGroups).sort((a, b) => a.order - b.order);
  const projectGroups = allGroups.filter((g) => g.projectId === activeProject?.id);
  const allTasks = Object.values(snapshot.tasks);

  const filteredTasks = useMemo(() => {
    const todayStr = new Date().toISOString().split('T')[0];

    return allTasks.filter((task) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchTitle = task.title.toLowerCase().includes(q);
        const matchDesc = task.description?.toLowerCase().includes(q);
        const matchTag = task.tags?.some((t) => t.toLowerCase().includes(q));
        if (!matchTitle && !matchDesc && !matchTag) return false;
      }

      if (activeProject && task.projectId !== activeProject.id) {
        return false;
      }

      if (activeSectionId && task.sectionId !== activeSectionId) {
        return false;
      }

      switch (activeFilter) {
        case 'today':
          return task.status !== 'done' && task.dueDate?.startsWith(todayStr);
        case 'overdue':
          if (task.status === 'done' || !task.dueDate) return false;
          return new Date(task.dueDate).getTime() < new Date(todayStr).getTime();
        case 'p1':
          return task.status !== 'done' && task.priority === 'critical';
        case 'p2':
          return task.status !== 'done' && task.priority === 'high';
        case 'p3':
          return task.status !== 'done' && task.priority === 'medium';
        case 'p4':
          return task.status !== 'done' && task.priority === 'low';
        case 'completed':
          return task.status === 'done';
        case 'all':
        default:
          return true;
      }
    });
  }, [allTasks, searchQuery, activeProject, activeSectionId, activeFilter]);

  const handleToggleTaskComplete = (taskId: string) => {
    const task = snapshot.tasks[taskId];
    if (!task) return;
    const nextStatus: TaskStatus = task.status === 'done' ? 'todo' : 'done';
    upsertTask({
      ...task,
      status: nextStatus,
      completedAt: nextStatus === 'done' ? Date.now() : undefined,
    });
  };

  const handleUpdateTaskStatus = (taskId: string, newStatus: TaskStatus) => {
    const task = snapshot.tasks[taskId];
    if (!task) return;
    upsertTask({
      ...task,
      status: newStatus,
      completedAt: newStatus === 'done' ? Date.now() : undefined,
    });
  };

  const handleAddMicrotask = (taskId: string, title: string) => {
    const newId = `micro-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const task = snapshot.tasks[taskId];
    const order = (task?.microtaskIds?.length || 0) + 1;
    upsertMicrotask({
      id: newId,
      taskId,
      title,
      completed: false,
      order,
      createdAt: Date.now(),
    });
  };

  const handleDeleteMicrotask = (microId: string) => {
    doc.transact(() => {
      const micro = snapshot.microtasks[microId];
      if (micro) {
        const task = snapshot.tasks[micro.taskId];
        if (task) {
          tasksMap.set(task.id, {
            ...task,
            microtaskIds: task.microtaskIds.filter((id) => id !== microId),
            updatedAt: Date.now(),
          });
        }
        microtasksMap.delete(microId);
      }
    });
  };

  const handleQuickAddTask = (
    columnStatus: TaskStatus,
    title: string,
    priority: TaskPriority = 'medium'
  ) => {
    // Ensure a project/section/group exists even if user joined an empty room
    let projId = activeProject?.id;
    let secId = projectSections[0]?.id;
    let grpId = projectGroups.find((g) => g.sectionId === secId)?.id || projectGroups[0]?.id;

    if (!projId) {
      ensureWorkspaceInitialized(account?.roomId || 'Workspace', account?.displayName || 'User');
      const fresh = getCRDTSnapshot();
      const firstProj = Object.values(fresh.projects)[0];
      const firstSec = Object.values(fresh.sections)[0];
      const firstGrp = Object.values(fresh.taskGroups)[0];
      projId = firstProj?.id || 'proj-default';
      secId = firstSec?.id || 'sec-default';
      grpId = firstGrp?.id || 'grp-default';
    }

    const newId = `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    upsertTask({
      id: newId,
      title,
      description: '',
      status: columnStatus,
      priority,
      order: filteredTasks.length + 1,
      groupId: grpId || 'grp-default',
      sectionId: secId || 'sec-default',
      projectId: projId,
      tags: [],
      microtaskIds: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
  };

  const handleAddSection = (title: string) => {
    if (!activeProject) return;
    const newSecId = `sec-${Date.now()}`;
    const newGrpId = `grp-${Date.now()}`;
    doc.transact(() => {
      sectionsMap.set(newSecId, {
        id: newSecId,
        projectId: activeProject.id,
        title,
        order: projectSections.length + 1,
        taskGroupIds: [newGrpId],
        color: '#06b6d4',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      groupsMap.set(newGrpId, {
        id: newGrpId,
        sectionId: newSecId,
        projectId: activeProject.id,
        title: 'Tasks',
        order: 1,
        collapsed: false,
        taskIds: [],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    });
  };

  const handleAddGroup = (sectionId: string, title: string) => {
    const newGrpId = `grp-${Date.now()}`;
    doc.transact(() => {
      groupsMap.set(newGrpId, {
        id: newGrpId,
        sectionId,
        projectId: activeProject?.id || 'proj-default',
        title,
        order: projectGroups.length + 1,
        collapsed: false,
        taskIds: [],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    });
  };

  // Startup Account / Connection Gate
  if (!account) {
    return (
      <StartupGate
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onComplete={handleStartupComplete}
      />
    );
  }

  const zoomTask = zoomTaskId ? snapshot.tasks[zoomTaskId] || null : null;
  const codeTask = codeTaskId ? snapshot.tasks[codeTaskId] || null : null;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#090b10] text-slate-900 dark:text-slate-100 flex flex-col transition-colors duration-200">
      <Header
        activeView={activeView}
        onViewChange={setActiveView}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        syncStatus={syncStatus}
        onOpenSync={() => setIsSyncModalOpen(true)}
        isVoiceDrawerOpen={isVoiceDrawerOpen}
        onToggleVoiceDrawer={() => setIsVoiceDrawerOpen((v) => !v)}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onOpenAppearance={() => setIsAppearanceOpen(true)}
        onSignOut={handleSignOut}
        onToggleMobileSidebar={() => setIsMobileSidebarOpen((v) => !v)}
        accountName={account.displayName}
      />

      <div className="flex-1 flex overflow-hidden">
        <Sidebar
          projects={projects}
          activeProjectId={activeProject?.id || ''}
          onSelectProject={(pId) => {
            setActiveProjectId(pId);
            setActiveSectionId(undefined);
          }}
          sections={projectSections}
          activeSectionId={activeSectionId}
          onSelectSection={setActiveSectionId}
          tasks={allTasks}
          activeFilter={activeFilter}
          onSelectFilter={setActiveFilter}
          users={Object.values(snapshot.users)}
          onNewProject={() => {
            const pId = `proj-${Date.now()}`;
            const sId = `sec-${Date.now()}`;
            const gId = `grp-${Date.now()}`;
            doc.transact(() => {
              projectsMap.set(pId, {
                id: pId,
                title: `Project ${projects.length + 1}`,
                description: '',
                color: '#06b6d4',
                sectionIds: [sId],
                ownerId: 'usr-local',
                archived: false,
                createdAt: Date.now(),
                updatedAt: Date.now(),
              });
              sectionsMap.set(sId, {
                id: sId,
                projectId: pId,
                title: 'General',
                order: 1,
                taskGroupIds: [gId],
                color: '#06b6d4',
                createdAt: Date.now(),
                updatedAt: Date.now(),
              });
              groupsMap.set(gId, {
                id: gId,
                sectionId: sId,
                projectId: pId,
                title: 'Tasks',
                order: 1,
                collapsed: false,
                taskIds: [],
                createdAt: Date.now(),
                updatedAt: Date.now(),
              });
            });
            setActiveProjectId(pId);
          }}
          onNewSection={() => handleAddSection(`Section ${projectSections.length + 1}`)}
          isMobileOpen={isMobileSidebarOpen}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
          accountName={account.displayName}
        />

        <main className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
          {activeView === 'dashboard' && (
            <DashboardView
              tasks={filteredTasks}
              microtasks={snapshot.microtasks}
              projects={snapshot.projects}
              peerCount={peers.length}
              onSelectTask={(task) => setZoomTaskId(task.id)}
              onToggleTaskComplete={handleToggleTaskComplete}
              onConvertBriefingToTask={(title) => handleQuickAddTask('todo', title, 'high')}
              onQuickAddTask={(title) => handleQuickAddTask('todo', title, 'medium')}
            />
          )}

          {activeView === 'list' && (
            <ListView
              project={activeProject}
              sections={displaySections}
              groups={projectGroups}
              tasks={filteredTasks}
              microtasks={snapshot.microtasks}
              onSelectTask={(task) => setZoomTaskId(task.id)}
              onToggleTaskComplete={handleToggleTaskComplete}
              onToggleMicrotask={toggleMicrotask}
              onAddSection={handleAddSection}
              onAddGroup={handleAddGroup}
              onAddTask={(grpId, title) => {
                const sec =
                  projectGroups.find((g) => g.id === grpId)?.sectionId || projectSections[0]?.id;
                const newId = `task-${Date.now()}`;
                upsertTask({
                  id: newId,
                  groupId: grpId,
                  sectionId: sec || 'sec-default',
                  projectId: activeProject?.id || 'proj-default',
                  title,
                  description: '',
                  status: 'todo',
                  priority: 'medium',
                  order: filteredTasks.length + 1,
                  tags: [],
                  microtaskIds: [],
                  createdAt: Date.now(),
                  updatedAt: Date.now(),
                });
              }}
              onAddMicrotask={handleAddMicrotask}
              onDeleteMicrotask={handleDeleteMicrotask}
            />
          )}

          {activeView === 'kanban' && (
            <KanbanView
              tasks={filteredTasks}
              microtasks={snapshot.microtasks}
              projects={snapshot.projects}
              onSelectTask={(task) => setZoomTaskId(task.id)}
              onUpdateTaskStatus={handleUpdateTaskStatus}
              onQuickAddTask={handleQuickAddTask}
            />
          )}

          {activeView === 'upcoming' && (
            <UpcomingView
              tasks={filteredTasks}
              microtasks={snapshot.microtasks}
              projects={snapshot.projects}
              onSelectTask={(task) => setZoomTaskId(task.id)}
              onToggleTaskComplete={handleToggleTaskComplete}
            />
          )}

          {activeView === 'flow' && <FlowView />}
        </main>
      </div>

      {/* On-Demand Alex Voice Drawer */}
      {isVoiceDrawerOpen && (
        <AlexVoiceIndicator
          className="fixed bottom-5 right-5 z-40 w-80 sm:w-96"
          defaultExpanded={true}
          onCommandExecuted={(cmd) => {
            if (cmd.type === 'add_task' && cmd.params?.title) {
              handleQuickAddTask('todo', cmd.params.title, cmd.params.priority || 'medium');
            } else if (cmd.type === 'mark_done' && cmd.params?.query) {
              const target = allTasks.find((t) =>
                t.title.toLowerCase().includes(cmd.params.query!.toLowerCase())
              );
              if (target) handleToggleTaskComplete(target.id);
            }
          }}
        />
      )}

      {/* Modals */}
      <TaskZoomModal
        task={zoomTask}
        microtasks={snapshot.microtasks}
        isOpen={!!zoomTaskId}
        onClose={() => setZoomTaskId(null)}
        onUpdateTask={(updated) => upsertTask(updated)}
        onAddMicrotask={handleAddMicrotask}
        onToggleMicrotask={toggleMicrotask}
        onDeleteMicrotask={handleDeleteMicrotask}
        onOpenCodeEditor={(task) => {
          setZoomTaskId(null);
          setCodeTaskId(task.id);
        }}
      />

      <SyncModal
        isOpen={isSyncModalOpen}
        onClose={() => setIsSyncModalOpen(false)}
        roomId={account.roomId}
        roomPassword={account.roomPassword}
        onUpdateConfig={handleUpdateSyncConfig}
        peers={peers}
        isConnected={syncStatus.connected}
        onConnect={() =>
          connectToRoom({ roomId: account.roomId, password: account.roomPassword })
        }
        onDisconnect={() => disconnectRoom()}
      />

      <AppearanceModal
        isOpen={isAppearanceOpen}
        onClose={() => setIsAppearanceOpen(false)}
        theme={theme}
        onSetTheme={setTheme}
      />

      <CodeEditorDrawer
        isOpen={!!codeTaskId}
        task={codeTask}
        onClose={() => setCodeTaskId(null)}
        onSave={(updated) => upsertTask(updated)}
      />
    </div>
  );
}

import React from 'react';
import {
  Search,
  LayoutDashboard,
  ListTree,
  KanbanSquare,
  Calendar,
  Network,
  Wifi,
  WifiOff,
  Mic,
  Sun,
  Moon,
  Type,
  LogOut,
  Menu,
  Sparkles,
} from 'lucide-react';

export type AppView = 'dashboard' | 'list' | 'kanban' | 'upcoming' | 'flow';

interface HeaderProps {
  activeView: AppView;
  onViewChange: (view: AppView) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  syncStatus: {
    connected: boolean;
    roomId: string;
    peerCount: number;
    encrypted?: boolean;
  };
  onOpenSync: () => void;
  isVoiceDrawerOpen: boolean;
  onToggleVoiceDrawer: () => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onOpenAppearance: () => void;
  onSignOut: () => void;
  onToggleMobileSidebar?: () => void;
  accountName?: string;
}

export const Header: React.FC<HeaderProps> = ({
  activeView,
  onViewChange,
  searchQuery,
  onSearchChange,
  syncStatus,
  onOpenSync,
  isVoiceDrawerOpen,
  onToggleVoiceDrawer,
  theme,
  onToggleTheme,
  onOpenAppearance,
  onSignOut,
  onToggleMobileSidebar,
  accountName,
}) => {
  const views: { id: AppView; label: string; icon: React.FC<{ className?: string }> }[] = [
    { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
    { id: 'list', label: 'Tasks', icon: ListTree },
    { id: 'kanban', label: 'Board', icon: KanbanSquare },
    { id: 'upcoming', label: 'Timeline', icon: Calendar },
    { id: 'flow', label: 'Flow', icon: Network },
  ];

  return (
    <header className="h-14 border-b border-slate-200 dark:border-slate-800/80 bg-white/90 dark:bg-[#0d1017]/90 backdrop-blur-xl px-4 lg:px-6 sticky top-0 z-40 flex items-center justify-between gap-3 select-none transition-colors">
      <div className="flex items-center gap-3">
        {onToggleMobileSidebar && (
          <button
            type="button"
            onClick={onToggleMobileSidebar}
            className="md:hidden p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Toggle sidebar"
          >
            <Menu className="w-4 h-4" />
          </button>
        )}

        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-600 dark:text-cyan-400">
            <Sparkles className="w-4 h-4" />
          </div>
          <span className="font-bold text-xl tracking-tight text-slate-900 dark:text-slate-100">
            Synapse
          </span>
        </div>

        <nav className="hidden lg:flex items-center bg-slate-100 dark:bg-[#141923] p-1 rounded-xl border border-slate-200/80 dark:border-slate-800 ml-3">
          {views.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeView === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => onViewChange(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 ${
                  isActive
                    ? 'bg-white dark:bg-[#1d2433] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-cyan-600 dark:text-cyan-400' : ''}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="flex-1 max-w-xs hidden sm:block">
        <div className="relative flex items-center">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search tasks..."
            className="w-full bg-slate-100 dark:bg-[#141923] border border-slate-200 dark:border-slate-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-cyan-500 transition-colors"
          />
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div className="lg:hidden">
          <select
            value={activeView}
            onChange={(e) => onViewChange(e.target.value as AppView)}
            aria-label="Select view"
            className="bg-slate-100 dark:bg-[#141923] border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-slate-200 rounded-lg px-2 py-1.5 focus:outline-none"
          >
            {views.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>
        </div>

        <button
          onClick={onOpenSync}
          title="Sync & Pairing"
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-medium transition-colors ${
            syncStatus.connected
              ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300'
              : 'bg-slate-100 dark:bg-[#141923] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
          }`}
        >
          {syncStatus.connected ? (
            <>
              <Wifi className="w-3.5 h-3.5 text-emerald-500" />
              <span className="hidden md:inline">
                {syncStatus.peerCount > 0 ? `${syncStatus.peerCount} Peers` : 'Synced'}
              </span>
            </>
          ) : (
            <>
              <WifiOff className="w-3.5 h-3.5 text-slate-400" />
              <span className="hidden md:inline">Offline</span>
            </>
          )}
        </button>

        <button
          onClick={onToggleVoiceDrawer}
          title="Alex Voice Assistant"
          className={`p-2 rounded-xl border text-xs transition-colors ${
            isVoiceDrawerOpen
              ? 'bg-purple-50 dark:bg-purple-950/40 border-purple-300 dark:border-purple-700 text-purple-600 dark:text-purple-300'
              : 'bg-slate-100 dark:bg-[#141923] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          <Mic className="w-4 h-4" />
        </button>

        <button
          onClick={onOpenAppearance}
          title="Fonts & Appearance"
          className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#141923] text-slate-600 dark:text-slate-300 hover:border-cyan-500/50 transition-colors"
        >
          <Type className="w-4 h-4" />
        </button>

        <button
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#141923] text-slate-600 dark:text-slate-300 hover:border-cyan-500/50 transition-colors"
        >
          {theme === 'dark' ? (
            <Sun className="w-4 h-4 text-amber-400" />
          ) : (
            <Moon className="w-4 h-4 text-slate-700" />
          )}
        </button>

        <button
          onClick={onSignOut}
          title={accountName ? `Signed in as ${accountName} — Switch account` : 'Switch account'}
          className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#141923] text-slate-600 dark:text-slate-400 hover:text-rose-500 dark:hover:text-rose-400 transition-colors"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};

export default Header;

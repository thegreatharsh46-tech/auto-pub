import React from 'react';
import { 
  LayoutDashboard, 
  ListRestart, 
  Video, 
  Activity, 
  Settings, 
  Tv
} from 'lucide-react';
import { motion } from 'motion/react';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  systemHealth: { python: boolean; ytdlp: boolean; ffmpeg: boolean } | null;
  accountsCount: number;
}

export default function Sidebar({ activeTab, setActiveTab, systemHealth, accountsCount }: SidebarProps) {
  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', shortLabel: 'Home', icon: <LayoutDashboard size={18} /> },
    { id: 'rules', label: 'Automation Rules', shortLabel: 'Rules', icon: <ListRestart size={18} /> },
    { id: 'videos', label: 'Video Manager', shortLabel: 'Videos', icon: <Video size={18} /> },
    { id: 'logs', label: 'Activity Logs', shortLabel: 'Logs', icon: <Activity size={18} /> },
    { id: 'settings', label: 'System Settings', shortLabel: 'Settings', icon: <Settings size={18} /> },
  ];

  const allHealthy = systemHealth?.python && systemHealth?.ytdlp && systemHealth?.ffmpeg;

  return (
    <>
      {/* Mobile Top Bar */}
      <header className="flex md:hidden sticky top-0 left-0 right-0 bg-slate-950 border-b border-slate-900 px-4 py-3.5 items-center justify-between z-40 select-none shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center shadow-md shadow-indigo-600/20">
            <Tv size={16} className="text-white" />
          </div>
          <div>
            <h1 className="font-display font-bold text-base text-white leading-none tracking-tight">AutoPub</h1>
            <span className="text-[9px] font-mono text-indigo-400 font-bold uppercase tracking-widest leading-none">YouTube</span>
          </div>
        </div>

        {/* Small health light */}
        <div className="flex items-center gap-1.5 px-2.5 py-1 bg-slate-900/50 border border-slate-800 rounded-full">
          <span className="text-[10px] font-mono text-slate-400 font-medium">Status:</span>
          <span className={`h-2 w-2 rounded-full ${allHealthy ? 'bg-emerald-500' : 'bg-red-500 animate-pulse'}`} />
        </div>
      </header>

      {/* Desktop Persistent Sidebar */}
      <aside id="app-sidebar" className="hidden md:flex w-64 bg-slate-950 border-r border-slate-800 flex-col h-screen select-none shrink-0">
        {/* Header / Brand */}
        <div className="p-6 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-indigo-600 rounded-lg flex items-center justify-center shadow-lg shadow-indigo-600/30">
              <Tv size={20} className="text-white" />
            </div>
            <div>
              <h1 className="font-display font-bold text-lg text-white leading-tight tracking-tight">AutoPub</h1>
              <span className="text-[10px] font-mono text-indigo-400 font-bold uppercase tracking-widest">YouTube Engine</span>
            </div>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 p-4 space-y-1.5 overflow-y-auto font-sans">
          {menuItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                id={`sidebar-tab-${item.id}`}
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-sans text-sm font-medium transition-all duration-200 relative ${
                  isActive 
                    ? 'text-indigo-400 font-semibold text-slate-100' 
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60'
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="active-nav"
                    className="absolute inset-0 bg-indigo-600/10 border border-indigo-600/20 rounded-xl"
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                  />
                )}
                <span className={`z-10 transition-colors duration-200 ${isActive ? 'text-indigo-400' : 'text-slate-400 group-hover:text-slate-300'}`}>
                  {item.icon}
                </span>
                <span className="z-10">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Footer / System Status */}
        <div className="p-4 border-t border-slate-800 bg-slate-950/50">
          <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-800/80 space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-[11px] font-mono uppercase tracking-wider text-slate-500">System Health</span>
              <div className="flex gap-1">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
              </div>
            </div>

            <div className="space-y-1.5 font-mono text-[11px]">
              <div className="flex justify-between items-center">
                <span className="text-slate-400">Python 3:</span>
                <span className={`font-semibold ${systemHealth?.python ? 'text-emerald-400' : 'text-red-400 animate-pulse'}`}>
                  {systemHealth?.python ? 'READY' : 'OFFLINE'}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400">yt-dlp:</span>
                <span className={`font-semibold ${systemHealth?.ytdlp ? 'text-emerald-400' : 'text-red-400 animate-pulse'}`}>
                  {systemHealth?.ytdlp ? 'READY' : 'OFFLINE'}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400">ffmpeg:</span>
                <span className={`font-semibold ${systemHealth?.ffmpeg ? 'text-emerald-400' : 'text-red-400 animate-pulse'}`}>
                  {systemHealth?.ffmpeg ? 'READY' : 'OFFLINE'}
                </span>
              </div>
              <div className="flex justify-between items-center pt-1 border-t border-slate-800/60">
                <span className="text-slate-400">Channels linked:</span>
                <span className="text-white font-semibold">{accountsCount}</span>
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Pinned Bottom Navigation Bar */}
      <nav className="flex md:hidden fixed bottom-0 left-0 right-0 h-16 bg-slate-950 border-t border-slate-900 justify-around items-center z-40 select-none pb-safe">
        {menuItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              id={`mobile-tab-${item.id}`}
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center flex-1 py-1 px-1 transition-all relative ${
                isActive ? 'text-indigo-400 font-bold' : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              {isActive && (
                <motion.div
                  layoutId="active-mobile-nav"
                  className="absolute top-0 w-12 h-1 bg-indigo-500 rounded-b-md"
                  transition={{ type: 'spring', stiffness: 350, damping: 25 }}
                />
              )}
              <span className="relative">
                {item.icon}
              </span>
              <span className="text-[10px] tracking-tight mt-1 truncate">
                {item.shortLabel}
              </span>
            </button>
          );
        })}
      </nav>
    </>
  );
}

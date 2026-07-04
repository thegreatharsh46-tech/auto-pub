import React from 'react';
import { 
  Play, 
  CheckCircle2, 
  XCircle, 
  RefreshCw, 
  Activity, 
  Users, 
  Tv,
  ArrowRight,
  TrendingUp,
  Cpu
} from 'lucide-react';
import { motion } from 'motion/react';
import { DashboardStats, SystemHealth } from '../types';

interface DashboardProps {
  stats: DashboardStats | null;
  systemHealth: SystemHealth | null;
  onRefresh: () => void;
  loading: boolean;
  setActiveTab: (tab: string) => void;
}

export default function Dashboard({ stats, systemHealth, onRefresh, loading, setActiveTab }: DashboardProps) {
  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <h2 className="text-3xl font-display font-extrabold text-white tracking-tight">System Dashboard</h2>
          <p className="text-slate-400 mt-1">Real-time status of your YouTube automated republishing pipeline.</p>
        </div>
        <button
          id="btn-refresh-dashboard"
          onClick={onRefresh}
          disabled={loading}
          className="flex items-center gap-2 bg-slate-900 border border-slate-800 hover:bg-slate-800/80 active:bg-slate-800 text-slate-300 font-medium px-4 py-2.5 rounded-xl text-sm transition-all shadow-md cursor-pointer disabled:opacity-50"
        >
          <RefreshCw size={16} className={loading ? "animate-spin text-indigo-400" : "text-slate-400"} />
          Refresh Stats
        </button>
      </div>

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* Videos Processed */}
        <div id="stat-card-processed" className="bg-slate-900 border border-slate-800 p-6 rounded-2xl relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 rounded-full blur-2xl transition-all group-hover:bg-emerald-500/10"></div>
          <div className="flex justify-between items-start">
            <div className="p-3 bg-emerald-500/10 rounded-xl text-emerald-400 border border-emerald-500/10">
              <CheckCircle2 size={24} />
            </div>
            <span className="text-xs font-mono text-emerald-500 bg-emerald-950/40 border border-emerald-900/30 px-2 py-0.5 rounded-full font-semibold">Live</span>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-display font-extrabold text-white tracking-tight">{stats?.videosProcessed ?? 0}</div>
            <div className="text-slate-400 text-xs font-medium uppercase tracking-wider mt-1.5">Videos Published</div>
          </div>
        </div>

        {/* Active Monitoring Rules */}
        <div id="stat-card-rules" className="bg-slate-900 border border-slate-800 p-6 rounded-2xl relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-500/5 rounded-full blur-2xl transition-all group-hover:bg-indigo-500/10"></div>
          <div className="flex justify-between items-start">
            <div className="p-3 bg-indigo-500/10 rounded-xl text-indigo-400 border border-indigo-500/10">
              <Tv size={24} />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-display font-extrabold text-white tracking-tight">{stats?.activeRules ?? 0}</div>
            <div className="text-slate-400 text-xs font-medium uppercase tracking-wider mt-1.5">Active Channel Rules</div>
          </div>
        </div>

        {/* Failed Tasks */}
        <div id="stat-card-failed" className="bg-slate-900 border border-slate-800 p-6 rounded-2xl relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-rose-500/5 rounded-full blur-2xl transition-all group-hover:bg-rose-500/10"></div>
          <div className="flex justify-between items-start">
            <div className="p-3 bg-rose-500/10 rounded-xl text-rose-400 border border-rose-500/10">
              <XCircle size={24} />
            </div>
            {stats && stats.failedCount > 0 && (
              <span className="text-xs font-mono text-rose-500 bg-rose-950/40 border border-rose-900/30 px-2 py-0.5 rounded-full font-semibold">Action Needed</span>
            )}
          </div>
          <div className="mt-4">
            <div className="text-3xl font-display font-extrabold text-white tracking-tight">{stats?.failedCount ?? 0}</div>
            <div className="text-slate-400 text-xs font-medium uppercase tracking-wider mt-1.5">Failed Tasks</div>
          </div>
        </div>

        {/* Connected YouTube Accounts */}
        <div id="stat-card-accounts" className="bg-slate-900 border border-slate-800 p-6 rounded-2xl relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-blue-500/5 rounded-full blur-2xl transition-all group-hover:bg-blue-500/10"></div>
          <div className="flex justify-between items-start">
            <div className="p-3 bg-blue-500/10 rounded-xl text-blue-400 border border-blue-500/10">
              <Users size={24} />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-display font-extrabold text-white tracking-tight">{stats?.connectedAccounts ?? 0}</div>
            <div className="text-slate-400 text-xs font-medium uppercase tracking-wider mt-1.5">Channels Linked</div>
          </div>
        </div>
      </div>

      {/* Main Content Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Quick Launch & Status Guide */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8 relative overflow-hidden">
            <div className="absolute top-0 right-0 p-8 text-slate-800 opacity-25">
              <TrendingUp size={120} />
            </div>
            <span className="text-[11px] font-mono text-indigo-400 uppercase tracking-widest font-bold">Automation Status</span>
            <h3 className="text-2xl font-display font-bold text-white mt-2 leading-tight">Your Pipeline is Ready for Content</h3>
            <p className="text-slate-400 mt-3 text-sm leading-relaxed max-w-xl">
              AutoPub automatically scans monitored channels for new videos, uses Gemini AI to craft viral, search-optimized title/description with perfect hashtag blocks, downloads via high-quality 1080p stream, and publishes to your linked channel.
            </p>

            <div className="mt-8 flex flex-wrap gap-4">
              <button
                id="btn-nav-rules"
                onClick={() => setActiveTab('rules')}
                className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white font-semibold text-sm px-5 py-3 rounded-xl transition-all shadow-lg shadow-indigo-900/30 cursor-pointer"
              >
                Set Up Automation Rules
                <ArrowRight size={16} />
              </button>
              <button
                id="btn-nav-settings"
                onClick={() => setActiveTab('settings')}
                className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 active:bg-slate-900 text-slate-200 font-semibold text-sm px-5 py-3 rounded-xl transition-all cursor-pointer border border-slate-700"
              >
                Configure Settings
              </button>
            </div>
          </div>

          {/* Quick Troubleshooting Guidelines */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8 space-y-4">
            <h4 className="font-display font-bold text-white text-lg">Active Optimization Logic</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-slate-400">
              <div className="p-4 bg-slate-950 border border-slate-800/60 rounded-xl space-y-1">
                <span className="font-semibold text-slate-200 font-sans block text-sm">Gemini SEO Integration</span>
                <p className="leading-relaxed">Rewrites metadata dynamically for peak Click-Through-Rate. Appends viral hashtags block automatically to any description.</p>
              </div>
              <div className="p-4 bg-slate-950 border border-slate-800/60 rounded-xl space-y-1">
                <span className="font-semibold text-slate-200 font-sans block text-sm">Self-Cleaning Storage</span>
                <p className="leading-relaxed">Video files are saved to the local server temp directory and instantly deleted upon successful YouTube publication.</p>
              </div>
            </div>
          </div>
        </div>

        {/* System Health Status Panel */}
        <div className="space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-6">
            <div className="flex justify-between items-center pb-4 border-b border-slate-800">
              <h4 className="font-display font-bold text-white text-md flex items-center gap-2">
                <Cpu size={18} className="text-slate-400" />
                Dependencies Diagnostic
              </h4>
              <span className="text-[10px] font-mono text-slate-400 uppercase tracking-widest">Local Node</span>
            </div>

            <div className="space-y-4">
              {/* Python */}
              <div id="diag-python" className="flex items-start justify-between p-3.5 bg-slate-950 border border-slate-800/80 rounded-xl">
                <div className="space-y-1">
                  <span className="text-xs font-semibold text-white block">Python 3 Environment</span>
                  <span className="text-[10px] font-mono text-slate-500 block truncate max-w-[150px]" title={systemHealth?.pythonVersion}>
                    {systemHealth?.pythonVersion || 'Checking...'}
                  </span>
                </div>
                <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${systemHealth?.python ? 'bg-emerald-950/40 text-emerald-400 border border-emerald-900/40' : 'bg-red-950/40 text-red-400 border border-red-900/40 animate-pulse'}`}>
                  {systemHealth?.python ? 'FOUND' : 'MISSING'}
                </span>
              </div>

              {/* yt-dlp */}
              <div id="diag-ytdlp" className="flex items-start justify-between p-3.5 bg-slate-950 border border-slate-800/80 rounded-xl">
                <div className="space-y-1">
                  <span className="text-xs font-semibold text-white block">yt-dlp Package</span>
                  <span className="text-[10px] font-mono text-slate-500 block truncate max-w-[150px]" title={systemHealth?.ytdlpVersion}>
                    {systemHealth?.ytdlpVersion || 'Checking...'}
                  </span>
                </div>
                <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${systemHealth?.ytdlp ? 'bg-emerald-950/40 text-emerald-400 border border-emerald-900/40' : 'bg-red-950/40 text-red-400 border border-red-900/40 animate-pulse'}`}>
                  {systemHealth?.ytdlp ? 'FOUND' : 'MISSING'}
                </span>
              </div>

              {/* FFmpeg */}
              <div id="diag-ffmpeg" className="flex items-start justify-between p-3.5 bg-slate-950 border border-slate-800/80 rounded-xl">
                <div className="space-y-1">
                  <span className="text-xs font-semibold text-white block">FFmpeg Encoder</span>
                  <span className="text-[10px] font-mono text-slate-500 block truncate max-w-[150px]" title={systemHealth?.ffmpegVersion}>
                    {systemHealth?.ffmpegVersion || 'Checking...'}
                  </span>
                </div>
                <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${systemHealth?.ffmpeg ? 'bg-emerald-950/40 text-emerald-400 border border-emerald-900/40' : 'bg-red-950/40 text-red-400 border border-red-900/40 animate-pulse'}`}>
                  {systemHealth?.ffmpeg ? 'FOUND' : 'MISSING'}
                </span>
              </div>
            </div>

            <p className="text-[11px] text-slate-400 leading-relaxed bg-slate-950/40 border border-slate-800/50 p-4 rounded-xl">
              ⚠️ <strong className="text-slate-200">System Warning:</strong> For stable 1080p video processing, make sure FFmpeg is active. If any dependency is missing, you can configure proxies or custom bypass headers in settings.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

import React from 'react';
import { Trash2, RefreshCw, Terminal, AlertTriangle, CheckCircle, Info, HelpCircle } from 'lucide-react';
import { AppLog } from '../types';

interface LogsProps {
  logs: AppLog[];
  onClear: () => Promise<void>;
  onRefresh: () => void;
  loading: boolean;
}

const levelConfigs = {
  INFO: { color: 'text-blue-400', bg: 'bg-blue-950/20', icon: <Info size={12} /> },
  WARN: { color: 'text-amber-400', bg: 'bg-amber-950/20', icon: <AlertTriangle size={12} /> },
  ERROR: { color: 'text-rose-400', bg: 'bg-rose-950/20', icon: <AlertTriangle size={12} /> },
  SUCCESS: { color: 'text-emerald-400', bg: 'bg-emerald-950/20', icon: <CheckCircle size={12} /> },
};

export default function Logs({ logs, onClear, onRefresh, loading }: LogsProps) {
  return (
    <div className="space-y-6 max-w-7xl mx-auto h-[calc(100vh-6rem)] flex flex-col">
      {/* Header */}
      <div className="flex justify-between items-center shrink-0">
        <div>
          <h2 className="text-3xl font-display font-extrabold text-white tracking-tight">System Events Log</h2>
          <p className="text-slate-400 mt-1">Real-time scrolling log of pipeline events, downloads, and uploads.</p>
        </div>
        <div className="flex gap-3">
          <button
            id="btn-clear-logs"
            onClick={onClear}
            disabled={logs.length === 0}
            className="flex items-center gap-2 bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-300 font-medium px-4 py-2.5 rounded-xl text-sm transition-all cursor-pointer disabled:opacity-50"
          >
            <Trash2 size={16} className="text-slate-400" />
            Clear History
          </button>
          <button
            id="btn-refresh-logs"
            onClick={onRefresh}
            disabled={loading}
            className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white font-medium px-4 py-2.5 rounded-xl text-sm transition-all cursor-pointer"
          >
            <RefreshCw size={16} className={loading ? "animate-spin text-white" : "text-white"} />
            Sync Logs
          </button>
        </div>
      </div>

      {/* Terminal View */}
      <div className="flex-1 bg-slate-950 border border-slate-800 rounded-3xl overflow-hidden flex flex-col shadow-2xl relative">
        <div className="bg-slate-900 px-6 py-4.5 border-b border-slate-800 flex justify-between items-center shrink-0 select-none">
          <div className="flex items-center gap-2 text-xs font-mono font-bold text-slate-400 uppercase tracking-wider">
            <Terminal size={14} className="text-indigo-400 animate-pulse" />
            republisher-engine-core.log
          </div>
          <div className="flex gap-1.5">
            <div className="w-3 h-3 rounded-full bg-rose-500/85"></div>
            <div className="w-3 h-3 rounded-full bg-amber-500/85"></div>
            <div className="w-3 h-3 rounded-full bg-emerald-500/85"></div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 font-mono text-xs space-y-3.5 leading-relaxed bg-slate-950 select-text selection:bg-indigo-600/30 selection:text-white">
          {logs.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-slate-500 space-y-2 select-none">
              <Terminal size={24} />
              <span>No logged events. The pipeline will post events dynamically.</span>
            </div>
          ) : (
            logs.map((log) => {
              const config = levelConfigs[log.level] || levelConfigs.INFO;
              const formattedTime = new Date(log.timestamp).toLocaleTimeString();
              
              return (
                <div key={log.id} className="flex items-start gap-3 hover:bg-slate-900/40 py-1 px-1.5 rounded transition-colors group">
                  <span className="text-slate-600 select-none">{formattedTime}</span>
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide shrink-0 ${config.color} ${config.bg} select-none`}>
                    {config.icon}
                    {log.level}
                  </span>
                  <span className="text-slate-500 select-none font-semibold uppercase tracking-wider text-[10px] shrink-0 min-w-[100px] border-r border-slate-900 mr-1">
                    [{log.source}]
                  </span>
                  <span className="text-slate-300 break-all select-text font-normal font-mono">
                    {log.message}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

import React, { useState } from 'react';
import { 
  Download, 
  Sparkles, 
  UploadCloud, 
  CheckCircle, 
  AlertCircle, 
  Search, 
  ExternalLink,
  RefreshCw,
  Play,
  Scissors,
  HelpCircle,
  Plus,
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { VideoItem, VideoStatus, YouTubeAccount, SystemSettings } from '../types';

interface VideoManagerProps {
  videos: VideoItem[];
  accounts: YouTubeAccount[];
  settings?: SystemSettings | null;
  onTriggerRepublish: (id: string) => Promise<void>;
  onToggleShort: (id: string) => Promise<void>;
  onUpdatePrivacy: (id: string, privacyStatus: 'private' | 'unlisted' | 'public') => Promise<void>;
  onRefresh: () => void;
  loading: boolean;
}

const statusConfigs: Record<VideoStatus, { icon: React.ReactNode; color: string; bg: string; label: string }> = {
  DISCOVERED: { 
    icon: <Search size={14} />, 
    color: 'text-slate-400 border-slate-800', 
    bg: 'bg-slate-900/50', 
    label: 'Discovered' 
  },
  DOWNLOADING: { 
    icon: <Download size={14} className="animate-bounce" />, 
    color: 'text-blue-400 border-blue-500/20', 
    bg: 'bg-blue-950/20', 
    label: 'Downloading' 
  },
  REWRITING: { 
    icon: <Sparkles size={14} className="animate-pulse text-purple-400" />, 
    color: 'text-purple-400 border-purple-500/20', 
    bg: 'bg-purple-950/20', 
    label: 'AI Rewriting' 
  },
  UPLOADING: { 
    icon: <UploadCloud size={14} className="animate-bounce text-orange-400" />, 
    color: 'text-orange-400 border-orange-500/20', 
    bg: 'bg-orange-950/20', 
    label: 'Uploading' 
  },
  COMPLETED: { 
    icon: <CheckCircle size={14} />, 
    color: 'text-emerald-400 border-emerald-500/20', 
    bg: 'bg-emerald-950/20', 
    label: 'Completed' 
  },
  FAILED: { 
    icon: <AlertCircle size={14} />, 
    color: 'text-rose-400 border-rose-500/20', 
    bg: 'bg-rose-950/20', 
    label: 'Failed' 
  }
};

export default function VideoManager({ videos, accounts = [], settings, onTriggerRepublish, onToggleShort, onUpdatePrivacy, onRefresh, loading }: VideoManagerProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Modal States for Manual Video Import
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [videoInputs, setVideoInputs] = useState('');
  const [selectedTargetAccountId, setSelectedTargetAccountId] = useState('');
  const [isShort, setIsShort] = useState(false);
  const [autoQueue, setAutoQueue] = useState(true);
  const [privacyStatus, setPrivacyStatus] = useState<'private' | 'unlisted' | 'public'>('private');
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [addSuccess, setAddSuccess] = useState<string | null>(null);

  // Initialize selected channel when accounts load
  React.useEffect(() => {
    if (accounts.length > 0 && !selectedTargetAccountId) {
      setSelectedTargetAccountId(accounts[0].id);
    }
  }, [accounts]);

  const handleAddVideos = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!videoInputs.trim()) {
      setAddError('Please enter at least one YouTube Video URL or ID.');
      return;
    }
    if (!selectedTargetAccountId) {
      setAddError('Please select a target YouTube channel.');
      return;
    }

    setAdding(true);
    setAddError(null);
    setAddSuccess(null);

    const items = videoInputs
      .split(/[\n,]+/)
      .map(item => item.trim())
      .filter(item => item.length > 0);

    let successCount = 0;
    let failMessages: string[] = [];

    for (const item of items) {
      try {
        const res = await fetch('/api/videos/add', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            videoUrlOrId: item,
            targetAccountId: selectedTargetAccountId,
            isShort,
            autoQueue,
            privacyStatus,
          }),
        });

        const data = await res.json();
        if (res.ok) {
          successCount++;
        } else {
          failMessages.push(`"${item}": ${data.error || 'Unknown error'}`);
        }
      } catch (err) {
        failMessages.push(`"${item}": Network error`);
      }
    }

    setAdding(false);
    if (successCount > 0) {
      setAddSuccess(`Successfully added ${successCount} video(s) to pipeline!`);
      setVideoInputs('');
      onRefresh();
    }

    if (failMessages.length > 0) {
      setAddError(`Failed to add some items:\n${failMessages.join('\n')}`);
    }
  };

  const filteredVideos = videos.filter(video => {
    const matchesSearch = 
      video.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (video.newTitle && video.newTitle.toLowerCase().includes(searchTerm.toLowerCase())) ||
      video.youtubeId.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = statusFilter === 'all' || video.status === statusFilter;
    
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-1 sm:px-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-display font-extrabold text-white tracking-tight">Video Lifecycle Manager</h2>
          <p className="text-slate-400 text-xs sm:text-sm mt-1">Track content through discovery, AI optimization, and publication phases.</p>
          {settings?.autoClearHistory && (
            <div className="flex items-center gap-1.5 mt-2 bg-indigo-950/40 text-indigo-400 border border-indigo-900/40 px-3 py-1.5 rounded-xl text-[11px] font-mono w-fit">
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse" />
              <span>Auto-clear completed history active ({settings.autoClearDelay || 30}m delay)</span>
            </div>
          )}
        </div>
        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          <button
            id="btn-open-add-video-modal"
            onClick={() => {
              setAddError(null);
              setAddSuccess(null);
              setIsAddModalOpen(true);
            }}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white font-semibold px-4 py-2.5 rounded-xl text-sm transition-all cursor-pointer shadow-lg shadow-indigo-600/15"
          >
            <Plus size={16} />
            Add Videos
          </button>
          
          <button
            id="btn-refresh-videos"
            onClick={onRefresh}
            disabled={loading}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-slate-900 border border-slate-800 hover:bg-slate-800/80 active:bg-slate-800 text-slate-300 font-medium px-4 py-2.5 rounded-xl text-sm transition-all cursor-pointer"
          >
            <RefreshCw size={16} className={loading ? "animate-spin text-indigo-400" : "text-slate-400"} />
            Sync Videos
          </button>
        </div>
      </div>

      {/* Filters Panel */}
      <div className="flex flex-col sm:flex-row gap-4 p-5 bg-slate-900 border border-slate-800 rounded-2xl shadow-md">
        {/* Search */}
        <div className="flex-1 relative">
          <Search className="absolute left-3.5 top-3.5 text-slate-500" size={16} />
          <input
            id="input-search-videos"
            type="text"
            placeholder="Search by video title or original YouTube ID..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2.5 pl-11 pr-4 text-sm text-white focus:outline-none focus:ring-1 focus:ring-indigo-500 font-sans"
          />
        </div>

        {/* Status Filter */}
        <div className="w-full sm:w-56">
          <select
            id="select-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2.5 px-4 text-sm text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
          >
            <option value="all">All Lifecycles</option>
            <option value="DISCOVERED">Discovered</option>
            <option value="DOWNLOADING">Downloading</option>
            <option value="REWRITING">AI Rewriting</option>
            <option value="UPLOADING">Uploading</option>
            <option value="COMPLETED">Completed</option>
            <option value="FAILED">Failed</option>
          </select>
        </div>
      </div>

      {/* Video Content Grid/Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-xl">
        {filteredVideos.length === 0 ? (
          <div className="p-16 text-center space-y-4">
            <div className="w-16 h-16 bg-slate-800/50 text-slate-500 rounded-full flex items-center justify-center mx-auto">
              <UploadCloud size={28} />
            </div>
            <div className="max-w-sm mx-auto space-y-2">
              <h4 className="font-bold text-white text-lg">No Videos Tracked</h4>
              <p className="text-slate-400 text-sm">
                No videos match your search or filters. If you just created a rule, wait a few moments or click sync.
              </p>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/40 text-slate-400 text-xs font-mono uppercase tracking-widest">
                  <th className="px-6 py-4.5 font-medium">Video Details</th>
                  <th className="px-6 py-4.5 font-medium">Channel Route</th>
                  <th className="px-6 py-4.5 font-medium">Shorts Toggle</th>
                  <th className="px-6 py-4.5 font-medium">Privacy</th>
                  <th className="px-6 py-4.5 font-medium">Current Status</th>
                  <th className="px-6 py-4.5 font-medium">Pipeline Progress</th>
                  <th className="px-6 py-4.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                <AnimatePresence>
                  {filteredVideos.map((video) => {
                    const config = statusConfigs[video.status] || statusConfigs.DISCOVERED;
                    const canManuallyTrigger = video.status === 'DISCOVERED' || video.status === 'FAILED';

                    return (
                      <motion.tr
                        key={video.id}
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className="hover:bg-slate-800/10 transition-colors"
                      >
                        {/* Details */}
                        <td className="px-6 py-4 max-w-sm">
                          <div className="space-y-1">
                            <span className="font-semibold text-slate-200 block text-sm leading-snug truncate" title={video.newTitle || video.title}>
                              {video.newTitle || video.title}
                            </span>
                            {video.newTitle && (
                              <span className="text-xs text-slate-500 block truncate" title={`Original: ${video.title}`}>
                                Original: {video.title}
                              </span>
                            )}
                            <div className="flex items-center gap-2 pt-1">
                              <span className="text-[10px] font-mono text-slate-500">
                                ID: {video.youtubeId}
                              </span>
                              <a
                                href={`https://youtube.com/watch?v=${video.youtubeId}`}
                                target="_blank"
                                rel="noreferrer"
                                className="text-slate-500 hover:text-indigo-400"
                                title="View original on YouTube"
                              >
                                <ExternalLink size={10} />
                              </a>
                            </div>
                          </div>
                        </td>

                        {/* Channel Route */}
                        <td className="px-6 py-4">
                          <div className="text-xs space-y-1">
                            <div className="text-slate-300 font-medium">
                              From: <span className="text-slate-400 font-normal">{video.sourceChannel}</span>
                            </div>
                            <div className="text-indigo-400 font-medium">
                              To: <span className="text-slate-400 font-normal">{video.targetAccountName}</span>
                            </div>
                          </div>
                        </td>

                        {/* Shorts flag */}
                        <td className="px-6 py-4">
                          <button
                            id={`btn-toggle-short-${video.id}`}
                            onClick={() => onToggleShort(video.id)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                              video.isShort
                                ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20'
                                : 'bg-slate-950 border border-slate-850 text-slate-500 hover:text-slate-300'
                            }`}
                            title="Toggles whether this is a Short (affects AI SEO prompts)"
                          >
                            <Scissors size={12} />
                            {video.isShort ? '#shorts' : 'Standard'}
                          </button>
                        </td>

                        {/* Privacy Selection */}
                        <td className="px-6 py-4">
                          <select
                            id={`select-privacy-${video.id}`}
                            value={video.privacyStatus || 'private'}
                            onChange={(e) => onUpdatePrivacy(video.id, e.target.value as 'private' | 'unlisted' | 'public')}
                            className="bg-slate-950 border border-slate-850 hover:border-slate-800 text-xs text-slate-300 font-semibold rounded-lg px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer transition-colors"
                          >
                            <option value="private">Private</option>
                            <option value="unlisted">Unlisted</option>
                            <option value="public">Public</option>
                          </select>
                        </td>

                        {/* Status */}
                        <td className="px-6 py-4">
                          <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold tracking-wide ${config.color} ${config.bg}`}>
                            {config.icon}
                            {config.label}
                          </span>
                          {video.status === 'FAILED' && video.error && (
                            <div className="text-[10px] text-rose-500 font-mono mt-1.5 max-w-[180px] break-words leading-relaxed" title={video.error}>
                              Err: {video.error}
                            </div>
                          )}
                        </td>

                        {/* Progress */}
                        <td className="px-6 py-4">
                          <div className="w-36 space-y-1.5">
                            <div className="flex justify-between items-center text-[10px] font-mono text-slate-500">
                              <span>{video.status.toLowerCase()}</span>
                              <span className="font-bold text-slate-300">{video.progress}%</span>
                            </div>
                            <div className="w-full h-1.5 bg-slate-950 rounded-full overflow-hidden border border-slate-800/40">
                              <div 
                                className={`h-full rounded-full transition-all duration-300 ${
                                  video.status === 'FAILED' 
                                    ? 'bg-rose-500' 
                                    : video.status === 'COMPLETED' 
                                      ? 'bg-emerald-500' 
                                      : 'bg-indigo-500'
                                }`}
                                style={{ width: `${video.progress}%` }}
                              />
                            </div>
                          </div>
                        </td>

                        {/* Action buttons */}
                        <td className="px-6 py-4 text-right">
                          {video.publishedUrl ? (
                            <a
                              id={`link-view-republished-${video.id}`}
                              href={video.publishedUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-indigo-400 hover:text-indigo-300 text-xs font-bold bg-indigo-950/20 border border-indigo-900/30 px-3 py-1.5 rounded-lg transition-all"
                            >
                              View Live
                              <ExternalLink size={12} />
                            </a>
                          ) : (
                            <button
                              id={`btn-republish-video-${video.id}`}
                              onClick={() => onTriggerRepublish(video.id)}
                              disabled={!canManuallyTrigger}
                              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold border transition-all ${
                                canManuallyTrigger
                                  ? 'bg-slate-950 border-slate-800 hover:border-slate-700 hover:bg-slate-900 text-slate-200 cursor-pointer active:bg-slate-950'
                                  : 'bg-slate-900/40 border-slate-900/30 text-slate-600 cursor-not-allowed'
                              }`}
                            >
                              <Play size={10} />
                              Republish
                            </button>
                          )}
                        </td>
                      </motion.tr>
                    );
                  })}
                </AnimatePresence>
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Video Modal */}
      <AnimatePresence>
        {isAddModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsAddModalOpen(false)}
              className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            />

            {/* Modal Content */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="relative w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl overflow-hidden z-10 text-left"
            >
              <div className="flex justify-between items-center pb-4 border-b border-slate-800 select-none">
                <div>
                  <h3 className="text-lg font-display font-bold text-white flex items-center gap-2">
                    <Plus className="text-indigo-400" size={20} />
                    Add Videos to Pipeline
                  </h3>
                  <p className="text-slate-400 text-xs mt-1">Import one or more YouTube videos to optimize and republish.</p>
                </div>
                <button
                  onClick={() => setIsAddModalOpen(false)}
                  className="p-1.5 text-slate-500 hover:text-white hover:bg-slate-800 rounded-lg transition-all"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleAddVideos} className="mt-5 space-y-4">
                {/* Selected target channel */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-mono uppercase tracking-wider text-slate-400 font-semibold">
                    Target YouTube Channel
                  </label>
                  {accounts.length === 0 ? (
                    <div className="p-3 bg-red-950/20 border border-red-900/30 rounded-xl text-xs text-red-400 leading-relaxed">
                      No connected YouTube accounts. Please go to the <strong>Settings</strong> tab and link a channel first.
                    </div>
                  ) : (
                    <select
                      id="select-add-target-account"
                      value={selectedTargetAccountId}
                      onChange={(e) => setSelectedTargetAccountId(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 px-4 text-sm text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    >
                      <option value="">-- Choose Channel --</option>
                      {accounts.map(acc => (
                        <option key={acc.id} value={acc.id}>{acc.name} ({acc.email})</option>
                      ))}
                    </select>
                  )}
                </div>

                {/* Videos input */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-mono uppercase tracking-wider text-slate-400 font-semibold flex justify-between">
                    <span>YouTube URLs or IDs</span>
                    <span className="text-[10px] text-slate-500 font-normal">One per line or comma-separated</span>
                  </label>
                  <textarea
                    id="textarea-add-videos"
                    rows={4}
                    placeholder="https://www.youtube.com/watch?v=dQw4w9WgXcQ&#10;https://youtu.be/shorts/yX8yrOAjfKM&#10;oHg5SJYRHA0"
                    value={videoInputs}
                    onChange={(e) => setVideoInputs(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs font-mono text-white focus:outline-none focus:ring-1 focus:ring-indigo-500 leading-relaxed"
                  />
                </div>

                {/* Upload Privacy Selection */}
                <div className="space-y-2">
                  <label className="block text-xs font-mono uppercase tracking-wider text-slate-400 font-semibold">
                    Republish Privacy Status
                  </label>
                  <select
                    id="select-add-video-privacy"
                    value={privacyStatus}
                    onChange={(e) => setPrivacyStatus(e.target.value as 'private' | 'unlisted' | 'public')}
                    className="w-full bg-slate-950 border border-slate-850 rounded-xl py-3 px-4 text-xs font-medium text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
                  >
                    <option value="private">Private (Only you can view, safe for drafts)</option>
                    <option value="unlisted">Unlisted (Anyone with link can view)</option>
                    <option value="public">Public (Immediately live on your feed)</option>
                  </select>
                </div>

                {/* Shorts and auto queue checkboxes */}
                <div className="grid grid-cols-2 gap-4 pt-1">
                  <label className="flex items-start gap-3 p-3 bg-slate-950 border border-slate-850 rounded-xl cursor-pointer hover:border-slate-800 transition-colors">
                    <input
                      id="checkbox-add-is-short"
                      type="checkbox"
                      checked={isShort}
                      onChange={(e) => setIsShort(e.target.checked)}
                      className="mt-0.5 rounded border-slate-800 text-indigo-600 focus:ring-indigo-500/20 bg-slate-900 h-4 w-4"
                    />
                    <div>
                      <span className="block text-xs font-semibold text-slate-200">Format as Shorts</span>
                      <span className="block text-[10px] text-slate-500 mt-0.5">Force vertical / under 60s crop</span>
                    </div>
                  </label>

                  <label className="flex items-start gap-3 p-3 bg-slate-950 border border-slate-850 rounded-xl cursor-pointer hover:border-slate-800 transition-colors">
                    <input
                      id="checkbox-add-auto-queue"
                      type="checkbox"
                      checked={autoQueue}
                      onChange={(e) => setAutoQueue(e.target.checked)}
                      className="mt-0.5 rounded border-slate-800 text-indigo-600 focus:ring-indigo-500/20 bg-slate-900 h-4 w-4"
                    />
                    <div>
                      <span className="block text-xs font-semibold text-slate-200">Start Pipeline</span>
                      <span className="block text-[10px] text-slate-500 mt-0.5">Queue downloading immediately</span>
                    </div>
                  </label>
                </div>

                {/* Messages */}
                {addSuccess && (
                  <div className="p-3 bg-emerald-950/20 border border-emerald-900/30 rounded-xl text-xs text-emerald-400">
                    {addSuccess}
                  </div>
                )}
                {addError && (
                  <div className="p-3 bg-red-950/20 border border-red-900/30 rounded-xl text-xs text-red-400 whitespace-pre-line max-h-24 overflow-y-auto">
                    {addError}
                  </div>
                )}

                {/* Submit actions */}
                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsAddModalOpen(false)}
                    className="flex-1 bg-slate-950 hover:bg-slate-850 text-slate-400 font-semibold text-xs py-3 rounded-xl border border-slate-800 transition-all"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={adding || accounts.length === 0}
                    className="flex-1 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white font-semibold text-xs py-3 rounded-xl transition-all shadow-md cursor-pointer disabled:opacity-50"
                  >
                    {adding ? 'Importing...' : 'Add Videos'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

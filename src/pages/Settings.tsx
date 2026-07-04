import React, { useState, useEffect } from 'react';
import { 
  Link2, 
  Trash2, 
  ShieldAlert, 
  Save, 
  HelpCircle, 
  FileCode, 
  Youtube, 
  AlertCircle, 
  Loader2,
  RefreshCw,
  Cpu,
  CheckCircle2,
  Lock
} from 'lucide-react';
import { YouTubeAccount, SystemSettings, SystemHealth } from '../types';

interface SettingsProps {
  accounts: YouTubeAccount[];
  settings: SystemSettings | null;
  systemHealth: SystemHealth | null;
  onConnectYouTube: () => Promise<void>;
  onDisconnectYouTube: (id: string) => Promise<void>;
  onSaveSettings: (settingsData: Partial<SystemSettings>) => Promise<void>;
  onRunDiagnostics: () => Promise<void>;
  loading: boolean;
}

export default function Settings({
  accounts,
  settings,
  systemHealth,
  onConnectYouTube,
  onDisconnectYouTube,
  onSaveSettings,
  onRunDiagnostics,
  loading
}: SettingsProps) {
  // Local settings states
  const [downloadQuality, setDownloadQuality] = useState<'720p' | '1080p'>('1080p');
  const [concurrentUploadLimit, setConcurrentUploadLimit] = useState(1);
  const [retryInterval, setRetryInterval] = useState(15);
  const [proxyUrl, setProxyUrl] = useState('');
  const [cookiesContent, setCookiesContent] = useState('');
  const [geminiModel, setGeminiModel] = useState('gemini-3.5-flash');
  const [clientId, setClientId] = useState('');
  const [clientSecret, setClientSecret] = useState('');
  const [autoClearHistory, setAutoClearHistory] = useState(false);
  const [autoClearDelay, setAutoClearDelay] = useState(30);
  const [saving, setSaving] = useState(false);

  // Load states from settings prop
  useEffect(() => {
    if (settings) {
      setDownloadQuality(settings.downloadQuality || '1080p');
      setConcurrentUploadLimit(settings.concurrentUploadLimit || 1);
      setRetryInterval(settings.retryInterval || 15);
      setProxyUrl(settings.proxyUrl || '');
      setCookiesContent(settings.cookiesContent || '');
      setGeminiModel(settings.geminiModel || 'gemini-3.5-flash');
      setClientId(settings.clientId || '');
      setClientSecret(settings.clientSecret || '');
      setAutoClearHistory(!!settings.autoClearHistory);
      setAutoClearDelay(settings.autoClearDelay !== undefined ? settings.autoClearDelay : 30);
    }
  }, [settings]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveSettings({
        downloadQuality,
        concurrentUploadLimit,
        retryInterval,
        proxyUrl,
        cookiesContent,
        geminiModel,
        clientId,
        clientSecret,
        autoClearHistory,
        autoClearDelay,
      });
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-16">
      {/* Header */}
      <div>
        <h2 className="text-3xl font-display font-extrabold text-white tracking-tight">System Settings</h2>
        <p className="text-slate-400 mt-1">Configure credentials, download quality limits, proxies, and diagnostics.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left side: Credentials & Integrations */}
        <div className="lg:col-span-2 space-y-8">
          
          {/* Target Account OAuth connection */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 md:p-8 space-y-6">
            <div className="flex justify-between items-center pb-4 border-b border-slate-800">
              <div>
                <h3 className="text-lg font-display font-bold text-white flex items-center gap-2">
                  <Youtube className="text-indigo-400" size={20} />
                  Connected YouTube Channels
                </h3>
                <p className="text-slate-400 text-xs mt-1">Add or remove target channels used for automatic uploads.</p>
              </div>
              <button
                id="btn-oauth-connect"
                type="button"
                onClick={onConnectYouTube}
                disabled={loading}
                className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white font-semibold text-xs px-4 py-2.5 rounded-xl transition-all shadow-md cursor-pointer disabled:opacity-50"
              >
                <Link2 size={14} />
                Connect Channel
              </button>
            </div>

            {/* Explanatory note */}
            <div className="p-4 bg-slate-950 border border-slate-850 rounded-2xl flex items-start gap-3">
              <Lock className="text-indigo-400 shrink-0 mt-0.5" size={16} />
              <div className="text-xs text-slate-400 leading-relaxed">
                <strong className="text-slate-200 block mb-1">Google OAuth Configuration Requirement:</strong>
                Ensure that you have configured your Google Cloud Console Web OAuth client with the authorized redirect URI. If you see redirect errors, double-check your credentials setup.
              </div>
            </div>

            {/* List connected channels */}
            {accounts.length === 0 ? (
              <div className="p-8 text-center text-slate-500 text-xs font-mono select-none">
                No YouTube channels linked. Click "Connect Channel" above to authenticate.
              </div>
            ) : (
              <div className="space-y-3">
                {accounts.map((acc) => (
                  <div key={acc.id} className="flex items-center justify-between p-4 bg-slate-950 border border-slate-850 rounded-2xl">
                    <div className="flex items-center gap-3">
                      {acc.avatarUrl ? (
                        <img src={acc.avatarUrl} alt="" referrerPolicy="no-referrer" className="w-9 h-9 rounded-full border border-slate-800" />
                      ) : (
                        <div className="w-9 h-9 bg-slate-850 rounded-full flex items-center justify-center font-bold text-slate-400 text-xs">YT</div>
                      )}
                      <div>
                        <span className="font-semibold text-slate-200 block text-sm">{acc.name}</span>
                        <span className="text-[10px] font-mono text-slate-500 block truncate max-w-[240px]">ID: {acc.id}</span>
                      </div>
                    </div>

                    <button
                      id={`btn-oauth-disconnect-${acc.id}`}
                      onClick={() => onDisconnectYouTube(acc.id)}
                      className="p-2 text-slate-500 hover:text-indigo-400 hover:bg-slate-900 rounded-lg transition-all cursor-pointer"
                      title="Disconnect Channel"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Configuration Form */}
          <form onSubmit={handleSubmit} className="bg-slate-900 border border-slate-800 rounded-3xl p-6 md:p-8 space-y-6">
            
            {/* Google OAuth Credentials */}
            <div className="pb-4 border-b border-slate-800">
              <h3 className="text-lg font-display font-bold text-white flex items-center gap-2">
                <Lock className="text-indigo-400" size={18} />
                Google OAuth API Credentials
              </h3>
              <p className="text-slate-400 text-xs mt-1">
                Configure your custom YouTube API keys. Get these from your Google Cloud Console.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4">
              <div className="space-y-2">
                <label className="block text-xs font-mono uppercase tracking-wider text-slate-400 font-semibold flex items-center justify-between">
                  <span>Google OAuth Client ID</span>
                  <span className="text-[10px] text-slate-500 font-normal">Saves securely on backend</span>
                </label>
                <input
                  id="input-set-client-id"
                  type="text"
                  placeholder="1234567890-abc123xyz.apps.googleusercontent.com"
                  value={clientId}
                  onChange={(e) => setClientId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 px-4 text-sm text-white focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-mono uppercase tracking-wider text-slate-400 font-semibold">
                  Google OAuth Client Secret
                </label>
                <input
                  id="input-set-client-secret"
                  type="password"
                  placeholder="••••••••••••••••••••••••"
                  value={clientSecret}
                  onChange={(e) => setClientSecret(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 px-4 text-sm text-white focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-slate-800/60" />

            <div className="pb-4 border-b border-slate-800">
              <h3 className="text-lg font-display font-bold text-white">Pipeline Parameters</h3>
              <p className="text-slate-400 text-xs mt-1">Tune queue concurrency, downloads, proxies, and AI parameters.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Quality Settings */}
              <div className="space-y-2">
                <label className="block text-xs font-mono uppercase tracking-wider text-slate-400 font-semibold flex items-center gap-1.5">
                  Download Stream Resolution
                  <HelpCircle size={12} className="text-slate-500 cursor-help" title="High resolution bestvideo formats will be merged via FFmpeg" />
                </label>
                <select
                  id="select-set-quality"
                  value={downloadQuality}
                  onChange={(e) => setDownloadQuality(e.target.value as any)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 px-4 text-sm text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                >
                  <option value="1080p">1080p High-Quality (bestvideo+bestaudio)</option>
                  <option value="720p">720p HD</option>
                </select>
              </div>

              {/* Gemini Model Selector */}
              <div className="space-y-2">
                <label className="block text-xs font-mono uppercase tracking-wider text-slate-400 font-semibold flex items-center gap-1.5">
                  Gemini AI Generation Model
                  <HelpCircle size={12} className="text-slate-500 cursor-help" title="Select which model handles metadata rewriting" />
                </label>
                <select
                  id="select-set-gemini-model"
                  value={geminiModel}
                  onChange={(e) => setGeminiModel(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 px-4 text-sm text-white focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono"
                >
                  <option value="gemini-3.5-flash">gemini-3.5-flash (Default / Fast)</option>
                  <option value="gemini-3.1-pro-preview">gemini-3.1-pro-preview (Advanced)</option>
                </select>
              </div>

              {/* Upload Concurrency Limits */}
              <div className="space-y-2">
                <label className="block text-xs font-mono uppercase tracking-wider text-slate-400 font-semibold">Concurrent Processing Limit</label>
                <select
                  id="select-set-concurrency"
                  value={concurrentUploadLimit}
                  onChange={(e) => setConcurrentUploadLimit(Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 px-4 text-sm text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                >
                  <option value={1}>1 Video at a time (Recommended to prevent CPU spikes)</option>
                  <option value={2}>2 Videos simultaneously</option>
                  <option value={3}>3 Videos simultaneously</option>
                </select>
              </div>

              {/* Retry intervals */}
              <div className="space-y-2">
                <label className="block text-xs font-mono uppercase tracking-wider text-slate-400 font-semibold">Automatic Retry Interval (Minutes)</label>
                <select
                  id="select-set-retry"
                  value={retryInterval}
                  onChange={(e) => setRetryInterval(Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 px-4 text-sm text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                >
                  <option value={15}>15 Minutes</option>
                  <option value={30}>30 Minutes</option>
                  <option value={60}>1 Hour</option>
                </select>
              </div>

              {/* Auto Clear History Toggle */}
              <div className="space-y-2">
                <label className="block text-xs font-mono uppercase tracking-wider text-slate-400 font-semibold">Auto-Clear Video History</label>
                <select
                  id="select-set-autoclear"
                  value={autoClearHistory ? "true" : "false"}
                  onChange={(e) => setAutoClearHistory(e.target.value === "true")}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 px-4 text-sm text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                >
                  <option value="false">Disabled (Keep completed list history)</option>
                  <option value="true">Enabled (Automatically clear completed items)</option>
                </select>
              </div>

              {/* Auto Clear History Delay */}
              <div className="space-y-2">
                <label className="block text-xs font-mono uppercase tracking-wider text-slate-400 font-semibold">Auto-Clear Delay</label>
                <select
                  id="select-set-autoclear-delay"
                  value={autoClearDelay}
                  disabled={!autoClearHistory}
                  onChange={(e) => setAutoClearDelay(Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 px-4 text-sm text-white focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:opacity-40"
                >
                  <option value={5}>5 Minutes (For testing)</option>
                  <option value={15}>15 Minutes</option>
                  <option value={30}>30 Minutes (Recommended)</option>
                  <option value={60}>1 Hour</option>
                  <option value={120}>2 Hours</option>
                  <option value={1440}>24 Hours</option>
                </select>
              </div>

              {/* Proxies Support */}
              <div className="space-y-2 md:col-span-2">
                <label className="block text-xs font-mono uppercase tracking-wider text-slate-400 font-semibold">Residential / Rotating Proxy Server</label>
                <input
                  id="input-set-proxy"
                  type="text"
                  placeholder="http://username:password@proxy-server.com:8080"
                  value={proxyUrl}
                  onChange={(e) => setProxyUrl(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 px-4 text-sm text-white focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono"
                />
                <p className="text-[10px] text-slate-500 leading-relaxed font-mono">
                  Optional. Use to route yt-dlp downloads if your host server IP experiences standard rate limits or blocks from YouTube.
                </p>
              </div>
            </div>

            {/* Cookies.txt editor to bypass bot block */}
            <div className="space-y-2 pt-2">
              <label className="block text-xs font-mono uppercase tracking-wider text-slate-400 font-semibold flex items-center justify-between">
                <span>Bot Bypass (Netscape cookies.txt content)</span>
                <span className="text-[10px] text-slate-500 font-normal">Saves cookies.txt inside the local container</span>
              </label>
              <textarea
                id="textarea-set-cookies"
                rows={5}
                placeholder="# Netscape HTTP Cookie File&#10;.youtube.com&#10;TRUE&#10;/&#10;FALSE&#10;..."
                value={cookiesContent}
                onChange={(e) => setCookiesContent(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-4 text-xs text-white focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono leading-relaxed"
              ></textarea>
              <p className="text-[10px] text-slate-500 leading-relaxed font-mono">
                Pasting your cookies helps bypass YouTube's 'Sign in to confirm you are not a bot' protection. Export cookies from your browser using extensions like 'Get cookies.txt' while logged into YouTube.
              </p>
            </div>

            {/* Save Button */}
            <div className="flex justify-end pt-4 border-t border-slate-800">
              <button
                id="btn-save-settings"
                type="submit"
                disabled={saving}
                className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white font-semibold text-sm px-6 py-3 rounded-xl transition-all shadow-lg shadow-indigo-600/20 cursor-pointer disabled:opacity-50"
              >
                {saving ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save size={16} />
                    Save Configuration
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        {/* Right side: Diagnostics & Stats */}
        <div className="space-y-8">
          
          {/* Diagnostic Widget */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-6">
            <div className="flex justify-between items-center pb-3 border-b border-slate-800">
              <h4 className="font-display font-bold text-white text-md flex items-center gap-2">
                <Cpu size={16} className="text-slate-400" />
                Dependency Diagnostics
              </h4>
              <button
                id="btn-run-diagnostics"
                onClick={onRunDiagnostics}
                disabled={loading}
                className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition cursor-pointer"
                title="Run Diagnostics"
              >
                <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
              </button>
            </div>

            <div className="space-y-4">
              {/* Python */}
              <div className="flex justify-between items-start p-3 bg-slate-950 border border-slate-850 rounded-xl">
                <div>
                  <span className="text-xs font-semibold text-slate-200 block">Python 3 (Platform)</span>
                  <span className="text-[10px] font-mono text-slate-500 block truncate max-w-[150px]" title={systemHealth?.pythonVersion}>
                    {systemHealth?.pythonVersion || 'Checking...'}
                  </span>
                </div>
                {systemHealth?.python ? (
                  <span className="text-[9px] font-mono font-bold bg-emerald-950/40 text-emerald-400 border border-emerald-900/40 px-2 py-0.5 rounded-full uppercase tracking-wider">FOUND</span>
                ) : (
                  <span className="text-[9px] font-mono font-bold bg-red-950/40 text-red-400 border border-red-900/40 px-2 py-0.5 rounded-full uppercase tracking-wider animate-pulse">MISSING</span>
                )}
              </div>

              {/* yt-dlp */}
              <div className="flex justify-between items-start p-3 bg-slate-950 border border-slate-850 rounded-xl">
                <div>
                  <span className="text-xs font-semibold text-slate-200 block">yt-dlp (Downloader)</span>
                  <span className="text-[10px] font-mono text-slate-500 block truncate max-w-[150px]" title={systemHealth?.ytdlpVersion}>
                    {systemHealth?.ytdlpVersion || 'Checking...'}
                  </span>
                </div>
                {systemHealth?.ytdlp ? (
                  <span className="text-[9px] font-mono font-bold bg-emerald-950/40 text-emerald-400 border border-emerald-900/40 px-2 py-0.5 rounded-full uppercase tracking-wider">FOUND</span>
                ) : (
                  <span className="text-[9px] font-mono font-bold bg-red-950/40 text-red-400 border border-red-900/40 px-2 py-0.5 rounded-full uppercase tracking-wider animate-pulse">MISSING</span>
                )}
              </div>

              {/* ffmpeg */}
              <div className="flex justify-between items-start p-3 bg-slate-950 border border-slate-850 rounded-xl">
                <div>
                  <span className="text-xs font-semibold text-slate-200 block">FFmpeg (Merger)</span>
                  <span className="text-[10px] font-mono text-slate-500 block truncate max-w-[150px]" title={systemHealth?.ffmpegVersion}>
                    {systemHealth?.ffmpegVersion || 'Checking...'}
                  </span>
                </div>
                {systemHealth?.ffmpeg ? (
                  <span className="text-[9px] font-mono font-bold bg-emerald-950/40 text-emerald-400 border border-emerald-900/40 px-2 py-0.5 rounded-full uppercase tracking-wider">FOUND</span>
                ) : (
                  <span className="text-[9px] font-mono font-bold bg-red-950/40 text-red-400 border border-red-900/40 px-2 py-0.5 rounded-full uppercase tracking-wider animate-pulse">MISSING</span>
                )}
              </div>

              {/* Storage usage */}
              <div className="p-3 bg-slate-950 border border-slate-850 rounded-xl space-y-1">
                <div className="flex justify-between text-xs text-slate-300 font-semibold">
                  <span>Temp Storage Used</span>
                  <span className="font-mono text-slate-400">{systemHealth?.storageUsed || '0 MB'}</span>
                </div>
                <div className="w-full bg-slate-900 h-1.5 rounded-full overflow-hidden">
                  <div className="bg-indigo-500 h-full rounded-full" style={{ width: '4%' }} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

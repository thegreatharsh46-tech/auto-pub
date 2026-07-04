import React, { useState } from 'react';
import { 
  Plus, 
  Trash2, 
  Youtube, 
  Settings2, 
  PlayCircle, 
  ToggleLeft, 
  ToggleRight, 
  Clock, 
  Monitor,
  AlertCircle,
  HelpCircle,
  Loader2,
  RefreshCw
} from 'lucide-react';
import { motion } from 'motion/react';
import { RepublishRule, YouTubeAccount } from '../types';

interface RulesProps {
  rules: RepublishRule[];
  accounts: YouTubeAccount[];
  onCreateRule: (ruleData: any) => Promise<void>;
  onDeleteRule: (id: string) => Promise<void>;
  onToggleRule: (id: string) => Promise<void>;
  onCheckRule: (id: string) => Promise<void>;
  loading: boolean;
}

export default function Rules({ rules, accounts, onCreateRule, onDeleteRule, onToggleRule, onCheckRule, loading }: RulesProps) {
  const [checkingRules, setCheckingRules] = useState<Record<string, boolean>>({});
  const [showAddModal, setShowAddModal] = useState(false);
  const [sourceChannelId, setSourceChannelId] = useState('');
  const [targetAccountId, setTargetAccountId] = useState('');
  const [frequency, setFrequency] = useState(30);
  const [videoQuality, setVideoQuality] = useState<'720p' | '1080p'>('1080p');
  const [autoPublish, setAutoPublish] = useState(true);
  const [defaultPrivacyStatus, setDefaultPrivacyStatus] = useState<'private' | 'unlisted' | 'public'>('private');
  const [submitting, setSubmitting] = useState(false);

  // Set default target account when modal opens
  const handleOpenAddModal = () => {
    if (accounts.length > 0) {
      setTargetAccountId(accounts[0].id);
    }
    setShowAddModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourceChannelId.trim()) return;
    if (!targetAccountId) return;

    setSubmitting(true);
    try {
      await onCreateRule({
        sourceChannelId: sourceChannelId.trim(),
        targetAccountId,
        frequency,
        videoQuality,
        autoPublish,
        defaultPrivacyStatus,
      });
      // Reset form
      setSourceChannelId('');
      setShowAddModal(false);
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleManualCheck = async (id: string) => {
    setCheckingRules(prev => ({ ...prev, [id]: true }));
    try {
      await onCheckRule(id);
    } catch (err) {
      console.error(err);
    } finally {
      setCheckingRules(prev => ({ ...prev, [id]: false }));
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-display font-extrabold text-white tracking-tight">Automation Rules</h2>
          <p className="text-slate-400 mt-1">Configure automated source channel checks and targeting rules.</p>
        </div>
        <button
          id="btn-add-rule"
          onClick={handleOpenAddModal}
          disabled={accounts.length === 0}
          className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white font-semibold text-sm px-5 py-3 rounded-xl transition-all shadow-lg shadow-indigo-600/20 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Plus size={18} />
          Create New Rule
        </button>
      </div>

      {accounts.length === 0 && (
        <div className="p-6 bg-slate-900 border border-slate-800 rounded-2xl flex items-start gap-4">
          <div className="p-3 bg-indigo-500/10 rounded-xl text-indigo-400">
            <AlertCircle size={24} />
          </div>
          <div>
            <h4 className="font-bold text-white text-md">No connected target channels!</h4>
            <p className="text-slate-400 text-sm mt-1">
              You must first link at least one target YouTube account before creating automation rules. Go to <strong className="text-slate-200">System Settings</strong> to connect your account.
            </p>
          </div>
        </div>
      )}

      {/* Rules List */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-xl">
        {rules.length === 0 ? (
          <div className="p-16 text-center space-y-4">
            <div className="w-16 h-16 bg-slate-800/50 text-slate-500 rounded-full flex items-center justify-center mx-auto">
              <Settings2 size={28} />
            </div>
            <div className="max-w-sm mx-auto space-y-2">
              <h4 className="font-bold text-white text-lg">No Rules Set</h4>
              <p className="text-slate-400 text-sm">
                Add your first source channel rule to automatically monitor and republish high-quality viral content.
              </p>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/40 text-slate-400 text-xs font-mono uppercase tracking-widest">
                  <th className="px-6 py-4.5 font-medium">Source Channel</th>
                  <th className="px-6 py-4.5 font-medium">Target Account</th>
                  <th className="px-6 py-4.5 font-medium">Frequency</th>
                  <th className="px-6 py-4.5 font-medium">Quality</th>
                  <th className="px-6 py-4.5 font-medium">Auto Publish</th>
                  <th className="px-6 py-4.5 font-medium">Default Privacy</th>
                  <th className="px-6 py-4.5 font-medium">Status</th>
                  <th className="px-6 py-4.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {rules.map((rule) => {
                  const targetAcc = accounts.find(a => a.id === rule.targetAccountId);
                  return (
                    <tr key={rule.id} className="hover:bg-slate-800/10 transition-colors">
                      {/* Source */}
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-red-600/10 border border-red-500/20 text-red-500 rounded-lg flex items-center justify-center">
                            <Youtube size={16} />
                          </div>
                          <div>
                            <span className="font-semibold text-slate-200 block text-sm">
                              {rule.sourceChannelName || 'Unknown Channel'}
                            </span>
                            <span className="text-[10px] font-mono text-slate-500 block">
                              ID: {rule.sourceChannelId}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Target */}
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          {targetAcc?.avatarUrl ? (
                            <img src={targetAcc.avatarUrl} alt="" referrerPolicy="no-referrer" className="w-6 h-6 rounded-full" />
                          ) : (
                            <div className="w-6 h-6 bg-slate-800 rounded-full flex items-center justify-center text-[10px] font-bold text-slate-300">YT</div>
                          )}
                          <span className="text-sm font-medium text-slate-300">
                            {targetAcc?.name || 'Missing Channel'}
                          </span>
                        </div>
                      </td>

                      {/* Frequency */}
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center gap-1.5 text-sm text-slate-300">
                          <Clock size={14} className="text-slate-500" />
                          Every {rule.frequency}m
                        </span>
                      </td>

                      {/* Quality */}
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center gap-1.5 text-sm text-slate-300">
                          <Monitor size={14} className="text-slate-500" />
                          {rule.videoQuality}
                        </span>
                      </td>

                      {/* AutoPublish */}
                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] font-mono font-bold uppercase ${
                          rule.autoPublish 
                            ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20' 
                            : 'bg-slate-800 text-slate-400 border border-slate-700'
                        }`}>
                          {rule.autoPublish ? 'AUTO' : 'MANUAL'}
                        </span>
                      </td>

                      {/* Default Privacy */}
                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono uppercase tracking-wide font-semibold ${
                          rule.defaultPrivacyStatus === 'public'
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            : rule.defaultPrivacyStatus === 'unlisted'
                              ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                              : 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                        }`}>
                          {rule.defaultPrivacyStatus || 'private'}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="px-6 py-4">
                        <button
                          id={`btn-toggle-rule-${rule.id}`}
                          onClick={() => onToggleRule(rule.id)}
                          className="flex items-center gap-1.5 hover:opacity-85 cursor-pointer text-left"
                        >
                          {rule.active ? (
                            <>
                              <ToggleRight size={22} className="text-indigo-500" />
                              <span className="text-xs font-semibold text-slate-300">Active</span>
                            </>
                          ) : (
                            <>
                              <ToggleLeft size={22} className="text-slate-500" />
                              <span className="text-xs font-semibold text-slate-500">Paused</span>
                            </>
                          )}
                        </button>
                      </td>

                      {/* Actions */}
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            id={`btn-check-rule-${rule.id}`}
                            onClick={() => handleManualCheck(rule.id)}
                            disabled={checkingRules[rule.id] || !rule.active}
                            className={`p-2 rounded-lg transition-all cursor-pointer ${
                              checkingRules[rule.id] 
                                ? 'text-indigo-400 bg-indigo-500/10'
                                : !rule.active
                                  ? 'text-slate-600 cursor-not-allowed opacity-50'
                                  : 'text-slate-400 hover:text-indigo-400 hover:bg-slate-800'
                            }`}
                            title="Check and republish now (first 4-5 videos)"
                          >
                            <RefreshCw size={16} className={checkingRules[rule.id] ? 'animate-spin' : ''} />
                          </button>
                          <button
                            id={`btn-delete-rule-${rule.id}`}
                            onClick={() => onDeleteRule(rule.id)}
                            className="p-2 text-slate-500 hover:text-red-500 hover:bg-slate-800 rounded-lg transition-all cursor-pointer"
                            title="Delete Rule"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Rule Modal */}
      {showAddModal && (
        <div id="add-rule-modal" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 w-full max-w-lg rounded-3xl p-8 shadow-2xl space-y-6">
            <div className="flex justify-between items-center pb-4 border-b border-slate-800">
              <h3 className="text-xl font-display font-bold text-white flex items-center gap-2">
                <Settings2 size={20} className="text-indigo-400" />
                Create Automation Rule
              </h3>
              <button 
                onClick={() => setShowAddModal(false)} 
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Source Channel ID */}
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <label className="block text-xs font-mono uppercase tracking-wider text-slate-400 font-semibold">Source Channel ID</label>
                  <a 
                    href="https://commentpicker.com/youtube-channel-id.php" 
                    target="_blank" 
                    rel="noreferrer" 
                    className="text-[10px] text-indigo-400 hover:underline flex items-center gap-0.5"
                  >
                    Find Channel ID <HelpCircle size={10} />
                  </a>
                </div>
                <div className="relative">
                  <Youtube className="absolute left-3.5 top-3.5 text-slate-500" size={18} />
                  <input
                    id="input-source-channel-id"
                    type="text"
                    required
                    placeholder="UCxxxxxxxxxxxxxxxxxxxxxxxx"
                    value={sourceChannelId}
                    onChange={(e) => setSourceChannelId(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 pl-11 pr-4 text-sm text-white focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 font-sans"
                  />
                </div>
                <p className="text-[10px] text-slate-500 leading-relaxed font-mono">
                  Usually starts with 'UC'. Enter the unique YouTube channel ID you wish to monitor.
                </p>
              </div>

              {/* Target Channel Connection */}
              <div className="space-y-2">
                <label className="block text-xs font-mono uppercase tracking-wider text-slate-400 font-semibold">Target YouTube Channel</label>
                <select
                  id="select-target-account"
                  required
                  value={targetAccountId}
                  onChange={(e) => setTargetAccountId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 px-4 text-sm text-white focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name} ({acc.id.substring(0, 8)}...)
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-slate-500 leading-relaxed font-mono">
                  Select the linked channel where downloaded content will be republished.
                </p>
              </div>

              {/* Grid: Frequency & Quality */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Frequency */}
                <div className="space-y-2">
                  <label className="block text-xs font-mono uppercase tracking-wider text-slate-400 font-semibold">Check Interval</label>
                  <select
                    id="select-rule-frequency"
                    value={frequency}
                    onChange={(e) => setFrequency(Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 px-4 text-sm text-white focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
                  >
                    <option value={15}>Every 15 Minutes</option>
                    <option value={30}>Every 30 Minutes</option>
                    <option value={60}>Every 1 Hour</option>
                    <option value={180}>Every 3 Hours</option>
                    <option value={360}>Every 6 Hours</option>
                    <option value={720}>Every 12 Hours</option>
                    <option value={1440}>Every 24 Hours</option>
                  </select>
                </div>

                {/* Quality */}
                <div className="space-y-2">
                  <label className="block text-xs font-mono uppercase tracking-wider text-slate-400 font-semibold">Video Quality</label>
                  <select
                    id="select-rule-quality"
                    value={videoQuality}
                    onChange={(e) => setVideoQuality(e.target.value as any)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 px-4 text-sm text-white focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
                  >
                    <option value="1080p">1080p High-Quality</option>
                    <option value="720p">720p HD</option>
                  </select>
                </div>
              </div>

              {/* Default Privacy Status */}
              <div className="space-y-2">
                <label className="block text-xs font-mono uppercase tracking-wider text-slate-400 font-semibold">
                  Default Upload Privacy
                </label>
                <select
                  id="select-rule-default-privacy"
                  value={defaultPrivacyStatus}
                  onChange={(e) => setDefaultPrivacyStatus(e.target.value as 'private' | 'unlisted' | 'public')}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 px-4 text-sm text-white focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
                >
                  <option value="private">Private (Default)</option>
                  <option value="unlisted">Unlisted</option>
                  <option value="public">Public (Immediate Live)</option>
                </select>
                <p className="text-[10px] text-slate-500 leading-relaxed font-mono">
                  The default privacy state for videos republishing under this rule.
                </p>
              </div>

              {/* Auto Publish Toggle */}
              <div className="flex items-center justify-between p-4 bg-slate-950 border border-slate-800/80 rounded-xl">
                <div className="space-y-0.5">
                  <span className="text-xs font-semibold text-white block">Auto Publish Content</span>
                  <span className="text-[10px] text-slate-500 block font-mono">Skip draft phase and publish instantly upon discovery</span>
                </div>
                <button
                  id="btn-toggle-auto-publish"
                  type="button"
                  onClick={() => setAutoPublish(!autoPublish)}
                  className="cursor-pointer"
                >
                  {autoPublish ? (
                    <ToggleRight size={32} className="text-indigo-500" />
                  ) : (
                    <ToggleLeft size={32} className="text-slate-500" />
                  )}
                </button>
              </div>

              {/* Submit Buttons */}
              <div className="pt-4 flex gap-3">
                <button
                  id="btn-rule-cancel"
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 bg-slate-850 hover:bg-slate-800 text-slate-300 font-semibold text-sm py-3 rounded-xl transition-all cursor-pointer border border-slate-800"
                >
                  Cancel
                </button>
                <button
                  id="btn-rule-submit"
                  type="submit"
                  disabled={submitting}
                  className="flex-1 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white font-semibold text-sm py-3 rounded-xl transition-all shadow-lg shadow-indigo-600/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {submitting ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      Activating...
                    </>
                  ) : (
                    <>
                      <PlayCircle size={16} />
                      Activate Rule
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

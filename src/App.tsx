import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import Dashboard from './pages/Dashboard';
import Rules from './pages/Rules';
import VideoManager from './pages/VideoManager';
import Logs from './pages/Logs';
import Settings from './pages/Settings';
import { 
  YouTubeAccount, 
  RepublishRule, 
  VideoItem, 
  AppLog, 
  SystemSettings, 
  SystemHealth, 
  DashboardStats 
} from './types';

export default function App() {
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [accounts, setAccounts] = useState<YouTubeAccount[]>([]);
  const [rules, setRules] = useState<RepublishRule[]>([]);
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [logs, setLogs] = useState<AppLog[]>([]);
  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [systemHealth, setSystemHealth] = useState<SystemHealth | null>(null);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

  // Core fetch functions
  const fetchAccounts = async () => {
    try {
      const res = await fetch('/api/accounts');
      if (res.ok) setAccounts(await res.json());
    } catch (err) {
      console.error('Error fetching accounts:', err);
    }
  };

  const fetchRules = async () => {
    try {
      const res = await fetch('/api/rules');
      if (res.ok) setRules(await res.json());
    } catch (err) {
      console.error('Error fetching rules:', err);
    }
  };

  const fetchVideos = async () => {
    try {
      const res = await fetch('/api/videos');
      if (res.ok) setVideos(await res.json());
    } catch (err) {
      console.error('Error fetching videos:', err);
    }
  };

  const fetchLogs = async () => {
    try {
      const res = await fetch('/api/logs');
      if (res.ok) setLogs(await res.json());
    } catch (err) {
      console.error('Error fetching logs:', err);
    }
  };

  const fetchSettings = async () => {
    try {
      const res = await fetch('/api/settings');
      if (res.ok) setSettings(await res.json());
    } catch (err) {
      console.error('Error fetching settings:', err);
    }
  };

  const fetchStats = async () => {
    try {
      const res = await fetch('/api/stats');
      if (res.ok) setStats(await res.json());
    } catch (err) {
      console.error('Error fetching stats:', err);
    }
  };

  const fetchSystemHealth = async () => {
    try {
      const res = await fetch('/api/diagnostics');
      if (res.ok) setSystemHealth(await res.json());
    } catch (err) {
      console.error('Error fetching system health:', err);
    }
  };

  // Initial loads
  const loadAllData = async () => {
    setLoading(true);
    await Promise.all([
      fetchAccounts(),
      fetchRules(),
      fetchVideos(),
      fetchLogs(),
      fetchSettings(),
      fetchStats(),
      fetchSystemHealth()
    ]);
    setLoading(false);
  };

  useEffect(() => {
    loadAllData();

    // Register Google OAuth message handler for pop-up callback
    const handleOAuthMessage = (event: MessageEvent) => {
      if (event.data && event.data.type === 'OAUTH_AUTH_SUCCESS') {
        fetchAccounts();
        fetchStats();
      }
    };
    window.addEventListener('message', handleOAuthMessage);

    // Dynamic state polling (every 5 seconds) to keep pipeline progress bars updated in real-time
    const pollInterval = setInterval(() => {
      fetchVideos();
      fetchLogs();
      fetchStats();
      fetchSystemHealth();
    }, 5000);

    return () => {
      window.removeEventListener('message', handleOAuthMessage);
      clearInterval(pollInterval);
    };
  }, []);

  // Action: Connect Google YouTube Channel (OAuth Popup flow)
  const handleConnectYouTube = async () => {
    try {
      const res = await fetch('/api/auth/url');
      if (!res.ok) throw new Error('Failed to fetch auth url');
      const { url } = await res.json();
      
      // Calculate centers
      const width = 600;
      const height = 700;
      const left = window.screen.width / 2 - width / 2;
      const top = window.screen.height / 2 - height / 2;

      window.open(
        url, 
        'youtube_auth_popup', 
        `width=${width},height=${height},top=${top},left=${left},scrollbars=yes,status=yes`
      );
    } catch (err: any) {
      console.error('OAuth URL error:', err);
    }
  };

  // Action: Disconnect channel
  const handleDisconnectYouTube = async (id: string) => {
    if (!window.confirm('Are you sure you want to unlink this YouTube channel? Existing rules for this channel will be affected.')) return;
    try {
      const res = await fetch(`/api/accounts/${id}`, { method: 'DELETE' });
      if (res.ok) {
        await Promise.all([fetchAccounts(), fetchStats(), fetchRules()]);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Action: Create automation rule
  const handleCreateRule = async (ruleData: any) => {
    try {
      const res = await fetch('/api/rules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(ruleData)
      });
      if (res.ok) {
        await Promise.all([fetchRules(), fetchStats()]);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Action: Toggle automation rule
  const handleToggleRule = async (id: string) => {
    try {
      const res = await fetch(`/api/rules/${id}/toggle`, { method: 'POST' });
      if (res.ok) {
        await Promise.all([fetchRules(), fetchStats()]);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Action: Delete automation rule
  const handleDeleteRule = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this monitoring rule?')) return;
    try {
      const res = await fetch(`/api/rules/${id}`, { method: 'DELETE' });
      if (res.ok) {
        await Promise.all([fetchRules(), fetchStats()]);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Action: Manually check rule channel videos
  const handleCheckRule = async (id: string) => {
    try {
      await fetch(`/api/rules/${id}/check`, { method: 'POST' });
      await Promise.all([fetchRules(), fetchVideos(), fetchLogs(), fetchStats()]);
    } catch (err) {
      console.error('Error running manual rule check:', err);
    }
  };

  // Action: Manually trigger publishing pipeline
  const handleTriggerRepublish = async (id: string) => {
    try {
      const res = await fetch(`/api/videos/${id}/republish`, { method: 'POST' });
      if (res.ok) {
        await fetchVideos();
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Action: Toggle shorts flag
  const handleToggleShort = async (id: string) => {
    try {
      const res = await fetch(`/api/videos/${id}/toggle-short`, { method: 'POST' });
      if (res.ok) {
        await fetchVideos();
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Action: Update privacy status of a video
  const handleUpdatePrivacy = async (id: string, privacyStatus: 'private' | 'unlisted' | 'public') => {
    try {
      const res = await fetch(`/api/videos/${id}/privacy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ privacyStatus })
      });
      if (res.ok) {
        await fetchVideos();
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Action: Save system settings
  const handleSaveSettings = async (settingsData: Partial<SystemSettings>) => {
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settingsData)
      });
      if (res.ok) {
        await fetchSettings();
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Action: Clear Log History
  const handleClearLogs = async () => {
    if (!window.confirm('Are you sure you want to permanently clear the logs database?')) return;
    try {
      const res = await fetch('/api/logs/clear', { method: 'POST' });
      if (res.ok) {
        await fetchLogs();
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Action: Run diagnostics
  const handleRunDiagnostics = async () => {
    await fetchSystemHealth();
  };

  // Render view
  const renderTabContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return (
          <Dashboard 
            stats={stats}
            systemHealth={systemHealth}
            onRefresh={loadAllData}
            loading={loading}
            setActiveTab={setActiveTab}
          />
        );
      case 'rules':
        return (
          <Rules
            rules={rules}
            accounts={accounts}
            onCreateRule={handleCreateRule}
            onDeleteRule={handleDeleteRule}
            onToggleRule={handleToggleRule}
            onCheckRule={handleCheckRule}
            loading={loading}
          />
        );
      case 'videos':
        return (
          <VideoManager
            videos={videos}
            accounts={accounts}
            settings={settings}
            onTriggerRepublish={handleTriggerRepublish}
            onToggleShort={handleToggleShort}
            onUpdatePrivacy={handleUpdatePrivacy}
            onRefresh={fetchVideos}
            loading={loading}
          />
        );
      case 'logs':
        return (
          <Logs
            logs={logs}
            onClear={handleClearLogs}
            onRefresh={fetchLogs}
            loading={loading}
          />
        );
      case 'settings':
        return (
          <Settings
            accounts={accounts}
            settings={settings}
            systemHealth={systemHealth}
            onConnectYouTube={handleConnectYouTube}
            onDisconnectYouTube={handleDisconnectYouTube}
            onSaveSettings={handleSaveSettings}
            onRunDiagnostics={handleRunDiagnostics}
            loading={loading}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="flex flex-col md:flex-row h-screen overflow-hidden bg-slate-950 font-sans text-slate-100">
      <Sidebar 
        activeTab={activeTab} 
        setActiveTab={setActiveTab} 
        systemHealth={systemHealth}
        accountsCount={accounts.length}
      />
      <main className="flex-1 overflow-y-auto p-4 md:p-8 bg-slate-950 pb-24 md:pb-8">
        {renderTabContent()}
      </main>
    </div>
  );
}

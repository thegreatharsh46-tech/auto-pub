export interface YouTubeAccount {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  tokens: {
    access_token: string;
    refresh_token?: string;
    scope: string;
    token_type: string;
    expiry_date: number;
  };
  connectedAt: string;
}

export interface RepublishRule {
  id: string;
  sourceChannelId: string;
  sourceChannelName: string;
  sourceChannelHandle?: string;
  targetAccountId: string;
  frequency: number; // in minutes
  videoQuality: '720p' | '1080p';
  autoPublish: boolean;
  createdAt: string;
  active: boolean;
  lastCheckedAt?: string;
  defaultPrivacyStatus?: 'private' | 'unlisted' | 'public';
}

export type VideoStatus = 'DISCOVERED' | 'DOWNLOADING' | 'REWRITING' | 'UPLOADING' | 'COMPLETED' | 'FAILED';

export interface VideoItem {
  id: string; // unique db id
  youtubeId: string; // original youtube video id
  title: string;
  description: string;
  newTitle?: string;
  newDescription?: string;
  status: VideoStatus;
  progress: number; // 0 to 100
  sourceChannel: string;
  sourceChannelId: string;
  targetAccountName: string;
  targetAccountId: string;
  timestamp: string;
  completedAt?: string;
  error?: string | null;
  publishedUrl?: string | null;
  duration?: string; // friendly duration e.g. "1:23" or "0:45"
  isShort?: boolean;
  privacyStatus?: 'private' | 'unlisted' | 'public';
}

export interface AppLog {
  id: string;
  timestamp: string;
  level: 'INFO' | 'WARN' | 'ERROR' | 'SUCCESS';
  message: string;
  source: string;
}

export interface SystemSettings {
  downloadQuality: '720p' | '1080p';
  concurrentUploadLimit: number;
  retryInterval: number; // minutes
  proxyUrl?: string;
  cookiesContent?: string; // raw contents of cookies.txt
  geminiModel: string;
  clientId?: string;
  clientSecret?: string;
  autoClearHistory?: boolean;
  autoClearDelay?: number;
}

export interface SystemHealth {
  python: boolean;
  ytdlp: boolean;
  ffmpeg: boolean;
  pythonVersion?: string;
  ytdlpVersion?: string;
  ffmpegVersion?: string;
  storageUsed?: string; // friendly format e.g. "1.2 GB"
  storageFree?: string;
}

export interface DashboardStats {
  videosProcessed: number;
  activeRules: number;
  failedCount: number;
  connectedAccounts: number;
}

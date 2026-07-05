import { google } from 'googleapis';
import fs from 'fs';
import path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';
import { readDb, writeDb, addLog } from './db';

const execPromise = promisify(exec);

function getOAuth2Client() {
  const db = readDb();
  const settings = db.settings || {};

  const clientId = process.env.CLIENT_ID || (settings as any).clientId;
  const clientSecret = process.env.CLIENT_SECRET || (settings as any).clientSecret;

  if (!clientId || !clientSecret) {
    throw new Error(
      'Google OAuth Client ID or Client Secret is not configured. Please set them in your Settings tab or as environment variables (CLIENT_ID, CLIENT_SECRET).'
    );
  }

  // Set up dynamic redirect URI
  const redirectUri = process.env.APP_URL
    ? `${process.env.APP_URL}/auth/callback`
    : 'http://localhost:3000/auth/callback';

  return new google.auth.OAuth2(clientId, clientSecret, redirectUri);
}

export function getAuthUrl(): string {
  const oauth2Client = getOAuth2Client();
  return oauth2Client.generateAuthUrl({
    access_type: 'offline', // Critical to get refresh_token
    scope: [
      'https://www.googleapis.com/auth/youtube.upload',
      'https://www.googleapis.com/auth/youtube.readonly',
    ],
    prompt: 'consent', // Force consent screen to always get a refresh_token
  });
}

export async function handleAuthCallback(code: string): Promise<any> {
  const oauth2Client = getOAuth2Client();
  const { tokens } = await oauth2Client.getToken(code);
  
  oauth2Client.setCredentials(tokens);

  const youtube = google.youtube({ version: 'v3', auth: oauth2Client });
  
  // Fetch channel info
  const channelRes = await youtube.channels.list({
    part: ['snippet', 'statistics'],
    mine: true,
  });

  const channelItem = channelRes.data.items?.[0];
  if (!channelItem) {
    throw new Error('No YouTube channel associated with this account');
  }

  const accountId = channelItem.id!;
  const accountName = channelItem.snippet?.title || 'Unknown Channel';
  const avatarUrl = channelItem.snippet?.thumbnails?.default?.url || '';

  const db = readDb();
  
  // Create or update account
  const existingIndex = db.accounts.findIndex(a => a.id === accountId);
  const newAccount = {
    id: accountId,
    name: accountName,
    email: '', // OAuth doesn't always return email with these scopes, or we can leave blank or fetch if needed
    avatarUrl,
    tokens: {
      access_token: tokens.access_token!,
      refresh_token: tokens.refresh_token || db.accounts[existingIndex]?.tokens?.refresh_token || '',
      scope: tokens.scope!,
      token_type: tokens.token_type!,
      expiry_date: tokens.expiry_date!,
    },
    connectedAt: new Date().toISOString(),
  };

  if (existingIndex > -1) {
    // Preserve existing refresh token if Google didn't send a new one
    if (!newAccount.tokens.refresh_token && db.accounts[existingIndex].tokens.refresh_token) {
      newAccount.tokens.refresh_token = db.accounts[existingIndex].tokens.refresh_token;
    }
    db.accounts[existingIndex] = newAccount;
  } else {
    db.accounts.push(newAccount);
  }

  writeDb(db);
  addLog('SUCCESS', `Connected YouTube Account: ${accountName} (${accountId})`, 'YouTubeService');
  return newAccount;
}

export async function refreshAndSaveTokens(accountId: string): Promise<any> {
  const db = readDb();
  const account = db.accounts.find(a => a.id === accountId);
  if (!account) {
    throw new Error(`Account ${accountId} not found in database`);
  }

  const tokens = account.tokens;
  const expiryDate = tokens.expiry_date;

  // If token is still valid for more than 1 minute, return existing tokens
  if (expiryDate && expiryDate > Date.now() + 60000) {
    return tokens;
  }

  if (!tokens.refresh_token) {
    addLog('WARN', `Missing refresh token for ${account.name}. Re-authentication required.`, 'YouTubeService');
    throw new Error('Refresh token is missing. Please reconnect your channel.');
  }

  addLog('INFO', `Refreshing access token for YouTube account: ${account.name}...`, 'YouTubeService');
  
  const oauth2Client = getOAuth2Client();
  oauth2Client.setCredentials({
    refresh_token: tokens.refresh_token,
  });

  const { credentials } = await oauth2Client.refreshAccessToken();
  
  // Merge and save
  account.tokens = {
    ...account.tokens,
    access_token: credentials.access_token!,
    expiry_date: credentials.expiry_date!,
  };
  account.connectedAt = new Date().toISOString();
  
  writeDb(db);
  addLog('SUCCESS', `Successfully refreshed token for ${account.name}`, 'YouTubeService');
  return account.tokens;
}

export interface UploadOptions {
  accountId: string;
  filePath: string;
  title: string;
  description: string;
  privacyStatus?: 'private' | 'unlisted' | 'public';
  thumbnailPath?: string;
  onProgress?: (progress: number) => void;
}

export async function uploadVideo({
  accountId,
  filePath,
  title,
  description,
  privacyStatus = 'private',
  thumbnailPath,
  onProgress,
}: UploadOptions): Promise<{ id: string; url: string }> {
  // First ensure fresh tokens
  const freshTokens = await refreshAndSaveTokens(accountId);
  
  const oauth2Client = getOAuth2Client();
  oauth2Client.setCredentials(freshTokens);

  const youtube = google.youtube({ version: 'v3', auth: oauth2Client });
  const fileSize = fs.statSync(filePath).size;

  addLog('INFO', `Starting upload to YouTube (${title}) - Size: ${(fileSize / (1024 * 1024)).toFixed(1)} MB`, 'YouTubeService');

  const res = await youtube.videos.insert(
    {
      part: ['snippet', 'status'],
      requestBody: {
        snippet: {
          title: title.substring(0, 100), // YouTube limit is 100 chars
          description: description.substring(0, 5000), // YouTube limit is 5000 chars
          categoryId: '22', // People & Blogs
        },
        status: {
          privacyStatus: privacyStatus,
          selfDeclaredMadeForKids: false,
        },
      },
      media: {
        body: fs.createReadStream(filePath),
      },
    },
    {
      onUploadProgress: (evt) => {
        const progress = Math.round((evt.bytesRead / fileSize) * 100);
        if (onProgress) {
          onProgress(Math.min(99, progress)); // Keep at 99% until complete confirmation
        }
      },
    }
  );

  const videoId = res.data.id;
  if (!videoId) {
    throw new Error('Upload completed but YouTube API did not return a Video ID');
  }

  if (thumbnailPath && fs.existsSync(thumbnailPath)) {
    try {
      addLog('INFO', `Uploading custom thumbnail for ${videoId}`, 'YouTubeService');
      await youtube.thumbnails.set({
        videoId: videoId,
        media: {
          body: fs.createReadStream(thumbnailPath),
        }
      });
      addLog('SUCCESS', `Thumbnail uploaded successfully for ${videoId}`, 'YouTubeService');
    } catch (thumbErr: any) {
      addLog('ERROR', `Failed to upload custom thumbnail: ${thumbErr.message}`, 'YouTubeService');
      console.error(thumbErr);
    }
  }

  const videoUrl = `https://youtu.be/${videoId}`;
  addLog('SUCCESS', `Video uploaded successfully: ${videoUrl}`, 'YouTubeService');
  
  if (onProgress) {
    onProgress(100);
  }

  return {
    id: videoId,
    url: videoUrl,
  };
}

export async function fetchChannelVideos(channelId: string, limit: number = 5): Promise<any[]> {
  addLog('INFO', `Fetching latest ${limit} videos for channel "${channelId}"...`, 'YouTubeService');

  // Try yt-dlp first as it handles handles, URLs, and standard IDs flawlessly without API quota consumption
  try {
    let url = channelId.trim();
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      if (url.startsWith('@')) {
        url = `https://www.youtube.com/${url}`;
      } else if (url.startsWith('UC') && url.length === 24) {
        url = `https://www.youtube.com/channel/${url}`;
      } else {
        url = `https://www.youtube.com/${url}`;
      }
    }

    const localYtdlpPath = path.join(process.cwd(), 'yt-dlp');
    let binary = 'python3';
    let args = [
      '-m',
      'yt_dlp',
      '--js-runtimes',
      'node',
      '--flat-playlist',
      '--playlist-end',
      String(limit),
      '--dump-single-json',
    ];

    if (fs.existsSync(localYtdlpPath)) {
      binary = localYtdlpPath;
      args = args.slice(2); // Remove -m, yt_dlp
    }

    const db = readDb();
    const settings: any = db.settings || {};
    const cookiesPath = path.join(process.cwd(), 'temp', 'cookies.txt');

    if (settings.proxyUrl && settings.proxyUrl.trim()) {
      args.push('--proxy', settings.proxyUrl.trim());
    }
    if (fs.existsSync(cookiesPath)) {
      args.push('--cookies', cookiesPath);
    }

    // Add bypass headers
    args.push(
      '--user-agent',
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36'
    );

    args.push(url);

    const cmd = `"${binary}" ${args.map(arg => `"${arg.replace(/"/g, '\\"')}"`).join(' ')}`;
    addLog('INFO', `Fetching channel videos via yt-dlp for URL: ${url}`, 'YouTubeService');

    const { stdout } = await execPromise(cmd, { maxBuffer: 15 * 1024 * 1024 });
    const parsed = JSON.parse(stdout);
    const channelTitle = parsed.channel || parsed.uploader || parsed.title || 'Unknown Channel';
    const entries = parsed.entries || [];

    addLog('SUCCESS', `Successfully fetched ${entries.length} videos via yt-dlp for channel "${channelTitle}"`, 'YouTubeService');

    return entries.map((item: any) => ({
      id: item.id || '',
      title: item.title || '',
      description: item.description || '',
      publishedAt: item.publishedAt || new Date().toISOString(),
      channelTitle: channelTitle,
    }));
  } catch (err: any) {
    addLog('WARN', `yt-dlp channel fetch failed: ${err.message || err}. Falling back to official YouTube Data API...`, 'YouTubeService');

    const db = readDb();
    if (db.accounts.length === 0) {
      throw new Error('No YouTube accounts connected to authenticate search requests');
    }

    // Use the first connected account to authenticate search
    const accountId = db.accounts[0].id;
    const tokens = await refreshAndSaveTokens(accountId);

    const oauth2Client = getOAuth2Client();
    oauth2Client.setCredentials(tokens);

    const youtube = google.youtube({ version: 'v3', auth: oauth2Client });

    // Search for latest videos of the channel
    const searchRes = await youtube.search.list({
      part: ['snippet'],
      channelId: channelId,
      order: 'date',
      type: ['video'],
      maxResults: limit,
    });

    const items = searchRes.data.items || [];
    return items.map(item => ({
      id: item.id?.videoId || '',
      title: item.snippet?.title || '',
      description: item.snippet?.description || '',
      publishedAt: item.snippet?.publishedAt || '',
      channelTitle: item.snippet?.channelTitle || '',
    }));
  }
}

export async function fetchSingleVideoDetails(videoId: string): Promise<any> {
  const db = readDb();
  if (db.accounts.length === 0) {
    throw new Error('No YouTube accounts connected to authenticate requests');
  }

  const accountId = db.accounts[0].id;
  const tokens = await refreshAndSaveTokens(accountId);
  
  const oauth2Client = getOAuth2Client();
  oauth2Client.setCredentials(tokens);

  const youtube = google.youtube({ version: 'v3', auth: oauth2Client });

  addLog('INFO', `Fetching video details for ID ${videoId}...`, 'YouTubeService');

  const res = await youtube.videos.list({
    part: ['snippet'],
    id: [videoId],
  });

  const items = res.data.items || [];
  if (items.length === 0) {
    throw new Error(`Video with ID ${videoId} not found or is private.`);
  }

  const snippet = items[0].snippet;
  return {
    id: videoId,
    title: snippet?.title || '',
    description: snippet?.description || '',
    channelTitle: snippet?.channelTitle || 'Manual Add',
    channelId: snippet?.channelId || '',
  };
}

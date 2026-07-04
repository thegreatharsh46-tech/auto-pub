import { spawn, execSync } from 'child_process';
import path from 'path';
import fs from 'fs';
import { addLog } from './db';
import { SystemHealth } from '../src/types';

const TEMP_DIR = path.join(process.cwd(), 'temp');

// Ensure temp directory exists
export function ensureTempDir() {
  if (!fs.existsSync(TEMP_DIR)) {
    fs.mkdirSync(TEMP_DIR, { recursive: true });
  }
}

// Write settings cookies content to temp/cookies.txt if provided
function writeCookiesFile(cookiesContent?: string): string | null {
  if (!cookiesContent || !cookiesContent.trim()) return null;
  ensureTempDir();
  const cookiesPath = path.join(TEMP_DIR, 'cookies.txt');
  try {
    fs.writeFileSync(cookiesPath, cookiesContent, 'utf-8');
    return cookiesPath;
  } catch (err: any) {
    addLog('ERROR', `Failed to write cookies.txt: ${err.message}`, 'DownloadService');
    return null;
  }
}

let cachedHealth: SystemHealth | null = null;
let lastHealthCheck = 0;

export function checkSystemHealth(): SystemHealth {
  const now = Date.now();
  if (cachedHealth && now - lastHealthCheck < 60000) {
    // Only re-calculate storage
    try {
      if (fs.existsSync(TEMP_DIR)) {
        const totalBytes = fs.readdirSync(TEMP_DIR).reduce((acc, file) => {
          const stats = fs.statSync(path.join(TEMP_DIR, file));
          return acc + stats.size;
        }, 0);
        cachedHealth.storageUsed = `${(totalBytes / (1024 * 1024)).toFixed(1)} MB`;
      } else {
        cachedHealth.storageUsed = '0 MB';
      }
    } catch {
      cachedHealth.storageUsed = '0 MB';
    }
    return cachedHealth;
  }

  const health: SystemHealth = {
    python: false,
    ytdlp: false,
    ffmpeg: false,
  };

  try {
    const pythonOut = execSync('python3 --version', { encoding: 'utf-8' });
    health.python = true;
    health.pythonVersion = pythonOut.trim();
  } catch (e: any) {
    health.pythonVersion = 'Not installed / Fail';
  }

  const localYtdlpPath = path.join(process.cwd(), 'yt-dlp');
  
  if (fs.existsSync(localYtdlpPath)) {
    try {
      const ytdlpOut = execSync(`"${localYtdlpPath}" --version`, { encoding: 'utf-8' });
      health.ytdlp = true;
      health.ytdlpVersion = `${ytdlpOut.trim()} (Local Standalone)`;
    } catch (e: any) {
      // fallback if local fails
    }
  }

  if (!health.ytdlp) {
    try {
      const ytdlpOut = execSync('python3 -m yt_dlp --version', { encoding: 'utf-8' });
      health.ytdlp = true;
      health.ytdlpVersion = ytdlpOut.trim();
    } catch (e: any) {
      // try yt-dlp binary as fallback
      try {
        const ytdlpOut2 = execSync('yt-dlp --version', { encoding: 'utf-8' });
        health.ytdlp = true;
        health.ytdlpVersion = ytdlpOut2.trim();
      } catch (e2) {
        health.ytdlpVersion = 'Not installed / Fail';
      }
    }
  }

  try {
    const ffmpegOut = execSync('ffmpeg -version', { encoding: 'utf-8' });
    // Extract first line
    const firstLine = ffmpegOut.split('\n')[0];
    health.ffmpeg = true;
    health.ffmpegVersion = firstLine.trim();
  } catch (e: any) {
    health.ffmpegVersion = 'Not installed / Fail';
  }

  // Calculate storage
  try {
    if (fs.existsSync(TEMP_DIR)) {
      const totalBytes = fs.readdirSync(TEMP_DIR).reduce((acc, file) => {
        const stats = fs.statSync(path.join(TEMP_DIR, file));
        return acc + stats.size;
      }, 0);
      health.storageUsed = `${(totalBytes / (1024 * 1024)).toFixed(1)} MB`;
    } else {
      health.storageUsed = '0 MB';
    }
  } catch {
    health.storageUsed = '0 MB';
  }

  cachedHealth = health;
  lastHealthCheck = now;
  return health;
}

export interface DownloadOptions {
  videoId: string;
  quality?: '720p' | '1080p';
  proxyUrl?: string;
  cookiesContent?: string;
  onProgress?: (progress: number) => void;
}

export function downloadVideo({
  videoId,
  quality = '1080p',
  proxyUrl,
  cookiesContent,
  onProgress,
}: DownloadOptions): Promise<string> {
  return new Promise((resolve, reject) => {
    ensureTempDir();
    const heightLimit = quality === '720p' ? 720 : 1080;
    const outputTemplate = path.join(TEMP_DIR, `${videoId}.mp4`);

    // If file already exists, delete it first to avoid conflicts
    if (fs.existsSync(outputTemplate)) {
      try {
        fs.unlinkSync(outputTemplate);
      } catch (err) {
        console.warn('Could not delete existing file:', err);
      }
    }

    addLog('INFO', `Starting yt-dlp download for video ${videoId} at ${quality}...`, 'DownloadService');

    const cookiesPath = writeCookiesFile(cookiesContent);

    // Build args
    const args = [
      '-m',
      'yt_dlp',
      '--js-runtimes',
      'node',
      '-f',
      `bestvideo[height<=${heightLimit}][width>${heightLimit}]+bestaudio/bestvideo[width<=${heightLimit}][height>${heightLimit}]+bestaudio/bestvideo[height<=${heightLimit}]+bestaudio/best[height<=${heightLimit}]/best`,
      '--merge-output-format',
      'mp4',
      '--no-playlist',
      '--progress',
      '--newline',
      '-o',
      outputTemplate,
    ];

    if (proxyUrl && proxyUrl.trim()) {
      args.push('--proxy', proxyUrl.trim());
    }

    if (cookiesPath) {
      args.push('--cookies', cookiesPath);
    }

    // Add bypass headers
    args.push(
      '--user-agent',
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36'
    );

    // Video URL
    args.push(`https://www.youtube.com/watch?v=${videoId}`);

    // We'll execute 'python3' as the primary binary, fallback to local/global 'yt-dlp' if python3 module fails
    const localYtdlpPath = path.join(process.cwd(), 'yt-dlp');
    let binary = 'python3';
    let finalArgs = args;

    if (fs.existsSync(localYtdlpPath)) {
      binary = localYtdlpPath;
      // Remove '-m', 'yt_dlp' from args (which are the first two args)
      finalArgs = args.slice(2);
    } else {
      const health = checkSystemHealth();
      if (!health.python && health.ytdlp) {
        binary = 'yt-dlp';
        // Remove '-m', 'yt_dlp' from args
        finalArgs = args.slice(2);
      }
    }

    addLog('INFO', `Executing: ${binary} ${finalArgs.join(' ')}`, 'DownloadService');

    const proc = spawn(binary, finalArgs);

    let lastProgress = 0;

    proc.stdout.on('data', (data: Buffer) => {
      const output = data.toString();
      // yt-dlp output format for progress: "[download]  23.4% of  12.50MiB at  2.34MiB/s ETA 00:04"
      const match = output.match(/\[download\]\s+(\d+\.\d+)%/);
      if (match) {
        const progress = parseFloat(match[1]);
        if (progress > lastProgress && onProgress) {
          lastProgress = progress;
          // Debounce progress logging to every 10%
          if (Math.round(progress) % 10 === 0) {
            onProgress(Math.round(progress));
          }
        }
      }
    });

    proc.stderr.on('data', (data: Buffer) => {
      const errorStr = data.toString();
      // Some warnings might be written here, we don't reject unless command fails
      if (errorStr.toLowerCase().includes('error:')) {
        addLog('WARN', `yt-dlp stderr: ${errorStr.trim()}`, 'DownloadService');
      }
    });

    proc.on('close', (code) => {
      // Clean up cookies file
      if (cookiesPath && fs.existsSync(cookiesPath)) {
        try {
          fs.unlinkSync(cookiesPath);
        } catch {}
      }

      if (code === 0 && fs.existsSync(outputTemplate)) {
        addLog('SUCCESS', `Successfully downloaded video to ${outputTemplate}`, 'DownloadService');
        if (onProgress) onProgress(100);
        resolve(outputTemplate);
      } else {
        const errorMsg = `yt-dlp download failed with exit code ${code}`;
        addLog('ERROR', errorMsg, 'DownloadService');
        reject(new Error(errorMsg));
      }
    });

    proc.on('error', (err) => {
      if (cookiesPath && fs.existsSync(cookiesPath)) {
        try {
          fs.unlinkSync(cookiesPath);
        } catch {}
      }
      addLog('ERROR', `Failed to start yt-dlp: ${err.message}`, 'DownloadService');
      reject(err);
    });
  });
}

import fs from 'fs';
import path from 'path';
import { YouTubeAccount, RepublishRule, VideoItem, AppLog, SystemSettings } from '../src/types';

const DB_FILE = path.join(process.cwd(), 'db.json');

interface DbSchema {
  accounts: YouTubeAccount[];
  rules: RepublishRule[];
  videos: VideoItem[];
  logs: AppLog[];
  settings: SystemSettings;
  completedVideoIds?: string[];
}

const DEFAULT_SETTINGS: SystemSettings = {
  downloadQuality: '1080p',
  concurrentUploadLimit: 1,
  retryInterval: 15,
  proxyUrl: '',
  cookiesContent: '',
  geminiModel: 'gemini-3.5-flash',
  clientId: '',
  clientSecret: '',
  autoClearHistory: false,
  autoClearDelay: 30,
};

const DEFAULT_DB: DbSchema = {
  accounts: [],
  rules: [],
  videos: [],
  logs: [],
  settings: DEFAULT_SETTINGS,
  completedVideoIds: [],
};

// Initialize DB if not present
export function initDb() {
  try {
    if (!fs.existsSync(DB_FILE)) {
      fs.writeFileSync(DB_FILE, JSON.stringify(DEFAULT_DB, null, 2), 'utf-8');
    } else {
      const content = fs.readFileSync(DB_FILE, 'utf-8').trim();
      if (!content) {
        fs.writeFileSync(DB_FILE, JSON.stringify(DEFAULT_DB, null, 2), 'utf-8');
      }
    }
  } catch (error) {
    console.error('Error initializing db.json:', error);
  }
}

export function readDb(): DbSchema {
  initDb();
  try {
    const content = fs.readFileSync(DB_FILE, 'utf-8');
    return JSON.parse(content) as DbSchema;
  } catch (error) {
    console.error('Error reading db.json, returning default:', error);
    return DEFAULT_DB;
  }
}

export function writeDb(data: DbSchema) {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf-8');
  } catch (error) {
    console.error('Error writing to db.json:', error);
  }
}

export function addLog(level: 'INFO' | 'WARN' | 'ERROR' | 'SUCCESS', message: string, source: string) {
  try {
    const db = readDb();
    const newLog: AppLog = {
      id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      timestamp: new Date().toISOString(),
      level,
      message,
      source,
    };
    db.logs.unshift(newLog); // Keep latest logs first
    // Limit logs to last 1000 items to avoid infinite size
    if (db.logs.length > 1000) {
      db.logs = db.logs.slice(0, 1000);
    }
    writeDb(db);
  } catch (error) {
    console.error('Failed to write log to db:', error);
  }
}

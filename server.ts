import express from 'express';
import path from 'path';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { initDb, readDb, writeDb, addLog } from './server/db';
import { getAuthUrl, handleAuthCallback, fetchSingleVideoDetails } from './server/youtube';
import { checkSystemHealth, ensureTempDir } from './server/ytdlp';
import { startEngine, queueVideoProcess, checkAllRules } from './server/engine';

dotenv.config();

async function startServer() {
  ensureTempDir();
  initDb();
  startEngine();

  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // --- API Routes ---

  // Auth Endpoints
  app.get('/api/auth/url', (req, res) => {
    try {
      const url = getAuthUrl();
      res.json({ url });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Google OAuth Callback Handler
  app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
    const { code } = req.query;
    if (!code || typeof code !== 'string') {
      return res.status(400).send('Authorization code missing');
    }

    try {
      await handleAuthCallback(code);
      res.send(`
        <html>
          <head>
            <title>YouTube Connected</title>
            <style>
              body {
                background-color: #0b1329;
                color: #f8fafc;
                font-family: system-ui, sans-serif;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                height: 100vh;
                margin: 0;
                text-align: center;
              }
              .card {
                background: #1e293b;
                padding: 2.5rem;
                border-radius: 1rem;
                border: 1px solid #334155;
                box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.3);
              }
              h1 { color: #10b981; margin-top: 0; }
              p { color: #94a3b8; font-size: 1.1rem; }
            </style>
          </head>
          <body>
            <div class="card">
              <h1>✓ Account Connected</h1>
              <p>Your YouTube channel was linked successfully!</p>
              <p style="font-size: 0.9rem; color: #64748b;">This window will close automatically...</p>
            </div>
            <script>
              setTimeout(() => {
                if (window.opener) {
                  window.opener.postMessage({ type: 'OAUTH_AUTH_SUCCESS' }, '*');
                  window.close();
                } else {
                  window.location.href = '/';
                }
              }, 1500);
            </script>
          </body>
        </html>
      `);
    } catch (error: any) {
      addLog('ERROR', `OAuth callback processing failed: ${error.message || error}`, 'Server');
      res.status(500).send(`Authentication Failed: ${error.message || error}`);
    }
  });

  // Accounts Endpoints
  app.get('/api/accounts', (req, res) => {
    const db = readDb();
    res.json(db.accounts);
  });

  app.delete('/api/accounts/:id', (req, res) => {
    const { id } = req.params;
    const db = readDb();
    const index = db.accounts.findIndex(a => a.id === id);
    if (index > -1) {
      const name = db.accounts[index].name;
      db.accounts.splice(index, 1);
      writeDb(db);
      addLog('WARN', `Disconnected YouTube account: ${name}`, 'Server');
      res.json({ success: true });
    } else {
      res.status(404).json({ error: 'Account not found' });
    }
  });

  // Rules Endpoints
  app.get('/api/rules', (req, res) => {
    const db = readDb();
    res.json(db.rules);
  });

  app.post('/api/rules', (req, res) => {
    const { sourceChannelId, targetAccountId, frequency, videoQuality, autoPublish, defaultPrivacyStatus } = req.body;
    if (!sourceChannelId || !targetAccountId) {
      return res.status(400).json({ error: 'sourceChannelId and targetAccountId are required' });
    }

    const db = readDb();
    const newRule = {
      id: `rule_${Date.now()}`,
      sourceChannelId,
      sourceChannelName: sourceChannelId, // Fallback until fetched
      targetAccountId,
      frequency: Number(frequency) || 30,
      videoQuality: videoQuality || '1080p',
      autoPublish: !!autoPublish,
      defaultPrivacyStatus: defaultPrivacyStatus || 'private',
      createdAt: new Date().toISOString(),
      active: true,
    };

    db.rules.push(newRule);
    writeDb(db);
    addLog('SUCCESS', `Created republishing rule for channel ${sourceChannelId}`, 'Server');

    // Trigger immediate background check for this rule
    setTimeout(() => {
      checkAllRules().catch(err => console.error('Background rule check failed:', err));
    }, 1000);

    res.json(newRule);
  });

  app.delete('/api/rules/:id', (req, res) => {
    const { id } = req.params;
    const db = readDb();
    const index = db.rules.findIndex(r => r.id === id);
    if (index > -1) {
      db.rules.splice(index, 1);
      writeDb(db);
      addLog('WARN', `Deleted republishing rule: ${id}`, 'Server');
      res.json({ success: true });
    } else {
      res.status(404).json({ error: 'Rule not found' });
    }
  });

  app.post('/api/rules/:id/toggle', (req, res) => {
    const { id } = req.params;
    const db = readDb();
    const rule = db.rules.find(r => r.id === id);
    if (rule) {
      rule.active = !rule.active;
      writeDb(db);
      addLog('INFO', `Rule ${rule.id} toggled ${rule.active ? 'ACTIVE' : 'INACTIVE'}`, 'Server');

      // Trigger immediate check if rule was activated
      if (rule.active) {
        setTimeout(() => {
          checkAllRules().catch(err => console.error('Background rule check failed:', err));
        }, 1000);
      }

      res.json(rule);
    } else {
      res.status(404).json({ error: 'Rule not found' });
    }
  });

  app.post('/api/rules/:id/check', async (req, res) => {
    const { id } = req.params;
    const db = readDb();
    const rule = db.rules.find(r => r.id === id);
    if (!rule) {
      return res.status(404).json({ error: 'Rule not found' });
    }

    addLog('INFO', `Manual rule check requested for Rule ${id} (${rule.sourceChannelName || rule.sourceChannelId})`, 'Server');
    
    // Run rule check immediately (asynchronously so the response is fast, or synchronously to show a direct result)
    // Running synchronously lets the user see success/failure in the UI instantly!
    try {
      // Force last checked time to be long ago to bypass the frequency block
      rule.lastCheckedAt = '2000-01-01T00:00:00.000Z';
      writeDb(db);
      
      await checkAllRules();
      res.json({ success: true, message: 'Rule checked successfully. Check Logs and Video Pipeline for updates.' });
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Check failed' });
    }
  });

  // Videos (Lifecycle) Endpoints
  app.get('/api/videos', (req, res) => {
    const db = readDb();
    res.json(db.videos);
  });

  // Helper to parse YouTube Video ID from any link or input
  function parseYoutubeId(input: string): string {
    const urlRegex = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/|youtube\.com\/shorts\/)([^"&?\/\s]{11})/i;
    const match = input.match(urlRegex);
    if (match) return match[1];
    return input.trim();
  }

  app.post('/api/videos/add', async (req, res) => {
    const { videoUrlOrId, targetAccountId, isShort, autoQueue, privacyStatus } = req.body;
    if (!videoUrlOrId || !targetAccountId) {
      return res.status(400).json({ error: 'videoUrlOrId and targetAccountId are required' });
    }

    const youtubeId = parseYoutubeId(videoUrlOrId);
    if (youtubeId.length !== 11) {
      return res.status(400).json({ error: 'Invalid YouTube Video ID or URL. Must contain an 11-character video ID.' });
    }

    const db = readDb();
    const account = db.accounts.find(a => a.id === targetAccountId);
    if (!account) {
      return res.status(404).json({ error: 'Target YouTube channel account not found' });
    }

    // Check if video already exists in our database
    const alreadyExists = db.videos.some(v => v.youtubeId === youtubeId);
    if (alreadyExists) {
      return res.status(400).json({ error: 'This video is already in your Video Manager list.' });
    }

    try {
      let title = 'Manual Video';
      let description = 'No description available.';
      let sourceChannel = 'Manual Search';
      let sourceChannelId = 'manual';

      try {
        const details = await fetchSingleVideoDetails(youtubeId);
        title = details.title;
        description = details.description;
        sourceChannel = details.channelTitle;
        sourceChannelId = details.channelId;
      } catch (err: any) {
        addLog('WARN', `Could not fetch video details from API, using defaults: ${err.message}`, 'Server');
      }

      const newVideo = {
        id: `vid_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
        youtubeId,
        title,
        description,
        status: 'DISCOVERED' as const,
        progress: 0,
        sourceChannel,
        sourceChannelId,
        targetAccountId,
        targetAccountName: account.name,
        timestamp: new Date().toISOString(),
        isShort: !!isShort,
        privacyStatus: privacyStatus || 'private',
      };

      db.videos.unshift(newVideo);
      writeDb(db);

      addLog('SUCCESS', `Manually added video "${title}" to list`, 'Server');

      if (autoQueue) {
        queueVideoProcess(newVideo.id);
      }

      res.json(newVideo);
    } catch (error: any) {
      addLog('ERROR', `Failed to manually add video: ${error.message || error}`, 'Server');
      res.status(500).json({ error: error.message || 'Failed to add video' });
    }
  });

  app.post('/api/videos/:id/privacy', (req, res) => {
    const { id } = req.params;
    const { privacyStatus } = req.body;
    if (!['private', 'unlisted', 'public'].includes(privacyStatus)) {
      return res.status(400).json({ error: 'Invalid privacy status value' });
    }
    const db = readDb();
    const video = db.videos.find(v => v.id === id);
    if (video) {
      video.privacyStatus = privacyStatus;
      writeDb(db);
      res.json(video);
    } else {
      res.status(404).json({ error: 'Video not found' });
    }
  });

  app.post('/api/videos/:id/republish', (req, res) => {
    const { id } = req.params;
    const db = readDb();
    const video = db.videos.find(v => v.id === id);
    if (video) {
      queueVideoProcess(id);
      res.json({ success: true, message: 'Added to publishing queue' });
    } else {
      res.status(404).json({ error: 'Video not found' });
    }
  });

  app.post('/api/videos/:id/toggle-short', (req, res) => {
    const { id } = req.params;
    const db = readDb();
    const video = db.videos.find(v => v.id === id);
    if (video) {
      video.isShort = !video.isShort;
      writeDb(db);
      res.json(video);
    } else {
      res.status(404).json({ error: 'Video not found' });
    }
  });

  // Logs Endpoints
  app.get('/api/logs', (req, res) => {
    const db = readDb();
    res.json(db.logs);
  });

  app.post('/api/logs/clear', (req, res) => {
    const db = readDb();
    db.logs = [];
    writeDb(db);
    addLog('INFO', 'Log history cleared', 'Server');
    res.json({ success: true });
  });

  // Settings Endpoints
  app.get('/api/settings', (req, res) => {
    const db = readDb();
    res.json(db.settings);
  });

  app.post('/api/settings', (req, res) => {
    const db = readDb();
    db.settings = {
      ...db.settings,
      ...req.body,
    };
    writeDb(db);
    addLog('SUCCESS', 'System settings updated successfully', 'Server');
    res.json(db.settings);
  });

  // Diagnostics / Health Endpoint
  app.get('/api/diagnostics', (req, res) => {
    try {
      const health = checkSystemHealth();
      res.json(health);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Stats Dashboard Summary
  app.get('/api/stats', (req, res) => {
    const db = readDb();
    const stats = {
      videosProcessed: db.videos.filter(v => v.status === 'COMPLETED').length,
      activeRules: db.rules.filter(r => r.active).length,
      failedCount: db.videos.filter(v => v.status === 'FAILED').length,
      connectedAccounts: db.accounts.length,
    };
    res.json(stats);
  });

  // --- Serve Frontend ---
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
});

import fs from 'fs';
import path from 'path';
import { readDb, writeDb, addLog } from './db';
import { downloadVideo } from './ytdlp';
import { rewriteMetadata, selectBestThumbnail } from './gemini';
import { uploadVideo, fetchChannelVideos } from './youtube';
import { extractFrames } from './videoUtils';
import { VideoItem, RepublishRule } from '../src/types';

let isEngineRunning = false;
let activeProcessCount = 0;
const processQueue: string[] = []; // Array of video item IDs in db

export function startEngine() {
  if (isEngineRunning) return;
  isEngineRunning = true;
  addLog('INFO', 'Republishing Engine started.', 'Engine');

  // Check rules every 5 minutes
  setInterval(checkAllRules, 5 * 60 * 1000);
  
  // Run an immediate check on startup (after a short delay)
  setTimeout(checkAllRules, 5000);

  // Process queue worker interval
  setInterval(processNextQueueItem, 10000);

  // Auto-clear completed history check every minute
  setInterval(clearCompletedVideosHistory, 60 * 1000);

  // Initial auto-clear check
  setTimeout(clearCompletedVideosHistory, 10000);
}

// Check all active monitoring rules
export async function checkAllRules() {
  addLog('INFO', 'Checking monitoring rules...', 'Engine');
  const db = readDb();
  const activeRules = db.rules.filter(r => r.active);

  if (db.accounts.length === 0) {
    addLog('WARN', 'No YouTube accounts connected. Rule checking skipped.', 'Engine');
    return;
  }

  for (const rule of activeRules) {
    const frequencyMs = rule.frequency * 60 * 1000;
    const lastChecked = rule.lastCheckedAt ? new Date(rule.lastCheckedAt).getTime() : 0;
    
    if (Date.now() - lastChecked >= frequencyMs) {
      try {
        // Mark checked now to prevent concurrent checks
        rule.lastCheckedAt = new Date().toISOString();
        writeDb(db);

        addLog('INFO', `Rule ${rule.id}: Fetching latest videos from source channel ${rule.sourceChannelId}`, 'Engine');
        const videos = await fetchChannelVideos(rule.sourceChannelId, 5);

        if (videos.length > 0) {
          // Update source channel metadata in rule
          rule.sourceChannelName = videos[0].channelTitle || rule.sourceChannelName;
          writeDb(db);
        }

        let discoveredCount = 0;
        let queuedCount = 0;
        const currentDb = readDb();

        for (const rawVideo of videos) {
          if (!rawVideo.id) continue;

          // Check if video was already completed and cleared from history, or is currently in the list
          const isCompletedInHistory = currentDb.completedVideoIds?.includes(rawVideo.id);
          if (isCompletedInHistory) {
            continue; // Skip completely to prevent re-discovery/duplicate uploads
          }

          const existingVideo = currentDb.videos.find(v => v.youtubeId === rawVideo.id);

          if (!existingVideo) {
            // Determine if it's likely a short
            const isShort = rawVideo.title.toLowerCase().includes('#shorts') || 
                            rawVideo.description.toLowerCase().includes('#shorts');

            const newVideo: VideoItem = {
              id: `vid_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
              youtubeId: rawVideo.id,
              title: rawVideo.title,
              description: rawVideo.description,
              status: 'DISCOVERED',
              progress: 0,
              sourceChannel: rawVideo.channelTitle || rule.sourceChannelName,
              sourceChannelId: rule.sourceChannelId,
              targetAccountId: rule.targetAccountId,
              targetAccountName: currentDb.accounts.find(a => a.id === rule.targetAccountId)?.name || 'Unknown Channel',
              timestamp: new Date().toISOString(),
              isShort,
              privacyStatus: rule.defaultPrivacyStatus || 'private',
            };

            currentDb.videos.unshift(newVideo);
            discoveredCount++;

            // If auto-publish is active, queue it immediately
            if (rule.autoPublish) {
              writeDb(currentDb); // Write to DB so queueVideoProcess can read it
              queueVideoProcess(newVideo.id);
              queuedCount++;
            }
          } else {
            // Video already exists in our DB, check if it was successfully uploaded
            const isCompleted = existingVideo.status === 'COMPLETED';
            const isFailed = existingVideo.status === 'FAILED';
            const isProcessing = ['DOWNLOADING', 'REWRITING', 'UPLOADING'].includes(existingVideo.status);
            const isInQueue = processQueue.includes(existingVideo.id);

            if (!isCompleted && !isFailed && !isProcessing && !isInQueue && rule.autoPublish) {
              addLog('INFO', `Rule ${rule.id}: Retrying/queueing non-completed video "${existingVideo.title}"`, 'Engine');
              queueVideoProcess(existingVideo.id);
              queuedCount++;
            }
          }
        }

        if (discoveredCount > 0) {
          addLog('SUCCESS', `Rule ${rule.id}: Discovered ${discoveredCount} new videos from channel "${rule.sourceChannelName}" (Queued ${queuedCount})`, 'Engine');
          writeDb(currentDb);
        } else if (queuedCount > 0) {
          addLog('SUCCESS', `Rule ${rule.id}: Queued ${queuedCount} existing non-uploaded videos from "${rule.sourceChannelName}"`, 'Engine');
          writeDb(currentDb);
        } else {
          addLog('INFO', `Rule ${rule.id}: Checked channel "${rule.sourceChannelName}" - all of the first 5 videos are already processed/completed.`, 'Engine');
        }

      } catch (err: any) {
        addLog('ERROR', `Rule ${rule.id} failed: ${err.message || err}`, 'Engine');
      }
    }
  }
}

// Add a video to the processing queue
export function queueVideoProcess(dbVideoId: string) {
  if (!processQueue.includes(dbVideoId)) {
    const db = readDb();
    const video = db.videos.find(v => v.id === dbVideoId);
    if (video) {
      video.status = 'DISCOVERED';
      video.progress = 0;
      video.error = null;
      writeDb(db);
      
      processQueue.push(dbVideoId);
      addLog('INFO', `Queued video "${video.title}" for republishing pipeline.`, 'Engine');
    }
  }
}

// Process the next item in the queue
async function processNextQueueItem() {
  const db = readDb();
  const limit = db.settings.concurrentUploadLimit || 1;

  if (activeProcessCount >= limit) {
    return; // Max concurrency reached
  }

  const nextId = processQueue.shift();
  if (!nextId) return;

  // Verify the item is still processable
  const video = db.videos.find(v => v.id === nextId);
  if (!video || video.status === 'COMPLETED' || video.status === 'DOWNLOADING' || video.status === 'REWRITING' || video.status === 'UPLOADING') {
    return;
  }

  activeProcessCount++;
  try {
    await runRepublishPipeline(nextId);
  } catch (err) {
    console.error('Queue worker error:', err);
  } finally {
    activeProcessCount--;
  }
}

// Main execution pipeline for a single video
async function runRepublishPipeline(dbVideoId: string) {
  let videoPath = '';
  
  try {
    // 1. Update status to Downloading
    updateVideoStatus(dbVideoId, 'DOWNLOADING', 5);
    const db = readDb();
    const video = db.videos.find(v => v.id === dbVideoId);
    if (!video) throw new Error('Video record not found in DB');

    addLog('INFO', `Pipeline: Downloading "${video.title}"...`, 'Engine');
    
    videoPath = await downloadVideo({
      videoId: video.youtubeId,
      quality: db.settings.downloadQuality,
      proxyUrl: db.settings.proxyUrl,
      cookiesContent: db.settings.cookiesContent,
      onProgress: (prog) => {
        updateVideoStatus(dbVideoId, 'DOWNLOADING', prog);
      }
    });

    // 2. Update status to Rewriting
    updateVideoStatus(dbVideoId, 'REWRITING', 20);
    addLog('INFO', `Pipeline: Rewriting metadata for "${video.title}"...`, 'Engine');
    
    const rewritten = await rewriteMetadata(
      video.title,
      video.description,
      video.isShort,
      db.settings.geminiModel
    );

    // Save rewritten metadata to DB
    const freshDb = readDb();
    const vRecord = freshDb.videos.find(v => v.id === dbVideoId);
    if (vRecord) {
      vRecord.newTitle = rewritten.title;
      vRecord.newDescription = rewritten.description;
      writeDb(freshDb);
    }

    updateVideoStatus(dbVideoId, 'REWRITING', 100);
    
    // Select best thumbnail if it's a short
    let bestThumbnailPath: string | undefined;
    if (video.isShort) {
      addLog('INFO', `Pipeline: Selecting best thumbnail for "${video.title}"...`, 'Engine');
      try {
        const framesDir = path.join(process.cwd(), 'temp', 'thumbnails');
        if (!fs.existsSync(framesDir)) fs.mkdirSync(framesDir, { recursive: true });
        
        const extractedFrames = await extractFrames(videoPath, framesDir, 3);
        if (extractedFrames.length > 0) {
          const bestIdx = await selectBestThumbnail(extractedFrames, db.settings.geminiModel);
          const idx = Math.max(0, Math.min(bestIdx - 1, extractedFrames.length - 1));
          bestThumbnailPath = extractedFrames[idx];
          addLog('INFO', `Selected frame ${bestThumbnailPath} as best thumbnail.`, 'Engine');
        }
      } catch (err: any) {
        addLog('WARN', `Failed to generate or select custom thumbnail: ${err.message}`, 'Engine');
      }
    }

    // 3. Update status to Uploading
    updateVideoStatus(dbVideoId, 'UPLOADING', 5);
    addLog('INFO', `Pipeline: Uploading "${rewritten.title}" to target YouTube...`, 'Engine');

    const uploadRes = await uploadVideo({
      accountId: video.targetAccountId,
      filePath: videoPath,
      title: rewritten.title,
      description: rewritten.description,
      privacyStatus: video.privacyStatus || 'private',
      thumbnailPath: bestThumbnailPath,
      onProgress: (prog) => {
        updateVideoStatus(dbVideoId, 'UPLOADING', prog);
      }
    });

    // 4. Update status to Completed
    const finalDb = readDb();
    const finalVideo = finalDb.videos.find(v => v.id === dbVideoId);
    if (finalVideo) {
      finalVideo.status = 'COMPLETED';
      finalVideo.progress = 100;
      finalVideo.publishedUrl = uploadRes.url;
      finalVideo.completedAt = new Date().toISOString();
      finalVideo.error = null;

      // Track completed ID permanently to prevent duplicate re-discovery
      if (!finalDb.completedVideoIds) {
        finalDb.completedVideoIds = [];
      }
      if (!finalDb.completedVideoIds.includes(finalVideo.youtubeId)) {
        finalDb.completedVideoIds.push(finalVideo.youtubeId);
      }

      writeDb(finalDb);
    }
    
    addLog('SUCCESS', `Pipeline COMPLETED: "${rewritten.title}" is live!`, 'Engine');

  } catch (err: any) {
    const errMsg = err.message || err || 'Unknown pipeline error';
    addLog('ERROR', `Pipeline FAILED for video "${dbVideoId}": ${errMsg}`, 'Engine');
    
    const finalDb = readDb();
    const finalVideo = finalDb.videos.find(v => v.id === dbVideoId);
    if (finalVideo) {
      finalVideo.status = 'FAILED';
      finalVideo.progress = 0;
      finalVideo.error = errMsg;
      writeDb(finalDb);
    }
  } finally {
    // Cleanup local mp4 file
    if (videoPath && fs.existsSync(videoPath)) {
      try {
        fs.unlinkSync(videoPath);
        addLog('INFO', `Cleaned up local video file: ${videoPath}`, 'Engine');
      } catch (e: any) {
        console.warn(`Failed to delete local temp file ${videoPath}:`, e.message);
      }
    }
  }
}

function updateVideoStatus(id: string, status: VideoItem['status'], progress: number) {
  const db = readDb();
  const video = db.videos.find(v => v.id === id);
  if (video) {
    video.status = status;
    video.progress = progress;
    writeDb(db);
  }
}

export function clearCompletedVideosHistory() {
  try {
    const db = readDb();
    const settings = db.settings;
    if (!settings.autoClearHistory) return;

    const delayMinutes = settings.autoClearDelay || 30;
    const now = Date.now();
    const delayMs = delayMinutes * 60 * 1000;

    let clearedCount = 0;
    
    if (!db.completedVideoIds) {
      db.completedVideoIds = [];
    }

    db.videos = db.videos.filter(v => {
      if (v.status === 'COMPLETED') {
        const completedTime = v.completedAt ? new Date(v.completedAt).getTime() : new Date(v.timestamp).getTime();
        if (now - completedTime >= delayMs) {
          // Permanently track this completed video ID before clearing it from the active list
          if (!db.completedVideoIds!.includes(v.youtubeId)) {
            db.completedVideoIds!.push(v.youtubeId);
          }
          clearedCount++;
          return false; // remove from list
        }
      }
      return true;
    });

    if (clearedCount > 0) {
      writeDb(db);
      addLog('INFO', `Auto-cleared ${clearedCount} completed video(s) from history (configured delay: ${delayMinutes} mins)`, 'Engine');
    }
  } catch (err: any) {
    console.error('Error in clearCompletedVideosHistory:', err);
  }
}

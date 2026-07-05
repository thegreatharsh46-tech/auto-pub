import { exec } from 'child_process';
import util from 'util';
import path from 'path';
import * as fs from 'fs';
import { addLog } from './db';

const execPromise = util.promisify(exec);

export async function extractFrames(videoPath: string, outputDir: string, count: number = 3): Promise<string[]> {
    addLog('INFO', `Extracting ${count} frames from ${videoPath}`, 'VideoUtils');
    const frames: string[] = [];
    
    // We'll extract frames at 2s, 4s, 6s... Assuming video is at least 6s long.
    // A better approach is to use a filter to select frames, but simpler is to just seek.
    for (let i = 1; i <= count; i++) {
        const outPath = path.join(outputDir, `frame_${Date.now()}_${i}.jpg`);
        const timeOffset = i * 2; // 2s, 4s, 6s
        // -y to overwrite, -ss to seek, -vframes to extract exactly 1 frame
        const cmd = `ffmpeg -y -i "${videoPath}" -ss 00:00:0${timeOffset} -vframes 1 "${outPath}"`;
        try {
            await execPromise(cmd);
            if (fs.existsSync(outPath)) {
                frames.push(outPath);
            }
        } catch (e: any) {
            addLog('WARN', `Failed to extract frame at ${timeOffset}s: ${e.message}`, 'VideoUtils');
        }
    }
    
    return frames;
}

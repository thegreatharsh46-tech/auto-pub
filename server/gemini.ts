import { GoogleGenAI, Type } from '@google/genai';
import { addLog } from './db';

let aiInstance: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  if (!aiInstance) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      addLog('WARN', 'GEMINI_API_KEY environment variable is not defined', 'GeminiService');
      throw new Error('GEMINI_API_KEY environment variable is required');
    }
    aiInstance = new GoogleGenAI({
      apiKey: apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return aiInstance;
}

export async function rewriteMetadata(
  originalTitle: string,
  originalDescription: string,
  isShort: boolean = false,
  customModel?: string
): Promise<{ title: string; description: string }> {
  try {
    const ai = getAiClient();
    const model = customModel || 'gemini-3.5-flash';

    addLog('INFO', `Requesting metadata rewrite from Gemini using model ${model}...`, 'GeminiService');

    const prompt = `You are a YouTube SEO Expert and Viral Content Marketer.
Rewrite the following YouTube video's title and description to make it extremely viral, click-worthy, and optimized for search algorithms.

Original Title: ${originalTitle}
Original Description: ${originalDescription}

Requirements:
1. Create a high-CTR, engaging title.
2. If this video is a YouTube Short (isShort is ${isShort}), you MUST include "#shorts" in the title.
3. Rewrite the description to be highly engaging, structured, and informative.
4. At the very end of the description, you MUST append a block of trending hashtags: #shorts #viral #trending #fyp #repost.
5. Provide the output in JSON format matching the schema.`;

    const response = await ai.models.generateContent({
      model: model,
      contents: prompt,
      config: {
        systemInstruction: 'You are a professional YouTube SEO optimizer and viral copywriter.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: {
              type: Type.STRING,
              description: 'The rewritten high-CTR title.',
            },
            description: {
              type: Type.STRING,
              description: 'The rewritten search-optimized description, ending with the required hashtags.',
            },
          },
          required: ['title', 'description'],
        },
      },
    });

    const text = response.text;
    if (!text) {
      throw new Error('Empty response received from Gemini');
    }

    const data = JSON.parse(text.trim());
    addLog('SUCCESS', `Successfully rewrote metadata. New Title: "${data.title}"`, 'GeminiService');
    return {
      title: data.title || originalTitle,
      description: data.description || originalDescription,
    };
  } catch (error: any) {
    addLog('ERROR', `Metadata rewrite failed: ${error.message || error}`, 'GeminiService');
    // Fallback if AI fails
    let fallbackTitle = originalTitle;
    if (isShort && !fallbackTitle.toLowerCase().includes('#shorts')) {
      fallbackTitle = `${fallbackTitle} #shorts`;
    }
    const fallbackDesc = `${originalDescription}\n\n#shorts #viral #trending #fyp #repost`;
    return {
      title: fallbackTitle,
      description: fallbackDesc,
    };
  }
}

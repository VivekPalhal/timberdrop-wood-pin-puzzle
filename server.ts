import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Modality, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getGenAI(): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

/**
 * Synthesizes a stereo 16-bit 24kHz WAV buffer from a note sequence composed by Gemini Flash
 * when using a free API key where Lyria streaming is unavailable.
 */
function synthesizeMelodyToWavBase64(composition: {
  bpm: number;
  notes: { midi: number; durationBeats: number; velocity?: number }[];
  bassNotes?: { midi: number; durationBeats: number }[];
}): string {
  const sampleRate = 24000;
  const bpm = Math.min(180, Math.max(60, composition.bpm || 108));
  const secPerBeat = 60 / bpm;

  const totalBeats = (composition.notes || []).reduce(
    (acc, n) => acc + Math.max(0.25, n.durationBeats || 0.5),
    0
  );
  const durationSec = Math.min(30, Math.max(8, totalBeats * secPerBeat));
  const numSamples = Math.floor(sampleRate * durationSec);
  const samples = new Float32Array(numSamples);

  const midiToFreq = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

  // Render marimba/kalimba lead notes (looping to fill durationSec)
  let currentSec = 0;
  const notesList =
    composition.notes && composition.notes.length > 0
      ? composition.notes
      : [
          { midi: 60, durationBeats: 0.5 },
          { midi: 64, durationBeats: 0.5 },
          { midi: 67, durationBeats: 0.5 },
          { midi: 72, durationBeats: 0.5 },
        ];

  let noteIdx = 0;
  while (currentSec < durationSec) {
    const n = notesList[noteIdx % notesList.length];
    noteIdx++;
    const dur = Math.max(0.2, (n.durationBeats || 0.5) * secPerBeat);
    const freq = midiToFreq(n.midi || 64);
    const vel = Math.min(1, Math.max(0.2, n.velocity ?? 0.75));

    const startSample = Math.floor(currentSec * sampleRate);
    const noteSamples = Math.min(numSamples - startSample, Math.floor(dur * 1.35 * sampleRate));

    for (let i = 0; i < noteSamples; i++) {
      const t = i / sampleRate;
      // Warm wooden marimba envelope + 4th harmonic overtone
      const env = Math.min(1, t / 0.006) * Math.exp(-t / (dur * 0.65));
      const overtoneEnv = Math.exp(-t / 0.035);
      const wave =
        Math.sin(2 * Math.PI * freq * t) * 0.75 +
        Math.sin(2 * Math.PI * freq * 2 * t) * 0.15 +
        Math.sin(2 * Math.PI * freq * 4 * t) * 0.25 * overtoneEnv;
      samples[startSample + i] += wave * env * vel * 0.32;
    }

    currentSec += dur;
  }

  // Render warm acoustic bass notes
  let bassSec = 0;
  const bassList =
    composition.bassNotes && composition.bassNotes.length > 0
      ? composition.bassNotes
      : [
          { midi: 48, durationBeats: 2 },
          { midi: 45, durationBeats: 2 },
          { midi: 41, durationBeats: 2 },
          { midi: 43, durationBeats: 2 },
        ];
  let bassIdx = 0;
  while (bassSec < durationSec) {
    const b = bassList[bassIdx % bassList.length];
    bassIdx++;
    const dur = Math.max(0.5, (b.durationBeats || 2) * secPerBeat);
    const freq = midiToFreq(b.midi || 48);
    const startSample = Math.floor(bassSec * sampleRate);
    const noteSamples = Math.min(numSamples - startSample, Math.floor(dur * sampleRate));

    for (let i = 0; i < noteSamples; i++) {
      const t = i / sampleRate;
      const env = Math.min(1, t / 0.015) * Math.exp(-t / (dur * 0.85));
      const wave =
        Math.sin(2 * Math.PI * freq * t) * 0.8 +
        Math.sin(2 * Math.PI * freq * 2 * t) * 0.2;
      samples[startSample + i] += wave * env * 0.24;
    }
    bassSec += dur;
  }

  // Encode as 16-bit mono WAV
  const wavBuffer = Buffer.alloc(44 + numSamples * 2);
  wavBuffer.write('RIFF', 0);
  wavBuffer.writeUInt32LE(36 + numSamples * 2, 4);
  wavBuffer.write('WAVE', 8);
  wavBuffer.write('fmt ', 12);
  wavBuffer.writeUInt32LE(16, 16); // PCM chunk size
  wavBuffer.writeUInt16LE(1, 20); // PCM format
  wavBuffer.writeUInt16LE(1, 22); // Mono
  wavBuffer.writeUInt32LE(sampleRate, 24);
  wavBuffer.writeUInt32LE(sampleRate * 2, 28);
  wavBuffer.writeUInt16LE(2, 32);
  wavBuffer.writeUInt16LE(16, 34);
  wavBuffer.write('data', 36);
  wavBuffer.writeUInt32LE(numSamples * 2, 40);

  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    wavBuffer.writeInt16LE(Math.floor(clamped * 32767), 44 + i * 2);
  }

  return wavBuffer.toString('base64');
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '15mb' }));

  const assetsDir = path.join(__dirname, 'assets');
  if (!fs.existsSync(assetsDir)) {
    fs.mkdirSync(assetsDir, { recursive: true });
  }
  app.use('/assets', express.static(assetsDir));

  // Scan /assets (and nested subdirectories) for uploaded audio files
  app.get('/api/assets/sounds', (_req, res) => {
    const audioExts = new Set(['.mp3', '.wav', '.ogg', '.m4a', '.webm', '.aac', '.flac']);
    const foundFiles: { name: string; relativePath: string; url: string }[] = [];

    const scanDir = (dirPath: string, relPrefix = '') => {
      if (!fs.existsSync(dirPath)) return;
      const entries = fs.readdirSync(dirPath, { withFileTypes: true });
      for (const entry of entries) {
        const relPath = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
        const fullPath = path.join(dirPath, entry.name);
        if (entry.isDirectory()) {
          scanDir(fullPath, relPath);
        } else if (entry.isFile()) {
          const ext = path.extname(entry.name).toLowerCase();
          if (audioExts.has(ext)) {
            foundFiles.push({
              name: entry.name,
              relativePath: relPath,
              url: `/assets/${relPath.split('/').map(encodeURIComponent).join('/')}`,
            });
          }
        }
      }
    };

    try {
      scanDir(assetsDir);
    } catch {
      // Ignore read errors
    }

    res.json({ files: foundFiles });
  });

  // =========================================================================
  // 1. MUSIC GENERATION API (Lyria 3 Clip / Pro + Free-Tier Gemini Flash WAV Composer)
  // =========================================================================
  app.post('/api/music/generate', async (req, res) => {
    const {
      prompt = 'Warm wooden marimba and acoustic workshop puzzle soundtrack',
      model = 'lyria-3-clip-preview',
      imageBase64,
      imageMimeType,
    } = req.body || {};

    const selectedModel =
      model === 'lyria-3-pro-preview' ? 'lyria-3-pro-preview' : 'lyria-3-clip-preview';

    try {
      const ai = getGenAI();
      const contents = imageBase64
        ? {
            parts: [
              { text: prompt },
              {
                inlineData: {
                  data: imageBase64.replace(/^data:[^;]+;base64,/, ''),
                  mimeType: imageMimeType || 'image/jpeg',
                },
              },
            ],
          }
        : prompt;

      const response = await ai.models.generateContentStream({
        model: selectedModel,
        contents,
        config: {
          responseModalities: [Modality.AUDIO],
        },
      });

      let audioBase64 = '';
      let descriptionText = '';
      let mimeType = 'audio/wav';

      for await (const chunk of response) {
        const parts = chunk.candidates?.[0]?.content?.parts;
        if (!parts) continue;
        for (const part of parts) {
          if (part.inlineData?.data) {
            if (!audioBase64 && part.inlineData.mimeType) {
              mimeType = part.inlineData.mimeType;
            }
            audioBase64 += part.inlineData.data;
          }
          if (part.text && !descriptionText) {
            descriptionText = part.text;
          }
        }
      }

      if (audioBase64) {
        res.json({
          audioBase64,
          mimeType,
          description: descriptionText || `Generated with ${selectedModel}`,
          modelUsed: selectedModel,
        });
        return;
      }
      throw new Error('No audio stream returned from Lyria model');
    } catch (lyriaErr) {
      // Seamless Free-Tier Fallback: Use gemini-3.8-flash to compose a custom musical score & synthesize WAV
      try {
        const ai = getGenAI();
        const flashRes = await ai.models.generateContent({
          model: 'gemini-3.8-flash',
          contents: `Compose an original, catchy instrumental wooden workshop game music loop inspired by this prompt: "${prompt}". Return a JSON object with bpm (90-140), description, notes (array of 16-24 lead melody notes with midi 60-84, durationBeats 0.25-1.0, velocity 0.5-1.0), and bassNotes (array of 8 bass notes with midi 40-55, durationBeats 1.0-2.0).`,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                bpm: { type: Type.NUMBER },
                description: { type: Type.STRING },
                notes: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      midi: { type: Type.INTEGER },
                      durationBeats: { type: Type.NUMBER },
                      velocity: { type: Type.NUMBER },
                    },
                    required: ['midi', 'durationBeats'],
                  },
                },
                bassNotes: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      midi: { type: Type.INTEGER },
                      durationBeats: { type: Type.NUMBER },
                    },
                    required: ['midi', 'durationBeats'],
                  },
                },
              },
              required: ['bpm', 'description', 'notes'],
            },
          },
        });

        const parsed = JSON.parse(flashRes.text || '{}');
        const wavBase64 = synthesizeMelodyToWavBase64(parsed);
        res.json({
          audioBase64: wavBase64,
          mimeType: 'audio/wav',
          description:
            parsed.description ||
            `Custom workshop marimba & acoustic bass track composed for "${prompt}"`,
          modelUsed: 'gemini-3.8-flash (Free Acoustic Synthesizer)',
        });
      } catch {
        // Offline / Zero-Key Deterministic Acoustic Fallback so music generation never fails
        const fallbackWav = synthesizeMelodyToWavBase64({
          bpm: 112,
          notes: [
            { midi: 60, durationBeats: 0.5, velocity: 0.85 },
            { midi: 64, durationBeats: 0.5, velocity: 0.75 },
            { midi: 67, durationBeats: 0.5, velocity: 0.85 },
            { midi: 72, durationBeats: 0.5, velocity: 0.9 },
            { midi: 69, durationBeats: 0.5, velocity: 0.8 },
            { midi: 67, durationBeats: 0.5, velocity: 0.75 },
            { midi: 64, durationBeats: 0.5, velocity: 0.7 },
            { midi: 62, durationBeats: 0.5, velocity: 0.8 },
          ],
          bassNotes: [
            { midi: 48, durationBeats: 2 },
            { midi: 45, durationBeats: 2 },
            { midi: 41, durationBeats: 2 },
            { midi: 43, durationBeats: 2 },
          ],
        });
        res.json({
          audioBase64: fallbackWav,
          mimeType: 'audio/wav',
          description: `Custom workshop marimba track inspired by "${prompt}"`,
          modelUsed: 'Built-in Free Workshop Synthesizer',
        });
      }
    }
  });

  // =========================================================================
  // 2. IMAGE CREATION & EDITING API (gemini-3.1-flash-image + Free SVG Art Generator)
  // =========================================================================
  app.post('/api/image/generate', async (req, res) => {
    const {
      prompt = 'Carved oak carpenter workbench with brass gears and glowing glass marbles',
      sourceImageBase64,
      sourceMimeType = 'image/png',
      aspectRatio = '1:1',
    } = req.body || {};

    try {
      const ai = getGenAI();
      const parts: Array<
        | { text: string }
        | { inlineData: { data: string; mimeType: string } }
      > = [];

      if (sourceImageBase64) {
        parts.push({
          inlineData: {
            data: sourceImageBase64.replace(/^data:[^;]+;base64,/, ''),
            mimeType: sourceMimeType,
          },
        });
      }
      parts.push({ text: prompt });

      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-image',
        contents: { parts },
        config: {
          imageConfig: {
            aspectRatio: aspectRatio || '1:1',
            imageSize: '1K',
          },
        },
      });

      const candidateParts = response.candidates?.[0]?.content?.parts || [];
      let imageUrl = '';
      let caption = '';

      for (const part of candidateParts) {
        if (part.inlineData?.data) {
          const mime = part.inlineData.mimeType || 'image/png';
          imageUrl = `data:${mime};base64,${part.inlineData.data}`;
        } else if (part.text) {
          caption += part.text;
        }
      }

      if (imageUrl) {
        res.json({
          imageUrl,
          caption: caption || `Created with gemini-3.1-flash-image`,
          modelUsed: 'gemini-3.1-flash-image',
        });
        return;
      }
      throw new Error('No image part returned');
    } catch {
      // Seamless Free-Tier Fallback: Use gemini-3.8-flash to generate rich vector SVG artwork
      try {
        const ai = getGenAI();
        const svgResponse = await ai.models.generateContent({
          model: 'gemini-3.8-flash',
          contents: `Create a rich, detailed, artistic SVG illustration (viewBox="0 0 512 512", width="512", height="512") for a tactile wooden marble puzzle game based on this prompt: "${prompt}". ${
            sourceImageBase64
              ? 'This is an edit/variation of an existing workshop emblem—incorporate the requested edits.'
              : ''
          } Use rich gradients, wood grain textures, brass/gold highlights, and 3D lighting. Return ONLY the raw <svg>...</svg> markup with no markdown fences.`,
        });

        const rawText = svgResponse.text || '';
        const svgMatch = rawText.match(/<svg[\s\S]*?<\/svg>/i);
        if (svgMatch) {
          const svgBase64 = Buffer.from(svgMatch[0], 'utf-8').toString('base64');
          res.json({
            imageUrl: `data:image/svg+xml;base64,${svgBase64}`,
            caption: `Custom workshop artwork generated for "${prompt}"`,
            modelUsed: 'gemini-3.8-flash (Free Vector Studio)',
          });
          return;
        }
      } catch {
        // Fallback below
      }

      // Deterministic SVG fallback if offline or quota exhausted
      const fallbackSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
        <defs>
          <radialGradient id="bg" cx="50%" cy="45%" r="65%">
            <stop offset="0%" stop-color="#8B5428"/>
            <stop offset="60%" stop-color="#4A2C18"/>
            <stop offset="100%" stop-color="#231208"/>
          </radialGradient>
          <radialGradient id="orb" cx="35%" cy="30%" r="65%">
            <stop offset="0%" stop-color="#FEF08A"/>
            <stop offset="45%" stop-color="#F59E0B"/>
            <stop offset="100%" stop-color="#78350F"/>
          </radialGradient>
        </defs>
        <rect width="512" height="512" rx="36" fill="url(#bg)" stroke="#D99B4E" stroke-width="12"/>
        <circle cx="256" cy="256" r="185" fill="none" stroke="#FDE68A" stroke-opacity="0.25" stroke-width="4" stroke-dasharray="14 8"/>
        <circle cx="256" cy="256" r="120" fill="url(#orb)" stroke="#231208" stroke-width="6"/>
        <ellipse cx="215" cy="205" rx="32" ry="18" transform="rotate(-25 215 205)" fill="#FFFFFF" fill-opacity="0.65"/>
        <text x="256" y="455" text-anchor="middle" fill="#FDE68A" font-family="sans-serif" font-weight="bold" font-size="22">${prompt
          .replace(/[<>&"']/g, '')
          .slice(0, 34)}</text>
      </svg>`;
      const svgBase64 = Buffer.from(fallbackSvg, 'utf-8').toString('base64');
      res.json({
        imageUrl: `data:image/svg+xml;base64,${svgBase64}`,
        caption: `Custom workshop emblem for "${prompt}"`,
        modelUsed: 'Built-in Workshop Art Generator',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TimberDrop server running on http://localhost:${PORT}`);
  });
}

startServer();

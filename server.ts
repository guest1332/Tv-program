import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import type { AiEditorialSummaryResponse, TvSchedulePayload } from './src/types/tv.ts';
import {
  buildVerifiedSchedule,
  decodeHtmlEntities,
  TIMEZONE,
} from './scheduleFetcher.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;

// Cache verified schedule for 15 minutes
let cachedPayload: { data: TvSchedulePayload; expiresAt: number } | null = null;
let inFlightPromise: Promise<TvSchedulePayload> | null = null;

async function getSchedule(forceRefresh = false): Promise<TvSchedulePayload> {
  const now = Date.now();
  if (!forceRefresh && cachedPayload && cachedPayload.expiresAt > now) {
    return cachedPayload.data;
  }
  if (!forceRefresh && inFlightPromise) {
    return inFlightPromise;
  }

  inFlightPromise = buildVerifiedSchedule()
    .then((data) => {
      cachedPayload = { data, expiresAt: Date.now() + 15 * 60 * 1000 };
      return data;
    })
    .finally(() => {
      inFlightPromise = null;
    });

  return inFlightPromise;
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', timezone: TIMEZONE });
  });

  app.get('/api/schedule', async (req, res) => {
    try {
      const force = req.query.refresh === '1' || req.query.refresh === 'true';
      const payload = await getSchedule(force);
      res.json(payload);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Nepodarilo sa načítať overený TV program.';
      res.status(502).json({ error: message });
    }
  });

  // On-demand detail description fetcher strictly allowlisted to tv-program.sk
  app.get('/api/programme-detail', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    if (!rawUrl.startsWith('https://www.tv-program.sk/')) {
      res.status(400).json({ error: 'Nepovolená adresa detailu relácie.' });
      return;
    }

    try {
      const parsedUrl = new URL(rawUrl);
      if (parsedUrl.hostname !== 'www.tv-program.sk') {
        res.status(400).json({ error: 'Nepovolená doména.' });
        return;
      }

      const upstream = await fetch(parsedUrl.toString(), {
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Vysielanie7D/1.0)' },
        signal: AbortSignal.timeout(6000),
      });
      if (!upstream.ok) {
        res.status(502).json({ error: `Zdroj vrátil chybu ${upstream.status}` });
        return;
      }
      const html = await upstream.text();
      const metaDesc =
        html.match(/<meta[^>]+name="description"[^>]+content="([^"]+)"/i)?.[1] ?? '';
      const bodyDesc =
        html.match(/<div class="[^"]*programme-detail__description[^"]*"[^>]*>([\s\S]*?)<\/div>/i)?.[1] ??
        html.match(/<p class="[^"]*lead[^"]*"[^>]*>([\s\S]*?)<\/p>/i)?.[1] ??
        '';
      const description = decodeHtmlEntities(bodyDesc || metaDesc);
      res.json({ description });
    } catch {
      res.status(502).json({ error: 'Nepodarilo sa načítať detail relácie.' });
    }
  });

  // Grounded AI editorial summary strictly using verified fetched schedules
  app.post('/api/summary', async (req, res) => {
    const scope = req.body?.scope === 'day' ? 'day' : 'week';
    const dateKey = typeof req.body?.dateKey === 'string' ? req.body.dateKey : undefined;

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Kľúč GEMINI_API_KEY nie je nastavený v paneli Settings > Secrets. Použite vstavaný overený sumár vyššie.',
      });
      return;
    }

    try {
      const schedule = await getSchedule(false);
      let contextLines: string[] = [];

      if (scope === 'day' && dateKey && schedule.summariesByDate[dateKey]) {
        const s = schedule.summariesByDate[dateKey];
        const items = [
          ...s.topPicks,
          ...s.films,
          ...s.sports,
          ...s.docsAndNews,
          ...s.kidsAndFamily,
        ];
        const unique = Array.from(new Map(items.map((i) => [i.id, i])).values()).slice(0, 32);
        contextLines = unique.map(
          (i) =>
            `${i.channelName} (${i.country}) | ${i.dateKey} ${i.startTime}-${i.stopTime} | ${i.title} [${i.genreRaw}]${i.description ? ` — ${i.description.slice(0, 120)}` : ''}`
        );
      } else {
        const items = [
          ...schedule.weeklyHighlights.primeTimePicks,
          ...schedule.weeklyHighlights.topFilms,
          ...schedule.weeklyHighlights.topSports,
          ...schedule.weeklyHighlights.topDocs,
          ...schedule.weeklyHighlights.topKids,
        ];
        const unique = Array.from(new Map(items.map((i) => [i.id, i])).values()).slice(0, 45);
        contextLines = unique.map(
          (i) =>
            `${i.channelName} (${i.country}) | ${i.dateKey} ${i.startTime}-${i.stopTime} | ${i.title} [${i.genreRaw}]${i.description ? ` — ${i.description.slice(0, 100)}` : ''}`
        );
      }

      const ai = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const targetLabel =
        scope === 'day' && dateKey && schedule.summariesByDate[dateKey]
          ? schedule.summariesByDate[dateKey].labelFull
          : `7-dňový prehľad (${schedule.days[0]?.labelShort} – ${schedule.days[schedule.days.length - 1]?.labelShort})`;

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        store: false,
        generation_config: { thinking_level: 'low' },
        system_instruction:
          'Si skúsený televízny redaktor pre slovenské a české stanice. Píšeš výhradne v spisovnej slovenčine. ' +
          'KRITICKÉ PRAVIDLO: Smieš spomínať LEN tie relácie, časy a stanice, ktoré sú doslovne uvedené v poskytnutom overenom zozname. ' +
          'Nikdy nevymýšľaj žiadne časy, stanice ani relácie mimo poskytnutého zoznamu.',
        input:
          `Vytvor prehľadný, vecný redakčný sumár televízneho vysielania pre: ${targetLabel}.\n\n` +
          `Overené relácie z oficiálnych a portálových zdrojov:\n${contextLines.join('\n')}`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              headline: { type: 'string', description: 'Výstižný redakčný titulok sumára v slovenčine.' },
              overview: {
                type: 'string',
                description: 'Krátky úvodný prehľad (2-3 vety) toho najzaujímavejšieho v programe.',
              },
              sections: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    items: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: {
                          channel: { type: 'string' },
                          dayAndTime: { type: 'string' },
                          program: { type: 'string' },
                          note: { type: 'string' },
                        },
                        required: ['channel', 'dayAndTime', 'program', 'note'],
                      },
                    },
                  },
                  required: ['title', 'items'],
                },
              },
            },
            required: ['headline', 'overview', 'sections'],
          },
        },
      });

      const rawText = interaction.output_text?.trim() || '{}';
      const parsed = JSON.parse(rawText) as Omit<
        AiEditorialSummaryResponse,
        'scope' | 'dateKey' | 'verifiedAtCet'
      >;

      res.json({
        scope,
        dateKey,
        headline: parsed.headline,
        overview: parsed.overview,
        sections: parsed.sections ?? [],
        verifiedAtCet: schedule.generatedAtCet,
      } satisfies AiEditorialSummaryResponse);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Chyba pri generovaní AI sumára.';
      res.status(502).json({ error: msg });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Vysielanie 7D server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();

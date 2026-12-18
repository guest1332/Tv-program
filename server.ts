import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import type {
  AiEditorialSummaryResponse,
  BroadcastItem,
  ChannelMeta,
  CountryCode,
  DayMeta,
  DaySummary,
  GenreCategory,
  SourceVerificationRecord,
  TvSchedulePayload,
  WeeklyHighlights,
} from './src/types/tv.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = 3000;
const TIMEZONE = 'Europe/Bratislava' as const;

const CENTRUM_GENRES: Record<number, { raw: string; key: Exclude<GenreCategory, 'all'> }> = {
  1: { raw: 'Zábava', key: 'zabava' },
  2: { raw: 'Šport', key: 'sport' },
  3: { raw: 'Film', key: 'film' },
  4: { raw: 'Seriál', key: 'serial' },
  5: { raw: 'Dokument', key: 'dokument' },
  7: { raw: 'Hudba', key: 'zabava' },
  8: { raw: 'Pre deti', key: 'deti' },
  9: { raw: 'Správy', key: 'spravy' },
};

interface CentrumChannelConfig {
  centrumId: string;
  id: string;
  name: string;
  country: CountryCode;
  network: string;
  categoryLabel: string;
  slug: string;
  priority: number;
  ctXmlCode?: 'ct1' | 'ct2' | 'ct24' | 'ctsport';
  skCrossSlug?: string;
}

const CENTRUM_CHANNELS: CentrumChannelConfig[] = [
  // Slovak stations on tv.centrum.cz
  {
    centrumId: '181',
    id: 'sk-jednotka',
    name: 'Jednotka',
    country: 'SK',
    network: 'STVR',
    categoryLabel: 'Verejnoprávna',
    slug: 'jednotka',
    priority: 1,
    skCrossSlug: 'jednotka-stv1',
  },
  {
    centrumId: '180',
    id: 'sk-dvojka',
    name: 'Dvojka',
    country: 'SK',
    network: 'STVR',
    categoryLabel: 'Verejnoprávna',
    slug: 'dvojka',
    priority: 2,
  },
  {
    centrumId: '183',
    id: 'sk-markiza',
    name: 'Markíza',
    country: 'SK',
    network: 'Markíza Group',
    categoryLabel: 'Komerčná',
    slug: 'markiza',
    priority: 3,
    skCrossSlug: 'markiza',
  },
  {
    centrumId: '185',
    id: 'sk-joj',
    name: 'JOJ',
    country: 'SK',
    network: 'JOJ Group',
    categoryLabel: 'Komerčná',
    slug: 'joj',
    priority: 4,
  },
  {
    centrumId: '182',
    id: 'sk-doma',
    name: 'TV Doma',
    country: 'SK',
    network: 'Markíza Group',
    categoryLabel: 'Filmy a seriály',
    slug: 'tv-doma',
    priority: 6,
  },
  {
    centrumId: '184',
    id: 'sk-joj-plus',
    name: 'JOJ Plus',
    country: 'SK',
    network: 'JOJ Group',
    categoryLabel: 'Zábava a filmy',
    slug: 'joj+',
    priority: 7,
  },
  {
    centrumId: '68',
    id: 'sk-ta3',
    name: 'TA3',
    country: 'SK',
    network: 'TA3',
    categoryLabel: 'Spravodajská',
    slug: 'ta3',
    priority: 11,
  },
  // Czech stations on tv.centrum.cz
  {
    centrumId: '1',
    id: 'cz-ct1',
    name: 'ČT1',
    country: 'CZ',
    network: 'Česká televize',
    categoryLabel: 'Verejnoprávna',
    slug: 'ct1',
    priority: 15,
    ctXmlCode: 'ct1',
  },
  {
    centrumId: '2',
    id: 'cz-ct2',
    name: 'ČT2',
    country: 'CZ',
    network: 'Česká televize',
    categoryLabel: 'Dokumenty a kultúra',
    slug: 'ct2',
    priority: 16,
    ctXmlCode: 'ct2',
  },
  {
    centrumId: '3',
    id: 'cz-nova',
    name: 'Nova',
    country: 'CZ',
    network: 'TV Nova',
    categoryLabel: 'Komerčná',
    slug: 'nova',
    priority: 17,
  },
  {
    centrumId: '4',
    id: 'cz-prima',
    name: 'Prima',
    country: 'CZ',
    network: 'FTV Prima',
    categoryLabel: 'Komerčná',
    slug: 'prima',
    priority: 18,
  },
  {
    centrumId: '18',
    id: 'cz-ct-sport',
    name: 'ČT sport',
    country: 'CZ',
    network: 'Česká televize',
    categoryLabel: 'Športová',
    slug: 'ct-sport-1',
    priority: 19,
    ctXmlCode: 'ctsport',
  },
  {
    centrumId: '24',
    id: 'cz-ct24',
    name: 'ČT24',
    country: 'CZ',
    network: 'Česká televize',
    categoryLabel: 'Spravodajská',
    slug: 'ct24',
    priority: 20,
    ctXmlCode: 'ct24',
  },
  {
    centrumId: '78',
    id: 'cz-nova-cinema',
    name: 'Nova Cinema',
    country: 'CZ',
    network: 'TV Nova',
    categoryLabel: 'Filmová',
    slug: 'nova-cinema',
    priority: 21,
  },
  {
    centrumId: '92',
    id: 'cz-prima-cool',
    name: 'Prima Cool',
    country: 'CZ',
    network: 'FTV Prima',
    categoryLabel: 'Zábava a seriály',
    slug: 'prima-cool',
    priority: 22,
  },
  {
    centrumId: '474',
    id: 'cz-prima-max',
    name: 'Prima MAX',
    country: 'CZ',
    network: 'FTV Prima',
    categoryLabel: 'Filmová',
    slug: 'prima-max',
    priority: 23,
  },
  {
    centrumId: '333',
    id: 'cz-prima-zoom',
    name: 'Prima ZOOM',
    country: 'CZ',
    network: 'FTV Prima',
    categoryLabel: 'Dokumentárna',
    slug: 'prima-zoom',
    priority: 24,
  },
  {
    centrumId: '226',
    id: 'cz-prima-love',
    name: 'Prima Love',
    country: 'CZ',
    network: 'FTV Prima',
    categoryLabel: 'Seriály a filmy',
    slug: 'prima-love',
    priority: 25,
  },
  {
    centrumId: '558',
    id: 'cz-nova-action',
    name: 'Nova Action',
    country: 'CZ',
    network: 'TV Nova',
    categoryLabel: 'Akčná a šport',
    slug: 'nova-action',
    priority: 26,
  },
  {
    centrumId: '357',
    id: 'cz-ct-d',
    name: 'ČT :D',
    country: 'CZ',
    network: 'Česká televize',
    categoryLabel: 'Detská',
    slug: 'ct-:d',
    priority: 27,
  },
  {
    centrumId: '358',
    id: 'cz-ct-art',
    name: 'ČT art',
    country: 'CZ',
    network: 'Česká televize',
    categoryLabel: 'Kultúrna',
    slug: 'ct-art',
    priority: 28,
  },
  {
    centrumId: '89',
    id: 'cz-barrandov',
    name: 'Barrandov',
    country: 'CZ',
    network: 'Barrandov',
    categoryLabel: 'Komerčná',
    slug: 'barrandov',
    priority: 29,
  },
  {
    centrumId: '818',
    id: 'cz-cnn-prima',
    name: 'CNN Prima News',
    country: 'CZ',
    network: 'FTV Prima',
    categoryLabel: 'Spravodajská',
    slug: 'cnn-prima-news',
    priority: 30,
  },
];

interface TvProgramSkConfig {
  slug: string;
  id: string;
  name: string;
  country: CountryCode;
  network: string;
  categoryLabel: string;
  priority: number;
}

const TV_PROGRAM_SK_EXTRA_CHANNELS: TvProgramSkConfig[] = [
  {
    slug: 'dajto',
    id: 'sk-dajto',
    name: 'Dajto',
    country: 'SK',
    network: 'Markíza Group',
    categoryLabel: 'Filmy a šport',
    priority: 5,
  },
  {
    slug: 'markiza-krimi',
    id: 'sk-markiza-krimi',
    name: 'Markíza Krimi',
    country: 'SK',
    network: 'Markíza Group',
    categoryLabel: 'Krimi a seriály',
    priority: 8,
  },
  {
    slug: 'markiza-klasik',
    id: 'sk-markiza-klasik',
    name: 'Markíza KLASIK',
    country: 'SK',
    network: 'Markíza Group',
    categoryLabel: 'Klasika a filmy',
    priority: 9,
  },
  {
    slug: 'joj-sport',
    id: 'sk-joj-sport',
    name: 'JOJ Šport',
    country: 'SK',
    network: 'JOJ Group',
    categoryLabel: 'Športová',
    priority: 10,
  },
  {
    slug: 'stvr-sport-rtvs-sport',
    id: 'sk-stvr-sport',
    name: 'STVR Šport',
    country: 'SK',
    network: 'STVR',
    categoryLabel: 'Športová',
    priority: 12,
  },
  {
    slug: 'stvr-24-rtvs-24',
    id: 'sk-stvr-24',
    name: 'STVR :24',
    country: 'SK',
    network: 'STVR',
    categoryLabel: 'Spravodajská',
    priority: 13,
  },
  {
    slug: 'joj-24',
    id: 'sk-joj-24',
    name: 'JOJ 24',
    country: 'SK',
    network: 'JOJ Group',
    categoryLabel: 'Spravodajská',
    priority: 14,
  },
];

const WEEKDAYS_SK = [
  'Nedeľa',
  'Pondelok',
  'Utorok',
  'Streda',
  'Štvrtok',
  'Piatok',
  'Sobota',
];
const WEEKDAYS_SHORT_SK = ['Ne', 'Po', 'Ut', 'St', 'Št', 'Pi', 'So'];

const dateKeyFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const timeFormatter = new Intl.DateTimeFormat('sk-SK', {
  timeZone: TIMEZONE,
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const fullDateTimeFormatter = new Intl.DateTimeFormat('sk-SK', {
  timeZone: TIMEZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

function getBratislavaDateKey(date: Date): string {
  return dateKeyFormatter.format(date);
}

function getBratislavaTime(date: Date): string {
  const formatted = timeFormatter.format(date);
  return formatted.startsWith('24:') ? `00:${formatted.slice(3)}` : formatted;
}

function decodeHtmlEntities(input: string): string {
  if (!input) return '';
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)))
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function mapGenreKey(raw: string, title = ''): Exclude<GenreCategory, 'all'> {
  const g = raw.toLowerCase();
  const t = title.toLowerCase();
  if (g.includes('film') || g.includes('komédia') || g.includes('thriller') || g.includes('drám') || g.includes('rozprávk')) {
    return 'film';
  }
  if (g.includes('seriál') || g.includes('serial') || g.includes('telenovela')) return 'serial';
  if (g.includes('šport') || g.includes('sport') || g.includes('futbal') || g.includes('hokej') || g.includes('lyžovanie') || g.includes('biatlon')) {
    return 'sport';
  }
  if (g.includes('dokument') || g.includes('cestopis') || g.includes('príroda') || g.includes('histór')) return 'dokument';
  if (g.includes('správ') || g.includes('zpráv') || g.includes('publicistik') || g.includes('diskus')) return 'spravy';
  if (g.includes('det') || g.includes('anim') || g.includes('rozpráv') || t.includes('večerníček')) return 'deti';
  return 'zabava';
}

function isPrimeTimeHour(hhmm: string): boolean {
  const [hStr, mStr] = hhmm.split(':');
  const mins = Number(hStr) * 60 + Number(mStr);
  return mins >= 19 * 60 + 30 && mins <= 22 * 60 + 30;
}

function build7DaysMeta(): { days: DayMeta[]; fetchDateKeys: string[] } {
  const now = new Date();
  const todayKey = getBratislavaDateKey(now);
  const [y, m, d] = todayKey.split('-').map(Number);

  const days: DayMeta[] = [];
  const fetchDateKeys: string[] = [];

  for (let offset = 0; offset < 8; offset++) {
    // Use midday UTC so adding days never shifts calendar date across DST
    const dt = new Date(Date.UTC(y, m - 1, d + offset, 12, 0, 0));
    const dateKey = dt.toISOString().slice(0, 10);
    fetchDateKeys.push(dateKey);

    if (offset < 7) {
      const wdIndex = dt.getUTCDay();
      const dd = dt.getUTCDate();
      const mm = dt.getUTCMonth() + 1;
      const yyyy = dt.getUTCFullYear();
      const weekdayName = WEEKDAYS_SK[wdIndex];
      const weekdayShort = WEEKDAYS_SHORT_SK[wdIndex];
      const labelShort = offset === 0 ? `Dnes ${dd}.${mm}.` : offset === 1 ? `Zajtra ${dd}.${mm}.` : `${weekdayShort} ${dd}.${mm}.`;
      const labelFull = `${weekdayName} ${dd}. ${mm}. ${yyyy}`;
      days.push({
        dateKey,
        labelShort,
        labelFull,
        weekdayName,
        isToday: offset === 0,
      });
    }
  }

  return { days, fetchDateKeys };
}

interface CentrumBroadcastRaw {
  id: string;
  start: string;
  stop: string;
  title: string;
  description?: string;
  durationMin?: number;
  genre?: number;
  slug?: string;
  channelId: string;
}

interface CtXmlProgram {
  startTime: string;
  title: string;
  genre: string;
  description: string;
  isPremiere: boolean;
  link: string;
}

function parseCtXml(xml: string): CtXmlProgram[] {
  const results: CtXmlProgram[] = [];
  const blocks = xml.split('<porad>').slice(1);
  for (const block of blocks) {
    const cas = block.match(/<cas>([^<]+)<\/cas>/)?.[1]?.trim() ?? '';
    const nazev = decodeHtmlEntities(block.match(/<nazev>([\s\S]*?)<\/nazev>/)?.[1] ?? '');
    const zanr = decodeHtmlEntities(block.match(/<zanr>([\s\S]*?)<\/zanr>/)?.[1] ?? '');
    const noticka = decodeHtmlEntities(block.match(/<noticka>([\s\S]*?)<\/noticka>/)?.[1] ?? '');
    const premiera = block.match(/<premiera>(\d+)<\/premiera>/)?.[1] === '1';
    const link = decodeHtmlEntities(block.match(/<program>([\s\S]*?)<\/program>/)?.[1] ?? '');
    if (cas && nazev) {
      results.push({ startTime: cas, title: nazev, genre: zanr, description: noticka, isPremiere: premiera, link });
    }
  }
  return results;
}

interface SkParsedItem {
  prgid: string;
  startIso: string;
  stopIso: string;
  startTime: string;
  stopTime: string;
  dateKey: string;
  durationMin: number;
  title: string;
  genreRaw: string;
  detailPath: string;
}

function parseTvProgramSkHtml(html: string): SkParsedItem[] {
  const results: SkParsedItem[] = [];
  const regex =
    /<div class="programme-list__item[^"]*"[^>]*data-prgid="(\d+)"[^>]*data-start="(\d+)"[^>]*data-end="(\d+)"[^>]*data-genre="([^"]*)"[^>]*>[\s\S]*?<a\s+href="([^"]+)"[^>]*class="programme-list__title[^"]*"[^>]*>([\s\S]*?)<\/a>/g;

  let match: RegExpExecArray | null;
  while ((match = regex.exec(html)) !== null) {
    const prgid = match[1];
    const startSec = Number(match[2]);
    const endSec = Number(match[3]);
    const genreRaw = decodeHtmlEntities(match[4] || 'Program');
    const detailPath = match[5];
    const title = decodeHtmlEntities(match[6]);

    if (!startSec || !title) continue;
    const startDate = new Date(startSec * 1000);
    const stopDate = new Date((endSec > startSec ? endSec : startSec + 1800) * 1000);
    const durationMin = Math.max(5, Math.round((stopDate.getTime() - startDate.getTime()) / 60000));

    results.push({
      prgid,
      startIso: startDate.toISOString(),
      stopIso: stopDate.toISOString(),
      startTime: getBratislavaTime(startDate),
      stopTime: getBratislavaTime(stopDate),
      dateKey: getBratislavaDateKey(startDate),
      durationMin,
      title,
      genreRaw,
      detailPath,
    });
  }
  return results;
}

// Cache verified schedule for 15 minutes
let cachedPayload: { data: TvSchedulePayload; expiresAt: number } | null = null;
let inFlightPromise: Promise<TvSchedulePayload> | null = null;

async function buildVerifiedSchedule(): Promise<TvSchedulePayload> {
  const { days, fetchDateKeys } = build7DaysMeta();
  const validDaySet = new Set(days.map((d) => d.dateKey));
  const sources: SourceVerificationRecord[] = [];

  const broadcastsByDate: Record<string, Record<string, BroadcastItem[]>> = {};
  for (const day of days) {
    broadcastsByDate[day.dateKey] = {};
  }

  // 1) Fetch tv.centrum.cz JSON API for 23 SK & CZ channels across all 8 UTC dates
  const centrumIds = CENTRUM_CHANNELS.map((c) => c.centrumId);
  const centrumQuery = centrumIds.map((id) => `channels[]=${id}`).join('&');
  const centrumById = new Map(CENTRUM_CHANNELS.map((c) => [c.centrumId, c]));

  const centrumStart = Date.now();
  let centrumItemsCount = 0;
  let centrumOkDays = 0;

  const centrumDayResults = await Promise.allSettled(
    fetchDateKeys.map(async (dateKey) => {
      const url = `https://tv.centrum.cz/api/broadcasting/${dateKey}?${centrumQuery}`;
      const res = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Vysielanie7D/1.0)' },
        signal: AbortSignal.timeout(9000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()) as Record<string, CentrumBroadcastRaw[]>;
    })
  );

  for (const result of centrumDayResults) {
    if (result.status !== 'fulfilled') continue;
    centrumOkDays++;
    const dayObj = result.value;
    for (const [centrumChannelId, rawList] of Object.entries(dayObj)) {
      const cfg = centrumById.get(centrumChannelId);
      if (!cfg || !Array.isArray(rawList)) continue;

      for (const raw of rawList) {
        if (!raw.start || !raw.title) continue;
        const startDate = new Date(raw.start);
        if (Number.isNaN(startDate.getTime())) continue;
        const localDateKey = getBratislavaDateKey(startDate);
        if (!validDaySet.has(localDateKey)) continue;

        const stopDate = raw.stop
          ? new Date(raw.stop)
          : new Date(startDate.getTime() + (raw.durationMin || 30) * 60000);
        const startTime = getBratislavaTime(startDate);
        const stopTime = getBratislavaTime(stopDate);
        const durationMin = raw.durationMin || Math.max(5, Math.round((stopDate.getTime() - startDate.getTime()) / 60000));
        const genreMeta = CENTRUM_GENRES[raw.genre ?? 1] ?? { raw: 'Program', key: 'zabava' as const };
        const cleanTitle = decodeHtmlEntities(raw.title);
        const cleanDesc = decodeHtmlEntities(raw.description || '');
        const refinedGenreKey =
          genreMeta.key === 'zabava' ? mapGenreKey(genreMeta.raw, cleanTitle) : genreMeta.key;

        const item: BroadcastItem = {
          id: `c-${cfg.id}-${raw.id}`,
          channelId: cfg.id,
          channelName: cfg.name,
          country: cfg.country,
          dateKey: localDateKey,
          startIso: startDate.toISOString(),
          stopIso: stopDate.toISOString(),
          startTime,
          stopTime,
          durationMin,
          title: cleanTitle,
          description: cleanDesc,
          genreRaw: genreMeta.raw,
          genreKey: refinedGenreKey,
          isPrimeTime: isPrimeTimeHour(startTime),
          sourceUrl: `https://tv.centrum.cz/stanice/${cfg.slug}`,
          verifiedBy: ['tv.centrum.cz'],
        };

        const bucket = broadcastsByDate[localDateKey];
        if (!bucket[cfg.id]) bucket[cfg.id] = [];
        bucket[cfg.id].push(item);
        centrumItemsCount++;
      }
    }
  }

  sources.push({
    id: 'centrum',
    name: 'TV Program Centrum (JSON API)',
    url: 'https://tv.centrum.cz/',
    status: centrumOkDays === fetchDateKeys.length ? 'ok' : centrumOkDays > 0 ? 'partial' : 'error',
    channelsCount: CENTRUM_CHANNELS.length,
    itemsCount: centrumItemsCount,
    latencyMs: Date.now() - centrumStart,
    note: `Načítaných ${centrumOkDays}/${fetchDateKeys.length} dní pre 23 SK a CZ staníc.`,
  });

  // 2) Fetch tv-program.sk for 7 extra Slovak channels + 2 cross-verification channels (Markíza, Jednotka)
  const skStart = Date.now();
  let skExtraItemsCount = 0;
  let skCrossMatched = 0;
  let skOkCount = 0;

  const skFetchTargets = [
    ...TV_PROGRAM_SK_EXTRA_CHANNELS.map((c) => ({ type: 'extra' as const, cfg: c })),
    { type: 'cross' as const, slug: 'markiza', targetChannelId: 'sk-markiza' },
    { type: 'cross' as const, slug: 'jednotka-stv1', targetChannelId: 'sk-jednotka' },
  ];

  const skResults = await Promise.allSettled(
    skFetchTargets.map(async (target) => {
      const slug = target.type === 'extra' ? target.cfg.slug : target.slug;
      const url = `https://www.tv-program.sk/${slug}/`;
      const res = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Vysielanie7D/1.0)' },
        signal: AbortSignal.timeout(9000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const html = await res.text();
      return { target, items: parseTvProgramSkHtml(html), url };
    })
  );

  for (const res of skResults) {
    if (res.status !== 'fulfilled') continue;
    skOkCount++;
    const { target, items, url } = res.value;

    if (target.type === 'extra') {
      const cfg = target.cfg;
      for (const parsed of items) {
        if (!validDaySet.has(parsed.dateKey)) continue;
        const genreKey = mapGenreKey(parsed.genreRaw, parsed.title);
        const item: BroadcastItem = {
          id: `sk-${cfg.id}-${parsed.prgid}`,
          channelId: cfg.id,
          channelName: cfg.name,
          country: cfg.country,
          dateKey: parsed.dateKey,
          startIso: parsed.startIso,
          stopIso: parsed.stopIso,
          startTime: parsed.startTime,
          stopTime: parsed.stopTime,
          durationMin: parsed.durationMin,
          title: parsed.title,
          description: '',
          genreRaw: parsed.genreRaw,
          genreKey,
          isPrimeTime: isPrimeTimeHour(parsed.startTime),
          sourceUrl: url,
          detailFetchUrl: parsed.detailPath.startsWith('/')
            ? `https://www.tv-program.sk${parsed.detailPath}`
            : undefined,
          verifiedBy: ['tv-program.sk'],
        };
        const bucket = broadcastsByDate[parsed.dateKey];
        if (!bucket[cfg.id]) bucket[cfg.id] = [];
        bucket[cfg.id].push(item);
        skExtraItemsCount++;
      }
    } else {
      // Cross-verify Markíza & Jednotka timestamps with tv-program.sk
      const crossSet = new Set(items.map((i) => `${i.dateKey}|${i.startTime}`));
      for (const day of days) {
        const list = broadcastsByDate[day.dateKey][target.targetChannelId] || [];
        for (const item of list) {
          if (crossSet.has(`${item.dateKey}|${item.startTime}`)) {
            if (!item.verifiedBy.includes('tv-program.sk')) {
              item.verifiedBy.push('tv-program.sk');
            }
            skCrossMatched++;
          }
        }
      }
    }
  }

  sources.push({
    id: 'tv-program-sk',
    name: 'TV-Program.sk (7-dňový prehľad)',
    url: 'https://www.tv-program.sk/',
    status: skOkCount === skFetchTargets.length ? 'ok' : skOkCount > 0 ? 'partial' : 'error',
    channelsCount: TV_PROGRAM_SK_EXTRA_CHANNELS.length + 2,
    itemsCount: skExtraItemsCount,
    latencyMs: Date.now() - skStart,
    note: `Dodaných ${TV_PROGRAM_SK_EXTRA_CHANNELS.length} ďalších SK staníc a krížovo overených ${skCrossMatched} vysielacích časov (Jednotka, Markíza).`,
  });

  // 3) Cross-verify ČT1, ČT2, ČT sport against official Česká televize XML API (first 3 days)
  const ctStart = Date.now();
  let ctVerifiedCount = 0;
  let ctOkFetches = 0;
  const ctTargets: Array<{ channelId: string; ctCode: 'ct1' | 'ct2' | 'ctsport' }> = [
    { channelId: 'cz-ct1', ctCode: 'ct1' },
    { channelId: 'cz-ct2', ctCode: 'ct2' },
    { channelId: 'cz-ct-sport', ctCode: 'ctsport' },
  ];

  const ctRequests: Array<{ dayKey: string; ctDateStr: string; channelId: string; ctCode: string }> = [];
  for (const day of days.slice(0, 3)) {
    const [yyyy, mm, dd] = day.dateKey.split('-');
    const ctDateStr = `${dd}.${mm}.${yyyy}`;
    for (const t of ctTargets) {
      ctRequests.push({ dayKey: day.dateKey, ctDateStr, channelId: t.channelId, ctCode: t.ctCode });
    }
  }

  const ctResults = await Promise.allSettled(
    ctRequests.map(async (req) => {
      const url = `https://www.ceskatelevize.cz/services-old/programme/xml/schedule.php?user=test&date=${req.ctDateStr}&channel=${req.ctCode}`;
      const res = await fetch(url, { signal: AbortSignal.timeout(7000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const xml = await res.text();
      if (xml.includes('<errors>')) throw new Error('ČT XML error');
      return { req, parsed: parseCtXml(xml) };
    })
  );

  for (const res of ctResults) {
    if (res.status !== 'fulfilled') continue;
    ctOkFetches++;
    const { req, parsed } = res.value;
    const byTime = new Map(parsed.map((p) => [p.startTime, p]));
    const list = broadcastsByDate[req.dayKey]?.[req.channelId] || [];

    for (const item of list) {
      const match = byTime.get(item.startTime);
      if (match) {
        if (!item.verifiedBy.includes('ceskatelevize.cz')) {
          item.verifiedBy.push('ceskatelevize.cz');
        }
        if (!item.description && match.description) {
          item.description = match.description;
        }
        if (match.isPremiere) {
          item.isPremiere = true;
        }
        if (match.link) {
          item.sourceUrl = match.link;
        }
        ctVerifiedCount++;
      }
    }
  }

  sources.push({
    id: 'ceskatelevize',
    name: 'Česká televize (Oficiálne XML API)',
    url: 'https://www.ceskatelevize.cz/tv-program/',
    status: ctOkFetches === ctRequests.length ? 'ok' : ctOkFetches > 0 ? 'partial' : 'error',
    channelsCount: 3,
    itemsCount: ctVerifiedCount,
    latencyMs: Date.now() - ctStart,
    note: `Oficiálne krížové overenie ČT1, ČT2 a ČT sport (${ctVerifiedCount} položiek s overeným časom a popisom).`,
  });

  // Deduplicate & sort chronologically per channel per day
  for (const day of days) {
    const bucket = broadcastsByDate[day.dateKey];
    for (const chId of Object.keys(bucket)) {
      const seen = new Set<string>();
      const seenIds = new Set<string>();
      const deduped: BroadcastItem[] = [];
      for (const item of bucket[chId]) {
        const key = `${item.startIso}|${item.title}`;
        if (seen.has(key) || seenIds.has(item.id)) continue;
        seen.add(key);
        seenIds.add(item.id);
        deduped.push(item);
      }
      deduped.sort((a, b) => a.startIso.localeCompare(b.startIso));
      bucket[chId] = deduped;
    }
  }

  // Assemble unified channel list sorted by priority
  const channels: ChannelMeta[] = [
    ...CENTRUM_CHANNELS.map((c) => ({
      id: c.id,
      name: c.name,
      country: c.country,
      network: c.network,
      categoryLabel: c.categoryLabel,
      sourceName: 'tv.centrum.cz' as const,
      sourceUrl: `https://tv.centrum.cz/stanice/${c.slug}`,
      crossVerifiedWith: c.ctXmlCode
        ? 'ceskatelevize.cz XML'
        : c.skCrossSlug
          ? 'tv-program.sk'
          : undefined,
      priority: c.priority,
    })),
    ...TV_PROGRAM_SK_EXTRA_CHANNELS.map((c) => ({
      id: c.id,
      name: c.name,
      country: c.country,
      network: c.network,
      categoryLabel: c.categoryLabel,
      sourceName: 'tv-program.sk' as const,
      sourceUrl: `https://www.tv-program.sk/${c.slug}/`,
      priority: c.priority,
    })),
  ].sort((a, b) => a.priority - b.priority);

  const channelPriorityMap = new Map(channels.map((c) => [c.id, c.priority]));

  // Build deterministic daily summaries & 7-day highlights
  const summariesByDate: Record<string, DaySummary> = {};
  const allPrimeTime: BroadcastItem[] = [];
  const allFilms: BroadcastItem[] = [];
  const allSports: BroadcastItem[] = [];
  const allDocs: BroadcastItem[] = [];
  const allKids: BroadcastItem[] = [];
  let totalBroadcasts = 0;

  for (const day of days) {
    const dayBucket = broadcastsByDate[day.dateKey];
    const allDayItems: BroadcastItem[] = [];
    for (const items of Object.values(dayBucket)) {
      allDayItems.push(...items);
    }
    totalBroadcasts += allDayItems.length;

    const byPriorityAndTime = (a: BroadcastItem, b: BroadcastItem) => {
      const pa = channelPriorityMap.get(a.channelId) ?? 99;
      const pb = channelPriorityMap.get(b.channelId) ?? 99;
      if (pa !== pb) return pa - pb;
      return a.startIso.localeCompare(b.startIso);
    };

    const topPicks = allDayItems
      .filter(
        (i) =>
          i.isPrimeTime &&
          i.durationMin >= 45 &&
          (channelPriorityMap.get(i.channelId) ?? 99) <= 22 &&
          i.genreKey !== 'spravy'
      )
      .sort(byPriorityAndTime)
      .slice(0, 8);

    const films = allDayItems
      .filter((i) => i.genreKey === 'film' && i.durationMin >= 65)
      .sort((a, b) => {
        if (a.isPrimeTime !== b.isPrimeTime) return a.isPrimeTime ? -1 : 1;
        return byPriorityAndTime(a, b);
      })
      .slice(0, 8);

    const sports = allDayItems
      .filter((i) => i.genreKey === 'sport' && i.durationMin >= 30)
      .sort(byPriorityAndTime)
      .slice(0, 6);

    const docsAndNews = allDayItems
      .filter((i) => (i.genreKey === 'dokument' || i.genreKey === 'spravy') && i.durationMin >= 30)
      .sort((a, b) => {
        if (a.genreKey !== b.genreKey) return a.genreKey === 'dokument' ? -1 : 1;
        return byPriorityAndTime(a, b);
      })
      .slice(0, 6);

    const kidsAndFamily = allDayItems
      .filter(
        (i) =>
          (i.genreKey === 'deti' || /rozprávk|pohádk|vianoc|vánoč/i.test(i.title)) &&
          i.durationMin >= 20
      )
      .sort(byPriorityAndTime)
      .slice(0, 6);

    summariesByDate[day.dateKey] = {
      dateKey: day.dateKey,
      labelFull: day.labelFull,
      labelShort: day.labelShort,
      isToday: day.isToday,
      totalPrograms: allDayItems.length,
      topPicks,
      films,
      sports,
      docsAndNews,
      kidsAndFamily,
    };

    allPrimeTime.push(...topPicks.slice(0, 3));
    allFilms.push(...films.slice(0, 3));
    allSports.push(...sports.slice(0, 2));
    allDocs.push(...docsAndNews.filter((d) => d.genreKey === 'dokument').slice(0, 2));
    allKids.push(...kidsAndFamily.slice(0, 2));
  }

  const weeklyHighlights: WeeklyHighlights = {
    primeTimePicks: allPrimeTime.slice(0, 14),
    topFilms: allFilms.slice(0, 12),
    topSports: allSports.slice(0, 10),
    topDocs: allDocs.slice(0, 10),
    topKids: allKids.slice(0, 10),
    totalBroadcasts,
  };

  const now = new Date();
  return {
    generatedAtIso: now.toISOString(),
    generatedAtCet: fullDateTimeFormatter.format(now) + ' CET',
    timezone: TIMEZONE,
    days,
    channels,
    broadcastsByDate,
    summariesByDate,
    weeklyHighlights,
    sources,
  };
}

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

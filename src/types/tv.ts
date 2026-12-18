export type CountryCode = 'SK' | 'CZ';

export type GenreCategory =
  | 'all'
  | 'film'
  | 'serial'
  | 'zabava'
  | 'sport'
  | 'dokument'
  | 'spravy'
  | 'deti';

export interface ChannelMeta {
  id: string;
  name: string;
  country: CountryCode;
  network: string;
  categoryLabel: string;
  sourceName: 'tv.centrum.cz' | 'tv-program.sk';
  sourceUrl: string;
  crossVerifiedWith?: string;
  priority: number;
}

export interface BroadcastItem {
  id: string;
  channelId: string;
  channelName: string;
  country: CountryCode;
  dateKey: string;
  startIso: string;
  stopIso: string;
  startTime: string;
  stopTime: string;
  durationMin: number;
  title: string;
  description: string;
  genreRaw: string;
  genreKey: Exclude<GenreCategory, 'all'>;
  isPrimeTime: boolean;
  isPremiere?: boolean;
  sourceUrl: string;
  detailFetchUrl?: string;
  verifiedBy: string[];
}

export interface DayMeta {
  dateKey: string;
  labelShort: string;
  labelFull: string;
  weekdayName: string;
  isToday: boolean;
}

export interface DaySummary {
  dateKey: string;
  labelFull: string;
  labelShort: string;
  isToday: boolean;
  totalPrograms: number;
  topPicks: BroadcastItem[];
  films: BroadcastItem[];
  sports: BroadcastItem[];
  docsAndNews: BroadcastItem[];
  kidsAndFamily: BroadcastItem[];
}

export interface WeeklyHighlights {
  primeTimePicks: BroadcastItem[];
  topFilms: BroadcastItem[];
  topSports: BroadcastItem[];
  topDocs: BroadcastItem[];
  topKids: BroadcastItem[];
  totalBroadcasts: number;
}

export interface SourceVerificationRecord {
  id: string;
  name: string;
  url: string;
  status: 'ok' | 'partial' | 'error';
  channelsCount: number;
  itemsCount: number;
  latencyMs: number;
  note: string;
}

export interface TvSchedulePayload {
  generatedAtIso: string;
  generatedAtCet: string;
  timezone: 'Europe/Bratislava';
  days: DayMeta[];
  channels: ChannelMeta[];
  broadcastsByDate: Record<string, Record<string, BroadcastItem[]>>;
  summariesByDate: Record<string, DaySummary>;
  weeklyHighlights: WeeklyHighlights;
  sources: SourceVerificationRecord[];
}

export interface AiEditorialSummaryResponse {
  scope: 'week' | 'day';
  dateKey?: string;
  headline: string;
  overview: string;
  sections: Array<{
    title: string;
    items: Array<{
      channel: string;
      dayAndTime: string;
      program: string;
      note: string;
    }>;
  }>;
  verifiedAtCet: string;
}

import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Clock, Film, Printer, Tv } from 'lucide-react';
import type {
  BroadcastItem,
  ChannelMeta,
  CountryCode,
  DayMeta,
  DaySummary,
} from '../types/tv';
import { FLAGSHIP_6_IDS } from '../utils/printPagination';

interface LiveNowSectionProps {
  days: DayMeta[];
  channels: ChannelMeta[];
  todayDateKey: string;
  broadcastsByDate: Record<string, Record<string, BroadcastItem[]>>;
  summariesByDate: Record<string, DaySummary>;
  totalChannels: number;
  generatedAtCet: string;
  onOpenBroadcast: (item: BroadcastItem) => void;
  onGoToProgram: (dateKey?: string) => void;
  onGoToSummary: () => void;
  onOpenPrintPreview: () => void;
}

const FEATURED_CHANNEL_IDS = [
  'sk-jednotka',
  'sk-dvojka',
  'sk-markiza',
  'sk-joj',
  'sk-dajto',
  'sk-joj-sport',
  'cz-ct1',
  'cz-ct2',
  'cz-nova',
  'cz-prima',
  'cz-ct-sport',
  'cz-nova-cinema',
];

export function LiveNowSection({
  days,
  channels,
  todayDateKey,
  broadcastsByDate,
  summariesByDate,
  totalChannels,
  generatedAtCet,
  onOpenBroadcast,
  onGoToProgram,
  onGoToSummary,
  onOpenPrintPreview,
}: LiveNowSectionProps) {
  const [regionFilter, setRegionFilter] = useState<'ALL' | CountryCode>('ALL');
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const liveEntries = useMemo(() => {
    const todayBucket = broadcastsByDate[todayDateKey] ?? {};
    const featuredSet = new Set(FEATURED_CHANNEL_IDS);
    const orderedChannels = [
      ...channels.filter((c) => featuredSet.has(c.id)),
      ...channels.filter((c) => !featuredSet.has(c.id)),
    ].filter((c) => regionFilter === 'ALL' || c.country === regionFilter);

    const rows: Array<{
      channel: ChannelMeta;
      current: BroadcastItem | null;
      next: BroadcastItem | null;
      progressPct: number;
      remainingMin: number;
    }> = [];

    for (const channel of orderedChannels) {
      const list = todayBucket[channel.id] ?? [];
      if (list.length === 0) continue;

      let current: BroadcastItem | null = null;
      let next: BroadcastItem | null = null;

      for (let i = 0; i < list.length; i++) {
        const item = list[i];
        const startMs = new Date(item.startIso).getTime();
        const stopMs = new Date(item.stopIso).getTime();
        if (nowMs >= startMs && nowMs < stopMs) {
          current = item;
          next = list[i + 1] ?? null;
          break;
        }
        if (startMs > nowMs) {
          next = item;
          break;
        }
      }

      if (!current && !next) continue;

      let progressPct = 0;
      let remainingMin = 0;
      if (current) {
        const startMs = new Date(current.startIso).getTime();
        const stopMs = new Date(current.stopIso).getTime();
        const total = Math.max(1, stopMs - startMs);
        progressPct = Math.min(100, Math.max(4, Math.round(((nowMs - startMs) / total) * 100)));
        remainingMin = Math.max(1, Math.round((stopMs - nowMs) / 60_000));
      }

      rows.push({ channel, current, next, progressPct, remainingMin });
      if (rows.length >= 12) break;
    }

    return rows;
  }, [channels, todayDateKey, broadcastsByDate, regionFilter, nowMs]);

  const tonightEntries = useMemo(() => {
    const channelMap = new Map(channels.map((c) => [c.id, c]));
    const flagship = FLAGSHIP_6_IDS.map((id) => channelMap.get(id)).filter(
      (c): c is ChannelMeta => Boolean(c)
    );
    const todayBucket = broadcastsByDate[todayDateKey] ?? {};

    return flagship.map((channel) => {
      const list = todayBucket[channel.id] ?? [];
      const candidates = list.filter((item) => {
        const [hStr, mStr] = item.startTime.split(':');
        const mins = Number(hStr) * 60 + Number(mStr);
        return (
          mins >= 19 * 60 + 45 &&
          mins <= 21 * 60 + 45 &&
          item.durationMin >= 35 &&
          item.genreKey !== 'spravy'
        );
      });
      const show =
        candidates[0] ?? list.find((item) => item.isPrimeTime && item.durationMin >= 25) ?? null;
      return { channel, show };
    });
  }, [channels, broadcastsByDate, todayDateKey]);

  const todayMeta = days.find((d) => d.dateKey === todayDateKey) ?? days[0];
  const todaySummary = summariesByDate[todayDateKey] ?? summariesByDate[days[0]?.dateKey];
  const topTonightFilms = (todaySummary?.films ?? []).slice(0, 4);

  return (
    <section id="teraz" className="bg-[#F6F8FB] py-5 sm:py-8">
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Compact Landing Header + Quick Day Switcher */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-[#0F172A]">
              Práve teraz v televízii
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#64748B]">
              <span className="font-medium text-[#0F172A]">{todayMeta?.labelFull}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{totalChannels} staníc</span>
              <span aria-hidden="true">·</span>
              <span>Aktualizované {generatedAtCet}</span>
            </div>
          </div>

          <div className="inline-flex items-center gap-1 rounded-lg bg-[#E2E8F0]/75 p-1 self-start">
            {(['ALL', 'SK', 'CZ'] as const).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setRegionFilter(code)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                  regionFilter === code
                    ? 'bg-white text-[#0F172A] shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {code === 'ALL' ? 'SK + CZ' : code === 'SK' ? 'Slovenské' : 'České'}
              </button>
            ))}
          </div>
        </div>

        {/* Live Now: swipeable horizontal strip on mobile, crisp 4-col grid on desktop */}
        <div className="-mx-4 px-4 sm:mx-0 sm:px-0">
          <div className="flex gap-3 overflow-x-auto pb-2 snap-x snap-mandatory schedule-scroll sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:gap-3.5 sm:overflow-visible sm:pb-0">
            {liveEntries.map(({ channel, current, next, progressPct, remainingMin }) => (
              <div
                key={channel.id}
                className="w-[78vw] max-w-[280px] shrink-0 snap-start sm:w-auto sm:max-w-none flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors duration-150 hover:border-[#CBD5E1]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#0F172A] truncate">{channel.name}</span>
                    <span className="text-[#64748B] shrink-0">{channel.country}</span>
                  </div>

                  {current ? (
                    <button
                      type="button"
                      onClick={() => onOpenBroadcast(current)}
                      className="mt-2.5 block w-full text-left group cursor-pointer"
                    >
                      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                        <span className="font-semibold text-[#1D4ED8]">
                          {current.startTime} – {current.stopTime}
                        </span>
                        <span className="text-[#64748B]">zostáva {remainingMin} min</span>
                      </div>
                      <p className="mt-1 text-[13.5px] font-semibold leading-snug text-[#0F172A] group-hover:text-[#1D4ED8] transition-colors duration-150 line-clamp-2 min-h-[2.45rem]">
                        {current.title}
                      </p>
                      <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                        <div
                          className="h-full rounded-full bg-[#1D4ED8] transition-transform duration-300"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    </button>
                  ) : (
                    <div className="mt-2.5 text-xs text-[#64748B]">
                      Čaká na najbližší program
                    </div>
                  )}
                </div>

                {next && (
                  <button
                    type="button"
                    onClick={() => onOpenBroadcast(next)}
                    className="mt-3 flex items-center gap-1.5 border-t border-[#F1F5F9] pt-2 text-left text-xs text-[#475569] hover:text-[#0F172A] transition-colors cursor-pointer min-w-0"
                  >
                    <Clock className="h-3.5 w-3.5 text-[#94A3B8] shrink-0" />
                    <span className="font-mono font-medium tabular-nums shrink-0 text-[#0F172A]">
                      {next.startTime}
                    </span>
                    <span className="truncate">{next.title}</span>
                  </button>
                )}
              </div>
            ))}
          </div>
          <p className="mt-1 text-[11px] text-[#64748B] sm:hidden">
            Posunutím do strán prejdete všetkých {liveEntries.length} staníc.
          </p>
        </div>

        {/* Compact Tonight Snapshot (Prime Time ~20:00) */}
        <div className="surface-card rounded-xl p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9] pb-3">
            <div className="flex items-center gap-2">
              <Tv className="h-4 w-4 text-[#1D4ED8]" />
              <h2 className="font-serif text-lg sm:text-xl font-semibold text-[#0F172A]">
                Dnes večer
              </h2>
            </div>
            <div className="flex items-center gap-3 text-xs font-semibold">
              <button
                type="button"
                onClick={onGoToSummary}
                className="text-[#475569] hover:text-[#0F172A] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
              >
                Tipy na týždeň
              </button>
              <button
                type="button"
                onClick={() => onGoToProgram(todayDateKey)}
                className="inline-flex items-center gap-1 text-[#1D4ED8] hover:text-[#1E40AF] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
              >
                <span>Všetky stanice</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="mt-3 flex gap-2.5 overflow-x-auto pb-1 snap-x snap-mandatory schedule-scroll sm:grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 sm:overflow-visible sm:pb-0">
            {tonightEntries.map(({ channel, show }) => (
              <div
                key={channel.id}
                className="w-[64vw] max-w-[210px] shrink-0 snap-start sm:w-auto sm:max-w-none rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 transition-colors hover:border-[#CBD5E1] hover:bg-white"
              >
                <div className="flex items-center justify-between gap-1 text-[11px]">
                  <span className="font-semibold text-[#0F172A] truncate">{channel.name}</span>
                  <span className="text-[#64748B] shrink-0">{channel.country}</span>
                </div>
                {show ? (
                  <button
                    type="button"
                    onClick={() => onOpenBroadcast(show)}
                    className="mt-1.5 block w-full text-left group cursor-pointer"
                  >
                    <span className="font-mono text-[11px] tabular-nums font-semibold text-[#1D4ED8]">
                      {show.startTime}
                    </span>
                    <span className="mt-0.5 block text-xs font-medium text-[#0F172A] group-hover:text-[#1D4ED8] group-hover:underline line-clamp-2 leading-snug">
                      {show.title}
                    </span>
                  </button>
                ) : (
                  <span className="mt-2 block text-xs text-[#94A3B8]">—</span>
                )}
              </div>
            ))}
          </div>

          {topTonightFilms.length > 0 && (
            <div className="mt-4 border-t border-[#F1F5F9] pt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#475569] shrink-0">
                <Film className="h-3.5 w-3.5 text-[#1D4ED8]" />
                <span>Filmy dnes:</span>
              </div>
              <div className="flex flex-1 gap-2 overflow-x-auto pb-0.5 schedule-scroll">
                {topTonightFilms.map((film) => (
                  <button
                    key={film.id}
                    type="button"
                    onClick={() => onOpenBroadcast(film)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs text-[#0F172A] hover:border-[#CBD5E1] hover:bg-white cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                  >
                    <span className="font-mono tabular-nums font-semibold text-[#1D4ED8]">
                      {film.startTime}
                    </span>
                    <span className="font-medium">{film.title}</span>
                    <span className="text-[#64748B]">({film.channelName})</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 3 obvious starting actions for newcomers */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => onGoToProgram(todayDateKey)}
            className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white px-4 py-3 text-left hover:border-[#1D4ED8] hover:bg-[#EFF6FF]/40 transition-colors cursor-pointer"
          >
            <div>
              <span className="block text-sm font-semibold text-[#0F172A]">
                Program na 7 dní
              </span>
              <span className="block text-xs text-[#64748B]">
                Všetky dni, stanice a vyhľadávanie
              </span>
            </div>
            <ArrowRight className="h-4 w-4 text-[#1D4ED8] shrink-0" />
          </button>

          <button
            type="button"
            onClick={onGoToSummary}
            className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white px-4 py-3 text-left hover:border-[#1D4ED8] hover:bg-[#EFF6FF]/40 transition-colors cursor-pointer"
          >
            <div>
              <span className="block text-sm font-semibold text-[#0F172A]">
                Tipy na týždeň
              </span>
              <span className="block text-xs text-[#64748B]">
                Večerné filmy, šport a pre rodinu
              </span>
            </div>
            <Film className="h-4 w-4 text-[#1D4ED8] shrink-0" />
          </button>

          <button
            type="button"
            onClick={onOpenPrintPreview}
            className="flex items-center justify-between gap-3 rounded-xl border border-[#1D4ED8]/30 bg-[#EFF6FF]/65 px-4 py-3 text-left hover:border-[#1D4ED8] hover:bg-[#EFF6FF] transition-colors cursor-pointer"
          >
            <div>
              <span className="block text-sm font-semibold text-[#1E3A8A]">
                Vytlačiť na papier
              </span>
              <span className="block text-xs text-[#1D4ED8]">
                Hotový večer na 1 stranu alebo týždeň
              </span>
            </div>
            <Printer className="h-4 w-4 text-[#1D4ED8] shrink-0" />
          </button>
        </div>
      </div>
    </section>
  );
}

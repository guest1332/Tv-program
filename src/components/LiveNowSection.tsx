import { useEffect, useMemo, useState } from 'react';
import { Clock } from 'lucide-react';
import type { BroadcastItem, ChannelMeta, CountryCode } from '../types/tv';

interface LiveNowSectionProps {
  channels: ChannelMeta[];
  todayDateKey: string;
  broadcastsByDate: Record<string, Record<string, BroadcastItem[]>>;
  onOpenBroadcast: (item: BroadcastItem) => void;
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
  channels,
  todayDateKey,
  broadcastsByDate,
  onOpenBroadcast,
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

  return (
    <section id="teraz" className="border-b border-[#E2E8F0] bg-white py-10 sm:py-12">
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-serif text-2xl sm:text-[26px] font-semibold tracking-tight text-[#0F172A]">
              Práve teraz v televízii
            </h2>
            <p className="mt-1 text-sm text-[#64748B]">
              Aktuálne vysielanie, zostávajúci čas a nasledujúca relácia na hlavných staniciach.
            </p>
          </div>

          <div className="inline-flex items-center gap-1 rounded-lg bg-[#F1F5F9] p-1 self-start">
            {(['ALL', 'SK', 'CZ'] as const).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setRegionFilter(code)}
                className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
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

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {liveEntries.map(({ channel, current, next, progressPct, remainingMin }) => (
            <div
              key={channel.id}
              className="group/card flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 transition-colors duration-150 hover:border-[#CBD5E1] hover:bg-white"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#0F172A] truncate">{channel.name}</span>
                  <span className="text-[#64748B] shrink-0">
                    {channel.country} · {channel.network}
                  </span>
                </div>

                {current ? (
                  <button
                    type="button"
                    onClick={() => onOpenBroadcast(current)}
                    className="mt-3 block w-full text-left group cursor-pointer"
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                      <span className="font-semibold text-[#1D4ED8]">
                        {current.startTime} – {current.stopTime}
                      </span>
                      <span className="text-[#64748B]">zostáva {remainingMin} min</span>
                    </div>
                    <p className="mt-1.5 text-[14px] font-semibold leading-snug text-[#0F172A] group-hover:text-[#1D4ED8] transition-colors duration-150 line-clamp-2">
                      {current.title}
                    </p>
                    <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                      <div
                        className="h-full rounded-full bg-[#1D4ED8] transition-transform duration-300"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </button>
                ) : (
                  <div className="mt-3 text-xs text-[#64748B]">
                    Čaká na najbližší program
                  </div>
                )}
              </div>

              {next && (
                <button
                  type="button"
                  onClick={() => onOpenBroadcast(next)}
                  className="mt-3.5 flex items-center justify-between gap-2 border-t border-[#E2E8F0] pt-2.5 text-left text-xs text-[#475569] hover:text-[#0F172A] transition-colors duration-150 cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <Clock className="h-3.5 w-3.5 text-[#94A3B8] shrink-0" />
                    <span className="font-mono font-medium tabular-nums shrink-0 text-[#0F172A]">
                      {next.startTime}
                    </span>
                    <span className="truncate">{next.title}</span>
                  </span>
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

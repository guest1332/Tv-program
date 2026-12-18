import { useMemo, useState } from 'react';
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
  const nowMs = Date.now();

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
      if (current) {
        const startMs = new Date(current.startIso).getTime();
        const stopMs = new Date(current.stopIso).getTime();
        const total = Math.max(1, stopMs - startMs);
        progressPct = Math.min(100, Math.max(4, Math.round(((nowMs - startMs) / total) * 100)));
      }

      rows.push({ channel, current, next, progressPct });
      if (rows.length >= 12) break;
    }

    return rows;
  }, [channels, todayDateKey, broadcastsByDate, regionFilter, nowMs]);

  return (
    <section id="teraz" className="border-b border-[#E5E3DC] bg-white py-9">
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[#141413]">
              Práve teraz v televízii
            </h2>
            <p className="mt-0.5 text-xs text-[#68655E]">
              Aktuálne vysielanie a bezprostredne nasledujúce relácie na kľúčových staniciach.
            </p>
          </div>

          <div className="inline-flex items-center gap-1 rounded-lg border border-[#E5E3DC] bg-[#FAF9F6] p-1 self-start">
            {(['ALL', 'SK', 'CZ'] as const).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setRegionFilter(code)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  regionFilter === code
                    ? 'bg-[#141413] text-white'
                    : 'text-[#57554F] hover:text-[#141413]'
                }`}
              >
                {code === 'ALL' ? 'SK + CZ' : code === 'SK' ? 'Slovenské' : 'České'}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {liveEntries.map(({ channel, current, next, progressPct }) => (
            <div
              key={channel.id}
              className="flex flex-col justify-between rounded-lg border border-[#E5E3DC] bg-[#FAF9F6]/60 p-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#141413] truncate">{channel.name}</span>
                  <span className="text-[#68655E] shrink-0">
                    {channel.country} · {channel.network}
                  </span>
                </div>

                {current ? (
                  <button
                    type="button"
                    onClick={() => onOpenBroadcast(current)}
                    className="mt-2.5 block w-full text-left group cursor-pointer"
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#991B1B] font-semibold">
                      <span>Práve beží</span>
                      <span>
                        {current.startTime} – {current.stopTime}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-[#141413] group-hover:text-[#991B1B] transition-colors line-clamp-2">
                      {current.title}
                    </p>
                    <div className="mt-2.5 h-1 w-full overflow-hidden rounded-sm bg-[#E5E3DC]">
                      <div
                        className="h-full bg-[#991B1B]"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </button>
                ) : (
                  <div className="mt-2.5 text-xs text-[#68655E]">
                    Čaká na najbližší program
                  </div>
                )}
              </div>

              {next && (
                <button
                  type="button"
                  onClick={() => onOpenBroadcast(next)}
                  className="mt-3 flex items-center justify-between gap-2 border-t border-[#ECEAE3] pt-2.5 text-left text-xs text-[#57554F] hover:text-[#141413] cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <Clock className="h-3 w-3 text-[#68655E] shrink-0" />
                    <span className="font-mono tabular-nums shrink-0">{next.startTime}</span>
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

import { useMemo, useState } from 'react';
import { Columns3, List, Printer, Search, ShieldCheck, SlidersHorizontal, Star, X } from 'lucide-react';
import type {
  BroadcastItem,
  ChannelMeta,
  DayMeta,
  GenreCategory,
} from '../types/tv';
import {
  filterByHourRange,
  MAIN_CHANNEL_IDS,
  selectCuratedChannelItems,
  type PrintFilterConfig,
} from '../utils/printPagination';

interface ScheduleExplorerProps {
  days: DayMeta[];
  selectedDateKey: string;
  onSelectDay: (dateKey: string) => void;
  channels: ChannelMeta[];
  broadcastsByDate: Record<string, Record<string, BroadcastItem[]>>;
  favoriteChannelIds: string[];
  onToggleFavoriteChannel: (channelId: string) => void;
  savedBroadcastIds: string[];
  onOpenBroadcast: (item: BroadcastItem) => void;
  onOpenPrintPreview: (initialConfig?: Partial<PrintFilterConfig>) => void;
}

type RegionTab = 'main' | 'all' | 'SK' | 'CZ' | 'favorites' | 'saved' | 'custom';
type TimeWindow = 'highlights' | 'all' | 'morning' | 'afternoon' | 'evening' | 'night' | 'custom';
type LayoutMode = 'columns' | 'timeline';

const GENRE_OPTIONS: Array<{ value: GenreCategory; label: string }> = [
  { value: 'all', label: 'Všetky žánre' },
  { value: 'film', label: 'Filmy' },
  { value: 'serial', label: 'Seriály' },
  { value: 'zabava', label: 'Zábava' },
  { value: 'sport', label: 'Šport' },
  { value: 'dokument', label: 'Dokumenty' },
  { value: 'spravy', label: 'Správy' },
  { value: 'deti', label: 'Pre deti' },
];

const TIME_WINDOWS: Array<{ value: TimeWindow; label: string }> = [
  { value: 'highlights', label: 'Najdôležitejšie' },
  { value: 'all', label: 'Celý deň' },
  { value: 'morning', label: 'Ráno (05–12)' },
  { value: 'afternoon', label: 'Popoludnie (12–18)' },
  { value: 'evening', label: 'Večer (18–23)' },
  { value: 'night', label: 'Noc (23–05)' },
];

function matchesTimeWindow(startTime: string, window: TimeWindow): boolean {
  if (window === 'all' || window === 'highlights' || window === 'custom') return true;
  const hour = Number(startTime.slice(0, 2));
  if (window === 'morning') return hour >= 5 && hour < 12;
  if (window === 'afternoon') return hour >= 12 && hour < 18;
  if (window === 'evening') return hour >= 18 && hour < 23;
  return hour >= 23 || hour < 5;
}

const HOUR_FROM_OPTIONS = Array.from({ length: 24 }, (_, h) => h);
const HOUR_TO_OPTIONS = Array.from({ length: 24 }, (_, i) => i + 1);

export function ScheduleExplorer({
  days,
  selectedDateKey,
  onSelectDay,
  channels,
  broadcastsByDate,
  favoriteChannelIds,
  onToggleFavoriteChannel,
  savedBroadcastIds,
  onOpenBroadcast,
  onOpenPrintPreview,
}: ScheduleExplorerProps) {
  const [regionTab, setRegionTab] = useState<RegionTab>('main');
  const [genreFilter, setGenreFilter] = useState<GenreCategory>('all');
  const [timeWindow, setTimeWindow] = useState<TimeWindow>('highlights');
  const [hourFrom, setHourFrom] = useState<number>(7);
  const [hourTo, setHourTo] = useState<number>(24);
  const [customChannelIds, setCustomChannelIds] = useState<string[]>(() =>
    channels.filter((c) => (MAIN_CHANNEL_IDS as readonly string[]).includes(c.id)).map((c) => c.id)
  );
  const [printDateKeys, setPrintDateKeys] = useState<string[]>(() =>
    days.map((d) => d.dateKey)
  );
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchAllDays, setSearchAllDays] = useState(false);
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('columns');

  const nowMs = Date.now();
  const favSet = useMemo(() => new Set(favoriteChannelIds), [favoriteChannelIds]);
  const savedSet = useMemo(() => new Set(savedBroadcastIds), [savedBroadcastIds]);
  const mainSet = useMemo(() => new Set<string>(MAIN_CHANNEL_IDS), []);
  const customChannelSet = useMemo(() => new Set(customChannelIds), [customChannelIds]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredChannels = useMemo(() => {
    return channels.filter((ch) => {
      if (regionTab === 'custom') return customChannelSet.has(ch.id);
      if (regionTab === 'main') return mainSet.has(ch.id);
      if (regionTab === 'SK') return ch.country === 'SK';
      if (regionTab === 'CZ') return ch.country === 'CZ';
      if (regionTab === 'favorites') return favSet.has(ch.id);
      return true;
    });
  }, [channels, regionTab, favSet, mainSet, customChannelSet]);

  const filterItem = (item: BroadcastItem) => {
    if (regionTab === 'saved' && !savedSet.has(item.id)) return false;
    if (genreFilter !== 'all' && item.genreKey !== genreFilter) return false;
    if (timeWindow === 'custom') {
      if (filterByHourRange([item], hourFrom, hourTo).length === 0) return false;
    } else if (!matchesTimeWindow(item.startTime, timeWindow)) {
      return false;
    }
    if (normalizedQuery) {
      const hay = `${item.title} ${item.description} ${item.channelName} ${item.genreRaw}`.toLowerCase();
      if (!hay.includes(normalizedQuery)) return false;
    }
    return true;
  };

  const crossDaySearchResults = useMemo(() => {
    if (!searchAllDays || !normalizedQuery) return [];
    const results: BroadcastItem[] = [];
    const allowedIds = new Set(filteredChannels.map((c) => c.id));
    for (const day of days) {
      const bucket = broadcastsByDate[day.dateKey] ?? {};
      for (const chId of Object.keys(bucket)) {
        if (!allowedIds.has(chId)) continue;
        for (const item of bucket[chId]) {
          if (filterItem(item)) results.push(item);
        }
      }
    }
    return results.sort((a, b) => a.startIso.localeCompare(b.startIso));
  }, [searchAllDays, normalizedQuery, filteredChannels, days, broadcastsByDate, genreFilter, timeWindow, hourFrom, hourTo, regionTab, savedSet]);

  const dayChannelColumns = useMemo(() => {
    const bucket = broadcastsByDate[selectedDateKey] ?? {};
    const useCuratedHighlights =
      timeWindow === 'highlights' && genreFilter === 'all' && !normalizedQuery && regionTab !== 'saved';

    return filteredChannels
      .map((channel) => {
        const rawItems = bucket[channel.id] ?? [];
        const items = useCuratedHighlights
          ? selectCuratedChannelItems(rawItems, 10)
          : rawItems.filter(filterItem);
        return { channel, items };
      })
      .filter((col) => col.items.length > 0);
  }, [filteredChannels, broadcastsByDate, selectedDateKey, genreFilter, timeWindow, hourFrom, hourTo, normalizedQuery, regionTab, savedSet]);

  const timelineItems = useMemo(() => {
    const all: BroadcastItem[] = [];
    for (const col of dayChannelColumns) {
      all.push(...col.items);
    }
    return all.sort((a, b) => a.startIso.localeCompare(b.startIso));
  }, [dayChannelColumns]);

  const skCount = channels.filter((c) => c.country === 'SK').length;
  const czCount = channels.filter((c) => c.country === 'CZ').length;
  const mainCount = channels.filter((c) => mainSet.has(c.id)).length;
  const skChannels = channels.filter((c) => c.country === 'SK');
  const czChannels = channels.filter((c) => c.country === 'CZ');

  const toggleCustomChannel = (channelId: string) => {
    setRegionTab('custom');
    setCustomChannelIds((prev) =>
      prev.includes(channelId) ? prev.filter((id) => id !== channelId) : [...prev, channelId]
    );
  };

  const togglePrintDay = (dateKey: string) => {
    setPrintDateKeys((prev) =>
      prev.includes(dateKey) ? prev.filter((k) => k !== dateKey) : [...prev, dateKey]
    );
  };

  const openPrintWithCurrentFilters = () => {
    let resolvedHourFrom = 7;
    let resolvedHourTo = 24;
    if (timeWindow === 'custom') {
      resolvedHourFrom = hourFrom;
      resolvedHourTo = hourTo;
    } else if (timeWindow === 'morning') {
      resolvedHourFrom = 5;
      resolvedHourTo = 12;
    } else if (timeWindow === 'afternoon') {
      resolvedHourFrom = 12;
      resolvedHourTo = 18;
    } else if (timeWindow === 'evening') {
      resolvedHourFrom = 18;
      resolvedHourTo = 23;
    } else if (timeWindow === 'night') {
      resolvedHourFrom = 23;
      resolvedHourTo = 5;
    } else if (timeWindow === 'all') {
      resolvedHourFrom = 0;
      resolvedHourTo = 24;
    }

    const targetChannelIds =
      regionTab === 'saved'
        ? Array.from(
            new Set(
              days.flatMap((d) =>
                Object.values(broadcastsByDate[d.dateKey] ?? {})
                  .flat()
                  .filter((item) => savedSet.has(item.id))
                  .map((item) => item.channelId)
              )
            )
          )
        : filteredChannels.map((c) => c.id);

    onOpenPrintPreview({
      channelIds: targetChannelIds,
      dateKeys: printDateKeys.length > 0 ? printDateKeys : days.map((d) => d.dateKey),
      hourFrom: resolvedHourFrom,
      hourTo: resolvedHourTo,
      curateMode: timeWindow === 'highlights' ? 'curated' : 'all',
    });
  };

  const resetFilters = () => {
    setRegionTab('main');
    setGenreFilter('all');
    setTimeWindow('highlights');
    setHourFrom(7);
    setHourTo(24);
    setSearchQuery('');
    setSearchAllDays(false);
  };

  const activeExtraFiltersCount =
    (genreFilter !== 'all' ? 1 : 0) +
    (timeWindow !== 'highlights' ? 1 : 0) +
    (regionTab === 'favorites' || regionTab === 'saved' || regionTab === 'custom' ? 1 : 0) +
    (layoutMode !== 'columns' ? 1 : 0);

  return (
    <section id="program" className="bg-[#F6F8FB] py-5 sm:py-8">
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-[#0F172A]">
              Program na 7 dní
            </h1>
            <p className="mt-0.5 text-xs sm:text-sm text-[#64748B]">
              Vyberte si deň, stanicu alebo vyhľadajte konkrétnu reláciu.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowAdvancedFilters((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 self-start print:hidden ${
              showAdvancedFilters || activeExtraFiltersCount > 0
                ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                : 'border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-[#F8FAFC]'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>
              Viac filtrov{activeExtraFiltersCount > 0 ? ` (${activeExtraFiltersCount})` : ''}
            </span>
          </button>
        </div>

        {/* 7-day selector bar */}
        <div className="mt-6 flex items-center gap-2 overflow-x-auto pb-1.5 schedule-scroll print:hidden">
          {days.map((day) => {
            const active = day.dateKey === selectedDateKey && !(searchAllDays && normalizedQuery);
            return (
              <button
                key={day.dateKey}
                type="button"
                onClick={() => {
                  setSearchAllDays(false);
                  onSelectDay(day.dateKey);
                }}
                className={`rounded-lg border px-4 py-2.5 text-xs font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white shadow-[0_1px_2px_rgba(29,78,216,0.25)]'
                    : 'border-[#E2E8F0] bg-white text-[#334155] hover:border-[#CBD5E1] hover:text-[#0F172A]'
                }`}
              >
                {day.labelShort}
              </button>
            );
          })}
        </div>

        {/* Simplified filter toolbar */}
        <div className="mt-4 surface-card rounded-xl p-4 sm:p-5 space-y-4 print:hidden">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'main', label: `Hlavné (${mainCount})` },
                  { id: 'SK', label: `Slovenské (${skCount})` },
                  { id: 'CZ', label: `České (${czCount})` },
                  { id: 'all', label: `Všetky (${channels.length})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRegionTab(tab.id)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                    regionTab === tab.id
                      ? 'border-[#0F172A] bg-[#0F172A] text-white'
                      : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#CBD5E1] hover:text-[#0F172A]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative flex-1 sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Hľadať film, šport, reláciu…"
                  aria-label="Hľadať v TV programe"
                  className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] py-2 pl-9 pr-8 text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1D4ED8] focus:bg-white focus:outline-none transition-colors"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Vymazať vyhľadávanie"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {searchQuery.trim().length > 0 && (
                <label className="inline-flex items-center gap-2 text-xs text-[#475569] cursor-pointer select-none whitespace-nowrap">
                  <input
                    type="checkbox"
                    checked={searchAllDays}
                    onChange={(e) => setSearchAllDays(e.target.checked)}
                    className="h-3.5 w-3.5 rounded accent-[#1D4ED8]"
                  />
                  <span>Vo všetkých dňoch</span>
                </label>
              )}
            </div>
          </div>

          {showAdvancedFilters && (
            <div className="border-t border-[#E2E8F0] pt-4 space-y-4">
              {/* Secondary views: Favorites, Saved, Custom, Layout & Print this selection */}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'favorites', label: `Obľúbené (${favoriteChannelIds.length})` },
                      { id: 'saved', label: `Uložené (${savedBroadcastIds.length})` },
                      { id: 'custom', label: `Vlastný výber (${customChannelIds.length})` },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setRegionTab(tab.id)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        regionTab === tab.id
                          ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                          : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:text-[#0F172A]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center gap-1 rounded-lg bg-[#F1F5F9] p-1">
                    <button
                      type="button"
                      onClick={() => setLayoutMode('columns')}
                      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                        layoutMode === 'columns'
                          ? 'bg-white text-[#0F172A] shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                          : 'text-[#475569] hover:text-[#0F172A]'
                      }`}
                    >
                      <Columns3 className="h-3.5 w-3.5" />
                      <span>Stĺpce</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setLayoutMode('timeline')}
                      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                        layoutMode === 'timeline'
                          ? 'bg-white text-[#0F172A] shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                          : 'text-[#475569] hover:text-[#0F172A]'
                      }`}
                    >
                      <List className="h-3.5 w-3.5" />
                      <span>Zoznam podľa času</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={openPrintWithCurrentFilters}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#1D4ED8] bg-[#EFF6FF] px-3 py-1.5 text-xs font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE] cursor-pointer whitespace-nowrap"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    <span>Vytlačiť tento výber</span>
                  </button>
                </div>
              </div>

              {/* Genre & Time windows */}
              <div className="flex flex-col gap-3 border-t border-[#F1F5F9] pt-3.5 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-wrap items-center gap-1.5">
                  {GENRE_OPTIONS.map((g) => (
                    <button
                      key={g.value}
                      type="button"
                      onClick={() => setGenreFilter(g.value)}
                      className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                        genreFilter === g.value
                          ? 'bg-[#EFF6FF] text-[#1D4ED8] font-semibold'
                          : 'text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {TIME_WINDOWS.map((tw) => (
                    <button
                      key={tw.value}
                      type="button"
                      onClick={() => setTimeWindow(tw.value)}
                      className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                        timeWindow === tw.value
                          ? 'border-[#0F172A] bg-[#0F172A] text-white'
                          : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-[#CBD5E1] hover:text-[#0F172A]'
                      }`}
                    >
                      {tw.label}
                    </button>
                  ))}
                  {timeWindow === 'custom' && (
                    <span className="font-mono text-xs font-semibold text-[#1D4ED8] px-1.5">
                      {String(hourFrom).padStart(2, '0')}:00–{String(hourTo).padStart(2, '0')}:00
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 border-t border-[#F1F5F9] pt-3.5 lg:grid-cols-12">
                {/* Custom hours Od - Do */}
                <div className="lg:col-span-5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#0F172A]">
                      Presný čas (hodiny od – do)
                    </span>
                    <div className="flex items-center gap-2 text-[11px]">
                      <button
                        type="button"
                        onClick={() => {
                          setHourFrom(7);
                          setHourTo(24);
                          setTimeWindow('custom');
                        }}
                        className="text-[#64748B] hover:text-[#0F172A] hover:underline cursor-pointer"
                      >
                        07–24
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setHourFrom(16);
                          setHourTo(23);
                          setTimeWindow('custom');
                        }}
                        className="text-[#64748B] hover:text-[#0F172A] hover:underline cursor-pointer"
                      >
                        16–23
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setHourFrom(19);
                          setHourTo(23);
                          setTimeWindow('custom');
                        }}
                        className="text-[#1D4ED8] font-semibold hover:underline cursor-pointer"
                      >
                        19–23 (Večer)
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="flex items-center gap-1.5 text-xs text-[#475569]">
                      <span>Od:</span>
                      <select
                        value={hourFrom}
                        onChange={(e) => {
                          setHourFrom(Number(e.target.value));
                          setTimeWindow('custom');
                        }}
                        className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1.5 font-mono text-xs text-[#0F172A]"
                      >
                        {HOUR_FROM_OPTIONS.map((h) => (
                          <option key={h} value={h}>
                            {String(h).padStart(2, '0')}:00
                          </option>
                        ))}
                      </select>
                    </label>
                    <span className="text-[#94A3B8]">—</span>
                    <label className="flex items-center gap-1.5 text-xs text-[#475569]">
                      <span>Do:</span>
                      <select
                        value={hourTo}
                        onChange={(e) => {
                          setHourTo(Number(e.target.value));
                          setTimeWindow('custom');
                        }}
                        className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1.5 font-mono text-xs text-[#0F172A]"
                      >
                        {HOUR_TO_OPTIONS.map((h) => (
                          <option key={h} value={h}>
                            {String(h).padStart(2, '0')}:00
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </div>

                {/* Days multi-select for print */}
                <div className="lg:col-span-7 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#0F172A]">
                      Dni zahrnuté do tlače ({printDateKeys.length}/{days.length})
                    </span>
                    <div className="flex items-center gap-2.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setPrintDateKeys(days.map((d) => d.dateKey))}
                        className="text-[#1D4ED8] font-semibold hover:underline cursor-pointer"
                      >
                        Všetkých 7
                      </button>
                      <button
                        type="button"
                        onClick={() => setPrintDateKeys([selectedDateKey])}
                        className="text-[#64748B] hover:text-[#0F172A] hover:underline cursor-pointer"
                      >
                        Len aktuálny deň
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {days.map((day) => {
                      const active = printDateKeys.includes(day.dateKey);
                      return (
                        <button
                          key={day.dateKey}
                          type="button"
                          onClick={() => togglePrintDay(day.dateKey)}
                          className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white'
                              : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:text-[#0F172A]'
                          }`}
                        >
                          {day.labelShort}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Custom station picker */}
              <div className="border-t border-[#F1F5F9] pt-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#0F172A]">
                    Vlastný výber staníc ({customChannelIds.length}/{channels.length})
                  </span>
                  <div className="flex flex-wrap items-center gap-2.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => {
                        setRegionTab('custom');
                        setCustomChannelIds(channels.filter((c) => mainSet.has(c.id)).map((c) => c.id));
                      }}
                      className="text-[#1D4ED8] font-semibold hover:underline cursor-pointer"
                    >
                      Hlavné (12)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRegionTab('custom');
                        setCustomChannelIds(channels.map((c) => c.id));
                      }}
                      className="text-[#64748B] hover:text-[#0F172A] hover:underline cursor-pointer"
                    >
                      Všetky
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRegionTab('custom');
                        setCustomChannelIds([]);
                      }}
                      className="text-[#64748B] hover:text-[#0F172A] hover:underline cursor-pointer"
                    >
                      Zrušiť všetky
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div>
                    <span className="block text-[11px] font-semibold text-[#64748B] mb-1.5">
                      Slovenské stanice
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {skChannels.map((ch) => {
                        const active = customChannelSet.has(ch.id);
                        return (
                          <button
                            key={ch.id}
                            type="button"
                            onClick={() => toggleCustomChannel(ch.id)}
                            className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                              active && regionTab === 'custom'
                                ? 'border-[#0F172A] bg-[#0F172A] text-white'
                                : active
                                  ? 'border-[#CBD5E1] bg-[#F1F5F9] text-[#0F172A]'
                                  : 'border-[#E2E8F0] bg-white text-[#64748B] hover:text-[#0F172A]'
                            }`}
                          >
                            {ch.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <span className="block text-[11px] font-semibold text-[#64748B] mb-1.5">
                      České stanice
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {czChannels.map((ch) => {
                        const active = customChannelSet.has(ch.id);
                        return (
                          <button
                            key={ch.id}
                            type="button"
                            onClick={() => toggleCustomChannel(ch.id)}
                            className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                              active && regionTab === 'custom'
                                ? 'border-[#0F172A] bg-[#0F172A] text-white'
                                : active
                                  ? 'border-[#CBD5E1] bg-[#F1F5F9] text-[#0F172A]'
                                  : 'border-[#E2E8F0] bg-white text-[#64748B] hover:text-[#0F172A]'
                            }`}
                          >
                            {ch.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={openPrintWithCurrentFilters}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] cursor-pointer transition-colors"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Vytvoriť tlač z tohto výberu</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Cross-7-day search results */}
        {searchAllDays && normalizedQuery ? (
          <div className="mt-6 surface-card rounded-xl p-5 sm:p-6">
            <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-3">
              <h3 className="font-serif text-lg font-semibold text-[#0F172A]">
                Výsledky naprieč 7 dňami pre „{searchQuery}“ ({crossDaySearchResults.length})
              </h3>
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
              >
                Zrušiť hľadanie
              </button>
            </div>
            {crossDaySearchResults.length === 0 ? (
              <p className="py-10 text-center text-sm text-[#64748B]">
                Pre tento výraz sa v najbližších 7 dňoch nenašla žiadna relácia.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-[#F1F5F9]">
                {crossDaySearchResults.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => onOpenBroadcast(item)}
                      className="flex w-full flex-col gap-1 py-3 text-left hover:bg-[#F8FAFC] px-2 -mx-2 rounded-lg sm:flex-row sm:items-center sm:justify-between cursor-pointer transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                          <span className="font-mono tabular-nums font-semibold text-[#1D4ED8]">
                            {item.dateKey} · {item.startTime} – {item.stopTime}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[#0F172A]">{item.channelName}</span>
                          <span aria-hidden="true">·</span>
                          <span>{item.country}</span>
                        </div>
                        <p className="mt-0.5 text-sm font-semibold text-[#0F172A]">
                          {item.title}
                        </p>
                      </div>
                      <span className="text-xs text-[#475569] shrink-0">
                        {item.genreRaw} · {item.durationMin} min
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : dayChannelColumns.length === 0 ? (
          <div className="mt-6 surface-card rounded-xl px-6 py-16 text-center">
            <p className="font-serif text-lg font-semibold text-[#0F172A]">
              Pre zvolené filtre sa nenašli žiadne relácie
            </p>
            <p className="mt-1.5 text-sm text-[#64748B] max-w-md mx-auto">
              {regionTab === 'favorites' && favoriteChannelIds.length === 0
                ? 'Zatiaľ nemáte označené obľúbené stanice. Kliknite na hviezdičku pri názve ľubovoľnej stanice.'
                : regionTab === 'saved' && savedBroadcastIds.length === 0
                  ? 'Zatiaľ nemáte uložené žiadne tipy. Otvorte ľubovoľnú reláciu a uložte si ju.'
                  : 'Skúste zmeniť žáner, časové okno alebo vyhľadávací výraz.'}
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-5 rounded-lg bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E293B] cursor-pointer"
            >
              Zobraziť hlavný program
            </button>
          </div>
        ) : layoutMode === 'columns' ? (
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {dayChannelColumns.map(({ channel, items }) => {
              const isFav = favSet.has(channel.id);
              return (
                <div
                  key={channel.id}
                  className="surface-card flex flex-col rounded-xl overflow-hidden print-break-avoid"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="font-serif text-base font-semibold text-[#0F172A] truncate">
                          {channel.name}
                        </h3>
                        <span className="text-[11px] font-semibold text-[#64748B]">
                          {channel.country}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#64748B]">
                        <span className="truncate">{channel.network}</span>
                        {channel.crossVerifiedWith && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-0.5 text-[#047857]">
                              <ShieldCheck className="h-3 w-3 shrink-0" />
                              <span>Overené</span>
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onToggleFavoriteChannel(channel.id)}
                      aria-label={
                        isFav
                          ? `Odobrať ${channel.name} z obľúbených`
                          : `Pridať ${channel.name} medzi obľúbené`
                      }
                      className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-[#E2E8F0]/70 hover:text-[#0F172A] transition-colors cursor-pointer shrink-0 print:hidden"
                    >
                      <Star
                        className={`h-4 w-4 ${
                          isFav ? 'fill-[#D97706] text-[#D97706]' : ''
                        }`}
                      />
                    </button>
                  </div>

                  <div className="max-h-[540px] overflow-y-auto divide-y divide-[#F1F5F9] schedule-scroll print-expand">
                    {items.map((item) => {
                      const startMs = new Date(item.startIso).getTime();
                      const stopMs = new Date(item.stopIso).getTime();
                      const isLive = nowMs >= startMs && nowMs < stopMs;
                      const isPast = nowMs >= stopMs;
                      const isSaved = savedSet.has(item.id);
                      const progressPct = isLive
                        ? Math.min(100, Math.max(4, Math.round(((nowMs - startMs) / Math.max(1, stopMs - startMs)) * 100)))
                        : 0;

                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onOpenBroadcast(item)}
                          className={`flex w-full items-start gap-3 px-4 py-2.5 text-left transition-colors duration-150 hover:bg-[#F8FAFC] cursor-pointer ${
                            isLive
                              ? 'bg-[#EFF6FF]/75 hover:bg-[#EFF6FF]'
                              : isPast
                                ? 'opacity-55 hover:opacity-100'
                                : ''
                          }`}
                        >
                          <span
                            className={`mt-0.5 font-mono text-xs tabular-nums shrink-0 ${
                              isLive
                                ? 'font-semibold text-[#1D4ED8]'
                                : 'font-medium text-[#475569]'
                            }`}
                          >
                            {item.startTime}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p
                              className={`text-[13.5px] leading-snug ${
                                isLive || item.isPrimeTime
                                  ? 'font-semibold text-[#0F172A]'
                                  : 'font-medium text-[#334155]'
                              }`}
                            >
                              {item.title}
                            </p>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#64748B]">
                              <span>{item.genreRaw}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">{item.durationMin}m</span>
                              {isLive && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-semibold text-[#1D4ED8]">Práve beží</span>
                                </>
                              )}
                              {isSaved && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-semibold text-[#D97706]">Uložené</span>
                                </>
                              )}
                            </div>
                            {isLive && (
                              <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-[#DBEAFE]">
                                <div
                                  className="h-full rounded-full bg-[#1D4ED8]"
                                  style={{ width: `${progressPct}%` }}
                                />
                              </div>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="mt-6 surface-card overflow-x-auto rounded-xl">
            <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#475569]">
                  <th className="px-4 py-3">Čas (CET)</th>
                  <th className="px-4 py-3">Stanica</th>
                  <th className="px-4 py-3">Relácia</th>
                  <th className="px-4 py-3">Žáner</th>
                  <th className="px-4 py-3 text-right">Trvanie</th>
                  <th className="px-4 py-3 text-right">Overenie</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {timelineItems.map((item) => {
                  const startMs = new Date(item.startIso).getTime();
                  const stopMs = new Date(item.stopIso).getTime();
                  const isLive = nowMs >= startMs && nowMs < stopMs;
                  return (
                    <tr
                      key={item.id}
                      onClick={() => onOpenBroadcast(item)}
                      className={`cursor-pointer transition-colors duration-150 hover:bg-[#F8FAFC] ${
                        isLive ? 'bg-[#EFF6FF]/75' : ''
                      }`}
                    >
                      <td className="px-4 py-3 font-mono text-xs tabular-nums whitespace-nowrap">
                        <span className={isLive ? 'font-semibold text-[#1D4ED8]' : 'text-[#0F172A]'}>
                          {item.startTime} – {item.stopTime}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold text-[#0F172A] whitespace-nowrap">
                        {item.channelName}{' '}
                        <span className="font-normal text-[#64748B]">({item.country})</span>
                      </td>
                      <td className="px-4 py-3 font-medium text-[#0F172A]">
                        {item.title}
                        {isLive && (
                          <span className="ml-2 text-xs font-semibold text-[#1D4ED8]">
                            Práve beží
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#475569] whitespace-nowrap">
                        {item.genreRaw}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-[#64748B] whitespace-nowrap">
                        {item.durationMin} min
                      </td>
                      <td className="px-4 py-3 text-right text-xs text-[#047857] whitespace-nowrap">
                        {item.verifiedBy.join(' + ')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}

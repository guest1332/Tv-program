import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Download, Eye, Printer, SlidersHorizontal, X } from 'lucide-react';
import type {
  BroadcastItem,
  ChannelMeta,
  DayMeta,
  DaySummary,
  WeeklyHighlights,
} from '../types/tv';
import {
  buildPaginatedPrintPages,
  generateStandalonePrintableHtml,
  MAIN_CHANNEL_IDS,
  type PrintChannelChunk,
  type PrintCurateMode,
  type PrintFilterConfig,
  type PrintPage,
} from '../utils/printPagination';

interface PrintPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  days: DayMeta[];
  selectedDateKey: string;
  channels: ChannelMeta[];
  favoriteChannelIds: string[];
  broadcastsByDate: Record<string, Record<string, BroadcastItem[]>>;
  summariesByDate: Record<string, DaySummary>;
  weeklyHighlights: WeeklyHighlights;
  initialFilter?: Partial<PrintFilterConfig> | null;
}

const HOUR_FROM_OPTIONS = Array.from({ length: 24 }, (_, h) => h);
const HOUR_TO_OPTIONS = Array.from({ length: 24 }, (_, i) => i + 1);

export function PrintPreviewModal({
  isOpen,
  onClose,
  days,
  selectedDateKey,
  channels,
  favoriteChannelIds,
  broadcastsByDate,
  summariesByDate,
  weeklyHighlights,
  initialFilter,
}: PrintPreviewModalProps) {
  const defaultMainIds = useMemo(() => {
    const mainSet = new Set<string>(MAIN_CHANNEL_IDS);
    return channels.filter((c) => mainSet.has(c.id)).map((c) => c.id);
  }, [channels]);

  const [selectedChannelIds, setSelectedChannelIds] = useState<string[]>(defaultMainIds);
  const [selectedDateKeys, setSelectedDateKeys] = useState<string[]>(() =>
    days.map((d) => d.dateKey)
  );
  const [hourFrom, setHourFrom] = useState<number>(19);
  const [hourTo, setHourTo] = useState<number>(23);
  const [curateMode, setCurateMode] = useState<PrintCurateMode>('curated');
  const [includeSummaryPage, setIncludeSummaryPage] = useState<boolean>(false);
  const [filtersExpanded, setFiltersExpanded] = useState<boolean>(false);
  const [printNotice, setPrintNotice] = useState<'iframe_blocked' | null>(null);

  const previewTopRef = useRef<HTMLDivElement | null>(null);
  const printTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (initialFilter) {
      if (initialFilter.channelIds && initialFilter.channelIds.length > 0) {
        setSelectedChannelIds(initialFilter.channelIds);
      } else {
        setSelectedChannelIds(defaultMainIds);
      }
      if (initialFilter.dateKeys && initialFilter.dateKeys.length > 0) {
        setSelectedDateKeys(initialFilter.dateKeys);
      } else {
        setSelectedDateKeys(days.map((d) => d.dateKey));
      }
      setHourFrom(initialFilter.hourFrom ?? 7);
      setHourTo(initialFilter.hourTo ?? 24);
      setCurateMode(initialFilter.curateMode ?? 'curated');
      setIncludeSummaryPage(initialFilter.includeSummaryPage ?? true);
      setFiltersExpanded(false);
    } else {
      // Friendly default for newcomers: Tonight (19:00–23:00), main channels, clean 1-page sheet
      const tonightKey = selectedDateKey || days[0]?.dateKey;
      setSelectedChannelIds(defaultMainIds);
      setSelectedDateKeys(tonightKey ? [tonightKey] : days.slice(0, 1).map((d) => d.dateKey));
      setHourFrom(19);
      setHourTo(23);
      setCurateMode('curated');
      setIncludeSummaryPage(false);
      setFiltersExpanded(false);
    }
    setPrintNotice(null);
  }, [isOpen, initialFilter, defaultMainIds, days, selectedDateKey]);

  useEffect(() => {
    return () => {
      if (printTimerRef.current !== null) {
        window.clearTimeout(printTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const config: PrintFilterConfig = useMemo(
    () => ({
      channelIds: selectedChannelIds,
      dateKeys: selectedDateKeys,
      hourFrom,
      hourTo,
      curateMode,
      includeSummaryPage,
    }),
    [selectedChannelIds, selectedDateKeys, hourFrom, hourTo, curateMode, includeSummaryPage]
  );

  const pages = useMemo(() => {
    if (!isOpen) return [];
    return buildPaginatedPrintPages({
      config,
      days,
      channels,
      broadcastsByDate,
      summariesByDate,
      weeklyHighlights,
    });
  }, [isOpen, config, days, channels, broadcastsByDate, summariesByDate, weeklyHighlights]);

  if (!isOpen) return null;

  const skChannels = channels.filter((c) => c.country === 'SK');
  const czChannels = channels.filter((c) => c.country === 'CZ');
  const channelSet = new Set(selectedChannelIds);
  const dateSet = new Set(selectedDateKeys);

  const toggleDay = (dateKey: string) => {
    setSelectedDateKeys((prev) =>
      prev.includes(dateKey) ? prev.filter((k) => k !== dateKey) : [...prev, dateKey]
    );
  };

  const toggleChannel = (id: string) => {
    setSelectedChannelIds((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]
    );
  };

  const applyChannelPreset = (preset: 'main' | 'all' | 'sk' | 'cz' | 'fav' | 'none') => {
    if (preset === 'main') setSelectedChannelIds(defaultMainIds);
    else if (preset === 'all') setSelectedChannelIds(channels.map((c) => c.id));
    else if (preset === 'sk') setSelectedChannelIds(skChannels.map((c) => c.id));
    else if (preset === 'cz') setSelectedChannelIds(czChannels.map((c) => c.id));
    else if (preset === 'fav') setSelectedChannelIds(favoriteChannelIds);
    else setSelectedChannelIds([]);
  };

  const applyDayPreset = (preset: 'all' | 'weekend' | 'workdays' | 'current') => {
    if (preset === 'all') {
      setSelectedDateKeys(days.map((d) => d.dateKey));
    } else if (preset === 'weekend') {
      setSelectedDateKeys(
        days
          .filter((d) => d.weekdayName === 'Sobota' || d.weekdayName === 'Nedeľa')
          .map((d) => d.dateKey)
      );
    } else if (preset === 'workdays') {
      setSelectedDateKeys(
        days
          .filter((d) => d.weekdayName !== 'Sobota' && d.weekdayName !== 'Nedeľa')
          .map((d) => d.dateKey)
      );
    } else {
      setSelectedDateKeys([selectedDateKey || days[0]?.dateKey].filter(Boolean));
    }
  };

  const handlePrint = () => {
    setPrintNotice(null);
    if (printTimerRef.current !== null) {
      window.clearTimeout(printTimerRef.current);
      printTimerRef.current = null;
    }

    let beforePrintFired = false;
    const onBeforePrint = () => {
      beforePrintFired = true;
      window.removeEventListener('beforeprint', onBeforePrint);
    };
    window.addEventListener('beforeprint', onBeforePrint);

    const isInIframe = (() => {
      try {
        return window.self !== window.top;
      } catch {
        return true;
      }
    })();

    try {
      window.print();
    } catch {
      window.removeEventListener('beforeprint', onBeforePrint);
      setPrintNotice('iframe_blocked');
      return;
    }

    if (isInIframe) {
      printTimerRef.current = window.setTimeout(() => {
        window.removeEventListener('beforeprint', onBeforePrint);
        if (!beforePrintFired) {
          setPrintNotice('iframe_blocked');
        }
        printTimerRef.current = null;
      }, 450);
    } else {
      printTimerRef.current = window.setTimeout(() => {
        window.removeEventListener('beforeprint', onBeforePrint);
        printTimerRef.current = null;
      }, 1500);
    }
  };

  const handleDownloadHtml = () => {
    const html = generateStandalonePrintableHtml(
      pages,
      `TV Program A4 (${selectedDateKeys.length} dni, ${selectedChannelIds.length} stanic)`
    );
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tv-program-a4-${selectedDateKeys[0] ?? 'vyber'}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const isAllDays = selectedDateKeys.length === days.length && days.length > 0;
  const weekendKeys = days
    .filter((d) => d.weekdayName === 'Sobota' || d.weekdayName === 'Nedeľa')
    .map((d) => d.dateKey);
  const workdayKeys = days
    .filter((d) => d.weekdayName !== 'Sobota' && d.weekdayName !== 'Nedeľa')
    .map((d) => d.dateKey);
  const isSameKeySet = (a: string[], b: string[]) =>
    a.length === b.length && a.every((k) => b.includes(k));
  const isWeekendOnly = isSameKeySet(selectedDateKeys, weekendKeys);
  const isWorkdaysOnly = isSameKeySet(selectedDateKeys, workdayKeys);
  const isCurrentOnly =
    selectedDateKeys.length === 1 &&
    selectedDateKeys[0] === (selectedDateKey || days[0]?.dateKey);

  const isMainChannels = isSameKeySet(selectedChannelIds, defaultMainIds);
  const isSkChannels = isSameKeySet(
    selectedChannelIds,
    skChannels.map((c) => c.id)
  );
  const isCzChannels = isSameKeySet(
    selectedChannelIds,
    czChannels.map((c) => c.id)
  );
  const isFavChannels =
    favoriteChannelIds.length > 0 && isSameKeySet(selectedChannelIds, favoriteChannelIds);
  const isAllChannels = selectedChannelIds.length === channels.length && channels.length > 0;

  const jumpToPreview = () => {
    setFiltersExpanded(false);
    setTimeout(() => {
      previewTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const dedupeById = (items: BroadcastItem[]) =>
    Array.from(new Map(items.map((i) => [i.id, i])).values());

  const renderChannelItemsTable = (items: BroadcastItem[]) => (
    <table className="w-full border-collapse text-[9px] leading-[1.22]">
      <tbody>
        {items.map((item) => (
          <tr key={item.id} className="border-b border-[#F1F5F9] last:border-b-0">
            <td className="w-[30px] py-[1.5px] align-top font-mono font-semibold tabular-nums text-[#1D4ED8]">
              {item.startTime}
            </td>
            <td
              className={`py-[1.5px] pr-1 align-top ${
                item.isPrimeTime ? 'font-bold text-[#0F172A]' : 'text-[#1E293B]'
              }`}
            >
              {item.title}
            </td>
            <td className="py-[1.5px] text-right align-top text-[7.8px] text-[#64748B] whitespace-nowrap">
              {item.genreRaw}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  const renderChannelRows = (rows: PrintChannelChunk[][]) => (
    <div className="space-y-1.5">
      {rows.map((row, rowIdx) => {
        const gridColsClass =
          row.length === 1
            ? 'grid-cols-1'
            : row.length === 2
              ? 'grid-cols-1 sm:grid-cols-2 print:grid-cols-2'
              : 'grid-cols-1 sm:grid-cols-3 print:grid-cols-3';
        const isWideSingle = row.length === 1;

        return (
          <div key={rowIdx} className={`grid ${gridColsClass} gap-1.5 items-stretch print-break-avoid`}>
            {row.map((chunk) => {
              const mid = Math.ceil(chunk.items.length / 2);
              return (
                <div
                  key={`${chunk.channel.id}-${chunk.continuationLabel ?? '1'}`}
                  className="border border-[#CBD5E1] px-2 py-1"
                >
                  <div className="flex items-center justify-between border-b border-[#0F172A] pb-0.5 mb-0.5">
                    <span className="text-[9.5px] font-bold truncate">
                      {chunk.channel.name}
                      {chunk.continuationLabel ? ` (${chunk.continuationLabel})` : ''}
                    </span>
                    <span className="text-[8px] font-medium text-[#64748B]">
                      {chunk.channel.country}
                    </span>
                  </div>
                  {isWideSingle && chunk.items.length > 1 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-x-3">
                      {renderChannelItemsTable(chunk.items.slice(0, mid))}
                      {renderChannelItemsTable(chunk.items.slice(mid))}
                    </div>
                  ) : (
                    renderChannelItemsTable(chunk.items)
                  )}
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );

  const renderSummaryPageContent = (page: PrintPage) => {
    if (
      page.summaryScope === 'day' &&
      page.selectedDateKey &&
      page.summariesByDate?.[page.selectedDateKey]
    ) {
      const s = page.summariesByDate[page.selectedDateKey];
      const boxes = [
        { title: 'Večerné tipy (Prime Time)', items: dedupeById(s.topPicks) },
        { title: 'Filmy dňa', items: dedupeById(s.films) },
        { title: 'Športové prenosy', items: dedupeById(s.sports) },
        {
          title: 'Dokumenty a pre deti',
          items: dedupeById([...s.docsAndNews.slice(0, 6), ...s.kidsAndFamily.slice(0, 6)]),
        },
      ];
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-2.5">
          {boxes.map((box) => (
            <div key={box.title} className="border border-[#CBD5E1] p-2">
              <h3 className="border-b border-[#E2E8F0] pb-1 text-[10.5px] font-bold text-[#0F172A]">
                {box.title}
              </h3>
              <ul className="mt-1 divide-y divide-[#F1F5F9] text-[9px]">
                {box.items.slice(0, 12).map((i) => (
                  <li key={i.id} className="py-0.5">
                    <span className="font-mono font-semibold text-[#1D4ED8] mr-1.5">
                      {i.startTime}
                    </span>
                    <span className="font-semibold">{i.channelName}</span> — {i.title}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      );
    }

    const wh = page.weeklyHighlights;
    const weekBoxes = [
      { title: 'Hlavný večerný program', items: dedupeById(wh?.primeTimePicks ?? []) },
      {
        title: 'Filmy a rozprávky',
        items: dedupeById([...(wh?.topFilms ?? []).slice(0, 5), ...(wh?.topKids ?? []).slice(0, 4)]),
      },
      { title: 'Športové prenosy', items: dedupeById(wh?.topSports ?? []) },
      { title: 'Dokumenty a publicistika', items: dedupeById(wh?.topDocs ?? []) },
    ];

    const summaryDays = page.days ?? days;
    const matrix = page.primeTimeMatrix;

    return (
      <div className="space-y-2.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-2">
          {weekBoxes.map((box) => (
            <div key={box.title} className="border border-[#CBD5E1] p-2">
              <h3 className="border-b border-[#E2E8F0] pb-0.5 text-[10px] font-bold text-[#0F172A]">
                {box.title}
              </h3>
              <ul className="mt-1 divide-y divide-[#F1F5F9] text-[8.8px]">
                {box.items.slice(0, 9).map((i) => (
                  <li key={i.id} className="py-[1.5px]">
                    <span className="font-mono font-semibold text-[#1D4ED8] mr-1">
                      {i.dateKey.slice(8, 10)}.{i.dateKey.slice(5, 7)}. {i.startTime}
                    </span>
                    <span className="font-semibold">{i.channelName}</span> — {i.title}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 print:grid-cols-7 gap-1.5">
          {summaryDays.map((d) => {
            const ds = page.summariesByDate?.[d.dateKey];
            return (
              <div key={d.dateKey} className="border border-[#CBD5E1] p-1.5">
                <div className="border-b border-[#E2E8F0] pb-0.5 text-[9px] font-bold text-[#0F172A]">
                  {d.labelShort}
                </div>
                <div className="mt-1 space-y-0.5 text-[8px]">
                  {(ds?.topPicks ?? []).slice(0, 5).map((p) => (
                    <div key={p.id}>
                      <span className="font-mono font-semibold text-[#1D4ED8]">{p.startTime}</span>{' '}
                      <span className="font-semibold">{p.channelName}</span> {p.title}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {matrix && matrix.channels.length > 0 && (
          <div className="border border-[#CBD5E1] p-2 overflow-x-auto">
            <div className="text-[10px] font-bold text-[#0F172A] mb-1">
              Večerný prehľad hlavných staníc (cca 20:00 CET)
            </div>
            <table className="w-full min-w-[520px] border-collapse text-[8px]">
              <thead>
                <tr className="border-b border-[#0F172A] bg-[#F8FAFC] text-left">
                  <th className="py-1 px-1">Deň</th>
                  {matrix.channels.map((ch) => (
                    <th key={ch.id} className="py-1 px-1">
                      {ch.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {matrix.rows.map((row) => (
                  <tr key={row.day.dateKey}>
                    <td className="py-1 px-1 font-bold whitespace-nowrap">{row.day.labelShort}</td>
                    {row.cells.map((cell) => (
                      <td key={cell.channel.id} className="py-1 px-1 align-top">
                        {cell.item ? (
                          <>
                            <span className="font-mono font-semibold text-[#1D4ED8] mr-1">
                              {cell.item.startTime}
                            </span>
                            <span>{cell.item.title}</span>
                          </>
                        ) : (
                          '—'
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex h-[100dvh] flex-col bg-[#E2E8F0] print:static print:block print:h-auto print:bg-white"
      role="dialog"
      aria-modal="true"
      aria-label="Tlač programu na papier (A4)"
    >
      {/* Compact Sticky Top Action Bar */}
      <div className="shrink-0 border-b border-[#CBD5E1] bg-white px-3 py-2.5 sm:px-6 print:hidden">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <h2 className="font-serif text-base sm:text-lg font-semibold text-[#0F172A]">
              Tlač na papier (A4)
            </h2>
            <span
              className={`font-mono text-xs tabular-nums font-semibold ${
                pages.length <= 10 ? 'text-[#047857]' : 'text-[#B45309]'
              }`}
            >
              {pages.length}{' '}
              {pages.length === 1 ? 'strana' : pages.length < 5 ? 'strany' : 'strán'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={handlePrint}
              disabled={pages.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Vytlačiť / PDF</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadHtml}
              disabled={pages.length === 0}
              className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Stiahnuť HTML</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Zavrieť náhľad tlače"
              className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* 3 simple one-click recipes for everyone */}
        <div className="mx-auto mt-2.5 flex max-w-[1280px] flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const tonightKey = selectedDateKey || days[0]?.dateKey;
              setSelectedChannelIds(defaultMainIds);
              setSelectedDateKeys(tonightKey ? [tonightKey] : days.slice(0, 1).map((d) => d.dateKey));
              setHourFrom(19);
              setHourTo(23);
              setCurateMode('curated');
              setIncludeSummaryPage(false);
              setFiltersExpanded(false);
            }}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              !filtersExpanded && isCurrentOnly && isMainChannels && hourFrom === 19 && hourTo === 23 && !includeSummaryPage
                ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#334155] hover:border-[#CBD5E1] hover:text-[#0F172A]'
            }`}
          >
            Dnes večer (1 strana)
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedChannelIds(defaultMainIds);
              setSelectedDateKeys(days.map((d) => d.dateKey));
              setHourFrom(7);
              setHourTo(24);
              setCurateMode('curated');
              setIncludeSummaryPage(true);
              setFiltersExpanded(false);
            }}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              !filtersExpanded && isAllDays && isMainChannels && hourFrom === 7 && hourTo === 24
                ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#334155] hover:border-[#CBD5E1] hover:text-[#0F172A]'
            }`}
          >
            Celý týždeň (hlavné stanice)
          </button>

          <button
            type="button"
            onClick={() => setFiltersExpanded((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              filtersExpanded
                ? 'border-[#0F172A] bg-[#0F172A] text-white'
                : 'border-[#E2E8F0] bg-white text-[#334155] hover:border-[#CBD5E1] hover:text-[#0F172A]'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Vlastný výber</span>
            {filtersExpanded ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        {printNotice === 'iframe_blocked' && (
          <div className="mx-auto mt-2.5 flex max-w-[1280px] flex-wrap items-center justify-between gap-2 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-2 text-xs text-[#1E3A8A]">
            <p className="leading-snug flex-1 min-w-[200px]">
              Tento vložený náhľad blokuje priamu tlač. Stiahnite si pripravené{' '}
              <strong>HTML</strong> a po otvorení v prehliadači klepnite na{' '}
              <strong>Vytlačiť / Uložiť PDF</strong> (alebo otvorte web priamo na GitHub Pages).
            </p>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  handleDownloadHtml();
                  setPrintNotice(null);
                }}
                className="inline-flex items-center gap-1 rounded-md bg-[#1D4ED8] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1E40AF] cursor-pointer whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Stiahnuť HTML</span>
              </button>
              <button
                type="button"
                onClick={() => setPrintNotice(null)}
                aria-label="Skryť upozornenie"
                className="rounded-md p-1 text-[#1E3A8A] hover:bg-[#DBEAFE] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Unified Touch-Scrollable Body (Filters + Live A4 Preview) */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain schedule-scroll print:overflow-visible">
        {filtersExpanded && (
          <div className="border-b border-[#CBD5E1] bg-[#F8FAFC] px-3 py-3 sm:px-6 print:hidden">
            <div className="mx-auto max-w-[1280px] rounded-xl border border-[#E2E8F0] bg-white p-3.5 sm:p-5 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="lg:col-span-5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#0F172A]">
                      1. Vyberte dni ({selectedDateKeys.length}/{days.length})
                    </span>
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <button
                        type="button"
                        onClick={() => applyDayPreset('all')}
                        className={`hover:underline cursor-pointer py-0.5 ${
                          isAllDays ? 'text-[#1D4ED8] font-semibold' : 'text-[#64748B] hover:text-[#0F172A]'
                        }`}
                      >
                        Všetkých 7
                      </button>
                      <button
                        type="button"
                        onClick={() => applyDayPreset('workdays')}
                        className={`hover:underline cursor-pointer py-0.5 ${
                          isWorkdaysOnly ? 'text-[#1D4ED8] font-semibold' : 'text-[#64748B] hover:text-[#0F172A]'
                        }`}
                      >
                        Pracovné
                      </button>
                      <button
                        type="button"
                        onClick={() => applyDayPreset('weekend')}
                        className={`hover:underline cursor-pointer py-0.5 ${
                          isWeekendOnly ? 'text-[#1D4ED8] font-semibold' : 'text-[#64748B] hover:text-[#0F172A]'
                        }`}
                      >
                        Víkend
                      </button>
                      <button
                        type="button"
                        onClick={() => applyDayPreset('current')}
                        className={`hover:underline cursor-pointer py-0.5 ${
                          isCurrentOnly ? 'text-[#1D4ED8] font-semibold' : 'text-[#64748B] hover:text-[#0F172A]'
                        }`}
                      >
                        Len aktuálny
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {days.map((day) => {
                      const active = dateSet.has(day.dateKey);
                      return (
                        <button
                          key={day.dateKey}
                          type="button"
                          onClick={() => toggleDay(day.dateKey)}
                          className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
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

                <div className="lg:col-span-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#0F172A]">
                      2. Čas od – do
                    </span>
                    <div className="flex items-center gap-2 text-[11px]">
                      <button
                        type="button"
                        onClick={() => {
                          setHourFrom(7);
                          setHourTo(24);
                        }}
                        className={`hover:underline cursor-pointer py-0.5 ${
                          hourFrom === 7 && hourTo === 24
                            ? 'text-[#1D4ED8] font-semibold'
                            : 'text-[#64748B] hover:text-[#0F172A]'
                        }`}
                      >
                        07–24
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setHourFrom(16);
                          setHourTo(23);
                        }}
                        className={`hover:underline cursor-pointer py-0.5 ${
                          hourFrom === 16 && hourTo === 23
                            ? 'text-[#1D4ED8] font-semibold'
                            : 'text-[#64748B] hover:text-[#0F172A]'
                        }`}
                      >
                        16–23
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setHourFrom(19);
                          setHourTo(23);
                        }}
                        className={`hover:underline cursor-pointer py-0.5 ${
                          hourFrom === 19 && hourTo === 23
                            ? 'text-[#1D4ED8] font-semibold'
                            : 'text-[#64748B] hover:text-[#0F172A]'
                        }`}
                      >
                        19–23 (Večer)
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="flex items-center gap-1.5 text-xs text-[#475569]">
                      <span>Od:</span>
                      <select
                        value={hourFrom}
                        onChange={(e) => setHourFrom(Number(e.target.value))}
                        className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-2 font-mono text-xs text-[#0F172A]"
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
                        onChange={(e) => setHourTo(Number(e.target.value))}
                        className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-2 font-mono text-xs text-[#0F172A]"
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

                <div className="lg:col-span-3 space-y-2">
                  <span className="block text-xs font-semibold text-[#0F172A]">
                    3. Koľko relácií zobraziť
                  </span>
                  <div className="inline-flex items-center gap-1 rounded-lg bg-[#F1F5F9] p-1">
                    <button
                      type="button"
                      onClick={() => setCurateMode('curated')}
                      className={`rounded-md px-2.5 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                        curateMode === 'curated'
                          ? 'bg-[#0F172A] text-white'
                          : 'text-[#475569] hover:text-[#0F172A]'
                      }`}
                    >
                      Len hlavné
                    </button>
                    <button
                      type="button"
                      onClick={() => setCurateMode('all')}
                      className={`rounded-md px-2.5 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                        curateMode === 'all'
                          ? 'bg-[#0F172A] text-white'
                          : 'text-[#475569] hover:text-[#0F172A]'
                      }`}
                    >
                      Všetky relácie
                    </button>
                  </div>
                  <label className="flex items-center gap-2 text-xs text-[#475569] cursor-pointer pt-0.5">
                    <input
                      type="checkbox"
                      checked={includeSummaryPage}
                      onChange={(e) => setIncludeSummaryPage(e.target.checked)}
                      className="h-4 w-4 rounded accent-[#1D4ED8]"
                    />
                    <span>Pridať úvodnú stranu s prehľadom</span>
                  </label>
                </div>
              </div>

              <div className="border-t border-[#F1F5F9] pt-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#0F172A]">
                    4. Vyberte stanice ({selectedChannelIds.length}/{channels.length})
                  </span>
                  <div className="flex flex-wrap items-center gap-2.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => applyChannelPreset('main')}
                      className={`hover:underline cursor-pointer py-0.5 ${
                        isMainChannels ? 'font-semibold text-[#1D4ED8]' : 'text-[#64748B] hover:text-[#0F172A]'
                      }`}
                    >
                      Hlavné (12)
                    </button>
                    <button
                      type="button"
                      onClick={() => applyChannelPreset('sk')}
                      className={`hover:underline cursor-pointer py-0.5 ${
                        isSkChannels ? 'font-semibold text-[#1D4ED8]' : 'text-[#64748B] hover:text-[#0F172A]'
                      }`}
                    >
                      Len SK ({skChannels.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => applyChannelPreset('cz')}
                      className={`hover:underline cursor-pointer py-0.5 ${
                        isCzChannels ? 'font-semibold text-[#1D4ED8]' : 'text-[#64748B] hover:text-[#0F172A]'
                      }`}
                    >
                      Len CZ ({czChannels.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => applyChannelPreset('fav')}
                      className={`hover:underline cursor-pointer py-0.5 ${
                        isFavChannels ? 'font-semibold text-[#1D4ED8]' : 'text-[#64748B] hover:text-[#0F172A]'
                      }`}
                    >
                      Obľúbené ({favoriteChannelIds.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => applyChannelPreset('all')}
                      className={`hover:underline cursor-pointer py-0.5 ${
                        isAllChannels ? 'font-semibold text-[#1D4ED8]' : 'text-[#64748B] hover:text-[#0F172A]'
                      }`}
                    >
                      Všetky ({channels.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => applyChannelPreset('none')}
                      className="text-[#64748B] hover:text-[#0F172A] hover:underline cursor-pointer py-0.5"
                    >
                      Zrušiť výber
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
                        const active = channelSet.has(ch.id);
                        return (
                          <button
                            key={ch.id}
                            type="button"
                            onClick={() => toggleChannel(ch.id)}
                            className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                              active
                                ? 'border-[#0F172A] bg-[#0F172A] text-white'
                                : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:text-[#0F172A]'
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
                        const active = channelSet.has(ch.id);
                        return (
                          <button
                            key={ch.id}
                            type="button"
                            onClick={() => toggleChannel(ch.id)}
                            className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                              active
                                ? 'border-[#0F172A] bg-[#0F172A] text-white'
                                : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:text-[#0F172A]'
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

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F1F5F9] pt-3">
                <span className="text-xs text-[#64748B]">
                  Strany sa plnia priebežne v chronologickom poradí bez zbytočných prázdnych miest.
                </span>
                <button
                  type="button"
                  onClick={jumpToPreview}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E293B] cursor-pointer transition-colors"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>Zobraziť náhľad ({pages.length} str.)</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Preview Pages Canvas */}
        <div ref={previewTopRef} className="p-3 sm:p-8 print:p-0">
          <div className="space-y-6 print:space-y-0">
            {pages.length === 0 ? (
              <div className="mx-auto max-w-lg rounded-xl border border-[#E2E8F0] bg-white p-8 text-center text-sm text-[#64748B]">
                Pre zvolený výber dní, hodín a staníc nevznikla žiadna strana na tlač. Vyberte aspoň 1 deň a 1 stanicu.
              </div>
            ) : (
              pages.map((page) => (
                <section
                  key={page.pageNumber}
                  className="print-a4-page mx-auto flex w-full max-w-[210mm] sm:min-h-[278mm] flex-col justify-between border border-[#CBD5E1] bg-white p-4 sm:p-7 text-[#0F172A] shadow-[0_8px_24px_-6px_rgba(15,23,42,0.12)] print:max-w-none print:min-h-0 print:border-0 print:p-0 print:shadow-none"
                >
                  <div>
                    <header className="flex items-end justify-between border-b-2 border-[#0F172A] pb-1 mb-2">
                      <div>
                        <h1 className="font-serif text-[13px] font-bold leading-tight">
                          {page.headerTitle}
                        </h1>
                        <p className="text-[8.5px] text-[#64748B] mt-0.5">{page.headerSubtitle}</p>
                      </div>
                      <span className="font-serif text-[10.5px] font-bold text-[#1D4ED8] shrink-0">
                        TV Program CZ/SK
                      </span>
                    </header>

                    {page.kind === 'summary' ? (
                      renderSummaryPageContent(page)
                    ) : (
                      <div className="space-y-2">
                        {(page.flowGroups ?? []).map((grp, idx) => (
                          <div
                            key={`${grp.dayKey}-${grp.sectionTitle}-${idx}`}
                            className={
                              idx > 0 && grp.dayBanner
                                ? 'border-t-[1.5px] border-[#0F172A] pt-1.5 mt-2'
                                : ''
                            }
                          >
                            {grp.dayBanner && (
                              <div className="mb-1 border-y border-[#CBD5E1] bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-bold text-[#0F172A]">
                                {grp.dayBanner}
                              </div>
                            )}
                            <h2 className="mb-1 text-[9px] font-bold uppercase tracking-wider text-[#1D4ED8]">
                              {grp.sectionTitle}
                            </h2>
                            {renderChannelRows(grp.rows)}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <footer className="mt-2.5 flex items-center justify-between border-t border-[#CBD5E1] pt-1 text-[8px] text-[#64748B]">
                    <span>Overený TV program · Pásmo Europe/Bratislava (CET)</span>
                    <span className="font-mono tabular-nums font-medium text-[#0F172A]">
                      Strana {page.pageNumber} z {page.totalPages}
                    </span>
                  </footer>
                </section>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

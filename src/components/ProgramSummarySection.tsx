import { useMemo, useState } from 'react';
import { ArrowRight, Calendar, Film, ShieldCheck, Sparkles, Trophy, Tv } from 'lucide-react';
import type {
  AiEditorialSummaryResponse,
  BroadcastItem,
  ChannelMeta,
  DayMeta,
  DaySummary,
  WeeklyHighlights,
} from '../types/tv';
import { FLAGSHIP_6_IDS } from '../utils/printPagination';

interface ProgramSummarySectionProps {
  days: DayMeta[];
  selectedDateKey: string;
  onSelectDay: (dateKey: string) => void;
  channels: ChannelMeta[];
  broadcastsByDate: Record<string, Record<string, BroadcastItem[]>>;
  summariesByDate: Record<string, DaySummary>;
  weeklyHighlights: WeeklyHighlights;
  totalChannels: number;
  generatedAtCet: string;
  onOpenBroadcast: (item: BroadcastItem) => void;
  onGoToProgram: (dateKey?: string) => void;
}

type SummaryMode = 'week' | 'day' | 'ai';

export function ProgramSummarySection({
  days,
  selectedDateKey,
  onSelectDay,
  channels,
  broadcastsByDate,
  summariesByDate,
  weeklyHighlights,
  totalChannels,
  generatedAtCet,
  onOpenBroadcast,
  onGoToProgram,
}: ProgramSummarySectionProps) {
  const [mode, setMode] = useState<SummaryMode>('week');
  const [expandedCards, setExpandedCards] = useState<Record<string, boolean>>({});
  const [aiScope, setAiScope] = useState<'week' | 'day'>('week');
  const [aiData, setAiData] = useState<AiEditorialSummaryResponse | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const toggleCardExpanded = (key: string) => {
    setExpandedCards((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const flagshipChannels = useMemo(() => {
    const map = new Map(channels.map((c) => [c.id, c]));
    return FLAGSHIP_6_IDS.map((id) => map.get(id)).filter((c): c is ChannelMeta => Boolean(c));
  }, [channels]);

  const getMainEveningShow = (dateKey: string, channelId: string): BroadcastItem | null => {
    const list = broadcastsByDate[dateKey]?.[channelId] ?? [];
    const candidates = list.filter((item) => {
      const [hStr, mStr] = item.startTime.split(':');
      const mins = Number(hStr) * 60 + Number(mStr);
      return mins >= 19 * 60 + 45 && mins <= 21 * 60 + 45 && item.durationMin >= 35 && item.genreKey !== 'spravy';
    });
    if (candidates.length > 0) return candidates[0];
    return list.find((item) => item.isPrimeTime && item.durationMin >= 25) ?? null;
  };

  const selectedSummary = summariesByDate[selectedDateKey] ?? summariesByDate[days[0]?.dateKey];
  const firstDay = days[0];
  const lastDay = days[days.length - 1];

  async function generateAiSummary(requestedScope: 'week' | 'day') {
    setAiScope(requestedScope);
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await fetch('/api/summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scope: requestedScope,
          dateKey: requestedScope === 'day' ? selectedDateKey : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Nepodarilo sa vygenerovať redakčný sumár.');
      }
      setAiData(data as AiEditorialSummaryResponse);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Chyba pri načítaní redakčného sumára.');
    } finally {
      setAiLoading(false);
    }
  }

  const renderCompactList = (items: BroadcastItem[], showDay = false) => {
    const uniqueItems = Array.from(new Map(items.map((i) => [i.id, i])).values());
    if (uniqueItems.length === 0) {
      return (
        <p className="py-4 text-sm text-[#64748B]">
          Pre túto kategóriu sa v danom výbere nenašli žiadne hlavné položky.
        </p>
      );
    }
    return (
      <ul className="divide-y divide-[#F1F5F9]">
        {uniqueItems.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => onOpenBroadcast(item)}
              className="group flex w-full items-start justify-between gap-3 py-2.5 text-left transition-colors duration-150 hover:bg-[#F8FAFC] px-2 -mx-2 rounded-lg cursor-pointer"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#64748B]">
                  <span className="font-semibold text-[#0F172A]">{item.channelName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.country}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-[#1D4ED8] font-semibold">
                    {showDay ? `${item.dateKey.slice(8, 10)}.${item.dateKey.slice(5, 7)}. ` : ''}
                    {item.startTime}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{item.durationMin} min</span>
                </div>
                <p className="mt-0.5 text-[14px] font-medium text-[#0F172A] group-hover:text-[#1D4ED8] transition-colors duration-150 truncate">
                  {item.title}
                </p>
              </div>
              <span className="mt-1 text-xs font-medium text-[#94A3B8] shrink-0 group-hover:text-[#1D4ED8] transition-colors">
                Detail
              </span>
            </button>
          </li>
        ))}
      </ul>
    );
  };

  return (
    <section id="sumar" className="bg-[#F6F8FB] py-5 sm:py-8">
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-[#0F172A]">
              Sumár a tipy na 7 dní
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#64748B]">
              <span className="font-mono tabular-nums font-medium text-[#0F172A]">
                {firstDay?.labelShort} – {lastDay?.labelShort}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{totalChannels} staníc</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {weeklyHighlights.totalBroadcasts.toLocaleString('sk-SK')} relácií
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-[#047857] font-medium">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Overené {generatedAtCet}</span>
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto">
            <div
              role="tablist"
              aria-label="Režim sumára"
              className="inline-flex items-center gap-1 rounded-lg bg-[#E2E8F0]/75 p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'week'}
                onClick={() => setMode('week')}
                className={`rounded-md px-3.5 py-2 text-xs font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                  mode === 'week'
                    ? 'bg-white text-[#0F172A] shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                Sumár 7 dní
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'day'}
                onClick={() => setMode('day')}
                className={`rounded-md px-3.5 py-2 text-xs font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                  mode === 'day'
                    ? 'bg-white text-[#0F172A] shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                Sumár dňa ({selectedSummary?.labelShort})
              </button>
              {import.meta.env.VITE_STATIC_MODE !== 'true' && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'ai'}
                  onClick={() => {
                    setMode('ai');
                    if (!aiData && !aiLoading) {
                      generateAiSummary('week');
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                    mode === 'ai'
                      ? 'bg-[#0F172A] text-white'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>AI Sumár</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {mode === 'week' && (
          <div className="mt-5 space-y-5">
            {/* 7-day Prime-Time Overview Matrix */}
            <div className="surface-card rounded-xl p-4 sm:p-5">
              <div className="flex flex-col gap-1.5 sm:flex-row sm:items-end sm:justify-between border-b border-[#F1F5F9] pb-3">
                <div>
                  <h2 className="font-serif text-lg sm:text-xl font-semibold tracking-tight text-[#0F172A]">
                    Hlavný večerný program na 7 dní
                  </h2>
                  <p className="mt-0.5 text-xs text-[#64748B]">
                    Prehľad hlavných večerných relácií (okolo 20:00) na 6 kľúčových staniciach.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onGoToProgram(selectedDateKey)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:text-[#1E40AF] hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
                >
                  <span>Prejsť na denný rozpis</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="mt-3 overflow-x-auto schedule-scroll">
                <table className="w-full min-w-[920px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
                      <th className="sticky left-0 z-10 bg-[#F8FAFC] py-2.5 px-3 font-semibold w-32 shadow-[1px_0_0_#E2E8F0]">
                        Stanica
                      </th>
                      {days.map((day) => (
                        <th key={day.dateKey} className="py-2.5 px-3 font-semibold whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onGoToProgram(day.dateKey)}
                            className="hover:text-[#1D4ED8] hover:underline underline-offset-2 transition-colors cursor-pointer"
                          >
                            {day.labelShort}
                          </button>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {flagshipChannels.map((ch) => (
                      <tr key={ch.id} className="group/row hover:bg-[#F8FAFC] transition-colors duration-150">
                        <td className="sticky left-0 z-10 bg-white group-hover/row:bg-[#F8FAFC] py-3 px-3.5 align-top font-semibold text-[#0F172A] whitespace-nowrap shadow-[1px_0_0_#F1F5F9] transition-colors duration-150">
                          {ch.name}{' '}
                          <span className="font-normal text-[11px] text-[#64748B]">
                            ({ch.country})
                          </span>
                        </td>
                        {days.map((day) => {
                          const show = getMainEveningShow(day.dateKey, ch.id);
                          return (
                            <td key={day.dateKey} className="py-3 px-3.5 align-top">
                              {show ? (
                                <button
                                  type="button"
                                  onClick={() => onOpenBroadcast(show)}
                                  className="block w-full text-left group cursor-pointer"
                                >
                                  <span className="font-mono text-[11px] tabular-nums font-semibold text-[#1D4ED8]">
                                    {show.startTime}
                                  </span>
                                  <span className="mt-0.5 block font-medium text-[#0F172A] group-hover:text-[#1D4ED8] group-hover:underline underline-offset-2 leading-snug">
                                    {show.title}
                                  </span>
                                </button>
                              ) : (
                                <span className="text-[#CBD5E1]">—</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* 4 Highlight cards (3 items initially per card with expand toggle) */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
              {(
                [
                  {
                    key: 'evening',
                    title: 'Večerné tipy',
                    subtitle: 'Prime-time výber (19:30 – 22:30).',
                    icon: Tv,
                    items: weeklyHighlights.primeTimePicks.slice(0, 6),
                  },
                  {
                    key: 'films',
                    title: 'Filmy a premiéry',
                    subtitle: 'Celovečerné filmy v najbližších 7 dňoch.',
                    icon: Film,
                    items: weeklyHighlights.topFilms.slice(0, 6),
                  },
                  {
                    key: 'sports',
                    title: 'Športové prenosy',
                    subtitle: 'Živý šport na ČT sport, STVR a JOJ Šport.',
                    icon: Trophy,
                    items: weeklyHighlights.topSports.slice(0, 6),
                  },
                  {
                    key: 'family',
                    title: 'Rodina a dokumenty',
                    subtitle: 'Rozprávky, rodinné filmy a dokumenty.',
                    icon: Calendar,
                    items: [
                      ...weeklyHighlights.topKids.slice(0, 3),
                      ...weeklyHighlights.topDocs.slice(0, 3),
                    ],
                  },
                ] as const
              ).map((card) => {
                const Icon = card.icon;
                const isExpanded = Boolean(expandedCards[card.key]);
                const visibleItems = isExpanded ? card.items : card.items.slice(0, 3);
                const hasMore = card.items.length > 3;

                return (
                  <div key={card.key} className="surface-card rounded-xl p-4 flex flex-col">
                    <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-2.5">
                      <h2 className="font-serif text-base font-semibold text-[#0F172A]">
                        {card.title}
                      </h2>
                      <Icon className="h-4 w-4 text-[#1D4ED8]" />
                    </div>
                    <p className="mt-1.5 text-xs text-[#64748B]">{card.subtitle}</p>
                    <div className="mt-2 flex-1">{renderCompactList([...visibleItems], true)}</div>
                    {hasMore && (
                      <button
                        type="button"
                        onClick={() => toggleCardExpanded(card.key)}
                        className="mt-2 self-start text-xs font-semibold text-[#1D4ED8] hover:text-[#1E40AF] hover:underline underline-offset-2 cursor-pointer"
                      >
                        {isExpanded
                          ? 'Zobraziť menej'
                          : `Zobraziť ďalších ${card.items.length - 3}`}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Quick 7-day strip (horizontal swipe on mobile, 7-col grid on desktop) */}
            <div className="surface-card rounded-xl p-4 sm:p-5">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between border-b border-[#F1F5F9] pb-2.5">
                <h2 className="font-serif text-base sm:text-lg font-semibold text-[#0F172A]">
                  Rýchly sumár po dňoch
                </h2>
                <span className="text-xs text-[#64748B]">
                  Kliknutím na deň otvoríte celý rozpis
                </span>
              </div>

              <div className="mt-3 flex gap-2.5 overflow-x-auto pb-1 snap-x snap-mandatory schedule-scroll lg:grid lg:grid-cols-7 lg:overflow-visible lg:pb-0">
                {days.map((day) => {
                  const s = summariesByDate[day.dateKey];
                  const isActive = day.dateKey === selectedDateKey;
                  return (
                    <div
                      key={day.dateKey}
                      className={`w-[68vw] max-w-[230px] shrink-0 snap-start lg:w-auto lg:max-w-none flex flex-col justify-between rounded-lg border p-3 transition-colors duration-150 ${
                        isActive
                          ? 'border-[#1D4ED8] bg-[#EFF6FF]/65'
                          : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#CBD5E1] hover:bg-white'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#0F172A]">
                            {day.labelShort}
                          </span>
                          <span className="font-mono text-[11px] tabular-nums text-[#64748B]">
                            {s?.totalPrograms ?? 0}
                          </span>
                        </div>
                        <ul className="mt-2 space-y-1.5">
                          {(s?.topPicks ?? []).slice(0, 3).map((pick) => (
                            <li key={pick.id}>
                              <button
                                type="button"
                                onClick={() => onOpenBroadcast(pick)}
                                className="block w-full text-left group cursor-pointer"
                              >
                                <span className="block font-mono text-[11px] tabular-nums text-[#1D4ED8] font-medium">
                                  {pick.startTime} · {pick.channelName}
                                </span>
                                <span className="block text-xs font-medium text-[#0F172A] group-hover:underline truncate">
                                  {pick.title}
                                </span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <button
                        type="button"
                        onClick={() => onGoToProgram(day.dateKey)}
                        className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#475569] hover:text-[#1D4ED8] transition-colors cursor-pointer"
                      >
                        <span>Celý deň</span>
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {mode === 'day' && selectedSummary && (
          <div className="mt-9 surface-card rounded-xl p-6">
            <div className="flex flex-col gap-3 border-b border-[#F1F5F9] pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-serif text-2xl font-semibold text-[#0F172A]">
                  Sumár dňa: {selectedSummary.labelFull}
                </h2>
                <p className="mt-1 text-xs text-[#64748B]">
                  Overených {selectedSummary.totalPrograms} relácií na slovenských a českých staniciach.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {days.map((d) => (
                  <button
                    key={d.dateKey}
                    type="button"
                    onClick={() => onSelectDay(d.dateKey)}
                    className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                      d.dateKey === selectedDateKey
                        ? 'border-[#0F172A] bg-[#0F172A] text-white'
                        : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    {d.labelShort}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
              <div>
                <h3 className="text-sm font-semibold text-[#0F172A] border-b border-[#F1F5F9] pb-2">
                  Večerné tipy (Prime Time)
                </h3>
                <div className="mt-2">{renderCompactList(selectedSummary.topPicks)}</div>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#0F172A] border-b border-[#F1F5F9] pb-2">
                  Filmy dňa
                </h3>
                <div className="mt-2">{renderCompactList(selectedSummary.films)}</div>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#0F172A] border-b border-[#F1F5F9] pb-2">
                  Športové prenosy
                </h3>
                <div className="mt-2">{renderCompactList(selectedSummary.sports)}</div>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#0F172A] border-b border-[#F1F5F9] pb-2">
                  Dokumenty, správy a pre deti
                </h3>
                <div className="mt-2">
                  {renderCompactList([
                    ...selectedSummary.docsAndNews.slice(0, 4),
                    ...selectedSummary.kidsAndFamily.slice(0, 4),
                  ])}
                </div>
              </div>
            </div>
          </div>
        )}

        {mode === 'ai' && (
          <div className="mt-9 surface-card rounded-xl p-6">
            <div className="flex flex-col gap-4 border-b border-[#F1F5F9] pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-serif text-2xl font-semibold text-[#0F172A]">
                  Redakčný sumár zostavený z overených programov
                </h2>
                <p className="mt-1 text-xs text-[#64748B]">
                  Sumár pracuje výhradne s overenými časmi a reláciami z načítaného programu.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => generateAiSummary('week')}
                  disabled={aiLoading}
                  className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                    aiScope === 'week'
                      ? 'border-[#0F172A] bg-[#0F172A] text-white'
                      : 'border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-[#F8FAFC]'
                  }`}
                >
                  Celý týždeň
                </button>
                <button
                  type="button"
                  onClick={() => generateAiSummary('day')}
                  disabled={aiLoading}
                  className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                    aiScope === 'day'
                      ? 'border-[#0F172A] bg-[#0F172A] text-white'
                      : 'border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-[#F8FAFC]'
                  }`}
                >
                  {selectedSummary?.labelShort}
                </button>
              </div>
            </div>

            {aiLoading && (
              <div className="py-10 text-center text-sm text-[#64748B]">
                Zostavujem redakčný prehľad z overených televíznych dát…
              </div>
            )}

            {!aiLoading && aiError && (
              <div className="mt-5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-4 text-sm text-[#991B1B]">
                <p className="font-semibold">AI sumár momentálne nie je dostupný</p>
                <p className="mt-1 text-xs">{aiError}</p>
              </div>
            )}

            {!aiLoading && !aiError && aiData && (
              <div className="mt-6 space-y-6">
                <div className="max-w-3xl">
                  <h3 className="font-serif text-xl font-semibold text-[#0F172A]">
                    {aiData.headline}
                  </h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-[#334155]">
                    {aiData.overview}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                  {aiData.sections.map((section) => (
                    <div
                      key={section.title}
                      className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4"
                    >
                      <h4 className="font-serif text-base font-semibold text-[#0F172A] border-b border-[#E2E8F0] pb-2">
                        {section.title}
                      </h4>
                      <ul className="mt-3 space-y-3">
                        {section.items.map((entry, idx) => (
                          <li key={`${entry.program}-${idx}`} className="text-sm">
                            <div className="flex items-center gap-1.5 text-xs text-[#64748B]">
                              <span className="font-semibold text-[#1D4ED8]">{entry.channel}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">{entry.dayAndTime}</span>
                            </div>
                            <p className="mt-0.5 font-semibold text-[#0F172A]">{entry.program}</p>
                            <p className="mt-0.5 text-xs leading-relaxed text-[#475569]">
                              {entry.note}
                            </p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

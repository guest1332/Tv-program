import { useMemo, useState } from 'react';
import { ArrowRight, Calendar, Film, Printer, ShieldCheck, Sparkles, Trophy, Tv } from 'lucide-react';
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
  onOpenPrintPreview: () => void;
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
  onOpenPrintPreview,
}: ProgramSummarySectionProps) {
  const [mode, setMode] = useState<SummaryMode>('week');
  const [aiScope, setAiScope] = useState<'week' | 'day'>('week');
  const [aiData, setAiData] = useState<AiEditorialSummaryResponse | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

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
        <p className="py-4 text-sm text-[#68655E]">
          Pre túto kategóriu sa v danom výbere nenašli žiadne hlavné položky.
        </p>
      );
    }
    return (
      <ul className="divide-y divide-[#ECEAE3]">
        {uniqueItems.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => onOpenBroadcast(item)}
              className="group flex w-full items-start justify-between gap-4 py-2.5 text-left transition-colors hover:bg-[#FAF9F6] px-2 -mx-2 rounded cursor-pointer"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#68655E]">
                  <span className="font-semibold text-[#141413]">{item.channelName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.country}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-[#991B1B] font-medium">
                    {showDay ? `${item.dateKey.slice(8, 10)}.${item.dateKey.slice(5, 7)}. ` : ''}
                    {item.startTime}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{item.durationMin} min</span>
                </div>
                <p className="mt-0.5 text-sm font-medium text-[#141413] group-hover:text-[#991B1B] transition-colors truncate">
                  {item.title}
                </p>
              </div>
              <span className="mt-1 text-xs text-[#68655E] shrink-0 group-hover:text-[#141413]">
                Detail
              </span>
            </button>
          </li>
        ))}
      </ul>
    );
  };

  return (
    <section id="sumar" className="border-b border-[#E5E3DC] bg-[#FAF9F6] py-10 sm:py-12">
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold tracking-wider text-[#991B1B] uppercase">
              Overený televízny prehľad · Slovensko a Česko
            </p>
            <h1 className="mt-2 font-serif text-3xl sm:text-4xl lg:text-[42px] font-semibold tracking-tight text-[#141413] leading-[1.15] text-balance">
              Sumár programov a TV program na 7 dní
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-[#57554F]">
              <span className="font-mono tabular-nums font-medium text-[#141413]">
                {firstDay?.labelShort} – {lastDay?.labelShort}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{totalChannels} SK a CZ staníc</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {weeklyHighlights.totalBroadcasts.toLocaleString('sk-SK')} overených relácií
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-[#166534] font-medium">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Overené {generatedAtCet}</span>
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto">
            <div
              role="tablist"
              aria-label="Režim sumára"
              className="inline-flex items-center gap-1 rounded-lg border border-[#E5E3DC] bg-[#F2F0EA] p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'week'}
                onClick={() => setMode('week')}
                className={`rounded-md px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  mode === 'week'
                    ? 'bg-white text-[#141413] shadow-xs'
                    : 'text-[#57554F] hover:text-[#141413]'
                }`}
              >
                Sumár 7 dní
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'day'}
                onClick={() => setMode('day')}
                className={`rounded-md px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  mode === 'day'
                    ? 'bg-white text-[#141413] shadow-xs'
                    : 'text-[#57554F] hover:text-[#141413]'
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
                  className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    mode === 'ai'
                      ? 'bg-[#141413] text-white'
                      : 'text-[#57554F] hover:text-[#141413]'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>AI Sumár</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={onOpenPrintPreview}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#D8D5CC] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#141413] hover:bg-[#F3F1EC] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Tlač / PDF (max 8 str.)</span>
            </button>
          </div>
        </div>

        {mode === 'week' && (
          <div className="mt-8 space-y-6">
            {/* 7-day Prime-Time Overview Matrix */}
            <div className="rounded-lg border border-[#E5E3DC] bg-white p-5">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between border-b border-[#ECEAE3] pb-3">
                <div>
                  <h2 className="font-serif text-xl font-semibold text-[#141413]">
                    Hlavný večerný program na 7 dní (Prime Time ~20:00)
                  </h2>
                  <p className="mt-0.5 text-xs text-[#68655E]">
                    Najdôležitejšie večerné vysielanie na 6 kľúčových SK a CZ staniciach v jednej prehľadnej tabuľke.
                  </p>
                </div>
                <a
                  href="#program"
                  className="text-xs font-semibold text-[#991B1B] hover:underline whitespace-nowrap shrink-0"
                >
                  Prejsť na denný rozpis
                </a>
              </div>

              <div className="mt-4 overflow-x-auto schedule-scroll">
                <table className="w-full min-w-[920px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#ECEAE3] bg-[#FAF9F6] text-[#57554F]">
                      <th className="py-2.5 px-3 font-semibold w-28">Stanica</th>
                      {days.map((day) => (
                        <th key={day.dateKey} className="py-2.5 px-3 font-semibold">
                          <a
                            href="#program"
                            onClick={() => onSelectDay(day.dateKey)}
                            className="hover:text-[#991B1B] hover:underline"
                          >
                            {day.labelShort}
                          </a>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ECEAE3]">
                    {flagshipChannels.map((ch) => (
                      <tr key={ch.id} className="hover:bg-[#FAF9F6]/70">
                        <td className="py-2.5 px-3 align-top font-semibold text-[#141413] whitespace-nowrap">
                          {ch.name}{' '}
                          <span className="font-normal text-[11px] text-[#68655E]">
                            ({ch.country})
                          </span>
                        </td>
                        {days.map((day) => {
                          const show = getMainEveningShow(day.dateKey, ch.id);
                          return (
                            <td key={day.dateKey} className="py-2.5 px-3 align-top">
                              {show ? (
                                <button
                                  type="button"
                                  onClick={() => onOpenBroadcast(show)}
                                  className="block w-full text-left group cursor-pointer"
                                >
                                  <span className="font-mono text-[11px] tabular-nums font-semibold text-[#991B1B]">
                                    {show.startTime}
                                  </span>
                                  <span className="mt-0.5 block font-medium text-[#141413] group-hover:text-[#991B1B] group-hover:underline leading-snug">
                                    {show.title}
                                  </span>
                                </button>
                              ) : (
                                <span className="text-[#9E9B93]">—</span>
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

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-lg border border-[#E5E3DC] bg-white p-5">
                <div className="flex items-center justify-between border-b border-[#ECEAE3] pb-3">
                  <h2 className="font-serif text-lg font-semibold text-[#141413]">
                    Hlavný večerný program
                  </h2>
                  <Tv className="h-4 w-4 text-[#991B1B]" />
                </div>
                <p className="mt-2 text-xs text-[#68655E]">
                  Prime-time výber (19:30 – 22:30) na hlavných SK a CZ staniciach.
                </p>
                <div className="mt-3">
                  {renderCompactList(weeklyHighlights.primeTimePicks.slice(0, 6), true)}
                </div>
              </div>

              <div className="rounded-lg border border-[#E5E3DC] bg-white p-5">
                <div className="flex items-center justify-between border-b border-[#ECEAE3] pb-3">
                  <h2 className="font-serif text-lg font-semibold text-[#141413]">
                    Filmy a premiéry
                  </h2>
                  <Film className="h-4 w-4 text-[#991B1B]" />
                </div>
                <p className="mt-2 text-xs text-[#68655E]">
                  Celovečerné filmy a televízne kinohity v najbližších 7 dňoch.
                </p>
                <div className="mt-3">
                  {renderCompactList(weeklyHighlights.topFilms.slice(0, 6), true)}
                </div>
              </div>

              <div className="rounded-lg border border-[#E5E3DC] bg-white p-5">
                <div className="flex items-center justify-between border-b border-[#ECEAE3] pb-3">
                  <h2 className="font-serif text-lg font-semibold text-[#141413]">
                    Športové prenosy
                  </h2>
                  <Trophy className="h-4 w-4 text-[#991B1B]" />
                </div>
                <p className="mt-2 text-xs text-[#68655E]">
                  Živé športové prenosy a magazíny na ČT sport, STVR Šport a JOJ Šport.
                </p>
                <div className="mt-3">
                  {renderCompactList(weeklyHighlights.topSports.slice(0, 6), true)}
                </div>
              </div>

              <div className="rounded-lg border border-[#E5E3DC] bg-white p-5">
                <div className="flex items-center justify-between border-b border-[#ECEAE3] pb-3">
                  <h2 className="font-serif text-lg font-semibold text-[#141413]">
                    Rozprávky, rodina a dokumenty
                  </h2>
                  <Calendar className="h-4 w-4 text-[#991B1B]" />
                </div>
                <p className="mt-2 text-xs text-[#68655E]">
                  Predvianočné rozprávky, večerníčky a dokumentárne cykly.
                </p>
                <div className="mt-3">
                  {renderCompactList(
                    [...weeklyHighlights.topKids.slice(0, 3), ...weeklyHighlights.topDocs.slice(0, 3)],
                    true
                  )}
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-[#E5E3DC] bg-white p-5">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between border-b border-[#ECEAE3] pb-3">
                <h2 className="font-serif text-lg font-semibold text-[#141413]">
                  Rýchly sumár po dňoch (7 dní od dnes)
                </h2>
                <span className="text-xs text-[#68655E]">
                  Kliknutím na deň otvoríte jeho kompletný program v rozpise nižšie
                </span>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-7">
                {days.map((day) => {
                  const s = summariesByDate[day.dateKey];
                  const isActive = day.dateKey === selectedDateKey;
                  return (
                    <div
                      key={day.dateKey}
                      className={`flex flex-col justify-between rounded-md border p-3.5 transition-colors ${
                        isActive
                          ? 'border-[#991B1B] bg-[#FAF9F6]'
                          : 'border-[#ECEAE3] bg-[#FAF9F6]/60 hover:border-[#D1CEC4]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#141413]">
                            {day.labelShort}
                          </span>
                          <span className="font-mono text-[11px] tabular-nums text-[#68655E]">
                            {s?.totalPrograms ?? 0}
                          </span>
                        </div>
                        <ul className="mt-2.5 space-y-2">
                          {(s?.topPicks ?? []).slice(0, 3).map((pick) => (
                            <li key={pick.id}>
                              <button
                                type="button"
                                onClick={() => onOpenBroadcast(pick)}
                                className="block w-full text-left group cursor-pointer"
                              >
                                <span className="block font-mono text-[11px] tabular-nums text-[#991B1B]">
                                  {pick.startTime} · {pick.channelName}
                                </span>
                                <span className="block text-xs font-medium text-[#141413] group-hover:underline truncate">
                                  {pick.title}
                                </span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <a
                        href="#program"
                        onClick={() => onSelectDay(day.dateKey)}
                        className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-[#57554F] hover:text-[#991B1B]"
                      >
                        <span>Celý deň</span>
                        <ArrowRight className="h-3 w-3" />
                      </a>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {mode === 'day' && selectedSummary && (
          <div className="mt-8 rounded-lg border border-[#E5E3DC] bg-white p-6">
            <div className="flex flex-col gap-3 border-b border-[#ECEAE3] pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-serif text-2xl font-semibold text-[#141413]">
                  Sumár dňa: {selectedSummary.labelFull}
                </h2>
                <p className="mt-1 text-xs text-[#68655E]">
                  Overených {selectedSummary.totalPrograms} relácií na všetkých slovenských a českých staniciach.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {days.map((d) => (
                  <button
                    key={d.dateKey}
                    type="button"
                    onClick={() => onSelectDay(d.dateKey)}
                    className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      d.dateKey === selectedDateKey
                        ? 'border-[#141413] bg-[#141413] text-white'
                        : 'border-[#E5E3DC] bg-[#FAF9F6] text-[#57554F] hover:text-[#141413]'
                    }`}
                  >
                    {d.labelShort}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
              <div>
                <h3 className="text-sm font-semibold text-[#141413] border-b border-[#ECEAE3] pb-2">
                  Večerné tipy (Prime Time)
                </h3>
                <div className="mt-2">{renderCompactList(selectedSummary.topPicks)}</div>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#141413] border-b border-[#ECEAE3] pb-2">
                  Filmy dňa
                </h3>
                <div className="mt-2">{renderCompactList(selectedSummary.films)}</div>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#141413] border-b border-[#ECEAE3] pb-2">
                  Športové prenosy
                </h3>
                <div className="mt-2">{renderCompactList(selectedSummary.sports)}</div>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#141413] border-b border-[#ECEAE3] pb-2">
                  Dokumenty, správy a relácie pre deti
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
          <div className="mt-8 rounded-lg border border-[#E5E3DC] bg-white p-6">
            <div className="flex flex-col gap-4 border-b border-[#ECEAE3] pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-serif text-2xl font-semibold text-[#141413]">
                  Redakčný sumár zostavený z overených programov
                </h2>
                <p className="mt-1 text-xs text-[#68655E]">
                  Sumár pracuje výhradne s overenými časmi a reláciami z načítaného programu — bez vymýšľania dát.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => generateAiSummary('week')}
                  disabled={aiLoading}
                  className={`rounded-md border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    aiScope === 'week'
                      ? 'border-[#141413] bg-[#141413] text-white'
                      : 'border-[#D8D5CC] bg-white text-[#141413] hover:bg-[#FAF9F6]'
                  }`}
                >
                  Sumár celého týždňa
                </button>
                <button
                  type="button"
                  onClick={() => generateAiSummary('day')}
                  disabled={aiLoading}
                  className={`rounded-md border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    aiScope === 'day'
                      ? 'border-[#141413] bg-[#141413] text-white'
                      : 'border-[#D8D5CC] bg-white text-[#141413] hover:bg-[#FAF9F6]'
                  }`}
                >
                  Sumár pre {selectedSummary?.labelShort}
                </button>
              </div>
            </div>

            {aiLoading && (
              <div className="py-10 text-center text-sm text-[#57554F]">
                Zostavujem redakčný prehľad z overených televíznych dát…
              </div>
            )}

            {!aiLoading && aiError && (
              <div className="mt-5 rounded-md border border-[#E5C9C9] bg-[#FDF6F6] p-4 text-sm text-[#7F1D1D]">
                <p className="font-semibold">AI sumár momentálne nie je dostupný</p>
                <p className="mt-1 text-xs">{aiError}</p>
              </div>
            )}

            {!aiLoading && !aiError && aiData && (
              <div className="mt-6 space-y-6">
                <div className="max-w-3xl">
                  <h3 className="font-serif text-xl font-semibold text-[#141413]">
                    {aiData.headline}
                  </h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-[#2D2C29]">
                    {aiData.overview}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                  {aiData.sections.map((section) => (
                    <div
                      key={section.title}
                      className="rounded-md border border-[#ECEAE3] bg-[#FAF9F6] p-4"
                    >
                      <h4 className="font-serif text-base font-semibold text-[#141413] border-b border-[#E5E3DC] pb-2">
                        {section.title}
                      </h4>
                      <ul className="mt-3 space-y-3">
                        {section.items.map((entry, idx) => (
                          <li key={`${entry.program}-${idx}`} className="text-sm">
                            <div className="flex items-center gap-1.5 text-xs text-[#68655E]">
                              <span className="font-semibold text-[#991B1B]">{entry.channel}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">{entry.dayAndTime}</span>
                            </div>
                            <p className="mt-0.5 font-semibold text-[#141413]">{entry.program}</p>
                            <p className="mt-0.5 text-xs leading-relaxed text-[#57554F]">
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

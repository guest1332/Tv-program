import { useCallback, useEffect, useState } from 'react';
import { BroadcastModal } from './components/BroadcastModal';
import { LiveNowSection } from './components/LiveNowSection';
import { PrintPreviewModal } from './components/PrintPreviewModal';
import { ProgramSummarySection } from './components/ProgramSummarySection';
import { ScheduleExplorer } from './components/ScheduleExplorer';
import { SourcesFooterSection } from './components/SourcesFooterSection';
import { TopBar, type AppView } from './components/TopBar';
import type { BroadcastItem, TvSchedulePayload } from './types/tv';
import type { PrintFilterConfig } from './utils/printPagination';

const FAVORITES_STORAGE_KEY = 'vysielanie7d_favorite_channels';
const SAVED_TIPS_STORAGE_KEY = 'vysielanie7d_saved_tips';

export default function App() {
  const [payload, setPayload] = useState<TvSchedulePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<AppView>('now');
  const [selectedDateKey, setSelectedDateKey] = useState<string>('');
  const [activeBroadcast, setActiveBroadcast] = useState<BroadcastItem | null>(null);
  const [printPreviewOpen, setPrintPreviewOpen] = useState(false);
  const [printInitialFilter, setPrintInitialFilter] = useState<Partial<PrintFilterConfig> | null>(null);

  const [favoriteChannelIds, setFavoriteChannelIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(FAVORITES_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : ['sk-jednotka', 'sk-markiza', 'sk-joj', 'cz-ct1'];
    } catch {
      return ['sk-jednotka', 'sk-markiza', 'sk-joj', 'cz-ct1'];
    }
  });

  const [savedBroadcastIds, setSavedBroadcastIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_TIPS_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const loadSchedule = useCallback(async (forceRefresh = false) => {
    if (forceRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const staticOnly = import.meta.env.VITE_STATIC_MODE === 'true';
      let data: unknown;

      if (!staticOnly) {
        const res = await fetch(forceRefresh ? '/api/schedule?refresh=1' : '/api/schedule');
        const ct = res.headers.get('content-type') || '';
        if (res.ok && ct.includes('application/json')) {
          data = await res.json();
        } else if (res.status === 404 || res.status === 405 || !ct.includes('application/json')) {
          const fallbackRes = await fetch(`./schedule.json?t=${Date.now()}`);
          if (!fallbackRes.ok) {
            throw new Error('Nepodarilo sa načítať overený TV program.');
          }
          data = await fallbackRes.json();
        } else {
          const errJson = await res.json().catch(() => null);
          throw new Error(errJson?.error || 'Nepodarilo sa načítať overený TV program.');
        }
      } else {
        const staticRes = await fetch(`./schedule.json?t=${Date.now()}`);
        if (!staticRes.ok) {
          throw new Error('Nepodarilo sa načítať statický TV program (schedule.json).');
        }
        data = await staticRes.json();
      }

      const typed = data as TvSchedulePayload;
      setPayload(typed);
      setSelectedDateKey((prev) =>
        prev && typed.days.some((d) => d.dateKey === prev)
          ? prev
          : typed.days[0]?.dateKey ?? ''
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Chyba pri načítaní TV programu.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadSchedule(false);
  }, [loadSchedule]);

  const handleToggleFavoriteChannel = (channelId: string) => {
    setFavoriteChannelIds((prev) => {
      const next = prev.includes(channelId)
        ? prev.filter((id) => id !== channelId)
        : [...prev, channelId];
      try {
        localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const handleToggleSavedBroadcast = (item: BroadcastItem) => {
    setSavedBroadcastIds((prev) => {
      const next = prev.includes(item.id)
        ? prev.filter((id) => id !== item.id)
        : [...prev, item.id];
      try {
        localStorage.setItem(SAVED_TIPS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const handleChangeView = (view: AppView) => {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleGoToProgram = (dateKey?: string) => {
    if (dateKey) setSelectedDateKey(dateKey);
    setActiveView('program');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FB] text-[#0F172A]">
      <TopBar
        activeView={activeView}
        onChangeView={handleChangeView}
        isRefreshing={refreshing}
        onRefresh={() => loadSchedule(true)}
        hasData={Boolean(payload)}
        onOpenPrintPreview={() => {
          setPrintInitialFilter(null);
          setPrintPreviewOpen(true);
        }}
      />

      {loading && !payload && (
        <main className="mx-auto max-w-[1360px] px-4 py-12 sm:px-6 lg:px-8">
          <div className="space-y-6 animate-pulse">
            <div className="h-10 w-2/3 rounded-lg bg-[#E2E8F0]" />
            <div className="h-5 w-1/2 rounded-md bg-[#E2E8F0]" />
            <div className="h-56 rounded-xl border border-[#E2E8F0] bg-white p-6" />
            <div className="grid grid-cols-1 gap-5 md:grid-cols-4">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="h-64 rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-3"
                >
                  <div className="h-5 w-3/4 rounded bg-[#E2E8F0]" />
                  <div className="h-4 w-full rounded bg-[#F1F5F9]" />
                  <div className="h-4 w-5/6 rounded bg-[#F1F5F9]" />
                  <div className="h-4 w-4/6 rounded bg-[#F1F5F9]" />
                </div>
              ))}
            </div>
          </div>
        </main>
      )}

      {error && !payload && (
        <main className="mx-auto max-w-2xl px-4 py-20 text-center">
          <h1 className="font-serif text-2xl font-semibold text-[#0F172A]">
            Nepodarilo sa načítať overený TV program
          </h1>
          <p className="mt-2 text-sm text-[#64748B]">{error}</p>
          <button
            type="button"
            onClick={() => loadSchedule(true)}
            className="mt-6 rounded-lg bg-[#0F172A] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#1E293B] cursor-pointer"
          >
            Skúsiť znova
          </button>
        </main>
      )}

      {payload && (
        <main className={`flex-1 ${printPreviewOpen ? 'print:hidden' : ''}`}>
          {error && (
            <div className="border-b border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-center text-xs font-medium text-[#991B1B]">
              Aktualizácia zlyhala: {error}. Zobrazujem posledný overený program.
            </div>
          )}

          {activeView === 'now' && (
            <LiveNowSection
              days={payload.days}
              channels={payload.channels}
              todayDateKey={payload.days[0]?.dateKey ?? selectedDateKey}
              broadcastsByDate={payload.broadcastsByDate}
              summariesByDate={payload.summariesByDate}
              totalChannels={payload.channels.length}
              generatedAtCet={payload.generatedAtCet}
              onOpenBroadcast={setActiveBroadcast}
              onGoToProgram={handleGoToProgram}
              onGoToSummary={() => handleChangeView('summary')}
              onOpenPrintPreview={() => {
                setPrintInitialFilter(null);
                setPrintPreviewOpen(true);
              }}
            />
          )}

          {activeView === 'program' && (
            <ScheduleExplorer
              days={payload.days}
              selectedDateKey={selectedDateKey}
              onSelectDay={setSelectedDateKey}
              channels={payload.channels}
              broadcastsByDate={payload.broadcastsByDate}
              favoriteChannelIds={favoriteChannelIds}
              onToggleFavoriteChannel={handleToggleFavoriteChannel}
              savedBroadcastIds={savedBroadcastIds}
              onOpenBroadcast={setActiveBroadcast}
              onOpenPrintPreview={(cfg) => {
                setPrintInitialFilter(cfg ?? null);
                setPrintPreviewOpen(true);
              }}
            />
          )}

          {activeView === 'summary' && (
            <ProgramSummarySection
              days={payload.days}
              selectedDateKey={selectedDateKey}
              onSelectDay={setSelectedDateKey}
              channels={payload.channels}
              broadcastsByDate={payload.broadcastsByDate}
              summariesByDate={payload.summariesByDate}
              weeklyHighlights={payload.weeklyHighlights}
              totalChannels={payload.channels.length}
              generatedAtCet={payload.generatedAtCet}
              onOpenBroadcast={setActiveBroadcast}
              onGoToProgram={handleGoToProgram}
            />
          )}
        </main>
      )}

      {payload && (
        <div className={printPreviewOpen ? 'print:hidden' : ''}>
          <SourcesFooterSection
            sources={payload.sources}
            generatedAtCet={payload.generatedAtCet}
          />
        </div>
      )}

      {payload && (
        <PrintPreviewModal
          isOpen={printPreviewOpen}
          onClose={() => setPrintPreviewOpen(false)}
          days={payload.days}
          selectedDateKey={selectedDateKey}
          channels={payload.channels}
          favoriteChannelIds={favoriteChannelIds}
          broadcastsByDate={payload.broadcastsByDate}
          summariesByDate={payload.summariesByDate}
          weeklyHighlights={payload.weeklyHighlights}
          initialFilter={printInitialFilter}
        />
      )}

      <BroadcastModal
        item={activeBroadcast}
        isSaved={activeBroadcast ? savedBroadcastIds.includes(activeBroadcast.id) : false}
        onToggleSave={handleToggleSavedBroadcast}
        onClose={() => setActiveBroadcast(null)}
      />
    </div>
  );
}

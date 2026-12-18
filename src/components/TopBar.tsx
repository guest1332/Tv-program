import { Printer, RefreshCw } from 'lucide-react';

export type AppView = 'now' | 'program' | 'summary';

interface TopBarProps {
  activeView: AppView;
  onChangeView: (view: AppView) => void;
  isRefreshing: boolean;
  onRefresh: () => void;
  onOpenPrintPreview?: () => void;
  hasData: boolean;
}

const NAV_ITEMS: Array<{ id: AppView; label: string; shortLabel: string }> = [
  { id: 'now', label: 'Práve v TV', shortLabel: 'Teraz' },
  { id: 'program', label: 'Program 7 dní', shortLabel: 'Program 7 dní' },
  { id: 'summary', label: 'Sumár a tipy', shortLabel: 'Sumár a tipy' },
];

export function TopBar({
  activeView,
  onChangeView,
  isRefreshing,
  onRefresh,
  onOpenPrintPreview,
  hasData,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white/92 backdrop-blur-md print:hidden">
      <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-4 px-4 py-2.5 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => onChangeView('now')}
          className="font-serif text-lg sm:text-xl font-semibold tracking-tight text-[#0F172A] hover:text-[#1D4ED8] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
        >
          TV Program CZ/SK
        </button>

        <nav
          aria-label="Hlavná navigácia"
          className="hidden md:flex items-center gap-1 rounded-lg bg-[#F1F5F9] p-1"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => onChangeView(item.id)}
                className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-[#0F172A] shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            aria-label="Obnoviť program"
            title="Obnoviť program"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A] disabled:opacity-60 transition-colors duration-150 cursor-pointer shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>

          {hasData && onOpenPrintPreview && (
            <button
              type="button"
              onClick={onOpenPrintPreview}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3 py-1.5 text-xs font-semibold text-white shadow-[0_1px_2px_rgba(29,78,216,0.25)] hover:bg-[#1E40AF] active:scale-[0.99] transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Printer className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Tlač / PDF na A4</span>
              <span className="sm:hidden">Tlač A4</span>
            </button>
          )}
        </div>
      </div>

      {/* Compact mobile 3-tab switcher */}
      <nav
        aria-label="Mobilná navigácia"
        className="grid md:hidden grid-cols-3 border-t border-[#F1F5F9] bg-white px-2"
      >
        {NAV_ITEMS.map((item) => {
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => onChangeView(item.id)}
              className={`relative py-2.5 text-center text-xs font-semibold transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                active ? 'text-[#1D4ED8]' : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              {item.shortLabel}
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-[#1D4ED8]"
                />
              )}
            </button>
          );
        })}
      </nav>
    </header>
  );
}

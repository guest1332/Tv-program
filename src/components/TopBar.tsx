import { RefreshCw } from 'lucide-react';

interface TopBarProps {
  isRefreshing: boolean;
  onRefresh: () => void;
}

export function TopBar({ isRefreshing, onRefresh }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white/88 backdrop-blur-md print:hidden">
      <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-8 px-4 py-3 sm:px-6 lg:px-8">
        <a
          href="#sumar"
          className="font-serif text-xl font-semibold tracking-tight text-[#0F172A] hover:text-[#1D4ED8] transition-colors duration-150 whitespace-nowrap shrink-0"
        >
          TV Program CZ/SK
        </a>

        <nav
          aria-label="Hlavná navigácia"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#475569]"
        >
          <a
            href="#sumar"
            className="hover:text-[#0F172A] hover:underline underline-offset-4 decoration-[#1D4ED8] decoration-2 transition-colors duration-150 whitespace-nowrap shrink-0"
          >
            Sumár týždňa
          </a>
          <a
            href="#teraz"
            className="hover:text-[#0F172A] hover:underline underline-offset-4 decoration-[#1D4ED8] decoration-2 transition-colors duration-150 whitespace-nowrap shrink-0"
          >
            Práve v TV
          </a>
          <a
            href="#program"
            className="hover:text-[#0F172A] hover:underline underline-offset-4 decoration-[#1D4ED8] decoration-2 transition-colors duration-150 whitespace-nowrap shrink-0"
          >
            Program 7 dní
          </a>
          <a
            href="#zdroje"
            className="hover:text-[#0F172A] hover:underline underline-offset-4 decoration-[#1D4ED8] decoration-2 transition-colors duration-150 whitespace-nowrap shrink-0"
          >
            Zdroje dát
          </a>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E293B] active:scale-[0.99] disabled:opacity-60 transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>{isRefreshing ? 'Obnovujem…' : 'Obnoviť program'}</span>
          </button>
        </div>
      </div>

      <nav
        aria-label="Mobilná navigácia"
        className="flex md:hidden items-center gap-5 overflow-x-auto border-t border-[#F1F5F9] px-4 py-2 text-xs font-medium text-[#475569] schedule-scroll"
      >
        <a href="#sumar" className="hover:text-[#0F172A] whitespace-nowrap shrink-0">
          Sumár týždňa
        </a>
        <a href="#teraz" className="hover:text-[#0F172A] whitespace-nowrap shrink-0">
          Práve v TV
        </a>
        <a href="#program" className="hover:text-[#0F172A] whitespace-nowrap shrink-0">
          Program 7 dní
        </a>
        <a href="#zdroje" className="hover:text-[#0F172A] whitespace-nowrap shrink-0">
          Zdroje dát
        </a>
      </nav>
    </header>
  );
}

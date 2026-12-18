import { RefreshCw } from 'lucide-react';

interface TopBarProps {
  isRefreshing: boolean;
  onRefresh: () => void;
}

export function TopBar({ isRefreshing, onRefresh }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#E5E3DC] bg-[#FAF9F6]/95 backdrop-blur-sm print:hidden">
      <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-8 px-4 py-3.5 sm:px-6 lg:px-8">
        <a
          href="#sumar"
          className="font-serif text-xl font-semibold tracking-tight text-[#141413] whitespace-nowrap shrink-0"
        >
          Vysielanie 7D
        </a>

        <nav
          aria-label="Hlavná navigácia"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#57554F]"
        >
          <a
            href="#sumar"
            className="hover:text-[#141413] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Sumár týždňa
          </a>
          <a
            href="#teraz"
            className="hover:text-[#141413] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Práve v TV
          </a>
          <a
            href="#program"
            className="hover:text-[#141413] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Program na 7 dní
          </a>
          <a
            href="#zdroje"
            className="hover:text-[#141413] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Overenie zdrojov
          </a>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="inline-flex items-center gap-2 rounded-md bg-[#141413] px-4 py-2 text-xs font-semibold text-[#FAF9F6] hover:bg-[#2A2926] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#991B1B]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>{isRefreshing ? 'Overujem…' : 'Obnoviť program'}</span>
          </button>
        </div>
      </div>
      <div className="flex md:hidden items-center gap-4 overflow-x-auto border-t border-[#ECEAE3] px-4 py-2 text-xs font-medium text-[#57554F] schedule-scroll">
        <a href="#sumar" className="hover:text-[#141413] whitespace-nowrap shrink-0">
          Sumár týždňa
        </a>
        <a href="#teraz" className="hover:text-[#141413] whitespace-nowrap shrink-0">
          Práve v TV
        </a>
        <a href="#program" className="hover:text-[#141413] whitespace-nowrap shrink-0">
          Program na 7 dní
        </a>
        <a href="#zdroje" className="hover:text-[#141413] whitespace-nowrap shrink-0">
          Zdroje
        </a>
      </div>
      <div className="flex md:hidden items-center gap-4 overflow-x-auto border-t border-[#ECEAE3] px-4 py-2 text-xs font-medium text-[#57554F] schedule-scroll">
        <a href="#sumar" className="hover:text-[#141413] whitespace-nowrap shrink-0">
          Sumár týždňa
        </a>
        <a href="#teraz" className="hover:text-[#141413] whitespace-nowrap shrink-0">
          Práve v TV
        </a>
        <a href="#program" className="hover:text-[#141413] whitespace-nowrap shrink-0">
          Program na 7 dní
        </a>
        <a href="#zdroje" className="hover:text-[#141413] whitespace-nowrap shrink-0">
          Zdroje
        </a>
      </div>
    </header>
  );
}

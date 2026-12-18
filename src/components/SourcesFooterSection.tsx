import { useState } from 'react';
import { ChevronDown, ChevronUp, ExternalLink, ShieldCheck } from 'lucide-react';
import type { SourceVerificationRecord } from '../types/tv';

interface SourcesFooterSectionProps {
  sources: SourceVerificationRecord[];
  generatedAtCet: string;
}

export function SourcesFooterSection({ sources, generatedAtCet }: SourcesFooterSectionProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <footer
      id="zdroje"
      className="border-t border-[#E2E8F0] bg-white py-5 print:hidden"
    >
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between text-xs text-[#64748B]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-medium text-[#0F172A]">TV Program CZ/SK</span>
            <span aria-hidden="true">·</span>
            <span>Europe/Bratislava (CET/CEST)</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-[#475569] inline-flex items-center gap-1 font-medium">
              <ShieldCheck className="h-3.5 w-3.5 text-[#047857]" />
              <span>Aktualizované {generatedAtCet}</span>
            </span>
          </div>

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            className="inline-flex items-center gap-1.5 self-start sm:self-auto font-medium text-[#475569] hover:text-[#1D4ED8] transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>Odkiaľ sú dáta ({sources.length})</span>
            {expanded ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        {expanded && (
          <div className="mt-4 overflow-x-auto rounded-xl border border-[#E2E8F0] bg-white schedule-scroll">
            <table className="w-full min-w-[640px] border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#475569]">
                  <th className="px-4 py-2.5">Zdroj dát</th>
                  <th className="px-4 py-2.5">Stav</th>
                  <th className="px-4 py-2.5 text-right">Stanice</th>
                  <th className="px-4 py-2.5 text-right">Relácie</th>
                  <th className="px-4 py-2.5 text-right">Odozva</th>
                  <th className="px-4 py-2.5">Poznámka</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {sources.map((src) => (
                  <tr key={src.id} className="hover:bg-[#F8FAFC] transition-colors duration-150">
                    <td className="px-4 py-2.5 font-medium text-[#0F172A]">
                      <a
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 hover:text-[#1D4ED8] hover:underline underline-offset-2"
                      >
                        <span>{src.name}</span>
                        <ExternalLink className="h-3.5 w-3.5 text-[#94A3B8]" />
                      </a>
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                          src.status === 'ok'
                            ? 'text-[#047857]'
                            : src.status === 'partial'
                              ? 'text-[#B45309]'
                              : 'text-[#B91C1C]'
                        }`}
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        <span>
                          {src.status === 'ok'
                            ? 'Overené'
                            : src.status === 'partial'
                              ? 'Čiastočne'
                              : 'Nedostupné'}
                        </span>
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#0F172A]">
                      {src.channelsCount}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#0F172A]">
                      {src.itemsCount.toLocaleString('sk-SK')}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#64748B]">
                      {src.latencyMs} ms
                    </td>
                    <td className="px-4 py-2.5 text-xs text-[#64748B]">{src.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="border-t border-[#F1F5F9] px-4 py-2.5 text-[11px] text-[#64748B]">
              Všetky vysielacie časy pochádzajú z verejných programových rozhraní s krížovým overením. Zmeny programu vyhradené vysielateľmi.
            </p>
          </div>
        )}
      </div>
    </footer>
  );
}

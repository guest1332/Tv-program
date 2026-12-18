import { ExternalLink, ShieldCheck } from 'lucide-react';
import type { SourceVerificationRecord } from '../types/tv';

interface SourcesFooterSectionProps {
  sources: SourceVerificationRecord[];
  generatedAtCet: string;
}

export function SourcesFooterSection({ sources, generatedAtCet }: SourcesFooterSectionProps) {
  return (
    <section id="zdroje" className="border-t border-[#E2E8F0] bg-white py-12">
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-serif text-2xl font-semibold tracking-tight text-[#0F172A]">
              Overenie zdrojov a metodika dát
            </h2>
            <p className="mt-1.5 text-sm text-[#64748B] max-w-2xl leading-relaxed">
              Všetky vysielacie časy pochádzajú z verejných programových rozhraní s krížovým overením pre pásmo Europe/Bratislava.
            </p>
          </div>
          <p className="font-mono text-xs tabular-nums text-[#64748B] shrink-0">
            Aktualizované {generatedAtCet}
          </p>
        </div>

        <div className="mt-6 overflow-x-auto rounded-xl border border-[#E2E8F0] bg-white">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#475569]">
                <th className="px-4 py-3">Zdroj dát</th>
                <th className="px-4 py-3">Stav</th>
                <th className="px-4 py-3 text-right">Stanice</th>
                <th className="px-4 py-3 text-right">Relácie</th>
                <th className="px-4 py-3 text-right">Odozva</th>
                <th className="px-4 py-3">Poznámka</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {sources.map((src) => (
                <tr key={src.id} className="hover:bg-[#F8FAFC] transition-colors duration-150">
                  <td className="px-4 py-3 font-medium text-[#0F172A]">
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
                  <td className="px-4 py-3">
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
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-[#0F172A]">
                    {src.channelsCount}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-[#0F172A]">
                    {src.itemsCount.toLocaleString('sk-SK')}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-[#64748B]">
                    {src.latencyMs} ms
                  </td>
                  <td className="px-4 py-3 text-xs text-[#64748B]">{src.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <footer className="mt-8 flex flex-col gap-2 border-t border-[#E2E8F0] pt-6 text-xs text-[#64748B] sm:flex-row sm:items-center sm:justify-between">
          <p>TV Program CZ/SK · Overený 7-dňový prehľad s tlačou na A4</p>
          <p>Europe/Bratislava (CET/CEST) · Zmeny programu vyhradené vysielateľmi</p>
        </footer>
      </div>
    </section>
  );
}

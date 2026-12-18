import { ExternalLink, ShieldCheck } from 'lucide-react';
import type { SourceVerificationRecord } from '../types/tv';

interface SourcesFooterSectionProps {
  sources: SourceVerificationRecord[];
  generatedAtCet: string;
}

export function SourcesFooterSection({ sources, generatedAtCet }: SourcesFooterSectionProps) {
  return (
    <section id="zdroje" className="border-t border-[#E5E3DC] bg-[#F4F2EC] py-12">
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[#141413]">
              Overenie zdrojov a metodika dát
            </h2>
            <p className="mt-1 text-sm text-[#57554F] max-w-2xl">
              Program nie je generovaný odhadom. Každá stanica a vysielací čas pochádza z priameho serverového dopytu na verejné programové rozhrania s krížovým overením časov v pásme Europe/Bratislava.
            </p>
          </div>
          <p className="font-mono text-xs tabular-nums text-[#68655E]">
            Posledné overenie: {generatedAtCet}
          </p>
        </div>

        <div className="mt-6 overflow-x-auto rounded-lg border border-[#E5E3DC] bg-white">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#ECEAE3] bg-[#FAF9F6] text-xs font-semibold text-[#57554F]">
                <th className="px-4 py-3">Zdroj dát</th>
                <th className="px-4 py-3">Stav overenia</th>
                <th className="px-4 py-3 text-right">Stanice</th>
                <th className="px-4 py-3 text-right">Relácie</th>
                <th className="px-4 py-3 text-right">Odozva</th>
                <th className="px-4 py-3">Poznámka ku krížovému overeniu</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECEAE3]">
              {sources.map((src) => (
                <tr key={src.id} className="hover:bg-[#FAF9F6]/70">
                  <td className="px-4 py-3 font-medium text-[#141413]">
                    <a
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 hover:text-[#991B1B] hover:underline"
                    >
                      <span>{src.name}</span>
                      <ExternalLink className="h-3.5 w-3.5 text-[#68655E]" />
                    </a>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                        src.status === 'ok'
                          ? 'text-[#166534]'
                          : src.status === 'partial'
                            ? 'text-[#B45309]'
                            : 'text-[#991B1B]'
                      }`}
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>
                        {src.status === 'ok'
                          ? 'Overené'
                          : src.status === 'partial'
                            ? 'Čiastočne načítané'
                            : 'Nedostupné'}
                      </span>
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-[#141413]">
                    {src.channelsCount}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-[#141413]">
                    {src.itemsCount.toLocaleString('sk-SK')}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-[#57554F]">
                    {src.latencyMs} ms
                  </td>
                  <td className="px-4 py-3 text-xs text-[#57554F]">{src.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <footer className="mt-8 flex flex-col gap-2 border-t border-[#E5E3DC] pt-6 text-xs text-[#68655E] sm:flex-row sm:items-center sm:justify-between">
          <p>Vysielanie 7D · Prehľad slovenských a českých TV staníc na 7 dní</p>
          <p>Časové pásmo: Europe/Bratislava (CET/CEST) · Zmeny vyhradené vysielateľmi</p>
        </footer>
      </div>
    </section>
  );
}

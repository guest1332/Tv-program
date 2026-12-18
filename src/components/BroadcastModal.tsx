import { useEffect, useState } from 'react';
import { Bookmark, CalendarPlus, ExternalLink, ShieldCheck, X } from 'lucide-react';
import type { BroadcastItem } from '../types/tv';

interface BroadcastModalProps {
  item: BroadcastItem | null;
  isSaved: boolean;
  onToggleSave: (item: BroadcastItem) => void;
  onClose: () => void;
}

function downloadIcsReminder(item: BroadcastItem) {
  const formatIcsDate = (iso: string) =>
    iso.replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

  const escapeText = (txt: string) =>
    txt.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');

  const icsContent = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Vysielanie 7D//SK CZ TV Guide//SK',
    'BEGIN:VEVENT',
    `UID:${item.id}@vysielanie7d`,
    `DTSTAMP:${formatIcsDate(new Date().toISOString())}`,
    `DTSTART:${formatIcsDate(item.startIso)}`,
    `DTEND:${formatIcsDate(item.stopIso)}`,
    `SUMMARY:${escapeText(`${item.title} (${item.channelName})`)}`,
    `DESCRIPTION:${escapeText(item.description || `${item.genreRaw} na stanici ${item.channelName}`)}`,
    `URL:${item.sourceUrl}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${item.channelName.toLowerCase().replace(/\s+/g, '-')}-${item.startTime.replace(':', '')}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function BroadcastModal({
  item,
  isSaved,
  onToggleSave,
  onClose,
}: BroadcastModalProps) {
  const [fetchedDescription, setFetchedDescription] = useState<string>('');
  const [loadingDetail, setLoadingDetail] = useState(false);

  useEffect(() => {
    setFetchedDescription('');
    if (
      !item ||
      item.description ||
      !item.detailFetchUrl ||
      import.meta.env.VITE_STATIC_MODE === 'true'
    ) {
      setLoadingDetail(false);
      return;
    }

    let cancelled = false;
    setLoadingDetail(true);
    fetch(`/api/programme-detail?url=${encodeURIComponent(item.detailFetchUrl)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.description) {
          setFetchedDescription(data.description);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingDetail(false);
      });

    return () => {
      cancelled = true;
    };
  }, [item]);

  useEffect(() => {
    if (!item) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [item, onClose]);

  if (!item) return null;

  const displayDescription = item.description || fetchedDescription;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="broadcast-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[90dvh] overflow-y-auto overscroll-contain rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-7 text-[#0F172A] shadow-[0_20px_50px_-12px_rgba(15,23,42,0.22)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#F1F5F9] pb-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
              <span className="font-semibold text-[#1D4ED8]">{item.channelName}</span>
              <span aria-hidden="true">·</span>
              <span>{item.country === 'SK' ? 'Slovenská stanica' : 'Česká stanica'}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-[#334155]">
                {item.dateKey} · {item.startTime} – {item.stopTime} CET
              </span>
            </div>
            <h3
              id="broadcast-modal-title"
              className="mt-2 font-serif text-2xl font-semibold leading-snug text-[#0F172A] text-balance"
            >
              {item.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zavrieť detail relácie"
            className="rounded-lg p-2 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] transition-colors cursor-pointer shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569]">
            <span>Žáner: {item.genreRaw}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">Trvanie: {item.durationMin} min</span>
            {item.isPremiere && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-[#1D4ED8]">Premiéra</span>
              </>
            )}
          </div>

          <div className="min-h-[68px] text-[15px] leading-relaxed text-[#334155]">
            {loadingDetail ? (
              <p className="text-sm text-[#64748B]">Načítavam podrobný popis z overeného zdroja…</p>
            ) : displayDescription ? (
              <p>{displayDescription}</p>
            ) : (
              <p className="text-sm text-[#64748B]">
                Podrobný textový popis pre túto reláciu nebol v zdrojovom katalógu zverejnený. Vysielací čas a zaradenie sú overené.
              </p>
            )}
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-xs text-[#475569]">
            <div className="flex items-center gap-2 font-medium text-[#0F172A]">
              <ShieldCheck className="h-4 w-4 text-[#047857] shrink-0" />
              <span>Overené zdroje: {item.verifiedBy.join(' + ')}</span>
            </div>
            <p className="mt-1 text-[#64748B]">
              Všetky časy sú uvádzané v stredoeurópskom čase (Europe/Bratislava).
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#F1F5F9] pt-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onToggleSave(item)}
              className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isSaved
                  ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white'
                  : 'border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-[#F8FAFC]'
              }`}
            >
              <Bookmark className="h-3.5 w-3.5" />
              <span>{isSaved ? 'Uložené v tipoch' : 'Uložiť medzi tipy'}</span>
            </button>

            <button
              type="button"
              onClick={() => downloadIcsReminder(item)}
              className="inline-flex items-center gap-2 rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <CalendarPlus className="h-3.5 w-3.5" />
              <span>Pridať do kalendára</span>
            </button>
          </div>

          <a
            href={item.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] hover:underline underline-offset-2 whitespace-nowrap shrink-0"
          >
            <span>Overiť zdroj</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
}

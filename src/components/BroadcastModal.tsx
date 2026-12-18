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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="broadcast-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[90dvh] overflow-y-auto overscroll-contain rounded-lg border border-[#D8D5CC] bg-[#FFFFFF] p-5 sm:p-7 text-[#141413]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#ECEAE3] pb-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#68655E]">
              <span className="font-semibold text-[#991B1B]">{item.channelName}</span>
              <span aria-hidden="true">·</span>
              <span>{item.country === 'SK' ? 'Slovenská stanica' : 'Česká stanica'}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {item.dateKey} · {item.startTime} – {item.stopTime} CET
              </span>
            </div>
            <h3
              id="broadcast-modal-title"
              className="mt-2 font-serif text-2xl font-semibold leading-snug text-[#141413] text-balance"
            >
              {item.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zavrieť detail relácie"
            className="rounded-md p-2 text-[#68655E] hover:bg-[#F3F1EC] hover:text-[#141413] transition-colors cursor-pointer shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#57554F]">
            <span>Žáner: {item.genreRaw}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">Trvanie: {item.durationMin} min</span>
            {item.isPremiere && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-[#991B1B]">Premiéra</span>
              </>
            )}
          </div>

          <div className="min-h-[68px] text-[15px] leading-relaxed text-[#2D2C29]">
            {loadingDetail ? (
              <p className="text-sm text-[#68655E]">Načítavam podrobný popis z overeného zdroja…</p>
            ) : displayDescription ? (
              <p>{displayDescription}</p>
            ) : (
              <p className="text-sm text-[#68655E]">
                Podrobný textový popis pre túto reláciu nebol v zdrojovom katalógu zverejnený. Vysielací čas a zaradenie sú overené.
              </p>
            )}
          </div>

          <div className="rounded-md border border-[#ECEAE3] bg-[#FAF9F6] px-4 py-3 text-xs text-[#57554F]">
            <div className="flex items-center gap-2 font-medium text-[#141413]">
              <ShieldCheck className="h-4 w-4 text-[#166534] shrink-0" />
              <span>Overené zdroje: {item.verifiedBy.join(' + ')}</span>
            </div>
            <p className="mt-1 text-[#68655E]">
              Všetky časy sú uvádzané v stredoeurópskom čase (Europe/Bratislava).
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#ECEAE3] pt-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onToggleSave(item)}
              className={`inline-flex items-center gap-2 rounded-md border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isSaved
                  ? 'border-[#991B1B] bg-[#991B1B] text-white'
                  : 'border-[#D8D5CC] bg-white text-[#141413] hover:bg-[#F3F1EC]'
              }`}
            >
              <Bookmark className="h-3.5 w-3.5" />
              <span>{isSaved ? 'Uložené v tipoch' : 'Uložiť medzi tipy'}</span>
            </button>

            <button
              type="button"
              onClick={() => downloadIcsReminder(item)}
              className="inline-flex items-center gap-2 rounded-md border border-[#D8D5CC] bg-white px-3.5 py-2 text-xs font-semibold text-[#141413] hover:bg-[#F3F1EC] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <CalendarPlus className="h-3.5 w-3.5" />
              <span>Pridať do kalendára (.ics)</span>
            </button>
          </div>

          <a
            href={item.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#991B1B] hover:underline whitespace-nowrap shrink-0"
          >
            <span>Overiť na stránke zdroja</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
}

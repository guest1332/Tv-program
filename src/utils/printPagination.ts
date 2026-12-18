import type {
  BroadcastItem,
  ChannelMeta,
  CountryCode,
  DayMeta,
  DaySummary,
  WeeklyHighlights,
} from '../types/tv';

export const MAIN_CHANNEL_IDS = [
  'sk-jednotka',
  'sk-dvojka',
  'sk-markiza',
  'sk-joj',
  'sk-dajto',
  'sk-doma',
  'cz-ct1',
  'cz-ct2',
  'cz-nova',
  'cz-prima',
  'cz-nova-cinema',
  'cz-ct-sport',
] as const;

export const FLAGSHIP_6_IDS = [
  'sk-jednotka',
  'sk-markiza',
  'sk-joj',
  'cz-ct1',
  'cz-nova',
  'cz-prima',
] as const;

export type PrintCurateMode = 'curated' | 'all';

export interface PrintFilterConfig {
  channelIds: string[];
  dateKeys: string[];
  hourFrom: number; // 0..23
  hourTo: number; // 1..24
  curateMode: PrintCurateMode;
  includeSummaryPage: boolean;
}

export interface PrintChannelChunk {
  channel: ChannelMeta;
  continuationLabel?: string;
  items: BroadcastItem[];
  estimatedMm: number;
}

export interface PrintFlowGroup {
  dayKey: string;
  dayBanner?: string;
  sectionTitle: string;
  rows: PrintChannelChunk[][];
}

export interface PrimeTimeMatrixRow {
  day: DayMeta;
  cells: Array<{
    channel: ChannelMeta;
    item: BroadcastItem | null;
  }>;
}

export interface PrintPage {
  pageNumber: number;
  totalPages: number;
  kind: 'summary' | 'flow';
  headerTitle: string;
  headerSubtitle: string;
  flowGroups?: PrintFlowGroup[];
  summaryScope?: 'week' | 'day';
  days?: DayMeta[];
  summariesByDate?: Record<string, DaySummary>;
  weeklyHighlights?: WeeklyHighlights;
  selectedDateKey?: string;
  primeTimeMatrix?: {
    channels: ChannelMeta[];
    rows: PrimeTimeMatrixRow[];
  };
}

function getStartMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  return Number(hStr) * 60 + Number(mStr);
}

export function filterByHourRange(
  items: BroadcastItem[],
  hourFrom: number,
  hourTo: number
): BroadcastItem[] {
  const minFrom = hourFrom * 60;
  const minTo = hourTo * 60;
  return items.filter((item) => {
    const mins = getStartMinutes(item.startTime);
    if (hourFrom < hourTo) {
      return mins >= minFrom && mins < minTo;
    }
    return mins >= minFrom || mins < minTo;
  });
}

function scoreBroadcastImportance(item: BroadcastItem): number {
  const mins = getStartMinutes(item.startTime);
  if (item.durationMin < 15 && item.genreKey !== 'spravy') return 1;

  let score = 10;
  if (mins >= 19 * 60 + 30 && mins <= 22 * 60 + 30) score += 100;
  else if (mins >= 17 * 60 && mins < 19 * 60 + 30) score += 65;
  else if (mins > 22 * 60 + 30) score += 35;
  else if (mins >= 8 * 60) score += 15;

  if (item.genreKey === 'film') score += 35;
  if (item.genreKey === 'sport') score += 30;
  if (item.genreKey === 'spravy' && mins >= 18 * 60 + 45 && mins <= 20 * 60) score += 35;
  if (item.genreKey === 'dokument' && item.durationMin >= 40) score += 20;
  if (item.genreKey === 'deti' && /rozprávk|pohádk|vianoc|vánoč/i.test(item.title)) score += 25;
  if (item.isPremiere) score += 15;
  if (item.durationMin >= 70) score += 20;
  else if (item.durationMin >= 45) score += 10;

  return score;
}

export function selectCuratedChannelItems(
  items: BroadcastItem[],
  maxCount = 8,
  allowEarlyMorning = false
): BroadcastItem[] {
  const pool = allowEarlyMorning
    ? items
    : items.filter((i) => Number(i.startTime.slice(0, 2)) >= 7);

  if (pool.length <= maxCount) {
    return pool;
  }

  const scored = pool.map((item) => ({ item, score: scoreBroadcastImportance(item) }));
  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.item.startIso.localeCompare(b.item.startIso);
  });

  return scored
    .slice(0, maxCount)
    .map((x) => x.item)
    .sort((a, b) => a.startIso.localeCompare(b.startIso));
}

function estimateSingleLineCount(title: string, colWidthChars: number): number {
  if (title.length <= colWidthChars) return 1;
  if (title.length <= colWidthChars * 2) return 2;
  return 3;
}

function estimateChunkMm(items: BroadcastItem[], isSingleWideRow = false): number {
  if (isSingleWideRow) {
    // Full-width single-channel card renders items in a 2-column internal table
    const half = Math.ceil(items.length / 2);
    const maxColItems = items.slice(0, half);
    const linesMm = maxColItems.reduce(
      (acc, it) => acc + estimateSingleLineCount(it.title, 34) * 3.1 + 0.7,
      0
    );
    return 8 + linesMm;
  }
  const linesMm = items.reduce(
    (acc, it) => acc + estimateSingleLineCount(it.title, 23) * 3.1 + 0.7,
    0
  );
  return 8.5 + linesMm;
}

function chunkIntoBalancedRows(chunks: PrintChannelChunk[]): PrintChannelChunk[][] {
  if (chunks.length === 0) return [];
  const rows: PrintChannelChunk[][] = [];
  for (let i = 0; i < chunks.length; i += 3) {
    rows.push(chunks.slice(i, i + 3));
  }
  // If the last row is a single orphan card and has <= 16 items, re-estimate as a 2-col wide card
  const last = rows[rows.length - 1];
  if (last.length === 1) {
    last[0] = {
      ...last[0],
      estimatedMm: estimateChunkMm(last[0].items, true),
    };
  }
  return rows;
}

function measureRowMm(row: PrintChannelChunk[]): number {
  return Math.max(...row.map((c) => c.estimatedMm));
}

interface PendingSection {
  dayKey: string;
  dayLabel: string;
  sectionTitle: string;
  rows: PrintChannelChunk[][];
}

function packSectionsContinuously(
  sections: PendingSection[],
  subtitle: string
): Array<Omit<PrintPage, 'pageNumber' | 'totalPages'>> {
  // A4 portrait (297mm) - 18mm @page margins = 279mm total; minus header (12mm) & footer (8mm) & safety (14mm) = 245mm body budget
  const MAX_BODY_MM = 242;
  const DAY_BANNER_MM = 7.5;
  const SECTION_LABEL_MM = 4.5;
  const ROW_GAP_MM = 2.2;
  const GROUP_GAP_MM = 3.5;

  const pages: Array<Omit<PrintPage, 'pageNumber' | 'totalPages'>> = [];

  let curGroups: PrintFlowGroup[] = [];
  let curMm = 0;
  let lastDayKeyOnPage = '';
  let lastGroupOnPage: PrintFlowGroup | null = null;

  const flushPage = () => {
    if (curGroups.length === 0) return;
    const uniqueDays = Array.from(
      new Set(curGroups.map((g) => (g.dayBanner ?? '').replace(' (pokrač.)', '')).filter(Boolean))
    );
    const firstBanner = (curGroups[0].dayBanner ?? curGroups[0].dayKey).replace(' (pokrač.)', '');
    const lastBanner = (curGroups[curGroups.length - 1].dayBanner ?? firstBanner).replace(
      ' (pokrač.)',
      ''
    );

    const headerTitle =
      uniqueDays.length <= 1 ? firstBanner : `${firstBanner} — ${lastBanner}`;

    pages.push({
      kind: 'flow',
      headerTitle,
      headerSubtitle: subtitle,
      flowGroups: curGroups,
    });
    curGroups = [];
    curMm = 0;
    lastDayKeyOnPage = '';
    lastGroupOnPage = null;
  };

  for (const sec of sections) {
    let rowIdx = 0;
    let isContinuation = false;

    while (rowIdx < sec.rows.length) {
      const firstRowMm = measureRowMm(sec.rows[rowIdx]);
      const needsDayBanner = lastDayKeyOnPage !== sec.dayKey;
      const overheadMm =
        (curGroups.length > 0 ? GROUP_GAP_MM : 0) +
        (needsDayBanner ? DAY_BANNER_MM : 0) +
        SECTION_LABEL_MM;

      // If even header + 1 row won't fit in remaining space on this page, start a fresh A4 page
      if (curGroups.length > 0 && curMm + overheadMm + firstRowMm > MAX_BODY_MM) {
        flushPage();
        continue;
      }

      const dayBannerText =
        lastDayKeyOnPage !== sec.dayKey
          ? isContinuation
            ? `${sec.dayLabel} (pokrač.)`
            : sec.dayLabel
          : undefined;

      const sectionTitle =
        isContinuation && !dayBannerText
          ? `${sec.sectionTitle} (pokrač.)`
          : isContinuation
            ? `${sec.sectionTitle} (pokrač.)`
            : sec.sectionTitle;

      const group: PrintFlowGroup = {
        dayKey: sec.dayKey,
        dayBanner: dayBannerText,
        sectionTitle,
        rows: [],
      };

      curMm += overheadMm;
      lastDayKeyOnPage = sec.dayKey;

      // Pack as many rows from this section as fit inside MAX_BODY_MM
      while (rowIdx < sec.rows.length) {
        const r = sec.rows[rowIdx];
        const rMm = measureRowMm(r) + (group.rows.length > 0 ? ROW_GAP_MM : 0);
        if (group.rows.length > 0 && curMm + rMm > MAX_BODY_MM) {
          break;
        }
        group.rows.push(r);
        curMm += rMm;
        rowIdx++;
      }

      // Avoid duplicate adjacent same-section containers
      if (
        lastGroupOnPage &&
        lastGroupOnPage.dayKey === group.dayKey &&
        lastGroupOnPage.sectionTitle === group.sectionTitle &&
        !group.dayBanner
      ) {
        lastGroupOnPage.rows.push(...group.rows);
      } else {
        curGroups.push(group);
        lastGroupOnPage = group;
      }

      if (rowIdx < sec.rows.length) {
        isContinuation = true;
        flushPage();
      }
    }
  }

  flushPage();
  return pages;
}

function buildPrimeTimeMatrix(
  targetDays: DayMeta[],
  targetChannels: ChannelMeta[],
  broadcastsByDate: Record<string, Record<string, BroadcastItem[]>>
): { channels: ChannelMeta[]; rows: PrimeTimeMatrixRow[] } | undefined {
  if (targetDays.length === 0 || targetChannels.length === 0) return undefined;

  const flagshipOrder = new Map<string, number>(
    FLAGSHIP_6_IDS.map((id, idx) => [id, idx])
  );

  // Pick up to 6 flagship channels from the user's selected channels (or first 6 selected)
  const sortedForMatrix = [...targetChannels].sort((a, b) => {
    const ia = flagshipOrder.has(a.id) ? flagshipOrder.get(a.id)! : 99;
    const ib = flagshipOrder.has(b.id) ? flagshipOrder.get(b.id)! : 99;
    if (ia !== ib) return ia - ib;
    return 0;
  });
  const matrixChannels = sortedForMatrix.slice(0, 6);

  const rows: PrimeTimeMatrixRow[] = targetDays.map((day) => {
    const bucket = broadcastsByDate[day.dateKey] ?? {};
    const cells = matrixChannels.map((ch) => {
      const list = bucket[ch.id] ?? [];
      const primeCandidates = list.filter((it) => {
        const mins = getStartMinutes(it.startTime);
        return mins >= 19 * 60 + 45 && mins <= 22 * 60 && it.durationMin >= 25;
      });
      const best =
        primeCandidates.find((it) => getStartMinutes(it.startTime) >= 20 * 60) ??
        primeCandidates[0] ??
        null;
      return { channel: ch, item: best };
    });
    return { day, cells };
  });

  return { channels: matrixChannels, rows };
}

export function buildPaginatedPrintPages(params: {
  config: PrintFilterConfig;
  days: DayMeta[];
  channels: ChannelMeta[];
  broadcastsByDate: Record<string, Record<string, BroadcastItem[]>>;
  summariesByDate: Record<string, DaySummary>;
  weeklyHighlights: WeeklyHighlights;
}): PrintPage[] {
  const {
    config,
    days,
    channels,
    broadcastsByDate,
    summariesByDate,
    weeklyHighlights,
  } = params;

  const selectedDaySet = new Set(config.dateKeys);
  const selectedChannelSet = new Set(config.channelIds);

  const targetDays = days.filter((d) => selectedDaySet.has(d.dateKey));
  const targetChannels = channels.filter((c) => selectedChannelSet.has(c.id));

  const formatHour = (h: number) => `${String(h).padStart(2, '0')}:00`;
  const timeRangeLabel = `${formatHour(config.hourFrom)} – ${formatHour(config.hourTo)}`;

  const rawPages: Array<Omit<PrintPage, 'pageNumber' | 'totalPages'>> = [];

  if (config.includeSummaryPage && targetDays.length > 0 && targetChannels.length > 0) {
    const isSingleDay = targetDays.length === 1;
    rawPages.push({
      kind: 'summary',
      headerTitle: isSingleDay
        ? `Sumár dňa: ${targetDays[0].labelFull}`
        : `Sumár TV programov (${targetDays[0].labelShort} – ${targetDays[targetDays.length - 1].labelShort})`,
      headerSubtitle: `${targetChannels.length} vybraných staníc · Časové okno ${timeRangeLabel} CET`,
      summaryScope: isSingleDay ? 'day' : 'week',
      days: targetDays,
      summariesByDate,
      weeklyHighlights,
      selectedDateKey: targetDays[0].dateKey,
      primeTimeMatrix: buildPrimeTimeMatrix(targetDays, targetChannels, broadcastsByDate),
    });
  }

  // Dynamic curation cap per channel: keeps high-importance shows crisp while maximizing density
  const curatedMaxPerChannel =
    targetChannels.length <= 6 ? 12 : targetChannels.length <= 12 ? 8 : 7;

  const subtitle =
    config.curateMode === 'curated'
      ? `Kľúčové relácie (${timeRangeLabel} CET) · ${targetChannels.length} staníc`
      : `Kompletný program (${timeRangeLabel} CET) · ${targetChannels.length} staníc`;

  const pendingSections: PendingSection[] = [];

  for (const day of targetDays) {
    const bucket = broadcastsByDate[day.dateKey] ?? {};

    const buildCountryChunks = (code: CountryCode): PrintChannelChunk[] => {
      const chList = targetChannels.filter((c) => c.country === code);
      const chunks: PrintChannelChunk[] = [];

      for (const ch of chList) {
        const hourFiltered = filterByHourRange(
          bucket[ch.id] ?? [],
          config.hourFrom,
          config.hourTo
        );
        if (hourFiltered.length === 0) continue;

        if (config.curateMode === 'curated') {
          const curated = selectCuratedChannelItems(
            hourFiltered,
            curatedMaxPerChannel,
            config.hourFrom < 7
          );
          if (curated.length > 0) {
            chunks.push({
              channel: ch,
              items: curated,
              estimatedMm: estimateChunkMm(curated, false),
            });
          }
        } else {
          // Split dense channels into ~32-item continuations so every single chunk fits cleanly in A4
          const MAX_ITEMS_PER_CHUNK = 32;
          if (hourFiltered.length <= MAX_ITEMS_PER_CHUNK) {
            chunks.push({
              channel: ch,
              items: hourFiltered,
              estimatedMm: estimateChunkMm(hourFiltered, false),
            });
          } else {
            const totalParts = Math.ceil(hourFiltered.length / MAX_ITEMS_PER_CHUNK);
            for (let p = 0; p < totalParts; p++) {
              const slice = hourFiltered.slice(
                p * MAX_ITEMS_PER_CHUNK,
                (p + 1) * MAX_ITEMS_PER_CHUNK
              );
              chunks.push({
                channel: ch,
                continuationLabel: `${p + 1}/${totalParts}`,
                items: slice,
                estimatedMm: estimateChunkMm(slice, false),
              });
            }
          }
        }
      }
      return chunks;
    };

    const skChunks = buildCountryChunks('SK');
    const czChunks = buildCountryChunks('CZ');

    if (skChunks.length > 0) {
      pendingSections.push({
        dayKey: day.dateKey,
        dayLabel: day.labelFull,
        sectionTitle: 'Slovenské stanice',
        rows: chunkIntoBalancedRows(skChunks),
      });
    }
    if (czChunks.length > 0) {
      pendingSections.push({
        dayKey: day.dateKey,
        dayLabel: day.labelFull,
        sectionTitle: 'České stanice',
        rows: chunkIntoBalancedRows(czChunks),
      });
    }
  }

  rawPages.push(...packSectionsContinuously(pendingSections, subtitle));

  const totalPages = rawPages.length;
  return rawPages.map((p, idx) => ({
    ...p,
    pageNumber: idx + 1,
    totalPages,
  }));
}

export function generateStandalonePrintableHtml(
  pages: PrintPage[],
  title: string
): string {
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const dedupeById = (items: BroadcastItem[]) =>
    Array.from(new Map(items.map((i) => [i.id, i])).values());

  const renderChannelCard = (chunk: PrintChannelChunk, wideSingle: boolean) => {
    const renderItemsTable = (items: BroadcastItem[]) =>
      `<table>${items
        .map(
          (item) => `<tr class="${item.isPrimeTime ? 'prime' : ''}">
            <td class="t">${esc(item.startTime)}</td>
            <td class="n">${esc(item.title)}</td>
            <td class="g">${esc(item.genreRaw)}</td>
          </tr>`
        )
        .join('')}</table>`;

    let innerBody = '';
    if (wideSingle && chunk.items.length > 1) {
      const mid = Math.ceil(chunk.items.length / 2);
      innerBody = `<div class="wide-split">
        <div>${renderItemsTable(chunk.items.slice(0, mid))}</div>
        <div>${renderItemsTable(chunk.items.slice(mid))}</div>
      </div>`;
    } else {
      innerBody = renderItemsTable(chunk.items);
    }

    return `<div class="ch-card">
      <div class="ch-head">
        <span>${esc(chunk.channel.name)}${chunk.continuationLabel ? ` (${esc(chunk.continuationLabel)})` : ''}</span>
        <span class="ch-meta">${esc(chunk.channel.country)}</span>
      </div>
      ${innerBody}
    </div>`;
  };

  const renderRowsHtml = (rows: PrintChannelChunk[][]) =>
    rows
      .map((row) => {
        const cls =
          row.length === 1 ? 'ch-row cols-1' : row.length === 2 ? 'ch-row cols-2' : 'ch-row cols-3';
        return `<div class="${cls}">${row
          .map((chunk) => renderChannelCard(chunk, row.length === 1))
          .join('')}</div>`;
      })
      .join('');

  const renderSummaryBody = (page: PrintPage) => {
    if (
      page.summaryScope === 'day' &&
      page.selectedDateKey &&
      page.summariesByDate?.[page.selectedDateKey]
    ) {
      const s = page.summariesByDate[page.selectedDateKey];
      const renderBox = (heading: string, items: BroadcastItem[]) => `
        <div class="sum-box">
          <h3>${esc(heading)}</h3>
          <ul>${dedupeById(items)
            .slice(0, 12)
            .map(
              (i) =>
                `<li><span class="t">${esc(i.startTime)}</span> <strong>${esc(i.channelName)}</strong> — ${esc(i.title)}</li>`
            )
            .join('')}</ul>
        </div>`;
      return `<div class="sum-grid">
        ${renderBox('Večerné tipy (Prime Time)', s.topPicks)}
        ${renderBox('Filmy dňa', s.films)}
        ${renderBox('Športové prenosy', s.sports)}
        ${renderBox('Dokumenty a pre deti', [...s.docsAndNews.slice(0, 6), ...s.kidsAndFamily.slice(0, 6)])}
      </div>`;
    }

    const wh = page.weeklyHighlights;
    const renderWeekBox = (heading: string, items: BroadcastItem[]) => `
      <div class="sum-box">
        <h3>${esc(heading)}</h3>
        <ul>${dedupeById(items)
          .slice(0, 9)
          .map(
            (i) =>
              `<li><span class="t">${esc(i.dateKey.slice(8, 10))}.${esc(i.dateKey.slice(5, 7))}. ${esc(i.startTime)}</span> <strong>${esc(i.channelName)}</strong> — ${esc(i.title)}</li>`
          )
          .join('')}</ul>
      </div>`;

    const dayStrip = (page.days ?? [])
      .map((d) => {
        const ds = page.summariesByDate?.[d.dateKey];
        return `<div class="day-mini">
          <div class="day-mini-h">${esc(d.labelShort)}</div>
          ${(ds?.topPicks ?? [])
            .slice(0, 5)
            .map(
              (p) =>
                `<div class="day-mini-row"><span class="t">${esc(p.startTime)}</span> <strong>${esc(p.channelName)}</strong> ${esc(p.title)}</div>`
            )
            .join('')}
        </div>`;
      })
      .join('');

    const matrix = page.primeTimeMatrix;
    const matrixHtml =
      matrix && matrix.channels.length > 0
        ? `<div class="pt-matrix">
            <div class="pt-matrix-title">Večerný prehľad hlavných staníc (cca 20:00 CET)</div>
            <table>
              <thead>
                <tr>
                  <th>Deň</th>
                  ${matrix.channels.map((c) => `<th>${esc(c.name)}</th>`).join('')}
                </tr>
              </thead>
              <tbody>
                ${matrix.rows
                  .map(
                    (row) => `<tr>
                      <td class="pt-day">${esc(row.day.labelShort)}</td>
                      ${row.cells
                        .map(
                          (cell) =>
                            `<td>${
                              cell.item
                                ? `<span class="t">${esc(cell.item.startTime)}</span> ${esc(cell.item.title)}`
                                : '—'
                            }</td>`
                        )
                        .join('')}
                    </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>`
        : '';

    return `
      <div class="sum-grid">
        ${renderWeekBox('Hlavný večerný program', wh?.primeTimePicks ?? [])}
        ${renderWeekBox('Filmy a rozprávky', [...(wh?.topFilms ?? []).slice(0, 5), ...(wh?.topKids ?? []).slice(0, 4)])}
        ${renderWeekBox('Športové prenosy', wh?.topSports ?? [])}
        ${renderWeekBox('Dokumenty a publicistika', wh?.topDocs ?? [])}
      </div>
      <div class="day-strip" style="grid-template-columns: repeat(${Math.max(1, (page.days ?? []).length)}, 1fr);">${dayStrip}</div>
      ${matrixHtml}
    `;
  };

  const renderedPages = pages
    .map((page) => {
      let bodyHtml = '';
      if (page.kind === 'summary') {
        bodyHtml = renderSummaryBody(page);
      } else {
        bodyHtml = (page.flowGroups ?? [])
          .map(
            (grp, idx) => `<div class="flow-group ${idx > 0 && grp.dayBanner ? 'with-divider' : ''}">
              ${grp.dayBanner ? `<div class="day-banner">${esc(grp.dayBanner)}</div>` : ''}
              <div class="sec-title">${esc(grp.sectionTitle)}</div>
              ${renderRowsHtml(grp.rows)}
            </div>`
          )
          .join('');
      }

      return `<section class="a4-page">
        <header class="page-head">
          <div>
            <h1>${esc(page.headerTitle)}</h1>
            <div class="sub">${esc(page.headerSubtitle)}</div>
          </div>
          <div class="brand">TV Program CZ/SK</div>
        </header>
        <div class="page-body">${bodyHtml}</div>
        <footer class="page-foot">
          <span>Overený TV program · Pásmo Europe/Bratislava (CET)</span>
          <span>Strana ${page.pageNumber} z ${page.totalPages}</span>
        </footer>
      </section>`;
    })
    .join('');

  return `<!doctype html>
<html lang="sk">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>
  @page { size: A4 portrait; margin: 8mm; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 12px; background: #e2e8f0; font-family: system-ui, -apple-system, sans-serif; color: #0f172a; font-size: 9px; line-height: 1.22; }
  .toolbar { max-width: 210mm; margin: 0 auto 10px; display: flex; justify-content: space-between; align-items: center; background: #fff; padding: 10px 14px; border: 1px solid #cbd5e1; border-radius: 8px; gap: 8px; flex-wrap: wrap; }
  .toolbar button { background: #1d4ed8; color: #fff; border: 0; padding: 8px 14px; font-weight: 600; font-size: 12px; cursor: pointer; border-radius: 6px; }
  .a4-page { width: 210mm; min-height: 278mm; margin: 0 auto 14px; background: #fff; padding: 8mm; border: 1px solid #cbd5e1; display: flex; flex-direction: column; justify-content: space-between; page-break-after: always; break-after: page; }
  .a4-page:last-child { page-break-after: auto; break-after: auto; }
  .page-head { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 1.5px solid #0f172a; padding-bottom: 4px; margin-bottom: 6px; }
  .page-head h1 { margin: 0; font-size: 13px; font-weight: 700; }
  .page-head .sub { font-size: 8.5px; color: #64748b; margin-top: 1px; }
  .page-head .brand { font-size: 10px; font-weight: 700; color: #1d4ed8; }
  .page-body { flex: 1; }
  .page-foot { display: flex; justify-content: space-between; border-top: 1px solid #cbd5e1; padding-top: 3px; margin-top: 6px; font-size: 8px; color: #64748b; }
  .flow-group { margin-bottom: 6px; }
  .flow-group.with-divider { border-top: 1.5px solid #0f172a; padding-top: 5px; margin-top: 6px; }
  .day-banner { font-size: 11px; font-weight: 700; color: #0f172a; background: #f1f5f9; border-top: 1px solid #cbd5e1; border-bottom: 1px solid #0f172a; padding: 2.5px 6px; margin-bottom: 4px; }
  .sec-title { font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: #1d4ed8; margin-bottom: 3px; }
  .ch-row { display: grid; gap: 6px; margin-bottom: 5px; align-items: stretch; break-inside: avoid; page-break-inside: avoid; }
  .ch-row.cols-3 { grid-template-columns: repeat(3, 1fr); }
  .ch-row.cols-2 { grid-template-columns: repeat(2, 1fr); }
  .ch-row.cols-1 { grid-template-columns: 1fr; }
  .ch-card { border: 1px solid #cbd5e1; padding: 4px 5px; break-inside: avoid; page-break-inside: avoid; }
  .ch-head { display: flex; justify-content: space-between; font-weight: 700; font-size: 9.5px; border-bottom: 1px solid #0f172a; padding-bottom: 2px; margin-bottom: 2px; }
  .ch-meta { font-weight: 500; font-size: 8px; color: #64748b; }
  .wide-split { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; }
  table { width: 100%; border-collapse: collapse; }
  td { padding: 1.2px 0; vertical-align: top; border-bottom: 1px solid #f1f5f9; }
  tr:last-child td { border-bottom: 0; }
  tr.prime td.n { font-weight: 700; }
  td.t { width: 29px; font-family: monospace; font-weight: 600; color: #1d4ed8; }
  td.n { padding-right: 4px; }
  td.g { text-align: right; color: #64748b; font-size: 7.5px; white-space: nowrap; }
  .sum-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; margin-bottom: 8px; }
  .sum-box { border: 1px solid #cbd5e1; padding: 6px 8px; }
  .sum-box h3 { margin: 0 0 4px; font-size: 10px; border-bottom: 1px solid #e2e8f0; padding-bottom: 2px; }
  .sum-box ul { margin: 0; padding: 0; list-style: none; }
  .sum-box li { padding: 2px 0; border-bottom: 1px solid #f1f5f9; font-size: 8.8px; }
  .sum-box li:last-child { border-bottom: 0; }
  .sum-box .t { font-family: monospace; font-weight: 600; color: #1d4ed8; margin-right: 4px; }
  .day-strip { display: grid; gap: 5px; margin-bottom: 8px; }
  .day-mini { border: 1px solid #cbd5e1; padding: 5px; }
  .day-mini-h { font-weight: 700; font-size: 9px; border-bottom: 1px solid #e2e8f0; padding-bottom: 2px; margin-bottom: 3px; }
  .day-mini-row { font-size: 8px; margin-bottom: 3px; }
  .day-mini-row .t { font-family: monospace; color: #1d4ed8; font-weight: 600; }
  .pt-matrix { border: 1px solid #cbd5e1; padding: 6px 8px; }
  .pt-matrix-title { font-weight: 700; font-size: 10px; margin-bottom: 4px; color: #0f172a; }
  .pt-matrix th { text-align: left; font-size: 8.5px; border-bottom: 1px solid #0f172a; padding: 2px 4px; background: #f8fafc; }
  .pt-matrix td { font-size: 8px; padding: 2.5px 4px; border-bottom: 1px solid #e2e8f0; }
  .pt-matrix td.pt-day { font-weight: 700; white-space: nowrap; }
  .pt-matrix .t { font-family: monospace; font-weight: 600; color: #1d4ed8; }
  @media print {
    body { background: #fff; padding: 0; }
    .toolbar { display: none !important; }
    .a4-page { width: auto; min-height: auto; margin: 0; padding: 0; border: 0; }
  }
</style>
</head>
<body>
<div class="toolbar">
  <span>Pripravených ${pages.length} zaplnených strán formátu A4</span>
  <button onclick="window.print()">Vytlačiť / Uložiť PDF</button>
</div>
${renderedPages}
</body>
</html>`;
}

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export type DailyBreakId = 'MIDDAY_BREAK' | 'EVENING_BREAK' | 'LUNCH_BREAK';

export interface DailyBreakWindow {
  id: DailyBreakId;
  label: string;
  shortLabel: string;
  durationMinutes: number;
  startUtcMs: number;
  endUtcMs: number;
}

interface DailyBreakSpec {
  id: DailyBreakId;
  label: string;
  shortLabel: string;
  startHour: number;
  startMinute: number;
  durationMinutes: number;
}

const TODAY_SPECIAL_20M_DATE = '2026-12-08';
const RECURRING_MIDDAY_START_DATE = '2026-12-09';

const TODAY_SPECIAL_BREAK_SPEC: DailyBreakSpec = {
  id: 'MIDDAY_BREAK',
  label: 'Midday Break · 30 min (1:35 PM – 2:05 PM IST)',
  shortLabel: '30m Break (1:35–2:05 PM IST)',
  startHour: 13,
  startMinute: 35,
  durationMinutes: 30,
};

const RECURRING_MIDDAY_BREAK_SPEC: DailyBreakSpec = {
  id: 'MIDDAY_BREAK',
  label: 'Midday Break · 15 min (2:00 PM – 2:15 PM IST · 4h Sitting Break)',
  shortLabel: '15m Break (2:00–2:15 PM IST)',
  startHour: 14,
  startMinute: 0,
  durationMinutes: 15,
};

const CORE_DAILY_BREAK_SPECS: ReadonlyArray<DailyBreakSpec> = [
  {
    id: 'EVENING_BREAK',
    label: 'Evening Break · 45 min (5:15 PM – 6:00 PM IST)',
    shortLabel: '45m Break (5:15–6:00 PM IST)',
    startHour: 17,
    startMinute: 15,
    durationMinutes: 45,
  },
  {
    id: 'LUNCH_BREAK',
    label: 'Lunch Break · 15 min (7:15 PM – 7:30 PM IST)',
    shortLabel: '15m Lunch (7:15–7:30 PM IST)',
    startHour: 19,
    startMinute: 15,
    durationMinutes: 15,
  },
];

function getIstMidnightUtcMs(utcMs: number): number {
  const shifted = utcMs + IST_OFFSET_MS;
  const shiftedMidnight = Math.floor(shifted / DAY_MS) * DAY_MS;
  return shiftedMidnight - IST_OFFSET_MS;
}

function getIstDateYmdFromMidnight(istMidnightUtcMs: number): string {
  const shifted = new Date(istMidnightUtcMs + IST_OFFSET_MS);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getBreaksForIstMidnight(istMidnightUtcMs: number): DailyBreakWindow[] {
  const istYmd = getIstDateYmdFromMidnight(istMidnightUtcMs);
  const specs: DailyBreakSpec[] = [];

  if (istYmd === TODAY_SPECIAL_20M_DATE) {
    specs.push(TODAY_SPECIAL_BREAK_SPEC);
  } else if (istYmd >= RECURRING_MIDDAY_START_DATE) {
    specs.push(RECURRING_MIDDAY_BREAK_SPEC);
  }
  specs.push(...CORE_DAILY_BREAK_SPECS);

  return specs.map((spec) => {
    const startUtcMs =
      istMidnightUtcMs + (spec.startHour * 60 + spec.startMinute) * 60 * 1000;
    const endUtcMs = startUtcMs + spec.durationMinutes * 60 * 1000;
    return {
      id: spec.id,
      label: spec.label,
      shortLabel: spec.shortLabel,
      durationMinutes: spec.durationMinutes,
      startUtcMs,
      endUtcMs,
    };
  });
}

export function getActiveDailyBreak(nowUtcMs: number): DailyBreakWindow | null {
  const midnight = getIstMidnightUtcMs(nowUtcMs);
  for (const brk of getBreaksForIstMidnight(midnight)) {
    if (nowUtcMs >= brk.startUtcMs && nowUtcMs < brk.endUtcMs) {
      return brk;
    }
  }
  return null;
}

export function advanceOutOfDailyBreak(utcMs: number): number {
  const active = getActiveDailyBreak(utcMs);
  return active ? active.endUtcMs : utcMs;
}

export function getDailyBreaksOverlappingRange(
  fromUtcMs: number,
  toUtcMs: number
): DailyBreakWindow[] {
  if (toUtcMs <= fromUtcMs) return [];
  const startMidnight = getIstMidnightUtcMs(fromUtcMs);
  const endMidnight = getIstMidnightUtcMs(toUtcMs);
  const windows: DailyBreakWindow[] = [];

  for (let m = startMidnight; m <= endMidnight; m += DAY_MS) {
    for (const brk of getBreaksForIstMidnight(m)) {
      if (brk.endUtcMs > fromUtcMs && brk.startUtcMs < toUtcMs) {
        windows.push(brk);
      }
    }
  }
  return windows;
}

function findNextDailyBreakAtOrAfter(utcMs: number): DailyBreakWindow | null {
  const baseMidnight = getIstMidnightUtcMs(utcMs);
  for (let d = 0; d <= 2; d++) {
    for (const brk of getBreaksForIstMidnight(baseMidnight + d * DAY_MS)) {
      if (brk.startUtcMs >= utcMs) {
        return brk;
      }
    }
  }
  return null;
}

/**
 * Given a lecture start time in UTC ms and its exact active lecture length in seconds,
 * computes the true wall-clock end time in UTC ms pausing seamlessly across every
 * daily locked IST break (5:15-6:00 PM and 7:15-7:30 PM IST) without dropping lecture time.
 */
export function computeEndUtcAcrossDailyBreaks(
  startUtcMs: number,
  lectureDurationSeconds: number
): number {
  let cursor = advanceOutOfDailyBreak(startUtcMs);
  let remainingMs = Math.max(0, Math.round(lectureDurationSeconds * 1000));
  if (remainingMs === 0) return cursor;

  let guard = 0;
  while (remainingMs > 0 && guard < 24) {
    guard += 1;
    const active = getActiveDailyBreak(cursor);
    if (active) {
      cursor = active.endUtcMs;
      continue;
    }
    const nextBreak = findNextDailyBreakAtOrAfter(cursor);
    if (!nextBreak || cursor + remainingMs <= nextBreak.startUtcMs) {
      return cursor + remainingMs;
    }
    const activeChunkMs = nextBreak.startUtcMs - cursor;
    remainingMs -= activeChunkMs;
    cursor = nextBreak.endUtcMs;
  }

  return cursor + remainingMs;
}

/**
 * Returns the exact active video timestamp in seconds at `nowUtcMs`,
 * freezing monotonically during 5:15-6:00 PM and 7:15-7:30 PM IST daily breaks.
 */
export function getEffectiveVideoElapsedSeconds(
  startUtcMs: number,
  lectureDurationSeconds: number,
  nowUtcMs: number
): number {
  if (nowUtcMs <= startUtcMs) return 0;
  let activeMs = nowUtcMs - startUtcMs;
  for (const brk of getDailyBreaksOverlappingRange(startUtcMs, nowUtcMs)) {
    const overlapStart = Math.max(startUtcMs, brk.startUtcMs);
    const overlapEnd = Math.min(nowUtcMs, brk.endUtcMs);
    if (overlapEnd > overlapStart) {
      activeMs -= overlapEnd - overlapStart;
    }
  }
  const safeMax = Math.max(0, Math.floor(lectureDurationSeconds));
  return Math.min(safeMax, Math.max(0, Math.floor(activeMs / 1000)));
}

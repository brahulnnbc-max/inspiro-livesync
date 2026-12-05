import type { ClassLifecycleStatus, LockedClassSession } from '../types';

export const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
export const MAX_DURATION_MINUTES = 720; // 12 hours
export const MIN_DURATION_MINUTES = 1;

export type Meridiem = 'AM' | 'PM';

export interface IstClockParts {
  dateYmd: string;
  hour12: number;
  minute: number;
  second: number;
  meridiem: Meridiem;
}

export function getIstParts(utcMs: number): IstClockParts {
  const shifted = new Date(utcMs + IST_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const day = String(shifted.getUTCDate()).padStart(2, '0');
  const hour24 = shifted.getUTCHours();
  const minute = shifted.getUTCMinutes();
  const second = shifted.getUTCSeconds();

  const meridiem: Meridiem = hour24 >= 12 ? 'PM' : 'AM';
  const raw12 = hour24 % 12;
  const hour12 = raw12 === 0 ? 12 : raw12;

  return {
    dateYmd: `${year}-${month}-${day}`,
    hour12,
    minute,
    second,
    meridiem,
  };
}

export function getIstDateKey(utcMs: number): string {
  return getIstParts(utcMs).dateYmd;
}

export function istPartsToUtcMs(
  dateYmd: string,
  hour12: number,
  minute: number,
  meridiem: Meridiem
): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateYmd.trim());
  if (!match) return null;

  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);

  if (hour12 < 1 || hour12 > 12 || minute < 0 || minute > 59) {
    return null;
  }

  let hour24 = hour12 % 12;
  if (meridiem === 'PM') {
    hour24 += 12;
  }

  const utcEquivalentOfIstWall = Date.UTC(year, monthIdx, day, hour24, minute, 0, 0);
  if (!Number.isFinite(utcEquivalentOfIstWall)) return null;

  return utcEquivalentOfIstWall - IST_OFFSET_MS;
}

export function formatIstClockHMS(utcMs: number): string {
  const { hour12, minute, second, meridiem } = getIstParts(utcMs);
  return `${String(hour12).padStart(2, '0')}:${String(minute).padStart(2, '0')}:${String(second).padStart(2, '0')} ${meridiem}`;
}

export function formatIstTimeShort(utcMs: number): string {
  const { hour12, minute, meridiem } = getIstParts(utcMs);
  return `${String(hour12).padStart(2, '0')}:${String(minute).padStart(2, '0')} ${meridiem} IST`;
}

export function formatIstDate(utcMs: number): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(utcMs));
}

export function formatIstDateTimeShort(utcMs: number): string {
  const datePart = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
  }).format(new Date(utcMs));
  return `${datePart} · ${formatIstTimeShort(utcMs)}`;
}

export function formatIstDateTimeHMS(utcMs: number): string {
  const datePart = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
  }).format(new Date(utcMs));
  return `${datePart} · ${formatIstClockHMS(utcMs)} IST`;
}

export function formatDurationHM(totalMinutes: number): string {
  const clamped = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h 00m`;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

export function formatHMS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function getClassLifecycleStatus(
  session: LockedClassSession,
  nowUtcMs: number
): ClassLifecycleStatus {
  if (nowUtcMs < session.startUtcMs) {
    return 'UPCOMING';
  }
  if (nowUtcMs >= session.endUtcMs) {
    return 'ENDED';
  }
  return 'LIVE';
}

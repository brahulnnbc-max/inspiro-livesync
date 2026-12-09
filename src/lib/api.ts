import type {
  AttendanceRecord,
  ClassBookmark,
  LockedClassSession,
  StudyBuddyDrillSlot,
  Subject,
} from '../types';
import {
  advanceOutOfDailyBreak,
  computeEndUtcAcrossDailyBreaks,
} from './dailyBreaks';

export interface CreateClassPayload {
  title: string;
  subject: Subject;
  instructor: string;
  chapter: string;
  youtubeUrl: string;
  startUtcMs: number;
  durationMinutes: number;
}

const LS_CLASSES_KEY = 'inspiro_locked_classes_v1';
const LS_DURATION_SYNC_KEY = 'inspiro_duration_sync_v1';
const LS_BOOKMARKS_KEY = 'inspiro_locked_bookmarks_v1';
const LS_ATTENDANCE_KEY = 'inspiro_locked_attendance_v1';
const LS_STUDY_BUDDY_KEY = 'inspiro_study_buddy_v1';

function readJson<T>(key: string, fallback: T): T {
  try {
    if (typeof window === 'undefined') return fallback;
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors
  }
}

function mergeWithCachedClasses(serverClasses: LockedClassSession[]): LockedClassSession[] {
  const syncedDurations = readJson<Record<string, number>>(LS_DURATION_SYNC_KEY, {});
  const merged = serverClasses.map((c) => ({ ...c }));

  for (const [id, durationSeconds] of Object.entries(syncedDurations)) {
    const target = merged.find((c) => c.id === id);
    if (target && target.needsExactDurationSync) {
      const newEndUtcMs = computeEndUtcAcrossDailyBreaks(target.startUtcMs, durationSeconds);
      target.durationSeconds = durationSeconds;
      target.durationMinutes = Math.max(1, Math.round(durationSeconds / 60));
      target.endUtcMs = newEndUtcMs;
      target.needsExactDurationSync = false;
      if (target.dayLabel) {
        const sameDayAfter = merged
          .filter(
            (other) =>
              other.dayLabel === target.dayLabel &&
              other.category !== 'REVISION' &&
              other.startUtcMs > target.startUtcMs
          )
          .sort((a, b) => a.startUtcMs - b.startUtcMs);

        let chainCursor = advanceOutOfDailyBreak(newEndUtcMs + 30 * 60 * 1000);
        for (const other of sameDayAfter) {
          other.startUtcMs = chainCursor;
          const otherDurSec = other.durationSeconds ?? other.durationMinutes * 60;
          other.endUtcMs = computeEndUtcAcrossDailyBreaks(other.startUtcMs, otherDurSec);
          chainCursor = advanceOutOfDailyBreak(other.endUtcMs + 30 * 60 * 1000);
        }
      }
    }
  }

  const cachedUserClasses = readJson<LockedClassSession[]>(LS_CLASSES_KEY, []);
  for (const cached of cachedUserClasses) {
    const exists = merged.some(
      (c) =>
        c.id === cached.id ||
        (c.youtubeId === cached.youtubeId && Math.abs(c.startUtcMs - cached.startUtcMs) < 60_000)
    );
    if (!exists) {
      merged.push(cached);
    }
  }

  return merged.sort((a, b) => a.startUtcMs - b.startUtcMs);
}

export async function fetchClasses(): Promise<{
  classes: LockedClassSession[];
  serverNowUtcMs: number;
}> {
  const res = await fetch(`/api/classes?_cb=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) {
    throw new Error('Failed to load scheduled classes.');
  }
  const data = (await res.json()) as {
    classes: LockedClassSession[];
    serverNowUtcMs: number;
  };
  return {
    classes: mergeWithCachedClasses(data.classes),
    serverNowUtcMs: data.serverNowUtcMs,
  };
}

export async function createLockedClass(payload: CreateClassPayload): Promise<{
  classItem: LockedClassSession;
  serverNowUtcMs: number;
}> {
  const cached = readJson<LockedClassSession[]>(LS_CLASSES_KEY, []);
  const res = await fetch('/api/classes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Failed to schedule locked class.');
  }

  const created = data.classItem as LockedClassSession;
  if (!cached.some((c) => c.id === created.id)) {
    writeJson(LS_CLASSES_KEY, [...cached, created]);
  }
  return data;
}

export async function syncClassExactDuration(
  classId: string,
  durationSeconds: number
): Promise<{ classes: LockedClassSession[] }> {
  const synced = readJson<Record<string, number>>(LS_DURATION_SYNC_KEY, {});
  synced[classId] = durationSeconds;
  writeJson(LS_DURATION_SYNC_KEY, synced);

  const res = await fetch(`/api/classes/${encodeURIComponent(classId)}/sync-duration`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ durationSeconds }),
  });
  if (!res.ok) {
    throw new Error('Duration sync skipped.');
  }
  const data = (await res.json()) as { classes: LockedClassSession[] };
  return { classes: mergeWithCachedClasses(data.classes) };
}

export async function fetchBookmarks(): Promise<{ bookmarks: ClassBookmark[] }> {
  const res = await fetch('/api/bookmarks');
  if (!res.ok) {
    throw new Error('Failed to load timestamp notes.');
  }
  const data = (await res.json()) as { bookmarks: ClassBookmark[] };
  const cached = readJson<ClassBookmark[]>(LS_BOOKMARKS_KEY, []);
  const byId = new Map<string, ClassBookmark>();
  for (const b of cached) byId.set(b.id, b);
  for (const b of data.bookmarks) byId.set(b.id, b);
  const merged = Array.from(byId.values()).sort(
    (a, b) => b.createdAtUtcMs - a.createdAtUtcMs
  );
  return { bookmarks: merged };
}

export async function createBookmark(payload: {
  classId: string;
  offsetSeconds: number;
  note: string;
}): Promise<{ bookmark: ClassBookmark }> {
  const res = await fetch('/api/bookmarks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (res.ok) {
    const bookmark = data.bookmark as ClassBookmark;
    const cached = readJson<ClassBookmark[]>(LS_BOOKMARKS_KEY, []);
    if (!cached.some((b) => b.id === bookmark.id)) {
      writeJson(LS_BOOKMARKS_KEY, [bookmark, ...cached]);
    }
    return { bookmark };
  }

  // Fallback only if server cold-started and doesn't yet have a locally scheduled user class
  if (res.status === 404) {
    const cachedClasses = readJson<LockedClassSession[]>(LS_CLASSES_KEY, []);
    const localCls = cachedClasses.find((c) => c.id === payload.classId);
    if (localCls) {
      const maxOffset = localCls.durationSeconds ?? localCls.durationMinutes * 60;
      const fallbackBookmark: ClassBookmark = {
        id:
          typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `bm-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        classId: localCls.id,
        classTitle: localCls.title,
        subject: localCls.subject,
        offsetSeconds: Math.min(Math.max(0, Math.floor(payload.offsetSeconds)), maxOffset),
        note: payload.note.trim().slice(0, 300),
        createdAtUtcMs: Date.now(),
      };
      const cached = readJson<ClassBookmark[]>(LS_BOOKMARKS_KEY, []);
      writeJson(LS_BOOKMARKS_KEY, [fallbackBookmark, ...cached]);
      return { bookmark: fallbackBookmark };
    }
  }

  throw new Error(data.error || 'Failed to save timestamp note.');
}

function mergeAttendance(
  serverRows: AttendanceRecord[],
  cachedRows: AttendanceRecord[]
): AttendanceRecord[] {
  const byKey = new Map<string, AttendanceRecord>();
  for (const row of [...cachedRows, ...serverRows]) {
    const key = `${row.classId}::${row.istDateKey}`;
    const existing = byKey.get(key);
    if (!existing || row.watchedSeconds > existing.watchedSeconds) {
      byKey.set(key, row);
    }
  }
  return Array.from(byKey.values());
}

export async function fetchAttendance(): Promise<{
  attendance: AttendanceRecord[];
  serverNowUtcMs: number;
  todayIstDateKey: string;
}> {
  const res = await fetch('/api/attendance');
  if (!res.ok) {
    throw new Error('Failed to load attendance ledger.');
  }
  const data = (await res.json()) as {
    attendance: AttendanceRecord[];
    serverNowUtcMs: number;
    todayIstDateKey: string;
  };
  const cached = readJson<AttendanceRecord[]>(LS_ATTENDANCE_KEY, []);
  return {
    attendance: mergeAttendance(data.attendance, cached),
    serverNowUtcMs: data.serverNowUtcMs,
    todayIstDateKey: data.todayIstDateKey,
  };
}

export async function pingLiveAttendance(
  classId: string,
  deltaSeconds: number
): Promise<{ attendance: AttendanceRecord[] }> {
  const res = await fetch('/api/attendance/ping', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ classId, deltaSeconds }),
  });
  const cached = readJson<AttendanceRecord[]>(LS_ATTENDANCE_KEY, []);

  if (res.ok) {
    const data = (await res.json()) as { attendance: AttendanceRecord[] };
    const merged = mergeAttendance(data.attendance, cached);
    writeJson(LS_ATTENDANCE_KEY, merged);
    return { attendance: merged };
  }

  if (res.status === 404) {
    const cachedClasses = readJson<LockedClassSession[]>(LS_CLASSES_KEY, []);
    const localCls = cachedClasses.find((c) => c.id === classId);
    if (localCls) {
      const now = Date.now();
      const ist = new Date(now + 5.5 * 60 * 60 * 1000);
      const istDateKey = `${ist.getUTCFullYear()}-${String(ist.getUTCMonth() + 1).padStart(2, '0')}-${String(ist.getUTCDate()).padStart(2, '0')}`;
      const maxClassSeconds = localCls.durationSeconds ?? localCls.durationMinutes * 60;
      const next = [...cached];
      const existing = next.find((a) => a.classId === classId && a.istDateKey === istDateKey);
      if (existing) {
        existing.watchedSeconds = Math.min(maxClassSeconds, existing.watchedSeconds + deltaSeconds);
        existing.lastUpdatedUtcMs = now;
      } else {
        next.push({
          id: `att-${classId}-${istDateKey}`,
          classId,
          subject: localCls.subject,
          istDateKey,
          watchedSeconds: Math.min(maxClassSeconds, deltaSeconds),
          lastUpdatedUtcMs: now,
        });
      }
      writeJson(LS_ATTENDANCE_KEY, next);
      return { attendance: next };
    }
  }

  throw new Error('Attendance sync skipped.');
}

function mergeStudyBuddyDrills(
  serverDrills: StudyBuddyDrillSlot[],
  cachedDrills: StudyBuddyDrillSlot[]
): StudyBuddyDrillSlot[] {
  const byDay = new Map<string, StudyBuddyDrillSlot>();
  for (const d of [...cachedDrills, ...serverDrills]) {
    const existing = byDay.get(d.dayLabel);
    if (!existing) {
      byDay.set(d.dayLabel, d);
    } else {
      byDay.set(d.dayLabel, {
        ...existing,
        ...d,
        checkedInUtcMs: d.checkedInUtcMs ?? existing.checkedInUtcMs,
        completedUtcMs: d.completedUtcMs ?? existing.completedUtcMs,
        scoreText: d.scoreText || existing.scoreText,
        errorCopyNote: d.errorCopyNote || existing.errorCopyNote,
      });
    }
  }
  return Array.from(byDay.values()).sort((a, b) => a.startUtcMs - b.startUtcMs);
}

export async function fetchStudyBuddyDrills(): Promise<{
  drills: StudyBuddyDrillSlot[];
  serverNowUtcMs: number;
}> {
  const res = await fetch('/api/study-buddy');
  if (!res.ok) {
    throw new Error('Failed to load Study Buddy drills.');
  }
  const data = (await res.json()) as {
    drills: StudyBuddyDrillSlot[];
    serverNowUtcMs: number;
  };
  const cached = readJson<StudyBuddyDrillSlot[]>(LS_STUDY_BUDDY_KEY, []);
  const merged = mergeStudyBuddyDrills(data.drills, cached);
  writeJson(LS_STUDY_BUDDY_KEY, merged);
  return { drills: merged, serverNowUtcMs: data.serverNowUtcMs };
}

export async function lockStudyBuddyDay(payload: {
  dayLabel: string;
  istDateYmd: string;
  chaptersText: string;
  subjectsText: string;
  startUtcMs: number;
}): Promise<{ slot: StudyBuddyDrillSlot; drills: StudyBuddyDrillSlot[] }> {
  const res = await fetch('/api/study-buddy/lock-day', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Unable to lock Study Buddy slot.');
  }
  const cached = readJson<StudyBuddyDrillSlot[]>(LS_STUDY_BUDDY_KEY, []);
  const merged = mergeStudyBuddyDrills(data.drills as StudyBuddyDrillSlot[], cached);
  writeJson(LS_STUDY_BUDDY_KEY, merged);
  return { slot: data.slot as StudyBuddyDrillSlot, drills: merged };
}

export async function lockStudyBuddyBulk(
  slots: Array<{
    dayLabel: string;
    istDateYmd: string;
    chaptersText: string;
    subjectsText: string;
    startUtcMs: number;
  }>
): Promise<{ createdCount: number; drills: StudyBuddyDrillSlot[] }> {
  const res = await fetch('/api/study-buddy/lock-bulk', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ slots }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Unable to schedule Study Buddy slots.');
  }
  const cached = readJson<StudyBuddyDrillSlot[]>(LS_STUDY_BUDDY_KEY, []);
  const merged = mergeStudyBuddyDrills(data.drills as StudyBuddyDrillSlot[], cached);
  writeJson(LS_STUDY_BUDDY_KEY, merged);
  return { createdCount: Number(data.createdCount || 0), drills: merged };
}

export async function checkInStudyBuddyDrill(
  slot: StudyBuddyDrillSlot
): Promise<{ slot: StudyBuddyDrillSlot; drills: StudyBuddyDrillSlot[] }> {
  const res = await fetch(`/api/study-buddy/${encodeURIComponent(slot.id)}/checkin`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  const data = await res.json();
  const cached = readJson<StudyBuddyDrillSlot[]>(LS_STUDY_BUDDY_KEY, []);
  if (res.ok) {
    const merged = mergeStudyBuddyDrills(data.drills as StudyBuddyDrillSlot[], cached);
    writeJson(LS_STUDY_BUDDY_KEY, merged);
    return { slot: data.slot as StudyBuddyDrillSlot, drills: merged };
  }

  // Serverless cold-start fallback if slot exists locally and is currently within IST live window
  if (res.status === 404) {
    const now = Date.now();
    if (now >= slot.startUtcMs - 5_000 && now <= slot.drillEndUtcMs) {
      const updatedSlot: StudyBuddyDrillSlot = {
        ...slot,
        checkedInUtcMs: slot.checkedInUtcMs ?? now,
      };
      const merged = mergeStudyBuddyDrills([updatedSlot], cached);
      writeJson(LS_STUDY_BUDDY_KEY, merged);
      return { slot: updatedSlot, drills: merged };
    }
  }

  throw new Error(data.error || 'Unable to check in to Study Buddy drill.');
}

export async function completeStudyBuddyDrill(
  slot: StudyBuddyDrillSlot,
  payload: { scoreText: string; errorCopyNote: string }
): Promise<{ slot: StudyBuddyDrillSlot; drills: StudyBuddyDrillSlot[] }> {
  const res = await fetch(`/api/study-buddy/${encodeURIComponent(slot.id)}/complete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  const cached = readJson<StudyBuddyDrillSlot[]>(LS_STUDY_BUDDY_KEY, []);
  if (res.ok) {
    const merged = mergeStudyBuddyDrills(data.drills as StudyBuddyDrillSlot[], cached);
    writeJson(LS_STUDY_BUDDY_KEY, merged);
    return { slot: data.slot as StudyBuddyDrillSlot, drills: merged };
  }

  if (res.status === 404) {
    const now = Date.now();
    if (
      now >= slot.startUtcMs - 5_000 &&
      now <= slot.reviewEndUtcMs &&
      (now <= slot.drillEndUtcMs || Boolean(slot.checkedInUtcMs))
    ) {
      const updatedSlot: StudyBuddyDrillSlot = {
        ...slot,
        checkedInUtcMs: slot.checkedInUtcMs ?? now,
        completedUtcMs: slot.completedUtcMs ?? now,
        scoreText: payload.scoreText || slot.scoreText,
        errorCopyNote: payload.errorCopyNote || slot.errorCopyNote,
      };
      const merged = mergeStudyBuddyDrills([updatedSlot], cached);
      writeJson(LS_STUDY_BUDDY_KEY, merged);
      return { slot: updatedSlot, drills: merged };
    }
  }

  throw new Error(data.error || 'Unable to complete Study Buddy drill.');
}


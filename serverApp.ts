import crypto from 'crypto';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { buildMaraLockedClasses } from './src/lib/maraScheduleSeed.ts';
import { buildRevisionLockedClasses } from './src/lib/revisionScheduleSeed.ts';
import {
  advanceOutOfDailyBreak,
  computeEndUtcAcrossDailyBreaks,
} from './src/lib/dailyBreaks.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MAX_DURATION_MINUTES = 720; // 12 hours strict ceiling
const MAX_DURATION_SECONDS = 43200; // 12 hours in seconds
const MIN_DURATION_MINUTES = 1;
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

const ALLOWED_SUBJECTS = new Set([
  'Physics',
  'Chemistry',
  'Mathematics',
  'Biology',
  'General',
]);

export interface JoinedStreamPartRecord {
  youtubeId: string;
  title: string;
  clipStartSeconds?: number;
  durationSeconds: number;
  startOffsetSeconds: number;
  endOffsetSeconds: number;
}

export interface LockedClassRecord {
  id: string;
  title: string;
  subject: 'Physics' | 'Chemistry' | 'Mathematics' | 'Biology' | 'General';
  instructor: string;
  chapter: string;
  dayLabel?: string;
  slotLabel?: string;
  category?: 'MARATHON' | 'REVISION' | 'CUSTOM';
  seriesName?: string;
  youtubeId: string;
  youtubeUrl: string;
  parts?: JoinedStreamPartRecord[];
  startUtcMs: number;
  durationMinutes: number;
  durationSeconds?: number;
  endUtcMs: number;
  createdAtUtcMs: number;
  locked: true;
  immutable: true;
  needsExactDurationSync?: boolean;
}

export interface BookmarkRecord {
  id: string;
  classId: string;
  classTitle: string;
  subject: 'Physics' | 'Chemistry' | 'Mathematics' | 'Biology' | 'General';
  offsetSeconds: number;
  note: string;
  createdAtUtcMs: number;
}

export interface AttendanceRecord {
  id: string;
  classId: string;
  subject: 'Physics' | 'Chemistry' | 'Mathematics' | 'Biology' | 'General';
  istDateKey: string;
  watchedSeconds: number;
  lastUpdatedUtcMs: number;
}

export interface StudyBuddyDrillRecord {
  id: string;
  dayLabel: string;
  istDateYmd: string;
  chaptersText: string;
  subjectsText: string;
  startUtcMs: number;
  drillEndUtcMs: number;
  reviewEndUtcMs: number;
  checkedInUtcMs?: number;
  completedUtcMs?: number;
  scoreText?: string;
  errorCopyNote?: string;
  createdAtUtcMs: number;
  locked: true;
  immutable: true;
}

interface LedgerStore {
  classes: LockedClassRecord[];
  bookmarks: BookmarkRecord[];
  attendance: AttendanceRecord[];
  studyBuddyDrills: StudyBuddyDrillRecord[];
}

const IS_SERVERLESS = Boolean(
  process.env.VERCEL ||
    process.env.VERCEL_ENV ||
    process.env.AWS_LAMBDA_FUNCTION_NAME
);

const DATA_DIR = IS_SERVERLESS ? '/tmp' : path.resolve(__dirname, 'data');
const LEDGER_FILE = path.resolve(
  DATA_DIR,
  IS_SERVERLESS ? 'inspiro-livesync-ledger.json' : 'classroom-ledger.json'
);

if (!LEDGER_FILE.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid ledger storage path configuration');
}

let memoryStore: LedgerStore | null = null;

function buildInitialSeededClasses(): LockedClassRecord[] {
  return [...buildMaraLockedClasses(), ...buildRevisionLockedClasses()];
}

function hydrateMissingSeeds(existing: LockedClassRecord[]): {
  classes: LockedClassRecord[];
  changed: boolean;
} {
  let changed = false;
  const freshMara = buildMaraLockedClasses();
  const maraById = new Map(freshMara.map((m) => [m.id, m]));
  const freshRev = buildRevisionLockedClasses();
  const revById = new Map(freshRev.map((r) => [r.id, r]));

  const classes: LockedClassRecord[] = [];
  for (const c of existing) {
    let next = c;
    if (!next.category && next.dayLabel && /^N\d+$/.test(next.dayLabel)) {
      changed = true;
      next = {
        ...next,
        category: 'MARATHON' as const,
        seriesName: next.seriesName || '42-Day Mara Plan',
      };
    }

    const fresh = maraById.get(next.id);
    if (fresh) {
      const partsChanged =
        Boolean(fresh.parts && fresh.parts.length > 0) &&
        (JSON.stringify(next.parts ?? null) !== JSON.stringify(fresh.parts) ||
          next.title !== fresh.title ||
          next.durationSeconds !== fresh.durationSeconds);

      const effectiveDurSec = partsChanged
        ? (fresh.durationSeconds ?? fresh.durationMinutes * 60)
        : (next.durationSeconds ?? next.durationMinutes * 60);
      const expectedEndUtcMs = computeEndUtcAcrossDailyBreaks(
        fresh.startUtcMs,
        effectiveDurSec
      );
      if (
        partsChanged ||
        next.startUtcMs !== fresh.startUtcMs ||
        next.endUtcMs !== expectedEndUtcMs
      ) {
        changed = true;
        next = {
          ...next,
          ...(partsChanged
            ? {
                title: fresh.title,
                parts: fresh.parts,
                durationMinutes: fresh.durationMinutes,
                durationSeconds: fresh.durationSeconds,
              }
            : {}),
          startUtcMs: fresh.startUtcMs,
          endUtcMs: expectedEndUtcMs,
        };
      }
      classes.push(next);
    } else if (revById.has(next.id)) {
      const revSeed = revById.get(next.id)!;
      const revChanged =
        JSON.stringify(next.parts ?? null) !== JSON.stringify(revSeed.parts) ||
        next.title !== revSeed.title ||
        next.durationSeconds !== revSeed.durationSeconds;
      if (
        revChanged ||
        next.startUtcMs !== revSeed.startUtcMs ||
        next.endUtcMs !== revSeed.endUtcMs
      ) {
        changed = true;
        next = {
          ...next,
          title: revSeed.title,
          parts: revSeed.parts,
          durationMinutes: revSeed.durationMinutes,
          durationSeconds: revSeed.durationSeconds,
          startUtcMs: revSeed.startUtcMs,
          endUtcMs: revSeed.endUtcMs,
        };
      }
      classes.push(next);
    } else if (next.category === 'CUSTOM') {
      const adjStart = advanceOutOfDailyBreak(next.startUtcMs);
      const durSec = next.durationSeconds ?? next.durationMinutes * 60;
      const expectedEnd = computeEndUtcAcrossDailyBreaks(adjStart, durSec);
      if (next.startUtcMs !== adjStart || next.endUtcMs !== expectedEnd) {
        changed = true;
        next = {
          ...next,
          startUtcMs: adjStart,
          endUtcMs: expectedEnd,
        };
      }
      classes.push(next);
    } else {
      // Drop replaced seeded MARATHON / REVISION entry
      changed = true;
    }
  }

  const existingIds = new Set(classes.map((c) => c.id));
  for (const m of freshMara) {
    if (!existingIds.has(m.id)) {
      classes.push(m);
      existingIds.add(m.id);
      changed = true;
    }
  }

  for (const rev of freshRev) {
    if (!existingIds.has(rev.id)) {
      classes.push(rev);
      existingIds.add(rev.id);
      changed = true;
    }
  }

  return { classes, changed };
}

function ensureStore(): LedgerStore {
  if (memoryStore && memoryStore.classes.length > 0) {
    return memoryStore;
  }

  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(LEDGER_FILE)) {
      const initial: LedgerStore = {
        classes: buildInitialSeededClasses(),
        bookmarks: [],
        attendance: [],
        studyBuddyDrills: [],
      };
      fs.writeFileSync(LEDGER_FILE, JSON.stringify(initial, null, 2), 'utf8');
      memoryStore = initial;
      return initial;
    }

    const raw = fs.readFileSync(LEDGER_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<LedgerStore>;
    const rawClasses = Array.isArray(parsed.classes) ? parsed.classes : [];
    const hydrated =
      rawClasses.length > 0
        ? hydrateMissingSeeds(rawClasses)
        : { classes: buildInitialSeededClasses(), changed: true };

    const store: LedgerStore = {
      classes: hydrated.classes,
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
      attendance: Array.isArray(parsed.attendance) ? parsed.attendance : [],
      studyBuddyDrills: Array.isArray(parsed.studyBuddyDrills) ? parsed.studyBuddyDrills : [],
    };
    if (hydrated.changed) {
      writeStore(store);
    }
    memoryStore = store;
    return store;
  } catch {
    const fallback: LedgerStore = {
      classes: buildInitialSeededClasses(),
      bookmarks: [],
      attendance: [],
      studyBuddyDrills: [],
    };
    memoryStore = fallback;
    return fallback;
  }
}

function writeStore(store: LedgerStore): void {
  memoryStore = store;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpFile = path.resolve(
      DATA_DIR,
      `classroom-ledger.${process.pid}.${Date.now()}.tmp`
    );
    if (!tmpFile.startsWith(DATA_DIR + path.sep)) {
      throw new Error('Invalid temp file path');
    }
    fs.writeFileSync(tmpFile, JSON.stringify(store, null, 2), 'utf8');
    fs.renameSync(tmpFile, LEDGER_FILE);
  } catch {
    // Keep memoryStore authoritative if filesystem is unavailable
  }
}

function extractYouTubeId(input: string): string | null {
  const trimmed = input.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }
  try {
    const url = new URL(trimmed);
    const host = url.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const seg = url.pathname.split('/').filter(Boolean)[0];
      return seg && /^[A-Za-z0-9_-]{11}$/.test(seg) ? seg : null;
    }
    if (
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'music.youtube.com' ||
      host === 'youtube-nocookie.com'
    ) {
      const vParam = url.searchParams.get('v');
      if (vParam && /^[A-Za-z0-9_-]{11}$/.test(vParam)) {
        return vParam;
      }
      const parts = url.pathname.split('/').filter(Boolean);
      if (parts.length >= 2 && ['live', 'embed', 'shorts', 'v'].includes(parts[0])) {
        const candidate = parts[1];
        return /^[A-Za-z0-9_-]{11}$/.test(candidate) ? candidate : null;
      }
    }
  } catch {
    return null;
  }
  return null;
}

function getIstDateKey(utcMs: number): string {
  const ist = new Date(utcMs + IST_OFFSET_MS);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const d = String(ist.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createClassroomApiApp() {
  ensureStore();
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, serverNowUtcMs: Date.now() });
  });

  app.get('/api/time', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      serverNowUtcMs: Date.now(),
      timezone: 'Asia/Kolkata',
      utcOffsetMinutes: 330,
    });
  });

  app.get('/api/classes', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const store = ensureStore();
    const sorted = [...store.classes].sort((a, b) => a.startUtcMs - b.startUtcMs);
    res.json({
      classes: sorted,
      serverNowUtcMs: Date.now(),
      maxDurationMinutes: MAX_DURATION_MINUTES,
    });
  });

  app.post('/api/classes', (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Invalid request body.' });
      return;
    }

    const rawTitle = typeof body.title === 'string' ? body.title.trim() : '';
    if (!rawTitle || rawTitle.length > 160) {
      res.status(400).json({ error: 'Class title is required (max 160 characters).' });
      return;
    }

    const rawSubject = typeof body.subject === 'string' ? body.subject.trim() : '';
    if (!ALLOWED_SUBJECTS.has(rawSubject)) {
      res.status(400).json({ error: 'Invalid subject selected.' });
      return;
    }
    const subject = rawSubject as LockedClassRecord['subject'];

    const rawInstructor =
      typeof body.instructor === 'string' && body.instructor.trim()
        ? body.instructor.trim().slice(0, 80)
        : 'Live Faculty';

    const rawChapter =
      typeof body.chapter === 'string' ? body.chapter.trim().slice(0, 160) : '';

    const rawYoutube = typeof body.youtubeUrl === 'string' ? body.youtubeUrl.trim() : '';
    const youtubeId = extractYouTubeId(rawYoutube);
    if (!youtubeId) {
      res.status(400).json({ error: 'Enter a valid YouTube lecture URL or 11-character video ID.' });
      return;
    }

    const startUtcMs = Number(body.startUtcMs);
    if (!Number.isFinite(startUtcMs) || startUtcMs <= 0) {
      res.status(400).json({ error: 'Invalid IST start time.' });
      return;
    }

    const now = Date.now();
    if (startUtcMs < now - 120_000) {
      res.status(400).json({ error: 'Scheduled start time cannot be more than 2 minutes in the past (IST).' });
      return;
    }

    const durationMinutes = Math.round(Number(body.durationMinutes));
    if (
      !Number.isFinite(durationMinutes) ||
      durationMinutes < MIN_DURATION_MINUTES ||
      durationMinutes > MAX_DURATION_MINUTES
    ) {
      res.status(400).json({
        error: `Class duration must be between ${MIN_DURATION_MINUTES} minute and 12 hours (${MAX_DURATION_MINUTES} minutes).`,
      });
      return;
    }

    const durationSeconds =
      typeof body.durationSeconds === 'number' && Number.isFinite(body.durationSeconds)
        ? Math.min(MAX_DURATION_SECONDS, Math.max(60, Math.round(body.durationSeconds)))
        : durationMinutes * 60;

    const store = ensureStore();

    const duplicate = store.classes.find(
      (c) =>
        c.youtubeId === youtubeId &&
        Math.abs(c.startUtcMs - startUtcMs) < 60_000
    );
    if (duplicate) {
      res.status(409).json({
        error: 'This lecture is already scheduled and locked at this IST time.',
      });
      return;
    }

    const effectiveStartUtcMs = advanceOutOfDailyBreak(startUtcMs);

    const newClass: LockedClassRecord = {
      id: crypto.randomUUID(),
      title: rawTitle,
      subject,
      instructor: rawInstructor,
      chapter: rawChapter,
      category: 'CUSTOM',
      youtubeId,
      youtubeUrl: `https://www.youtube.com/watch?v=${youtubeId}`,
      startUtcMs: effectiveStartUtcMs,
      durationMinutes,
      durationSeconds,
      endUtcMs: computeEndUtcAcrossDailyBreaks(effectiveStartUtcMs, durationSeconds),
      createdAtUtcMs: now,
      locked: true,
      immutable: true,
    };

    store.classes.push(newClass);
    writeStore(store);

    res.status(201).json({ classItem: newClass, serverNowUtcMs: Date.now() });
  });

  app.post('/api/classes/:id/sync-duration', (req: Request, res: Response) => {
    const { id } = req.params;
    const body = req.body as Record<string, unknown>;
    const rawDurationSeconds = Math.round(Number(body?.durationSeconds));

    if (
      !Number.isFinite(rawDurationSeconds) ||
      rawDurationSeconds < 60 ||
      rawDurationSeconds > MAX_DURATION_SECONDS
    ) {
      res.status(400).json({ error: 'Invalid YouTube duration seconds.' });
      return;
    }

    const store = ensureStore();
    const cls = store.classes.find((c) => c.id === id);
    if (!cls) {
      res.status(404).json({ error: 'Class not found.' });
      return;
    }

    if (!cls.needsExactDurationSync) {
      res.status(403).json({
        error: 'This class already has a locked duration and cannot be modified.',
        locked: true,
      });
      return;
    }

    cls.durationSeconds = rawDurationSeconds;
    cls.durationMinutes = Math.max(1, Math.round(rawDurationSeconds / 60));
    cls.endUtcMs = computeEndUtcAcrossDailyBreaks(cls.startUtcMs, rawDurationSeconds);
    cls.needsExactDurationSync = false;

    if (cls.dayLabel) {
      const sameDayAfter = store.classes
        .filter(
          (other) =>
            other.dayLabel === cls.dayLabel &&
            other.category !== 'REVISION' &&
            other.startUtcMs > cls.startUtcMs
        )
        .sort((a, b) => a.startUtcMs - b.startUtcMs);

      let chainCursor = advanceOutOfDailyBreak(cls.endUtcMs + 30 * 60 * 1000);
      for (const other of sameDayAfter) {
        other.startUtcMs = chainCursor;
        const otherDurSec = other.durationSeconds ?? other.durationMinutes * 60;
        other.endUtcMs = computeEndUtcAcrossDailyBreaks(other.startUtcMs, otherDurSec);
        chainCursor = advanceOutOfDailyBreak(other.endUtcMs + 30 * 60 * 1000);
      }
    }

    writeStore(store);
    const sorted = [...store.classes].sort((a, b) => a.startUtcMs - b.startUtcMs);
    res.json({ classes: sorted });
  });

  const rejectImmutableMutation = (_req: Request, res: Response) => {
    res.status(403).json({
      error: 'Scheduled classes are permanently locked in IST and cannot be edited, rescheduled, or deleted.',
      locked: true,
    });
  };

  app.delete('/api/classes', rejectImmutableMutation);
  app.delete('/api/classes/:id', rejectImmutableMutation);
  app.put('/api/classes/:id', rejectImmutableMutation);
  app.patch('/api/classes/:id', rejectImmutableMutation);
  app.post('/api/classes/clear', rejectImmutableMutation);
  app.post('/api/classes/reset', rejectImmutableMutation);

  app.get('/api/bookmarks', (_req: Request, res: Response) => {
    const store = ensureStore();
    const sorted = [...store.bookmarks].sort((a, b) => b.createdAtUtcMs - a.createdAtUtcMs);
    res.json({ bookmarks: sorted });
  });

  app.post('/api/bookmarks', (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Invalid request body.' });
      return;
    }

    const classId = typeof body.classId === 'string' ? body.classId.trim() : '';
    const note = typeof body.note === 'string' ? body.note.trim().slice(0, 300) : '';
    const offsetSeconds = Math.max(0, Math.floor(Number(body.offsetSeconds)));

    if (!classId || !note || !Number.isFinite(offsetSeconds)) {
      res.status(400).json({ error: 'Class ID, timestamp offset, and note text are required.' });
      return;
    }

    const store = ensureStore();
    const cls = store.classes.find((c) => c.id === classId);
    if (!cls) {
      res.status(404).json({ error: 'Scheduled class not found.' });
      return;
    }

    const maxOffset = cls.durationSeconds ?? cls.durationMinutes * 60;
    const clampedOffset = Math.min(offsetSeconds, maxOffset);

    const bookmark: BookmarkRecord = {
      id: crypto.randomUUID(),
      classId: cls.id,
      classTitle: cls.title,
      subject: cls.subject,
      offsetSeconds: clampedOffset,
      note,
      createdAtUtcMs: Date.now(),
    };

    store.bookmarks.push(bookmark);
    writeStore(store);

    res.status(201).json({ bookmark });
  });

  app.get('/api/attendance', (_req: Request, res: Response) => {
    const store = ensureStore();
    res.json({
      attendance: store.attendance,
      serverNowUtcMs: Date.now(),
      todayIstDateKey: getIstDateKey(Date.now()),
    });
  });

  app.post('/api/attendance/ping', (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Invalid request body.' });
      return;
    }

    const classId = typeof body.classId === 'string' ? body.classId.trim() : '';
    const deltaSeconds = Math.floor(Number(body.deltaSeconds));

    if (!classId || !Number.isFinite(deltaSeconds) || deltaSeconds <= 0 || deltaSeconds > 120) {
      res.status(400).json({ error: 'Invalid attendance ping payload.' });
      return;
    }

    const store = ensureStore();
    const cls = store.classes.find((c) => c.id === classId);
    if (!cls) {
      res.status(404).json({ error: 'Scheduled class not found.' });
      return;
    }

    const now = Date.now();
    if (now < cls.startUtcMs - 5_000 || now > cls.endUtcMs + 30_000) {
      res.status(400).json({ error: 'Attendance can only be logged while the class is live in IST.' });
      return;
    }

    const istDateKey = getIstDateKey(now);
    const existing = store.attendance.find(
      (a) => a.classId === cls.id && a.istDateKey === istDateKey
    );

    const maxClassSeconds = cls.durationSeconds ?? cls.durationMinutes * 60;
    if (existing) {
      existing.watchedSeconds = Math.min(maxClassSeconds, existing.watchedSeconds + deltaSeconds);
      existing.lastUpdatedUtcMs = now;
    } else {
      store.attendance.push({
        id: crypto.randomUUID(),
        classId: cls.id,
        subject: cls.subject,
        istDateKey,
        watchedSeconds: Math.min(maxClassSeconds, deltaSeconds),
        lastUpdatedUtcMs: now,
      });
    }

    writeStore(store);
    res.json({ attendance: store.attendance });
  });

  const SB_DRILL_MS = 3 * 60 * 60 * 1000;
  const SB_REVIEW_MS = 30 * 60 * 1000;

  app.get('/api/study-buddy', (_req: Request, res: Response) => {
    const store = ensureStore();
    const drills = [...(store.studyBuddyDrills || [])].sort(
      (a, b) => a.startUtcMs - b.startUtcMs
    );
    res.json({ drills, serverNowUtcMs: Date.now() });
  });

  app.post('/api/study-buddy/lock-day', (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Invalid request body.' });
      return;
    }
    const dayLabel = typeof body.dayLabel === 'string' ? body.dayLabel.trim().slice(0, 16) : '';
    const istDateYmd = typeof body.istDateYmd === 'string' ? body.istDateYmd.trim().slice(0, 12) : '';
    const chaptersText = typeof body.chaptersText === 'string' ? body.chaptersText.trim().slice(0, 220) : '';
    const subjectsText = typeof body.subjectsText === 'string' ? body.subjectsText.trim().slice(0, 100) : '';
    const startUtcMs = Number(body.startUtcMs);

    if (!dayLabel || !istDateYmd || !chaptersText || !Number.isFinite(startUtcMs) || startUtcMs <= 0) {
      res.status(400).json({ error: 'Day, IST date, chapters, and valid IST start time are required.' });
      return;
    }

    const now = Date.now();
    if (startUtcMs < now - 120_000) {
      res.status(400).json({ error: 'Study Buddy slot start time cannot be in the past (IST).' });
      return;
    }

    const store = ensureStore();
    if (!Array.isArray(store.studyBuddyDrills)) store.studyBuddyDrills = [];

    const existing = store.studyBuddyDrills.find((d) => d.dayLabel === dayLabel);
    if (existing) {
      res.status(409).json({
        error: `${dayLabel} already has a locked 3-hour Study Buddy slot and cannot be changed.`,
        locked: true,
      });
      return;
    }

    const drillEndUtcMs = startUtcMs + SB_DRILL_MS;
    const slot: StudyBuddyDrillRecord = {
      id: `sb-${dayLabel.toLowerCase()}`,
      dayLabel,
      istDateYmd,
      chaptersText,
      subjectsText: subjectsText || 'JEE Mixed',
      startUtcMs,
      drillEndUtcMs,
      reviewEndUtcMs: drillEndUtcMs + SB_REVIEW_MS,
      createdAtUtcMs: now,
      locked: true,
      immutable: true,
    };

    store.studyBuddyDrills.push(slot);
    writeStore(store);

    res.status(201).json({ slot, drills: [...store.studyBuddyDrills].sort((a, b) => a.startUtcMs - b.startUtcMs) });
  });

  app.post('/api/study-buddy/lock-bulk', (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const rawSlots = Array.isArray(body?.slots) ? body.slots : [];
    if (rawSlots.length === 0 || rawSlots.length > 50) {
      res.status(400).json({ error: 'Provide between 1 and 50 slots to schedule.' });
      return;
    }

    const now = Date.now();
    const store = ensureStore();
    if (!Array.isArray(store.studyBuddyDrills)) store.studyBuddyDrills = [];
    const existingDays = new Set(store.studyBuddyDrills.map((d) => d.dayLabel));

    let createdCount = 0;
    for (const item of rawSlots) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      const dayLabel = typeof rec.dayLabel === 'string' ? rec.dayLabel.trim().slice(0, 16) : '';
      const istDateYmd = typeof rec.istDateYmd === 'string' ? rec.istDateYmd.trim().slice(0, 12) : '';
      const chaptersText = typeof rec.chaptersText === 'string' ? rec.chaptersText.trim().slice(0, 220) : '';
      const subjectsText = typeof rec.subjectsText === 'string' ? rec.subjectsText.trim().slice(0, 100) : '';
      const startUtcMs = Number(rec.startUtcMs);

      if (!dayLabel || !istDateYmd || !chaptersText || !Number.isFinite(startUtcMs)) continue;
      if (existingDays.has(dayLabel)) continue;
      if (startUtcMs < now - 120_000) continue;

      const drillEndUtcMs = startUtcMs + SB_DRILL_MS;
      store.studyBuddyDrills.push({
        id: `sb-${dayLabel.toLowerCase()}`,
        dayLabel,
        istDateYmd,
        chaptersText,
        subjectsText: subjectsText || 'JEE Mixed',
        startUtcMs,
        drillEndUtcMs,
        reviewEndUtcMs: drillEndUtcMs + SB_REVIEW_MS,
        createdAtUtcMs: now,
        locked: true,
        immutable: true,
      });
      existingDays.add(dayLabel);
      createdCount += 1;
    }

    writeStore(store);
    res.status(201).json({
      createdCount,
      drills: [...store.studyBuddyDrills].sort((a, b) => a.startUtcMs - b.startUtcMs),
    });
  });

  app.post('/api/study-buddy/:id/checkin', (req: Request, res: Response) => {
    const { id } = req.params;
    const store = ensureStore();
    const slot = (store.studyBuddyDrills || []).find((d) => d.id === id);
    if (!slot) {
      res.status(404).json({ error: 'Study Buddy slot not found.' });
      return;
    }

    const now = Date.now();
    if (now < slot.startUtcMs - 5_000) {
      res.status(403).json({ error: 'This 3-hour Study Buddy slot has not opened in IST yet.' });
      return;
    }
    if (now > slot.drillEndUtcMs) {
      res.status(403).json({
        error: 'The 3-hour Study Buddy IST slot has ended. Unattended slots are permanently marked Missed.',
      });
      return;
    }

    if (!slot.checkedInUtcMs) {
      slot.checkedInUtcMs = now;
      writeStore(store);
    }

    res.json({ slot, drills: [...store.studyBuddyDrills].sort((a, b) => a.startUtcMs - b.startUtcMs) });
  });

  app.post('/api/study-buddy/:id/complete', (req: Request, res: Response) => {
    const { id } = req.params;
    const body = req.body as Record<string, unknown>;
    const scoreText = typeof body?.scoreText === 'string' ? body.scoreText.trim().slice(0, 80) : '';
    const errorCopyNote =
      typeof body?.errorCopyNote === 'string' ? body.errorCopyNote.trim().slice(0, 500) : '';

    const store = ensureStore();
    const slot = (store.studyBuddyDrills || []).find((d) => d.id === id);
    if (!slot) {
      res.status(404).json({ error: 'Study Buddy slot not found.' });
      return;
    }

    const now = Date.now();
    if (now < slot.startUtcMs - 5_000) {
      res.status(403).json({ error: 'Cannot submit before the IST slot opens.' });
      return;
    }
    if (now > slot.reviewEndUtcMs) {
      res.status(403).json({
        error: 'The 3-hour drill and 30-min review window have closed. Missed slots cannot be edited.',
      });
      return;
    }
    if (now > slot.drillEndUtcMs && !slot.checkedInUtcMs) {
      res.status(403).json({
        error: 'You missed checking in during the 3-hour live IST slot.',
      });
      return;
    }

    slot.checkedInUtcMs = slot.checkedInUtcMs ?? now;
    slot.completedUtcMs = slot.completedUtcMs ?? now;
    if (scoreText) slot.scoreText = scoreText;
    if (errorCopyNote) slot.errorCopyNote = errorCopyNote;

    writeStore(store);
    res.json({ slot, drills: [...store.studyBuddyDrills].sort((a, b) => a.startUtcMs - b.startUtcMs) });
  });

  app.delete('/api/study-buddy', rejectImmutableMutation);
  app.delete('/api/study-buddy/:id', rejectImmutableMutation);
  app.put('/api/study-buddy/:id', rejectImmutableMutation);
  app.patch('/api/study-buddy/:id', rejectImmutableMutation);

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Server error:', err.message);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}

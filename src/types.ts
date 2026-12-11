export type Subject = 'Physics' | 'Chemistry' | 'Mathematics' | 'Biology' | 'General';

export type ClassLifecycleStatus = 'UPCOMING' | 'LIVE' | 'ENDED';

export type ClassCategory = 'MARATHON' | 'REVISION' | 'CUSTOM';

export interface JoinedStreamPart {
  youtubeId: string;
  title: string;
  clipStartSeconds?: number;
  durationSeconds: number;
  startOffsetSeconds: number;
  endOffsetSeconds: number;
}

export interface LockedClassSession {
  id: string;
  title: string;
  subject: Subject;
  instructor: string;
  chapter: string;
  dayLabel?: string;
  slotLabel?: string;
  category?: ClassCategory;
  seriesName?: string;
  youtubeId: string;
  youtubeUrl: string;
  parts?: JoinedStreamPart[];
  startUtcMs: number;
  durationMinutes: number; // Strictly 1 to 720 (up to 12 hours)
  durationSeconds?: number; // Exact video length in seconds (up to 43200s)
  endUtcMs: number;
  createdAtUtcMs: number;
  locked: true;
  immutable: true;
  needsExactDurationSync?: boolean;
}

export interface ClassBookmark {
  id: string;
  classId: string;
  classTitle: string;
  subject: Subject;
  offsetSeconds: number;
  note: string;
  createdAtUtcMs: number;
}

export interface AttendanceRecord {
  id: string;
  classId: string;
  subject: Subject;
  istDateKey: string; // YYYY-MM-DD in Asia/Kolkata
  watchedSeconds: number;
  lastUpdatedUtcMs: number;
}

export interface StudyBuddyDrillSlot {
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

export interface ClassroomLedger {
  classes: LockedClassSession[];
  bookmarks: ClassBookmark[];
  attendance: AttendanceRecord[];
  studyBuddyDrills?: StudyBuddyDrillSlot[];
}

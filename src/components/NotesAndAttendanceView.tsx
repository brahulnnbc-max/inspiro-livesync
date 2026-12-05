import React, { useMemo, useState } from 'react';
import { Bookmark, Clock } from 'lucide-react';
import type { AttendanceRecord, ClassBookmark, LockedClassSession, Subject } from '../types';
import { formatHMS, formatIstDateTimeShort } from '../lib/istTime';

interface NotesViewProps {
  bookmarks: ClassBookmark[];
}

export const NotesView: React.FC<NotesViewProps> = ({ bookmarks }) => {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return bookmarks;
    return bookmarks.filter(
      (b) =>
        b.note.toLowerCase().includes(q) ||
        b.classTitle.toLowerCase().includes(q) ||
        b.subject.toLowerCase().includes(q)
    );
  }, [bookmarks, query]);

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Timestamp Notes Ledger
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Notes anchored to exact live IST broadcast seconds across your locked classes.
          </p>
        </div>

        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search notes or class titles..."
          aria-label="Search timestamp notes"
          className="w-full sm:w-72 px-3.5 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-10 text-center space-y-2">
          <Bookmark className="w-5 h-5 mx-auto text-slate-400" />
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
            No timestamp notes recorded yet
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Capture notes inside any live classroom session to build your revision log.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] divide-y divide-slate-200 dark:divide-slate-800">
          {filtered.map((item) => (
            <div key={item.id} className="p-5 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-mono text-sky-600 dark:text-sky-400 font-medium">
                  {formatHMS(item.offsetSeconds)}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-slate-700 dark:text-slate-300">{item.subject}</span>
                <span aria-hidden="true">·</span>
                <span>{item.classTitle}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">{formatIstDateTimeShort(item.createdAtUtcMs)}</span>
              </div>
              <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                {item.note}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};

interface AttendanceViewProps {
  attendance: AttendanceRecord[];
  classes: LockedClassSession[];
  todayIstDateKey: string;
}

const ALL_SUBJECTS: Subject[] = ['Physics', 'Chemistry', 'Mathematics', 'Biology', 'General'];

export const AttendanceView: React.FC<AttendanceViewProps> = ({
  attendance,
  classes,
  todayIstDateKey,
}) => {
  const totalsBySubject = useMemo(() => {
    const map: Record<Subject, number> = {
      Physics: 0,
      Chemistry: 0,
      Mathematics: 0,
      Biology: 0,
      General: 0,
    };
    for (const rec of attendance) {
      map[rec.subject] = (map[rec.subject] || 0) + rec.watchedSeconds;
    }
    return map;
  }, [attendance]);

  const totalWatchedSec = useMemo(
    () => attendance.reduce((acc, r) => acc + r.watchedSeconds, 0),
    [attendance]
  );

  const todayWatchedSec = useMemo(
    () =>
      attendance
        .filter((r) => r.istDateKey === todayIstDateKey)
        .reduce((acc, r) => acc + r.watchedSeconds, 0),
    [attendance, todayIstDateKey]
  );

  const classMap = useMemo(() => {
    const m = new Map<string, LockedClassSession>();
    for (const c of classes) m.set(c.id, c);
    return m;
  }, [classes]);

  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          Live IST Attendance Ledger
        </h2>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
          Verified watch time logged automatically while attending clock-locked IST broadcasts.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-1">
          <span className="text-xs text-slate-500 dark:text-slate-400">Today in IST ({todayIstDateKey})</span>
          <p className="text-2xl font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {formatHMS(todayWatchedSec)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-1">
          <span className="text-xs text-slate-500 dark:text-slate-400">Cumulative Live Time</span>
          <p className="text-2xl font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {formatHMS(totalWatchedSec)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-1">
          <span className="text-xs text-slate-500 dark:text-slate-400">Locked Classes Scheduled</span>
          <p className="text-2xl font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {classes.length}
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Subject Breakdown
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
          {ALL_SUBJECTS.map((subj) => (
            <div key={subj} className="space-y-1">
              <span className="text-xs text-slate-500 dark:text-slate-400">{subj}</span>
              <p className="text-base font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                {formatHMS(totalsBySubject[subj])}
              </p>
            </div>
          ))}
        </div>
      </div>

      {attendance.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-10 text-center space-y-2">
          <Clock className="w-5 h-5 mx-auto text-slate-400" />
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
            No live attendance logged yet
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Watch any active IST broadcast to record verified attendance automatically.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] divide-y divide-slate-200 dark:divide-slate-800">
          {attendance.map((rec) => {
            const cls = classMap.get(rec.classId);
            return (
              <div key={rec.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="space-y-0.5">
                  <p className="font-medium text-slate-900 dark:text-slate-100">
                    {cls ? cls.title : 'Scheduled Class'}
                  </p>
                  <p className="text-slate-500 dark:text-slate-400 font-mono">
                    {rec.subject} · {rec.istDateKey}
                  </p>
                </div>
                <span className="font-mono font-semibold text-sky-600 dark:text-sky-400 tabular-nums">
                  {formatHMS(rec.watchedSeconds)} attended
                </span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};

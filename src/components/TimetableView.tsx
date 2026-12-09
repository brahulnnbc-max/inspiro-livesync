import React, { useMemo, useState } from 'react';
import { Clock, Coffee, Lock, Play } from 'lucide-react';
import type { ClassLifecycleStatus, LockedClassSession, Subject } from '../types';
import { getActiveDailyBreak } from '../lib/dailyBreaks';
import {
  formatHMS,
  formatIstClockHMS,
  formatIstDateTimeHMS,
  getClassLifecycleStatus,
} from '../lib/istTime';

interface TimetableViewProps {
  classes: LockedClassSession[];
  nowUtcMs: number;
  selectedClassId: string | null;
  onSelectClass: (id: string) => void;
  onOpenScheduleModal: () => void;
}

type StatusFilter = 'ALL' | ClassLifecycleStatus;
type SubjectFilter = 'ALL' | Subject;
type TrackFilter = 'ALL' | 'REVISION' | 'MARATHON';

const STATUS_TABS: { id: StatusFilter; label: string }[] = [
  { id: 'ALL', label: 'All Classes' },
  { id: 'LIVE', label: 'Live Now' },
  { id: 'UPCOMING', label: 'Upcoming' },
  { id: 'ENDED', label: 'Completed' },
];

const SUBJECT_OPTIONS: SubjectFilter[] = [
  'ALL',
  'Physics',
  'Chemistry',
  'Mathematics',
  'Biology',
  'General',
];

export const TimetableView: React.FC<TimetableViewProps> = ({
  classes,
  nowUtcMs,
  selectedClassId,
  onSelectClass,
  onOpenScheduleModal,
}) => {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [subjectFilter, setSubjectFilter] = useState<SubjectFilter>('ALL');
  const [trackFilter, setTrackFilter] = useState<TrackFilter>('ALL');
  const activeBreak = useMemo(() => getActiveDailyBreak(nowUtcMs), [nowUtcMs]);

  const filtered = useMemo(() => {
    return classes.filter((cls) => {
      const st = getClassLifecycleStatus(cls, nowUtcMs);
      if (statusFilter !== 'ALL' && st !== statusFilter) return false;
      if (subjectFilter !== 'ALL' && cls.subject !== subjectFilter) return false;
      if (trackFilter === 'REVISION' && cls.category !== 'REVISION') return false;
      if (trackFilter === 'MARATHON' && cls.category === 'REVISION') return false;
      return true;
    });
  }, [classes, nowUtcMs, statusFilter, subjectFilter, trackFilter]);

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Locked IST Timetable
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Daily locked IST breaks: 2:00–2:15 PM IST (15m after 4h sitting; today 1:35–2:05 PM), 5:15–6:00 PM IST (45m), and 7:15–7:30 PM IST Lunch (15m) — live streams pause and resume automatically.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/80">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === tab.id
                    ? 'bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by schedule track"
            value={trackFilter}
            onChange={(e) => setTrackFilter(e.target.value as TrackFilter)}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500"
          >
            <option value="ALL">All Tracks</option>
            <option value="REVISION">Revision Series (6 AM)</option>
            <option value="MARATHON">Main Marathon (10 AM)</option>
          </select>

          <select
            aria-label="Filter by subject"
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value as SubjectFilter)}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500"
          >
            {SUBJECT_OPTIONS.map((subj) => (
              <option key={subj} value={subj}>
                {subj === 'ALL' ? 'All Subjects' : subj}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-10 text-center space-y-3">
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
            No scheduled classes match the active filter.
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Schedule a new IST-locked live broadcast to add it to this ledger.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={onOpenScheduleModal}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-sky-600 hover:bg-sky-500 text-white transition-colors"
            >
              <Lock className="w-3.5 h-3.5" />
              Schedule Locked Class
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] divide-y divide-slate-200 dark:divide-slate-800">
          {filtered.map((cls) => {
            const st = getClassLifecycleStatus(cls, nowUtcMs);
            const untilStartSec =
              st === 'UPCOMING' ? Math.max(0, Math.ceil((cls.startUtcMs - nowUtcMs) / 1000)) : 0;
            const isSelected = selectedClassId === cls.id;

            return (
              <div
                key={cls.id}
                className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-900/50 transition-colors"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                    {st === 'LIVE' && activeBreak ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-amber-600 dark:text-amber-400">
                        <Coffee className="w-3.5 h-3.5" />
                        Paused · {activeBreak.shortLabel} (Resumes {formatIstClockHMS(activeBreak.endUtcMs)})
                      </span>
                    ) : st === 'LIVE' ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#FF0000]">
                        <span className="w-2 h-2 rounded-full bg-[#FF0000]" aria-hidden="true" />
                        LIVE
                      </span>
                    ) : st === 'UPCOMING' ? (
                      <span className="inline-flex items-center gap-1.5 font-medium text-sky-600 dark:text-sky-400">
                        <Clock className="w-3.5 h-3.5" />
                        Starts in {formatHMS(untilStartSec)}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 font-medium text-slate-500 dark:text-slate-400">
                        <Lock className="w-3.5 h-3.5" />
                        Completed
                      </span>
                    )}
                    <span className="text-slate-400" aria-hidden="true">·</span>
                    <span className="font-medium text-slate-700 dark:text-slate-300">{cls.subject}</span>
                    {cls.seriesName && (
                      <>
                        <span className="text-slate-400" aria-hidden="true">·</span>
                        <span className="px-1.5 py-0.5 rounded bg-sky-500/10 text-sky-600 dark:text-sky-400 font-medium">
                          {cls.seriesName}
                        </span>
                      </>
                    )}
                    <span className="text-slate-400" aria-hidden="true">·</span>
                    <span className="text-slate-500 dark:text-slate-400">{cls.instructor}</span>
                  </div>

                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {cls.title}
                  </h3>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono text-slate-500 dark:text-slate-400">
                    <span>
                      {st === 'LIVE'
                        ? `Live since ${formatIstDateTimeHMS(cls.startUtcMs)}`
                        : st === 'UPCOMING'
                        ? `Goes live ${formatIstDateTimeHMS(cls.startUtcMs)}`
                        : `Aired ${formatIstDateTimeHMS(cls.startUtcMs)}`}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-xs text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                    <Lock className="w-3 h-3" />
                    Locked
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectClass(cls.id)}
                    className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                      st === 'LIVE'
                        ? 'bg-[#FF0000] hover:bg-[#e60000] text-white'
                        : isSelected
                        ? 'bg-sky-600 hover:bg-sky-500 text-white'
                        : 'bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white'
                    }`}
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    {st === 'LIVE' ? 'Watch Live' : st === 'UPCOMING' ? 'Waiting Room' : 'View Summary'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};

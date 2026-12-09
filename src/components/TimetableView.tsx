import React, { useMemo, useState } from 'react';
import { Clock, Coffee, Lock, Play } from 'lucide-react';
import type { ClassLifecycleStatus, LockedClassSession, Subject } from '../types';
import { getActiveDailyBreak } from '../lib/dailyBreaks';
import {
  formatHMS,
  formatIstClockHMS,
  formatIstDateTimeHMS,
  getClassLifecycleStatus,
  getIstDateKey,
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

const GAP_DAYS: ReadonlyArray<{
  dayLabel: string;
  istDateYmd: string;
  title: string;
}> = [
  { dayLabel: 'GAP 1', istDateYmd: '2026-12-10', title: 'GAP 1 · Full Solo Re-solve Day (N4–N5 ★ PYQs + Chem Bonding & Org Recall)' },
  { dayLabel: 'GAP 2', istDateYmd: '2026-12-13', title: 'GAP 2 · Solo Re-solve Day (N6–N7 ★ PYQs + Error Copy + Org Recall)' },
  { dayLabel: 'GAP 3', istDateYmd: '2026-12-16', title: 'GAP 3 · Solo Re-solve Day (N8–N9 ★ PYQs + Error Copy + Org Recall)' },
  { dayLabel: 'GAP 4', istDateYmd: '2026-12-19', title: 'GAP 4 · Solo Re-solve Day (N10–N11 ★ PYQs + Error Copy + Org Recall)' },
  { dayLabel: 'GAP 5', istDateYmd: '2026-12-22', title: 'GAP 5 · Solo Re-solve Day (N12–N13 ★ PYQs + Error Copy + Org Recall)' },
  { dayLabel: 'GAP 6', istDateYmd: '2026-12-25', title: 'GAP 6 · Solo Re-solve Day (N14–N15 ★ PYQs + Error Copy + Org Recall)' },
  { dayLabel: 'GAP 7', istDateYmd: '2026-12-28', title: 'GAP 7 · Solo Re-solve Day (N16–N17 P1 Wrap-up ★ PYQs + Org Recall)' },
  { dayLabel: 'GAP 8', istDateYmd: '2026-12-31', title: 'GAP 8 · Solo Re-solve Day (N18–N19 ★ PYQs + Error Copy + Org Recall)' },
  { dayLabel: 'GAP 9', istDateYmd: '2027-01-03', title: 'GAP 9 · Solo Re-solve Day (N20–N21 ★ PYQs + Error Copy + Org Recall)' },
  { dayLabel: 'GAP 10', istDateYmd: '2027-01-06', title: 'GAP 10 · Solo Re-solve Day (N22–N23 ★ PYQs + Error Copy + Org Recall)' },
  { dayLabel: 'GAP 11', istDateYmd: '2027-01-09', title: 'GAP 11 · Solo Re-solve Day (N24–N25 ★ PYQs + Error Copy + Org Recall)' },
  { dayLabel: 'GAP 12', istDateYmd: '2027-01-12', title: 'GAP 12 · Final Solo Re-solve Day (N26–N27 ★ PYQs + Error Copy)' },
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

  const timelineItems = useMemo(() => {
    type Item =
      | { kind: 'CLASS'; cls: LockedClassSession }
      | { kind: 'GAP'; dayLabel: string; istDateYmd: string; title: string; startUtcMs: number };

    const items: Item[] = filtered.map((cls) => ({ kind: 'CLASS', cls }));

    if (
      (statusFilter === 'ALL' || statusFilter === 'UPCOMING') &&
      subjectFilter === 'ALL' &&
      trackFilter === 'ALL'
    ) {
      const todayKey = getIstDateKey(nowUtcMs);
      for (const g of GAP_DAYS) {
        if (statusFilter === 'UPCOMING' && g.istDateYmd < todayKey) continue;
        const [y, m, d] = g.istDateYmd.split('-').map(Number);
        const startUtcMs = Date.UTC(y, m - 1, d, 6, 0, 0) - 5.5 * 60 * 60 * 1000;
        items.push({ kind: 'GAP', ...g, startUtcMs });
      }
      items.sort((a, b) => {
        const ta = a.kind === 'CLASS' ? a.cls.startUtcMs : a.startUtcMs;
        const tb = b.kind === 'CLASS' ? b.cls.startUtcMs : b.startUtcMs;
        return ta - tb;
      });
    }
    return items;
  }, [filtered, statusFilter, subjectFilter, trackFilter, nowUtcMs]);

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Locked IST Timetable · 2-On / 1-Gap Plan
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Daily locked IST breaks: 2:00–2:15 PM IST (15m after 4h sitting), 5:15–6:00 PM IST (45m), and 7:15–7:30 PM IST Lunch (15m) — 10 Dec is a full Gap Day, then 2-On / 1-Gap onward (ends 11 Jan 2027).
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

      {timelineItems.length === 0 ? (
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
          {timelineItems.map((item) => {
            if (item.kind === 'GAP') {
              return (
                <div
                  key={item.dayLabel}
                  className="p-5 bg-amber-500/5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                      <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-700 dark:text-amber-300 font-mono font-semibold">
                        {item.dayLabel}
                      </span>
                      <span className="font-mono text-slate-600 dark:text-slate-300">
                        {item.istDateYmd}
                      </span>
                      <span className="text-slate-400" aria-hidden="true">·</span>
                      <span className="font-medium text-amber-700 dark:text-amber-300">
                        No New Live Lectures
                      </span>
                    </div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      {item.title}
                    </h3>
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300 text-xs font-semibold whitespace-nowrap shrink-0">
                    Self-Study Gap Day
                  </span>
                </div>
              );
            }
            const cls = item.cls;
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

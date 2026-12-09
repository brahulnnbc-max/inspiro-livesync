import React, { useMemo, useState } from 'react';
import { Clock, Layers, Lock, Play, Sparkles } from 'lucide-react';
import type { LockedClassSession, Subject } from '../types';
import {
  formatHMS,
  formatIstDateTimeHMS,
  getClassLifecycleStatus,
  getIstDateKey,
} from '../lib/istTime';

interface RevisionSeriesViewProps {
  classes: LockedClassSession[];
  nowUtcMs: number;
  selectedClassId: string | null;
  onSelectClass: (id: string) => void;
}

type SeriesFilter =
  | 'ALL'
  | 'Eduniti · Revision Series'
  | 'DexterChem · Revision Series'
  | 'Rapid Revision · Maths';

type SubjectFilter = 'ALL' | Subject;

const SERIES_OPTIONS: { id: SeriesFilter; label: string }[] = [
  { id: 'ALL', label: 'All Revision Series' },
  { id: 'Eduniti · Revision Series', label: 'Physics · Eduniti Revision' },
  { id: 'DexterChem · Revision Series', label: 'Chemistry · DexterChem Revision' },
  { id: 'Rapid Revision · Maths', label: 'Maths · Rapid Revision' },
];

export const RevisionSeriesView: React.FC<RevisionSeriesViewProps> = ({
  classes,
  nowUtcMs,
  selectedClassId,
  onSelectClass,
}) => {
  const [seriesFilter, setSeriesFilter] = useState<SeriesFilter>('ALL');
  const [subjectFilter, setSubjectFilter] = useState<SubjectFilter>('ALL');

  const revisionClasses = useMemo(
    () =>
      classes
        .filter((c) => c.category === 'REVISION')
        .sort((a, b) => a.startUtcMs - b.startUtcMs),
    [classes]
  );

  const marathonByDay = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const c of classes) {
      if (c.category === 'REVISION') continue;
      if (!c.dayLabel) continue;
      const list = map.get(c.dayLabel) ?? [];
      list.push(c.chapter || c.title);
      map.set(c.dayLabel, list);
    }
    return map;
  }, [classes]);

  const filtered = useMemo(() => {
    return revisionClasses.filter((cls) => {
      if (seriesFilter !== 'ALL' && cls.seriesName !== seriesFilter) return false;
      if (subjectFilter !== 'ALL' && cls.subject !== subjectFilter) return false;
      return true;
    });
  }, [revisionClasses, seriesFilter, subjectFilter]);

  const groupedByDay = useMemo(() => {
    const groups: {
      dayLabel: string;
      dateKey: string;
      sessions: LockedClassSession[];
      marathonChapters: string[];
    }[] = [];
    const byDay = new Map<string, LockedClassSession[]>();

    for (const cls of filtered) {
      const key = `${cls.dayLabel || 'REV'}::${getIstDateKey(cls.startUtcMs)}`;
      const arr = byDay.get(key) ?? [];
      arr.push(cls);
      byDay.set(key, arr);
    }

    for (const [key, sessions] of byDay.entries()) {
      const [dayLabel, dateKey] = key.split('::');
      groups.push({
        dayLabel,
        dateKey,
        sessions,
        marathonChapters: marathonByDay.get(dayLabel) ?? [],
      });
    }

    return groups;
  }, [filtered, marathonByDay]);

  const liveCount = useMemo(
    () => revisionClasses.filter((c) => getClassLifecycleStatus(c, nowUtcMs) === 'LIVE').length,
    [revisionClasses, nowUtcMs]
  );

  const joinedMultiPartCount = useMemo(
    () => revisionClasses.filter((c) => (c.parts?.length ?? 1) > 1).length,
    [revisionClasses]
  );

  return (
    <section className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-sky-600 dark:text-sky-400">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Pre-Marathon Morning Revision Series · N2 (06 Dec) to N27 (11 Jan · 2-On / 1-Gap)</span>
          </div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Revision Series Schedule (06:00 AM IST)
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 max-w-3xl leading-relaxed">
            Topic-matched rapid revision lectures starting tomorrow at 06:00:00 AM IST before the 10:00 AM main marathon. Only concept revision lectures are scheduled (PYQ-only videos excluded), with a 10-minute break between topics and multi-part chapters joined continuously with zero gap.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter by revision series"
            value={seriesFilter}
            onChange={(e) => setSeriesFilter(e.target.value as SeriesFilter)}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500"
          >
            {SERIES_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by subject"
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value as SubjectFilter)}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500"
          >
            {(['ALL', 'Physics', 'Chemistry', 'Mathematics'] as const).map((subj) => (
              <option key={subj} value={subj}>
                {subj === 'ALL' ? 'All Subjects' : subj}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Morning Window
          </p>
          <p className="mt-1 text-base font-semibold font-mono text-slate-900 dark:text-white">
            06:00 AM IST
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            N2 (06 Dec) – N27 (11 Jan · 2-On / 1-Gap)
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Session Rules
          </p>
          <p className="mt-1 text-base font-semibold font-mono text-slate-900 dark:text-white">
            10m Break · 0s Part Gap
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {joinedMultiPartCount} joined multi-part streams
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Scheduled Revision Slots
          </p>
          <p className="mt-1 text-base font-semibold font-mono text-slate-900 dark:text-white">
            {revisionClasses.length} Locked
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {liveCount} currently live
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Stream Policy
          </p>
          <p className="mt-1 text-base font-semibold text-slate-900 dark:text-white">
            Revision Only
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            PYQs excluded · Duration hidden
          </p>
        </div>
      </div>

      {/* Day-wise Revision Groups */}
      {groupedByDay.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-10 text-center text-sm text-slate-500 dark:text-slate-400">
          No revision series sessions match the selected filters.
        </div>
      ) : (
        <div className="space-y-4">
          {groupedByDay.map((group, idx) => {
            const prevGroup = idx > 0 ? groupedByDay[idx - 1] : null;
            const prevDayMs = prevGroup ? Date.parse(`${prevGroup.dateKey}T00:00:00Z`) : null;
            const curDayMs = Date.parse(`${group.dateKey}T00:00:00Z`);
            const gapDatesBetween: string[] = [];
            if (prevDayMs !== null && Number.isFinite(prevDayMs) && Number.isFinite(curDayMs)) {
              const revGapSet = new Set([
                '2026-12-10',
                '2026-12-13',
                '2026-12-16',
                '2026-12-19',
                '2026-12-22',
                '2026-12-25',
                '2026-12-28',
                '2026-12-31',
                '2027-01-03',
                '2027-01-06',
                '2027-01-09',
              ]);
              for (let t = prevDayMs + 24 * 60 * 60 * 1000; t < curDayMs; t += 24 * 60 * 60 * 1000) {
                const ymd = new Date(t).toISOString().slice(0, 10);
                if (revGapSet.has(ymd)) gapDatesBetween.push(ymd);
              }
            }
            const gapDateStr = gapDatesBetween[0] ?? null;

            return (
              <React.Fragment key={`${group.dayLabel}-${group.dateKey}`}>
                {gapDateStr && (
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 font-semibold text-amber-700 dark:text-amber-300">
                      <span className="px-2 py-0.5 rounded bg-amber-500/20 font-mono">GAP DAY</span>
                      <span className="font-mono">{gapDateStr}</span>
                      <span>· Solo Re-solve Day (Re-solve ★ PYQs alone + Error Copy + Organic/Inorganic recall)</span>
                    </div>
                    <span className="text-[11px] font-mono text-amber-700/80 dark:text-amber-300/80">
                      No Live Marathon
                    </span>
                  </div>
                )}
                <div
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden"
                >
              <div className="px-5 py-3 bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2.5 text-xs">
                  <span className="px-2 py-0.5 rounded bg-sky-600 text-white font-mono font-semibold">
                    {group.dayLabel}
                  </span>
                  <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                    {group.dateKey}
                  </span>
                  {group.marathonChapters.length > 0 && (
                    <>
                      <span className="text-slate-400" aria-hidden="true">·</span>
                      <span className="text-slate-600 dark:text-slate-400">
                        Main Marathon Topics: <strong className="font-medium text-slate-800 dark:text-slate-200">{group.marathonChapters.join(' + ')}</strong>
                      </span>
                    </>
                  )}
                </div>
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  {group.sessions.length} {group.sessions.length === 1 ? 'session' : 'sessions'} · 10m break between
                </span>
              </div>

              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {group.sessions.map((cls) => {
                  const st = getClassLifecycleStatus(cls, nowUtcMs);
                  const untilStartSec =
                    st === 'UPCOMING'
                      ? Math.max(0, Math.ceil((cls.startUtcMs - nowUtcMs) / 1000))
                      : 0;
                  const partCount = cls.parts?.length ?? 1;
                  const isSelected = selectedClassId === cls.id;

                  return (
                    <div
                      key={cls.id}
                      className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-900/40 transition-colors"
                    >
                      <div className="space-y-2 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          {st === 'LIVE' ? (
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
                          <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium">
                            {cls.seriesName || 'Revision Series'}
                          </span>

                          <span className="px-2 py-0.5 rounded bg-sky-500/10 text-sky-600 dark:text-sky-400 font-medium">
                            {cls.subject}
                          </span>

                          {partCount > 1 && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-medium">
                              <Layers className="w-3 h-3" />
                              {partCount} Parts Joined (0s Gap)
                            </span>
                          )}
                        </div>

                        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                          {cls.title}
                        </h3>

                        {partCount > 1 && cls.parts && (
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-400">
                            {cls.parts.map((p, idx) => (
                              <span
                                key={`${cls.id}-${p.youtubeId}`}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#090D16]"
                              >
                                <span className="font-mono text-slate-400">{idx + 1}.</span>
                                <span>{p.title}</span>
                              </span>
                            ))}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono text-slate-500 dark:text-slate-400">
                          <span>
                            {st === 'LIVE'
                              ? `Live since ${formatIstDateTimeHMS(cls.startUtcMs)}`
                              : st === 'UPCOMING'
                              ? `Goes live ${formatIstDateTimeHMS(cls.startUtcMs)}`
                              : `Aired ${formatIstDateTimeHMS(cls.startUtcMs)}`}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{cls.instructor}</span>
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
                          {st === 'LIVE'
                            ? 'Watch Live'
                            : st === 'UPCOMING'
                            ? 'Waiting Room'
                            : 'View Summary'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
                </div>
              </React.Fragment>
            );
          })}
        </div>
      )}
    </section>
  );
};

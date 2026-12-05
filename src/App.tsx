import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarClock, Lock, Moon, Plus, Sun } from 'lucide-react';
import type {
  AttendanceRecord,
  ClassBookmark,
  LockedClassSession,
  StudyBuddyDrillSlot,
  Subject,
} from './types';
import {
  fetchAttendance,
  fetchBookmarks,
  fetchClasses,
  fetchStudyBuddyDrills,
} from './lib/api';
import {
  formatHMS,
  formatIstClockHMS,
  formatIstDate,
  getClassLifecycleStatus,
  getIstDateKey,
} from './lib/istTime';
import { getActiveDailyBreak } from './lib/dailyBreaks';
import { getStudyBuddyStatus } from './lib/studyBuddyData';
import { LiveLockedPlayer } from './components/LiveLockedPlayer';
import { ScheduleClassModal } from './components/ScheduleClassModal';
import { TimetableView } from './components/TimetableView';
import { AttendanceView, NotesView } from './components/NotesAndAttendanceView';
import { MaraPlanChecklistView } from './components/MaraPlanChecklistView';
import { RevisionSeriesView } from './components/RevisionSeriesView';
import { StudyBuddyView } from './components/StudyBuddyView';

type ActiveTab =
  | 'CLASSROOM'
  | 'TIMETABLE'
  | 'MARA_PLAN'
  | 'REVISION_SERIES'
  | 'STUDY_BUDDY'
  | 'NOTES'
  | 'ATTENDANCE';

const BACKDROP_IMAGE = '/src/assets/images/lecture_stage_backdrop_1796438742984.jpg';

export default function App() {
  const [isDark, setIsDark] = useState(true);
  const [activeTab, setActiveTab] = useState<ActiveTab>('CLASSROOM');
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [schedulePrefill, setSchedulePrefill] = useState<{
    dateYmd?: string;
    title?: string;
    subject?: Subject;
  } | null>(null);

  const [classes, setClasses] = useState<LockedClassSession[]>([]);
  const [bookmarks, setBookmarks] = useState<ClassBookmark[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [studyBuddyDrills, setStudyBuddyDrills] = useState<StudyBuddyDrillSlot[]>([]);
  const [serverDriftMs, setServerDriftMs] = useState(0);
  const [nowUtcMs, setNowUtcMs] = useState(() => Date.now());

  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Sync dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDark]);

  // 1-second IST wall clock ticker calibrated with server UTC drift
  useEffect(() => {
    const tick = window.setInterval(() => {
      setNowUtcMs(Date.now() + serverDriftMs);
    }, 1000);
    return () => window.clearInterval(tick);
  }, [serverDriftMs]);

  const loadAllData = useCallback(async () => {
    setLoadError(null);
    try {
      const [clsRes, bmRes, attRes, sbRes] = await Promise.all([
        fetchClasses(),
        fetchBookmarks(),
        fetchAttendance(),
        fetchStudyBuddyDrills(),
      ]);

      const drift = clsRes.serverNowUtcMs - Date.now();
      setServerDriftMs(drift);
      const calibratedNow = Date.now() + drift;
      setNowUtcMs(calibratedNow);

      setClasses(clsRes.classes);
      setBookmarks(bmRes.bookmarks);
      setAttendance(attRes.attendance);
      setStudyBuddyDrills(sbRes.drills);

      setSelectedClassId((prev) => {
        if (prev && clsRes.classes.some((c) => c.id === prev)) return prev;
        const live = clsRes.classes.find(
          (c) => getClassLifecycleStatus(c, calibratedNow) === 'LIVE'
        );
        if (live) return live.id;
        const upcoming = clsRes.classes.find(
          (c) => getClassLifecycleStatus(c, calibratedNow) === 'UPCOMING'
        );
        if (upcoming) return upcoming.id;
        return clsRes.classes[0]?.id ?? null;
      });
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to reach classroom server.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  const activeBreak = useMemo(() => getActiveDailyBreak(nowUtcMs), [nowUtcMs]);

  const selectedClass = useMemo(
    () => classes.find((c) => c.id === selectedClassId) ?? null,
    [classes, selectedClassId]
  );

  const liveClasses = useMemo(
    () => classes.filter((c) => getClassLifecycleStatus(c, nowUtcMs) === 'LIVE'),
    [classes, nowUtcMs]
  );

  const upcomingClasses = useMemo(
    () => classes.filter((c) => getClassLifecycleStatus(c, nowUtcMs) === 'UPCOMING'),
    [classes, nowUtcMs]
  );

  const todayIstDateKey = useMemo(() => getIstDateKey(nowUtcMs), [nowUtcMs]);

  // Keep live countdown visible in browser tab title when a 3-hour Study Buddy drill or daily break is active
  useEffect(() => {
    const activeDrill = studyBuddyDrills.find((d) => {
      const st = getStudyBuddyStatus(d, nowUtcMs);
      return st === 'LIVE' || st === 'REVIEW_GAP';
    });
    if (activeDrill) {
      const st = getStudyBuddyStatus(activeDrill, nowUtcMs);
      if (st === 'LIVE') {
        const rem = formatHMS(Math.max(0, Math.ceil((activeDrill.drillEndUtcMs - nowUtcMs) / 1000)));
        document.title = `[LIVE ${rem}] ${activeDrill.dayLabel} Study Buddy · Inspiro LiveSync`;
      } else {
        const rem = formatHMS(Math.max(0, Math.ceil((activeDrill.reviewEndUtcMs - nowUtcMs) / 1000)));
        document.title = `[REVIEW ${rem}] ${activeDrill.dayLabel} Study Buddy · Inspiro LiveSync`;
      }
      return;
    }
    if (activeBreak && liveClasses.length > 0) {
      const rem = formatHMS(Math.max(0, Math.ceil((activeBreak.endUtcMs - nowUtcMs) / 1000)));
      document.title = `[BREAK ${rem}] Resumes ${formatIstClockHMS(activeBreak.endUtcMs)} · Inspiro LiveSync`;
      return;
    }
    document.title = 'Inspiro LiveSync — IST Clock-Locked Live Classroom';
  }, [studyBuddyDrills, activeBreak, liveClasses.length, nowUtcMs]);

  // Periodically refresh attendance while on Attendance tab
  useEffect(() => {
    if (activeTab !== 'ATTENDANCE') return;
    fetchAttendance()
      .then((res) => setAttendance(res.attendance))
      .catch(() => {
        // silent refresh
      });
  }, [activeTab]);

  const handleClassLocked = (created: LockedClassSession) => {
    setClasses((prev) =>
      [...prev, created].sort((a, b) => a.startUtcMs - b.startUtcMs)
    );
    setSelectedClassId(created.id);
    setIsScheduleModalOpen(false);
    setSchedulePrefill(null);
    setActiveTab('CLASSROOM');
  };

  const handleSelectClassFromTimetable = (id: string) => {
    setSelectedClassId(id);
    setActiveTab('CLASSROOM');
  };

  const handleOpenQuickSchedule = (prefill: {
    dateYmd: string;
    title: string;
    subject: Subject;
  }) => {
    setSchedulePrefill(prefill);
    setIsScheduleModalOpen(true);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#090D16] text-slate-900 dark:text-slate-100">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-[#090D16]/90 backdrop-blur-sm sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line brand wordmark */}
          <a
            href="#classroom"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('CLASSROOM');
            }}
            className="text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            Inspiro LiveSync
          </a>

          {/* Zone 2: Single-line navigation links */}
          <nav className="hidden lg:flex items-center gap-5 text-sm font-medium" aria-label="Primary navigation">
            {(
              [
                { id: 'CLASSROOM', label: 'Live Classroom' },
                { id: 'TIMETABLE', label: 'Timetable' },
                { id: 'MARA_PLAN', label: 'Mara Plan' },
                { id: 'REVISION_SERIES', label: 'Revision Series' },
                { id: 'STUDY_BUDDY', label: 'Study Buddy' },
                { id: 'NOTES', label: 'Notes' },
                { id: 'ATTENDANCE', label: 'Attendance' },
              ] as const
            ).map((nav) => (
              <button
                key={nav.id}
                type="button"
                onClick={() => setActiveTab(nav.id)}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === nav.id
                    ? 'border-sky-500 text-slate-900 dark:text-white'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {nav.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 primary CTA action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => {
                setSchedulePrefill(null);
                setIsScheduleModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-sky-600 hover:bg-sky-500 text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Schedule Class
            </button>
          </div>
        </div>
      </header>

      {/* Mobile / Tablet Tab Bar */}
      <div className="lg:hidden border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] px-4 py-2 flex items-center gap-2 overflow-x-auto">
        {(
          [
            { id: 'CLASSROOM', label: 'Classroom' },
            { id: 'TIMETABLE', label: 'Timetable' },
            { id: 'MARA_PLAN', label: 'Mara Plan' },
            { id: 'REVISION_SERIES', label: 'Revision Series' },
            { id: 'STUDY_BUDDY', label: 'Study Buddy' },
            { id: 'NOTES', label: 'Notes' },
            { id: 'ATTENDANCE', label: 'Attendance' },
          ] as const
        ).map((nav) => (
          <button
            key={nav.id}
            type="button"
            onClick={() => setActiveTab(nav.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
              activeTab === nav.id
                ? 'bg-sky-600 text-white'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {nav.label}
          </button>
        ))}
      </div>

      {/* Workspace IST Telemetry & Class Switcher Toolbar */}
      <div className="border-b border-slate-200 dark:border-slate-800/80 bg-slate-100/70 dark:bg-[#0D1322]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
              <CalendarClock className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span>IST (Asia/Kolkata)</span>
            </span>
            <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
              {formatIstClockHMS(nowUtcMs)}
            </span>
            <span className="text-slate-400" aria-hidden="true">·</span>
            <span className="text-slate-600 dark:text-slate-400">
              {formatIstDate(nowUtcMs)}
            </span>
            <span className="text-slate-400" aria-hidden="true">·</span>
            <span className="text-slate-600 dark:text-slate-400 font-mono">
              {liveClasses.length} Live / {upcomingClasses.length} Upcoming / Up to 12h Slots
            </span>
            {activeBreak && (
              <>
                <span className="text-slate-400" aria-hidden="true">·</span>
                <span className="font-mono font-semibold text-amber-600 dark:text-amber-400">
                  {activeBreak.shortLabel} · Resumes {formatHMS(Math.max(0, Math.ceil((activeBreak.endUtcMs - nowUtcMs) / 1000)))}
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-3">
            {classes.length > 0 && (
              <select
                aria-label="Switch active locked class"
                value={selectedClassId ?? ''}
                onChange={(e) => {
                  setSelectedClassId(e.target.value);
                  setActiveTab('CLASSROOM');
                }}
                className="max-w-xs px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                {classes.map((c) => {
                  const st = getClassLifecycleStatus(c, nowUtcMs);
                  return (
                    <option key={c.id} value={c.id}>
                      [{st}] {c.title}
                    </option>
                  );
                })}
              </select>
            )}

            <button
              type="button"
              onClick={() => setIsDark((prev) => !prev)}
              aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
        {loading ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-12 text-center text-sm text-slate-500 dark:text-slate-400">
            Synchronizing IST classroom schedule...
          </div>
        ) : loadError ? (
          <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-6 text-sm text-rose-400 flex items-center justify-between gap-4">
            <span>{loadError}</span>
            <button
              type="button"
              onClick={loadAllData}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-rose-600 hover:bg-rose-500 text-white"
            >
              Retry
            </button>
          </div>
        ) : (
          <>
            {activeTab === 'CLASSROOM' && (
              selectedClass ? (
                <LiveLockedPlayer
                  session={selectedClass}
                  nowUtcMs={nowUtcMs}
                  bookmarks={bookmarks}
                  onBookmarkAdded={(bm) => setBookmarks((prev) => [bm, ...prev])}
                  onClassesSynced={(updated) => setClasses(updated)}
                />
              ) : (
                <section className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-[#090D16] relative">
                  <div className="relative min-h-[440px] flex items-center justify-center p-8 text-center">
                    <img
                      src={BACKDROP_IMAGE}
                      alt="Distraction-free lecture desk prepared for IST live classes"
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 w-full h-full object-cover opacity-50"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#090D16] via-[#090D16]/75 to-[#090D16]/45" />
                    <div className="relative z-10 max-w-xl space-y-4">
                      <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white [text-wrap:balance]">
                        IST Clock-Locked Live Classroom
                      </h1>
                      <p className="text-sm text-slate-300 leading-relaxed">
                        Schedule live YouTube lectures up to 12 hours in Asia/Kolkata (IST). Once locked, sessions play strictly in real time with seeking, speed changes, edits, and deletions permanently disabled.
                      </p>
                      <div className="pt-2">
                        <button
                          type="button"
                          onClick={() => setIsScheduleModalOpen(true)}
                          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-sky-600 hover:bg-sky-500 text-white transition-colors"
                        >
                          <Lock className="w-4 h-4" />
                          Schedule First Locked Class
                        </button>
                      </div>
                    </div>
                  </div>
                </section>
              )
            )}

            {activeTab === 'TIMETABLE' && (
              <TimetableView
                classes={classes}
                nowUtcMs={nowUtcMs}
                selectedClassId={selectedClassId}
                onSelectClass={handleSelectClassFromTimetable}
                onOpenScheduleModal={() => {
                  setSchedulePrefill(null);
                  setIsScheduleModalOpen(true);
                }}
              />
            )}

            {activeTab === 'MARA_PLAN' && (
              <MaraPlanChecklistView
                classes={classes}
                onSelectClass={handleSelectClassFromTimetable}
                onQuickSchedule={handleOpenQuickSchedule}
              />
            )}

            {activeTab === 'REVISION_SERIES' && (
              <RevisionSeriesView
                classes={classes}
                nowUtcMs={nowUtcMs}
                selectedClassId={selectedClassId}
                onSelectClass={handleSelectClassFromTimetable}
              />
            )}

            {activeTab === 'STUDY_BUDDY' && (
              <StudyBuddyView
                drills={studyBuddyDrills}
                nowUtcMs={nowUtcMs}
                onDrillsUpdated={setStudyBuddyDrills}
              />
            )}

            {activeTab === 'NOTES' && <NotesView bookmarks={bookmarks} />}

            {activeTab === 'ATTENDANCE' && (
              <AttendanceView
                attendance={attendance}
                classes={classes}
                todayIstDateKey={todayIstDateKey}
              />
            )}
          </>
        )}
      </main>

      {isScheduleModalOpen && (
        <ScheduleClassModal
          nowUtcMs={nowUtcMs}
          prefill={schedulePrefill}
          onClose={() => {
            setIsScheduleModalOpen(false);
            setSchedulePrefill(null);
          }}
          onClassLocked={handleClassLocked}
        />
      )}
    </div>
  );
}

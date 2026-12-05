import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Lock,
  Play,
  ShieldAlert,
  Timer,
  X,
  Zap,
} from 'lucide-react';
import type { StudyBuddyDrillSlot } from '../types';
import {
  checkInStudyBuddyDrill,
  completeStudyBuddyDrill,
  lockStudyBuddyBulk,
  lockStudyBuddyDay,
} from '../lib/api';
import {
  formatHMS,
  formatIstClockHMS,
  formatIstDateTimeHMS,
  istPartsToUtcMs,
} from '../lib/istTime';
import {
  getStudyBuddyStatus,
  STUDY_BUDDY_DAYS,
  STUDY_BUDDY_URL,
  type StudyBuddyDaySpec,
  type StudyBuddyLifecycle,
} from '../lib/studyBuddyData';

interface StudyBuddyViewProps {
  drills: StudyBuddyDrillSlot[];
  nowUtcMs: number;
  onDrillsUpdated: (drills: StudyBuddyDrillSlot[]) => void;
}

type DrillFilter = 'ALL' | 'ACTIVE' | 'COMPLETED' | 'MISSED' | 'UNSCHEDULED';

function buildUtcFromYmdAndHm(istDateYmd: string, hm: string): number {
  const [rawH, rawM] = hm.split(':').map(Number);
  const hour24 = Number.isFinite(rawH) ? rawH : 20;
  const minute = Number.isFinite(rawM) ? rawM : 0;
  const meridiem = hour24 >= 12 ? 'PM' : 'AM';
  const raw12 = hour24 % 12;
  const hour12 = raw12 === 0 ? 12 : raw12;
  return istPartsToUtcMs(istDateYmd, hour12, minute, meridiem) ?? Date.now();
}

export const StudyBuddyView: React.FC<StudyBuddyViewProps> = ({
  drills,
  nowUtcMs,
  onDrillsUpdated,
}) => {
  const [bulkTimeHm, setBulkTimeHm] = useState('20:00');
  const [singleTimeHm, setSingleTimeHm] = useState('20:00');
  const [selectedDayLabel, setSelectedDayLabel] = useState<string>('N2');
  const [filter, setFilter] = useState<DrillFilter>('ALL');

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [copiedDay, setCopiedDay] = useState<string | null>(null);

  const [scoreInput, setScoreInput] = useState('');
  const [errorNoteInput, setErrorNoteInput] = useState('');

  const drillByDay = useMemo(() => {
    const map = new Map<string, StudyBuddyDrillSlot>();
    for (const d of drills) {
      map.set(d.dayLabel, d);
    }
    return map;
  }, [drills]);

  const evaluatedDays = useMemo(() => {
    return STUDY_BUDDY_DAYS.map((spec) => {
      const slot = drillByDay.get(spec.dayLabel);
      const status = getStudyBuddyStatus(slot, nowUtcMs);
      return { spec, slot, status };
    });
  }, [drillByDay, nowUtcMs]);

  const stats = useMemo(() => {
    let lockedCount = 0;
    let completedCount = 0;
    let missedCount = 0;
    let activeCount = 0;
    for (const row of evaluatedDays) {
      if (row.slot) lockedCount += 1;
      if (row.status === 'COMPLETED') completedCount += 1;
      if (row.status === 'MISSED') missedCount += 1;
      if (row.status === 'LIVE' || row.status === 'REVIEW_GAP') activeCount += 1;
    }
    return {
      total: evaluatedDays.length,
      lockedCount,
      completedCount,
      missedCount,
      activeCount,
    };
  }, [evaluatedDays]);

  const activeSpotlight = useMemo(() => {
    const liveRow = evaluatedDays.find(
      (r) => r.status === 'LIVE' || r.status === 'REVIEW_GAP'
    );
    if (liveRow) return liveRow;
    const explicit = evaluatedDays.find((r) => r.spec.dayLabel === selectedDayLabel);
    return explicit ?? evaluatedDays[0];
  }, [evaluatedDays, selectedDayLabel]);

  const filteredRows = useMemo(() => {
    if (filter === 'ALL') return evaluatedDays;
    if (filter === 'ACTIVE') {
      return evaluatedDays.filter(
        (r) => r.status === 'LIVE' || r.status === 'REVIEW_GAP' || r.status === 'UPCOMING'
      );
    }
    if (filter === 'COMPLETED') {
      return evaluatedDays.filter((r) => r.status === 'COMPLETED');
    }
    if (filter === 'MISSED') {
      return evaluatedDays.filter((r) => r.status === 'MISSED');
    }
    return evaluatedDays.filter((r) => r.status === 'UNSCHEDULED');
  }, [evaluatedDays, filter]);

  const handleLockSingleDay = async (spec: StudyBuddyDaySpec, startUtcMs: number) => {
    setBusyAction(spec.dayLabel);
    setActionError(null);
    setActionMessage(null);
    try {
      const res = await lockStudyBuddyDay({
        dayLabel: spec.dayLabel,
        istDateYmd: spec.istDateYmd,
        chaptersText: spec.chaptersText,
        subjectsText: spec.subjectsText,
        startUtcMs,
      });
      onDrillsUpdated(res.drills);
      setSelectedDayLabel(spec.dayLabel);
      setActionMessage(
        `${spec.dayLabel} Study Buddy 3-hour slot permanently locked for ${formatIstDateTimeHMS(startUtcMs)}.`
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to lock Study Buddy slot.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleOneClickBulkSchedule = async () => {
    setBusyAction('BULK');
    setActionError(null);
    setActionMessage(null);
    try {
      const payloadSlots = evaluatedDays
        .filter((r) => !r.slot)
        .map((r) => ({
          dayLabel: r.spec.dayLabel,
          istDateYmd: r.spec.istDateYmd,
          chaptersText: r.spec.chaptersText,
          subjectsText: r.spec.subjectsText,
          startUtcMs: buildUtcFromYmdAndHm(r.spec.istDateYmd, bulkTimeHm),
        }));
      const res = await lockStudyBuddyBulk(payloadSlots);
      onDrillsUpdated(res.drills);
      setActionMessage(
        `Locked ${res.createdCount} upcoming Study Buddy 3-hour IST slots at ${bulkTimeHm} IST.`
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Bulk schedule failed.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCheckIn = async (slot: StudyBuddyDrillSlot) => {
    setBusyAction('CHECKIN');
    setActionError(null);
    setActionMessage(null);
    try {
      const res = await checkInStudyBuddyDrill(slot);
      onDrillsUpdated(res.drills);
      setActionMessage('Checked in live for this 3-hour Study Buddy IST slot.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Check-in failed.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCompleteDrill = async (e: React.FormEvent, slot: StudyBuddyDrillSlot) => {
    e.preventDefault();
    setBusyAction('COMPLETE');
    setActionError(null);
    setActionMessage(null);
    try {
      const res = await completeStudyBuddyDrill(slot, {
        scoreText: scoreInput.trim(),
        errorCopyNote: errorNoteInput.trim(),
      });
      onDrillsUpdated(res.drills);
      setScoreInput('');
      setErrorNoteInput('');
      setActionMessage(`${slot.dayLabel} marked Completed (✓) with your error-copy log.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCopySetup = (spec: StudyBuddyDaySpec) => {
    const text = `Day ${spec.dayLabel} (${spec.dateShort}) | Study Buddy Last 5 Years PYQ Drill (180 min) | Subjects: ${spec.subjectsText} | Chapters: ${spec.chaptersText}`;
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).catch(() => {
        // ignore clipboard failure
      });
    }
    setCopiedDay(spec.dayLabel);
    window.setTimeout(() => setCopiedDay(null), 1800);
  };

  const renderStatusBadge = (status: StudyBuddyLifecycle) => {
    if (status === 'COMPLETED') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[11px] font-semibold">
          <Check className="w-3 h-3" />
          Completed
        </span>
      );
    }
    if (status === 'MISSED') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-500/15 text-rose-600 dark:text-rose-400 text-[11px] font-semibold">
          <X className="w-3 h-3" />
          Missed
        </span>
      );
    }
    if (status === 'LIVE') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#FF0000]/15 text-[#FF0000] text-[11px] font-semibold">
          <span className="w-2 h-2 rounded-full bg-[#FF0000]" aria-hidden="true" />
          LIVE NOW (3h)
        </span>
      );
    }
    if (status === 'REVIEW_GAP') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400 text-[11px] font-semibold">
          <Timer className="w-3 h-3" />
          Review Gap (30m)
        </span>
      );
    }
    if (status === 'UPCOMING') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/15 text-sky-600 dark:text-sky-400 text-[11px] font-semibold">
          <Lock className="w-3 h-3" />
          Locked Slot
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-[11px] font-medium">
        Not Scheduled
      </span>
    );
  };

  const spotSpec = activeSpotlight.spec;
  const spotSlot = activeSpotlight.slot;
  const spotStatus = activeSpotlight.status;

  return (
    <section className="space-y-6">
      {/* Header & Summary */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Study Buddy · 3-Hour Live PYQ Drill
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 max-w-3xl leading-relaxed">
            Daily 3-hour time-bounded Last-5-Year chapter PYQ test inside Newton School Study Buddy, followed by a 30-minute Review & Error Copy Gap. Once scheduled for an IST slot, it locks permanently—attending & submitting gives a green checkmark, while missing the IST window locks a permanent red cross.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="px-3 py-1.5 rounded-lg bg-slate-200/80 dark:bg-slate-800 font-semibold text-slate-800 dark:text-slate-200">
            {stats.lockedCount}/{stats.total} Locked
          </span>
          <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-semibold">
            <Check className="w-3.5 h-3.5" />
            {stats.completedCount} Completed
          </span>
          <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-500/15 text-rose-600 dark:text-rose-400 font-semibold">
            <X className="w-3.5 h-3.5" />
            {stats.missedCount} Missed
          </span>
        </div>
      </div>

      {/* One-Click Bulk Scheduler Bar */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-0.5">
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
            <Zap className="w-4 h-4 text-sky-500" />
            One-Click Schedule All Upcoming Study Buddy Slots (N2–N27)
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Pick your daily IST test start time and lock every unscheduled 3-hour Study Buddy PYQ slot + 30m review gap in one click.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#090D16] border border-slate-200 dark:border-slate-800">
            {[
              { hm: '18:30', label: '6:30 PM' },
              { hm: '20:00', label: '8:00 PM' },
              { hm: '21:00', label: '9:00 PM' },
            ].map((preset) => (
              <button
                key={preset.hm}
                type="button"
                onClick={() => setBulkTimeHm(preset.hm)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                  bulkTimeHm === preset.hm
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <input
            type="time"
            aria-label="Daily Study Buddy IST start time"
            value={bulkTimeHm}
            onChange={(e) => setBulkTimeHm(e.target.value)}
            className="px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#090D16] text-slate-900 dark:text-white"
          />

          <button
            type="button"
            disabled={busyAction === 'BULK'}
            onClick={handleOneClickBulkSchedule}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white transition-colors"
          >
            <Lock className="w-3.5 h-3.5" />
            {busyAction === 'BULK' ? 'Locking Slots...' : 'Lock All Upcoming (3h IST)'}
          </button>
        </div>
      </div>

      {actionMessage && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-500 dark:text-emerald-300 font-medium">
          {actionMessage}
        </div>
      )}
      {actionError && (
        <div role="alert" className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-500 dark:text-rose-300 font-medium">
          {actionError}
        </div>
      )}

      {/* Active Spotlight Card (Instructions + Study Buddy Frame + 3h Lock / Check-in) */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="px-2.5 py-0.5 rounded bg-sky-600 text-white font-mono text-xs font-semibold">
              {spotSpec.dayLabel}
            </span>
            <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
              {spotSpec.dateShort}
            </span>
            {renderStatusBadge(spotStatus)}
            <span className="text-xs font-semibold text-slate-900 dark:text-white">
              {spotSpec.chaptersText}
            </span>
          </div>

          <button
            type="button"
            onClick={() => handleCopySetup(spotSpec)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#090D16] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <Copy className="w-3.5 h-3.5" />
            {copiedDay === spotSpec.dayLabel ? 'Copied Chapters' : 'Copy Test Setup'}
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Mandatory Test Configuration Instructions */}
          <div className="rounded-lg border border-sky-500/25 bg-sky-500/5 p-4 space-y-2">
            <p className="text-xs font-semibold text-sky-600 dark:text-sky-400">
              Study Buddy Test Setup Instructions for {spotSpec.dayLabel} ({spotSpec.dateShort})
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-slate-700 dark:text-slate-300">
              <div>
                <span className="font-semibold text-slate-900 dark:text-white">1. Select Chapters: </span>
                {spotSpec.chaptersText} ({spotSpec.subjectsText})
              </div>
              <div>
                <span className="font-semibold text-slate-900 dark:text-white">2. Filter & Timer: </span>
                Last 5 Years PYQs (2021–2025) · 180 Min (3h 00m)
              </div>
              <div>
                <span className="font-semibold text-slate-900 dark:text-white">3. Post-Test Gap: </span>
                30 Min Review & Error Copy Log right after 3h ends
              </div>
            </div>
          </div>

          {/* State: UNSCHEDULED */}
          {spotStatus === 'UNSCHEDULED' && (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Lock 3-Hour IST Study Buddy Slot for {spotSpec.dayLabel} ({spotSpec.dateShort})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Choose an IST start time. Once clicked, this 3-hour slot + 30-min review gap is permanently locked.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <input
                  type="time"
                  aria-label="Single day Study Buddy IST start time"
                  value={singleTimeHm}
                  onChange={(e) => setSingleTimeHm(e.target.value)}
                  className="px-2.5 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#090D16] text-slate-900 dark:text-white"
                />
                <button
                  type="button"
                  disabled={busyAction === spotSpec.dayLabel}
                  onClick={() =>
                    handleLockSingleDay(
                      spotSpec,
                      buildUtcFromYmdAndHm(spotSpec.istDateYmd, singleTimeHm)
                    )
                  }
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-sky-600 hover:bg-sky-500 text-white transition-colors"
                >
                  <Lock className="w-3.5 h-3.5" />
                  Lock 3h Slot ({singleTimeHm} IST)
                </button>
                <button
                  type="button"
                  disabled={busyAction === spotSpec.dayLabel}
                  onClick={() => handleLockSingleDay(spotSpec, nowUtcMs)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#FF0000] hover:bg-[#e60000] text-white transition-colors"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Start 3h Live Now
                </button>
              </div>
            </div>
          )}

          {/* State: UPCOMING */}
          {spotStatus === 'UPCOMING' && spotSlot && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D16] p-8 text-center space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-sky-600 dark:text-sky-400">
                <Lock className="w-3.5 h-3.5" />
                Study Buddy 3-Hour IST Slot Locked · Waiting Room
              </div>
              <p className="font-mono text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white tabular-nums">
                {formatHMS(Math.max(0, Math.ceil((spotSlot.startUtcMs - nowUtcMs) / 1000)))}
              </p>
              <p className="text-xs font-mono text-slate-600 dark:text-slate-400">
                Opens {formatIstDateTimeHMS(spotSlot.startUtcMs)} · Closes{' '}
                {formatIstClockHMS(spotSlot.drillEndUtcMs)} · Review Gap until{' '}
                {formatIstClockHMS(spotSlot.reviewEndUtcMs)}
              </p>
            </div>
          )}

          {/* State: LIVE or REVIEW_GAP -> Show embedded Study Buddy + Live IST Lock + Submission */}
          {(spotStatus === 'LIVE' || spotStatus === 'REVIEW_GAP') && spotSlot && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left: Embedded Study Buddy Workspace */}
              <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-950">
                <div className="px-4 py-2.5 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-3">
                    {spotStatus === 'LIVE' ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#FF0000]">
                        <span className="w-2 h-2 rounded-full bg-[#FF0000]" aria-hidden="true" />
                        LIVE · {formatHMS(Math.max(0, Math.ceil((spotSlot.drillEndUtcMs - nowUtcMs) / 1000)))} left
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-amber-400">
                        <Timer className="w-3.5 h-3.5" />
                        REVIEW GAP · {formatHMS(Math.max(0, Math.ceil((spotSlot.reviewEndUtcMs - nowUtcMs) / 1000)))} left
                      </span>
                    )}

                    {spotSlot.checkedInUtcMs ? (
                      <span className="text-emerald-400 font-mono">
                        Checked in {formatIstClockHMS(spotSlot.checkedInUtcMs)}
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={busyAction === 'CHECKIN'}
                        onClick={() => handleCheckIn(spotSlot)}
                        className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
                      >
                        {busyAction === 'CHECKIN' ? 'Checking In...' : 'Check In Live'}
                      </button>
                    )}
                  </div>

                  <a
                    href={STUDY_BUDDY_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Open Study Buddy Tab
                  </a>
                </div>

                <div className="px-4 py-2 bg-slate-900/70 border-b border-slate-800/80 text-[11px] text-slate-400">
                  Practicing directly on <span className="text-slate-200 font-mono">{STUDY_BUDDY_URL}</span>. If your browser blocks inline framing due to Newton School security headers, use <span className="text-slate-200 font-medium">Open Study Buddy Tab</span> while this locked 3-hour IST timer stays active.
                </div>

                <iframe
                  src={STUDY_BUDDY_URL}
                  title="Newton School Study Buddy PYQ Practice"
                  className="w-full h-[600px] bg-white"
                  allow="clipboard-read; clipboard-write"
                />
              </div>

              {/* Right: Live Check-In & Error Copy Submission */}
              <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D16] p-5 space-y-4">
                <div className="space-y-1 border-b border-slate-200 dark:border-slate-800 pb-3">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Live Verification & Error-Copy Log
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Submit before {formatIstClockHMS(spotSlot.reviewEndUtcMs)} IST to lock your green checkmark.
                  </p>
                </div>

                {!spotSlot.checkedInUtcMs && spotStatus === 'LIVE' && (
                  <button
                    type="button"
                    disabled={busyAction === 'CHECKIN'}
                    onClick={() => handleCheckIn(spotSlot)}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition-colors"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    1. Check In During 3h IST Slot
                  </button>
                )}

                <form onSubmit={(e) => handleCompleteDrill(e, spotSlot)} className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Study Buddy Score / Qs Attempted (Optional)
                    </label>
                    <input
                      type="text"
                      maxLength={80}
                      value={scoreInput}
                      onChange={(e) => setScoreInput(e.target.value)}
                      placeholder="e.g. 164/300 · 48/75 Qs"
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Error Copy & Review Takeaways
                    </label>
                    <textarea
                      rows={4}
                      maxLength={500}
                      value={errorNoteInput}
                      onChange={(e) => setErrorNoteInput(e.target.value)}
                      placeholder="Write weak concepts, silly mistakes, or PYQ traps logged into your Error Copy..."
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500 resize-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={busyAction === 'COMPLETE'}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white transition-colors"
                  >
                    <Check className="w-4 h-4" />
                    {busyAction === 'COMPLETE'
                      ? 'Locking Completion...'
                      : 'Complete Drill & Lock Checkmark (✓)'}
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* State: COMPLETED */}
          {spotStatus === 'COMPLETED' && spotSlot && (
            <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" />
                  Study Buddy 3-Hour Drill Completed (Locked ✓)
                </span>
                <span className="text-xs font-mono text-emerald-700 dark:text-emerald-300">
                  Submitted {formatIstDateTimeHMS(spotSlot.completedUtcMs!)}
                </span>
              </div>
              {spotSlot.scoreText && (
                <p className="text-xs text-slate-800 dark:text-slate-200">
                  <strong>Score / Attempt:</strong> {spotSlot.scoreText}
                </p>
              )}
              {spotSlot.errorCopyNote && (
                <p className="text-xs text-slate-700 dark:text-slate-300">
                  <strong>Error Copy Notes:</strong> {spotSlot.errorCopyNote}
                </p>
              )}
            </div>
          )}

          {/* State: MISSED */}
          {spotStatus === 'MISSED' && spotSlot && (
            <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-5 flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-rose-600 dark:text-rose-400">
                  Slot Missed (✕) · Permanently Locked
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  The 3-hour IST window ({formatIstDateTimeHMS(spotSlot.startUtcMs)} –{' '}
                  {formatIstClockHMS(spotSlot.drillEndUtcMs)}) closed without a verified live check-in/completion. Missed Study Buddy slots cannot be unlocked retroactively.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Filter Bar + Daily Study Buddy Ledger */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Daily 3-Hour Study Buddy PYQ Ledger (N2 – N27)
          </h3>

          <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/80">
            {(
              [
                { id: 'ALL', label: `All (${stats.total})` },
                { id: 'ACTIVE', label: 'Scheduled / Live' },
                { id: 'COMPLETED', label: `Completed ✓ (${stats.completedCount})` },
                { id: 'MISSED', label: `Missed ✕ (${stats.missedCount})` },
                { id: 'UNSCHEDULED', label: 'Unscheduled' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  filter === tab.id
                    ? 'bg-white dark:bg-[#111827] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4 w-16 text-center">Mark</th>
                  <th className="py-3 px-4 w-28">Day / Date</th>
                  <th className="py-3 px-4">Last 5 Years Chapter Drill</th>
                  <th className="py-3 px-4">IST 3h Window + 30m Gap</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                {filteredRows.map(({ spec, slot, status }) => (
                  <tr
                    key={spec.dayLabel}
                    className={`transition-colors ${
                      activeSpotlight.spec.dayLabel === spec.dayLabel
                        ? 'bg-sky-500/5'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-900/40'
                    }`}
                  >
                    <td className="py-3.5 px-4 text-center">
                      {status === 'COMPLETED' ? (
                        <span
                          title="Study Buddy Drill Completed"
                          className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                        >
                          <Check className="w-4 h-4 stroke-[2.5]" />
                        </span>
                      ) : status === 'MISSED' ? (
                        <span
                          title="Study Buddy Drill Missed"
                          className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-rose-500/15 text-rose-600 dark:text-rose-400"
                        >
                          <X className="w-4 h-4 stroke-[2.5]" />
                        </span>
                      ) : status === 'LIVE' ? (
                        <span
                          title="Live Now"
                          className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-[#FF0000]/15 text-[#FF0000]"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                        </span>
                      ) : (
                        <span
                          title="Pending / Locked"
                          className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-400"
                        >
                          <Clock className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap font-mono">
                      <span className="font-bold text-slate-900 dark:text-white">{spec.dayLabel}</span>
                      <span className="ml-2 text-slate-500 dark:text-slate-400">{spec.dateShort}</span>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {spec.chaptersText}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {spec.subjectsText} · Last 5 Years PYQs (180m)
                      </div>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap font-mono">
                      {slot ? (
                        <div className="space-y-0.5">
                          <div className="text-slate-800 dark:text-slate-200">
                            {formatIstClockHMS(slot.startUtcMs).slice(0, 5)} –{' '}
                            {formatIstClockHMS(slot.drillEndUtcMs).slice(0, 5)} IST
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            Review until {formatIstClockHMS(slot.reviewEndUtcMs).slice(0, 5)} IST
                          </div>
                        </div>
                      ) : (
                        renderStatusBadge(status)
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {!slot && (
                          <button
                            type="button"
                            disabled={busyAction === spec.dayLabel}
                            onClick={() =>
                              handleLockSingleDay(
                                spec,
                                buildUtcFromYmdAndHm(spec.istDateYmd, bulkTimeHm)
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-semibold transition-colors"
                          >
                            <Lock className="w-3 h-3" />
                            Lock {bulkTimeHm} IST
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setSelectedDayLabel(spec.dayLabel)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-medium transition-colors"
                        >
                          {status === 'LIVE' ? 'Enter Live' : 'Open'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
};

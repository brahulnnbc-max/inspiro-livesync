import React, { useMemo, useState } from 'react';
import { Calendar, Clock, Lock, ShieldAlert, X } from 'lucide-react';
import type { LockedClassSession, Subject } from '../types';
import { createLockedClass } from '../lib/api';
import {
  formatDurationHM,
  formatIstDateTimeShort,
  getIstParts,
  istPartsToUtcMs,
  MAX_DURATION_MINUTES,
  MIN_DURATION_MINUTES,
  type Meridiem,
} from '../lib/istTime';
import { extractYouTubeVideoId } from '../lib/youtube';

interface ScheduleClassModalProps {
  nowUtcMs: number;
  prefill?: {
    dateYmd?: string;
    title?: string;
    subject?: Subject;
  } | null;
  onClose: () => void;
  onClassLocked: (created: LockedClassSession) => void;
}

const SUBJECTS: Subject[] = ['Physics', 'Chemistry', 'Mathematics', 'Biology', 'General'];

const DURATION_PRESETS = [
  { label: '45m', minutes: 45 },
  { label: '1h', minutes: 60 },
  { label: '2h', minutes: 120 },
  { label: '3h', minutes: 180 },
  { label: '6h', minutes: 360 },
  { label: '9h', minutes: 540 },
  { label: '12h Max', minutes: 720 },
];

export const ScheduleClassModal: React.FC<ScheduleClassModalProps> = ({
  nowUtcMs,
  prefill,
  onClose,
  onClassLocked,
}) => {
  const initialIst = useMemo(() => getIstParts(nowUtcMs + 2 * 60_000), [nowUtcMs]);

  const [title, setTitle] = useState(prefill?.title ?? '');
  const [subject, setSubject] = useState<Subject>(prefill?.subject ?? 'Physics');
  const [instructor, setInstructor] = useState('');
  const [chapter, setChapter] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');

  const [dateYmd, setDateYmd] = useState(prefill?.dateYmd ?? initialIst.dateYmd);
  const [hour12, setHour12] = useState(prefill?.dateYmd ? 10 : initialIst.hour12);
  const [minute, setMinute] = useState(prefill?.dateYmd ? 0 : initialIst.minute);
  const [meridiem, setMeridiem] = useState<Meridiem>(prefill?.dateYmd ? 'AM' : initialIst.meridiem);

  const [hoursDur, setHoursDur] = useState(2);
  const [minutesDur, setMinutesDur] = useState(0);
  const [acknowledgeLock, setAcknowledgeLock] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const parsedYoutubeId = useMemo(() => extractYouTubeVideoId(youtubeUrl), [youtubeUrl]);

  const totalDurationMinutes = useMemo(() => {
    const raw = hoursDur * 60 + minutesDur;
    return Math.min(MAX_DURATION_MINUTES, Math.max(0, raw));
  }, [hoursDur, minutesDur]);

  const startUtcMs = useMemo(
    () => istPartsToUtcMs(dateYmd, hour12, minute, meridiem),
    [dateYmd, hour12, minute, meridiem]
  );

  const endUtcMs = useMemo(() => {
    if (!startUtcMs || totalDurationMinutes < MIN_DURATION_MINUTES) return null;
    return startUtcMs + totalDurationMinutes * 60_000;
  }, [startUtcMs, totalDurationMinutes]);

  const applyStartOffset = (offsetMinutes: number) => {
    const parts = getIstParts(Date.now() + offsetMinutes * 60_000);
    setDateYmd(parts.dateYmd);
    setHour12(parts.hour12);
    setMinute(parts.minute);
    setMeridiem(parts.meridiem);
    setErrorMsg(null);
  };

  const handleHoursChange = (val: number) => {
    const clampedH = Math.min(12, Math.max(0, Number.isNaN(val) ? 0 : val));
    setHoursDur(clampedH);
    if (clampedH === 12) {
      setMinutesDur(0);
    } else if (clampedH === 0 && minutesDur === 0) {
      setMinutesDur(15);
    }
  };

  const handleMinutesChange = (val: number) => {
    if (hoursDur >= 12) {
      setMinutesDur(0);
      return;
    }
    const clampedM = Math.min(59, Math.max(0, Number.isNaN(val) ? 0 : val));
    setMinutesDur(clampedM);
  };

  const applyDurationPreset = (mins: number) => {
    const clamped = Math.min(MAX_DURATION_MINUTES, Math.max(MIN_DURATION_MINUTES, mins));
    setHoursDur(Math.floor(clamped / 60));
    setMinutesDur(clamped % 60);
    setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!title.trim()) {
      setErrorMsg('Enter a class title.');
      return;
    }
    if (!parsedYoutubeId) {
      setErrorMsg('Enter a valid YouTube video URL or 11-character video ID.');
      return;
    }
    if (!startUtcMs) {
      setErrorMsg('Select a valid IST date and start time.');
      return;
    }
    if (startUtcMs < Date.now() - 90_000) {
      setErrorMsg('IST start time cannot be in the past. Use "Start Now (IST)" or pick a future time.');
      return;
    }
    if (totalDurationMinutes < MIN_DURATION_MINUTES || totalDurationMinutes > MAX_DURATION_MINUTES) {
      setErrorMsg('Duration must be between 1 minute and 12 hours (720 minutes).');
      return;
    }
    if (!acknowledgeLock) {
      setErrorMsg('Confirm the permanent lock checkbox before scheduling.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await createLockedClass({
        title: title.trim(),
        subject,
        instructor: instructor.trim() || 'Live Faculty',
        chapter: chapter.trim(),
        youtubeUrl: youtubeUrl.trim(),
        startUtcMs,
        durationMinutes: totalDurationMinutes,
      });
      onClassLocked(res.classItem);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to lock class.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="schedule-modal-title"
    >
      <div className="w-full max-w-2xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 shadow-2xl my-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <Lock className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
            <h2 id="schedule-modal-title" className="text-base font-semibold tracking-tight">
              Schedule Locked IST Live Class
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close schedule modal"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label htmlFor="class-title" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Class Title
              </label>
              <input
                id="class-title"
                type="text"
                required
                maxLength={160}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Rotational Dynamics 12-Hour Revision"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090D16] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div>
              <label htmlFor="class-subject" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Subject
              </label>
              <select
                id="class-subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value as Subject)}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090D16] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                {SUBJECTS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="class-instructor" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Faculty / Instructor
              </label>
              <input
                id="class-instructor"
                type="text"
                maxLength={80}
                value={instructor}
                onChange={(e) => setInstructor(e.target.value)}
                placeholder="e.g., Prof. H. Verma"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090D16] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
          </div>

          <div>
            <label htmlFor="youtube-url" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              YouTube Lecture URL or Video ID
            </label>
            <input
              id="youtube-url"
              type="text"
              required
              value={youtubeUrl}
              onChange={(e) => setYoutubeUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=... or youtu.be/... or 11-char ID"
              className="w-full px-3.5 py-2.5 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090D16] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
            {parsedYoutubeId ? (
              <p className="mt-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-mono">
                Verified YouTube ID: {parsedYoutubeId}
              </p>
            ) : youtubeUrl.trim().length > 0 ? (
              <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">
                Could not detect a valid 11-character YouTube video ID.
              </p>
            ) : null}
          </div>

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200">
                <Calendar className="w-3.5 h-3.5 text-sky-500" />
                IST Schedule (Asia/Kolkata · UTC+05:30)
              </span>
              <div className="flex items-center gap-1.5">
                {[
                  { label: 'Start Now', offset: 0 },
                  { label: '+1 min', offset: 1 },
                  { label: '+5 min', offset: 5 },
                  { label: '+15 min', offset: 15 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => applyStartOffset(preset.offset)}
                    className="px-2.5 py-1 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="col-span-2 sm:col-span-1">
                <label htmlFor="ist-date" className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                  Date (IST)
                </label>
                <input
                  id="ist-date"
                  type="date"
                  required
                  value={dateYmd}
                  onChange={(e) => setDateYmd(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090D16] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div>
                <label htmlFor="ist-hour" className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                  Hour
                </label>
                <select
                  id="ist-hour"
                  value={hour12}
                  onChange={(e) => setHour12(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090D16] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  {Array.from({ length: 12 }, (_, idx) => idx + 1).map((h) => (
                    <option key={h} value={h}>
                      {String(h).padStart(2, '0')}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="ist-minute" className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                  Minute
                </label>
                <select
                  id="ist-minute"
                  value={minute}
                  onChange={(e) => setMinute(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090D16] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  {Array.from({ length: 60 }, (_, m) => m).map((m) => (
                    <option key={m} value={m}>
                      {String(m).padStart(2, '0')}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                  AM / PM
                </span>
                <div className="grid grid-cols-2 rounded-lg border border-slate-300 dark:border-slate-700 overflow-hidden bg-slate-50 dark:bg-[#090D16]">
                  {(['AM', 'PM'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMeridiem(m)}
                      className={`py-2 text-xs font-mono font-medium transition-colors ${
                        meridiem === m
                          ? 'bg-sky-600 text-white'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200">
                <Clock className="w-3.5 h-3.5 text-sky-500" />
                Live Broadcast Duration (Max 12 Hours)
              </span>
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                {formatDurationHM(totalDurationMinutes)} ({totalDurationMinutes} min / 720 max)
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {DURATION_PRESETS.map((p) => (
                <button
                  key={p.minutes}
                  type="button"
                  onClick={() => applyDurationPreset(p.minutes)}
                  className={`px-3 py-1.5 text-xs font-mono font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                    totalDurationMinutes === p.minutes
                      ? 'border-sky-500 bg-sky-600 text-white'
                      : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="dur-hours" className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                  Hours (0–12)
                </label>
                <input
                  id="dur-hours"
                  type="number"
                  min={0}
                  max={12}
                  value={hoursDur}
                  onChange={(e) => handleHoursChange(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090D16] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
              <div>
                <label htmlFor="dur-mins" className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                  Minutes (0–59)
                </label>
                <input
                  id="dur-mins"
                  type="number"
                  min={0}
                  max={hoursDur >= 12 ? 0 : 59}
                  disabled={hoursDur >= 12}
                  value={minutesDur}
                  onChange={(e) => handleMinutesChange(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090D16] text-slate-900 dark:text-slate-100 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D16] p-3.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-slate-500 dark:text-slate-400">Locked IST Window</span>
              <span className="font-mono text-slate-900 dark:text-slate-100">
                {startUtcMs && endUtcMs
                  ? `${formatIstDateTimeShort(startUtcMs)} → ${formatIstDateTimeShort(endUtcMs)}`
                  : 'Invalid window'}
              </span>
            </div>
            <div className="flex items-start gap-2 pt-1 border-t border-slate-200 dark:border-slate-800 text-xs text-amber-700 dark:text-amber-400">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Strict Lock Policy: Once scheduled, this class cannot be edited, rescheduled, skipped, or deleted.
              </span>
            </div>
          </div>

          <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={acknowledgeLock}
              onChange={(e) => setAcknowledgeLock(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded border-slate-400 text-sky-600 focus:ring-sky-500"
            />
            <span>
              I understand this class will be permanently locked to the IST clock for up to {formatDurationHM(totalDurationMinutes)} and cannot be deleted or modified.
            </span>
          </label>

          {errorMsg && (
            <div role="alert" className="text-xs text-rose-600 dark:text-rose-400 font-medium">
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Lock className="w-3.5 h-3.5" />
              {submitting ? 'Locking Class...' : 'Lock & Schedule Class'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import { Check, Image as ImageIcon, Lock, Plus, X } from 'lucide-react';
import type { LockedClassSession, Subject } from '../types';
import { getIstDateKey } from '../lib/istTime';

interface MaraPlanChecklistViewProps {
  classes: LockedClassSession[];
  onSelectClass: (classId: string) => void;
  onQuickSchedule: (prefill: { dateYmd: string; title: string; subject: Subject }) => void;
}

interface MaraChecklistRow {
  dayLabel: string;
  dateShort: string;
  istDateYmd: string;
  phase: string;
  s1Label: string;
  s2Label: string | null;
  sub: string;
  pri: string;
  defaultSubject: Subject;
  requiresTwoSlots: boolean;
}

const MARA_ROWS: MaraChecklistRow[] = [
  { dayLabel: 'N1', dateShort: '05 Dec', istDateYmd: '2026-12-05', phase: 'MATH + PHYS', s1Label: '3D Geometry', s2Label: 'Ray Optics', sub: 'M+P', pri: 'P1', defaultSubject: 'Mathematics', requiresTwoSlots: true },
  { dayLabel: 'N2', dateShort: '06 Dec', istDateYmd: '2026-12-06', phase: 'CHEM + MATH', s1Label: 'General Organic Chem', s2Label: 'Vector Algebra', sub: 'C+M', pri: 'P1', defaultSubject: 'Chemistry', requiresTwoSlots: true },
  { dayLabel: 'N3', dateShort: '07 Dec', istDateYmd: '2026-12-07', phase: 'PHYS + CHEM', s1Label: 'Current Electricity', s2Label: 'Structure of Atom', sub: 'P+C', pri: 'P1', defaultSubject: 'Physics', requiresTwoSlots: true },
  { dayLabel: 'N4', dateShort: '08 Dec', istDateYmd: '2026-12-08', phase: 'MATH + PHYS', s1Label: 'Definite Integration', s2Label: 'Electrostatics', sub: 'M+P', pri: 'P1', defaultSubject: 'Mathematics', requiresTwoSlots: true },
  { dayLabel: 'N5', dateShort: '09 Dec', istDateYmd: '2026-12-09', phase: 'CHEM + MATH', s1Label: 'Chemical Bonding', s2Label: 'Matrices & Determinants', sub: 'C+M', pri: 'P1', defaultSubject: 'Chemistry', requiresTwoSlots: true },
  { dayLabel: 'GAP 1', dateShort: '10 Dec', istDateYmd: '2026-12-10', phase: 'SOLO RE-SOLVE', s1Label: 'Full Gap Day: Re-solve N4–N5 ★ PYQs Alone + Chem Bonding & Org Recall', s2Label: null, sub: 'GAP', pri: 'GAP', defaultSubject: 'General', requiresTwoSlots: false },
  { dayLabel: 'N6', dateShort: '11 Dec', istDateYmd: '2026-12-11', phase: 'CHEM + PHYS', s1Label: 'Chemical Kinetics', s2Label: 'EM Induction + AC', sub: 'C+P', pri: 'P1', defaultSubject: 'Chemistry', requiresTwoSlots: true },
  { dayLabel: 'N7', dateShort: '12 Dec', istDateYmd: '2026-12-12', phase: 'MATH + PHYS', s1Label: 'Differential Equations', s2Label: 'Heat & Thermodynamics', sub: 'M+P', pri: 'P1', defaultSubject: 'Mathematics', requiresTwoSlots: true },
  { dayLabel: 'GAP 2', dateShort: '13 Dec', istDateYmd: '2026-12-13', phase: 'SOLO RE-SOLVE', s1Label: 'Re-solve N6–N7 ★ PYQs Alone + Error Copy + Org Recall', s2Label: null, sub: 'GAP', pri: 'GAP', defaultSubject: 'General', requiresTwoSlots: false },
  { dayLabel: 'N8', dateShort: '14 Dec', istDateYmd: '2026-12-14', phase: 'CHEM + MATH', s1Label: 'Hydrocarbons', s2Label: 'Area Under Curves', sub: 'C+M', pri: 'P1', defaultSubject: 'Chemistry', requiresTwoSlots: true },
  { dayLabel: 'N9', dateShort: '15 Dec', istDateYmd: '2026-12-15', phase: 'PHYS + CHEM', s1Label: 'Semiconductors', s2Label: 'Classification & Periodic', sub: 'P+C', pri: 'P1', defaultSubject: 'Physics', requiresTwoSlots: true },
  { dayLabel: 'GAP 3', dateShort: '16 Dec', istDateYmd: '2026-12-16', phase: 'SOLO RE-SOLVE', s1Label: 'Re-solve N8–N9 ★ PYQs Alone + Error Copy + Org Recall', s2Label: null, sub: 'GAP', pri: 'GAP', defaultSubject: 'General', requiresTwoSlots: false },
  { dayLabel: 'N10', dateShort: '17 Dec', istDateYmd: '2026-12-17', phase: 'MATH + PHYS', s1Label: 'Binomial Theorem', s2Label: 'Laws of Motion', sub: 'M+P', pri: 'P1', defaultSubject: 'Mathematics', requiresTwoSlots: true },
  { dayLabel: 'N11', dateShort: '18 Dec', istDateYmd: '2026-12-18', phase: 'CHEM + MATH', s1Label: 'd and f Block', s2Label: 'Sets & Relations', sub: 'C+M', pri: 'P1', defaultSubject: 'Chemistry', requiresTwoSlots: true },
  { dayLabel: 'GAP 4', dateShort: '19 Dec', istDateYmd: '2026-12-19', phase: 'SOLO RE-SOLVE', s1Label: 'Re-solve N10–N11 ★ PYQs Alone + Error Copy + Org Recall', s2Label: null, sub: 'GAP', pri: 'GAP', defaultSubject: 'General', requiresTwoSlots: false },
  { dayLabel: 'N12', dateShort: '20 Dec', istDateYmd: '2026-12-20', phase: 'PHYS + CHEM', s1Label: 'Oscillations / SHM', s2Label: 'Haloalkanes & Haloarenes', sub: 'P+C', pri: 'P1', defaultSubject: 'Physics', requiresTwoSlots: true },
  { dayLabel: 'N13', dateShort: '21 Dec', istDateYmd: '2026-12-21', phase: 'MATH + PHYS', s1Label: 'Quadratic Equation', s2Label: 'Waves and Sound', sub: 'M+P', pri: 'P1', defaultSubject: 'Mathematics', requiresTwoSlots: true },
  { dayLabel: 'GAP 5', dateShort: '22 Dec', istDateYmd: '2026-12-22', phase: 'SOLO RE-SOLVE', s1Label: 'Re-solve N12–N13 ★ PYQs Alone + Error Copy + Org Recall', s2Label: null, sub: 'GAP', pri: 'GAP', defaultSubject: 'General', requiresTwoSlots: false },
  { dayLabel: 'N14', dateShort: '23 Dec', istDateYmd: '2026-12-23', phase: 'CHEM + MATH', s1Label: 'Biomolecules', s2Label: 'Continuity & Differentiability', sub: 'C+M', pri: 'P1', defaultSubject: 'Chemistry', requiresTwoSlots: true },
  { dayLabel: 'N15', dateShort: '24 Dec', istDateYmd: '2026-12-24', phase: 'PHYS + CHEM', s1Label: 'Modern Physics - Dual', s2Label: 'Mole Concept', sub: 'P+C', pri: 'P1', defaultSubject: 'Physics', requiresTwoSlots: true },
  { dayLabel: 'GAP 6', dateShort: '25 Dec', istDateYmd: '2026-12-25', phase: 'SOLO RE-SOLVE', s1Label: 'Re-solve N14–N15 ★ PYQs Alone + Error Copy + Org Recall', s2Label: null, sub: 'GAP', pri: 'GAP', defaultSubject: 'General', requiresTwoSlots: false },
  { dayLabel: 'N16', dateShort: '26 Dec', istDateYmd: '2026-12-26', phase: 'MATH + PHYS', s1Label: 'Straight Line & Circle', s2Label: 'Units & Dimensions + Vector', sub: 'M+P', pri: 'P1', defaultSubject: 'Mathematics', requiresTwoSlots: true },
  { dayLabel: 'N17', dateShort: '27 Dec', istDateYmd: '2026-12-27', phase: 'CHEM + MATH', s1Label: 'p-Block', s2Label: 'Permutation Combination', sub: 'C+M', pri: 'P1', defaultSubject: 'Chemistry', requiresTwoSlots: true },
  { dayLabel: 'GAP 7', dateShort: '28 Dec', istDateYmd: '2026-12-28', phase: 'SOLO RE-SOLVE', s1Label: 'P1 Wrap-Up: Re-solve N16–N17 ★ PYQs + Org Recall', s2Label: null, sub: 'GAP', pri: 'GAP', defaultSubject: 'General', requiresTwoSlots: false },
  { dayLabel: 'N18', dateShort: '29 Dec', istDateYmd: '2026-12-29', phase: 'PHYS + CHEM', s1Label: 'Wave Optics', s2Label: 'Amines', sub: 'P+C', pri: 'P2', defaultSubject: 'Physics', requiresTwoSlots: true },
  { dayLabel: 'N19', dateShort: '30 Dec', istDateYmd: '2026-12-30', phase: 'MATH + PHYS', s1Label: 'Functions', s2Label: 'Capacitance', sub: 'M+P', pri: 'P2', defaultSubject: 'Mathematics', requiresTwoSlots: true },
  { dayLabel: 'GAP 8', dateShort: '31 Dec', istDateYmd: '2026-12-31', phase: 'SOLO RE-SOLVE', s1Label: 'Re-solve N18–N19 ★ PYQs Alone + Error Copy + Org Recall', s2Label: null, sub: 'GAP', pri: 'GAP', defaultSubject: 'General', requiresTwoSlots: false },
  { dayLabel: 'N20', dateShort: '01 Jan', istDateYmd: '2027-01-01', phase: 'CHEM + MATH', s1Label: 'Solutions', s2Label: 'Probability + Complex + Stat', sub: 'C+M', pri: 'P2', defaultSubject: 'Chemistry', requiresTwoSlots: true },
  { dayLabel: 'N21', dateShort: '02 Jan', istDateYmd: '2027-01-02', phase: 'PHYS + CHEM', s1Label: 'Work Power Energy', s2Label: 'Electrochemistry', sub: 'P+C', pri: 'P2', defaultSubject: 'Physics', requiresTwoSlots: true },
  { dayLabel: 'GAP 9', dateShort: '03 Jan', istDateYmd: '2027-01-03', phase: 'SOLO RE-SOLVE', s1Label: 'Re-solve N20–N21 ★ PYQs Alone + Error Copy + Org Recall', s2Label: null, sub: 'GAP', pri: 'GAP', defaultSubject: 'General', requiresTwoSlots: false },
  { dayLabel: 'N22', dateShort: '04 Jan', istDateYmd: '2027-01-04', phase: 'MATH + PHYS', s1Label: 'Conic Section', s2Label: 'EM Waves', sub: 'M+P', pri: 'P2', defaultSubject: 'Mathematics', requiresTwoSlots: true },
  { dayLabel: 'N23', dateShort: '05 Jan', istDateYmd: '2027-01-05', phase: 'CHEM + MATH', s1Label: 'Thermodynamics', s2Label: 'Sequences and Series', sub: 'C+M', pri: 'P2', defaultSubject: 'Chemistry', requiresTwoSlots: true },
  { dayLabel: 'GAP 10', dateShort: '06 Jan', istDateYmd: '2027-01-06', phase: 'SOLO RE-SOLVE', s1Label: 'Re-solve N22–N23 ★ PYQs Alone + Error Copy + Org Recall', s2Label: null, sub: 'GAP', pri: 'GAP', defaultSubject: 'General', requiresTwoSlots: false },
  { dayLabel: 'N24', dateShort: '07 Jan', istDateYmd: '2027-01-07', phase: 'PHYS + CHEM', s1Label: 'Rotational Motion', s2Label: 'Alcohols Phenols Ethers', sub: 'P+C', pri: 'P3', defaultSubject: 'Physics', requiresTwoSlots: true },
  { dayLabel: 'N25', dateShort: '08 Jan', istDateYmd: '2027-01-08', phase: 'PHYS + CHEM', s1Label: 'Magnetic Effects', s2Label: 'Aldehydes & Ketones', sub: 'P+C', pri: 'P3', defaultSubject: 'Physics', requiresTwoSlots: true },
  { dayLabel: 'GAP 11', dateShort: '09 Jan', istDateYmd: '2027-01-09', phase: 'SOLO RE-SOLVE', s1Label: 'Re-solve N24–N25 ★ PYQs Alone + Error Copy + Org Recall', s2Label: null, sub: 'GAP', pri: 'GAP', defaultSubject: 'General', requiresTwoSlots: false },
  { dayLabel: 'N26', dateShort: '10 Jan', istDateYmd: '2027-01-10', phase: 'CHEM + CHEM', s1Label: 'Chemical Equilibrium', s2Label: 'Ionic Equilibrium', sub: 'C+C', pri: 'P2', defaultSubject: 'Chemistry', requiresTwoSlots: true },
  { dayLabel: 'N27', dateShort: '11 Jan', istDateYmd: '2027-01-11', phase: 'CHEM + BUFFER', s1Label: 'Coordination Compounds', s2Label: 'BUFFER - Weak Chapters', sub: 'C+B', pri: 'P3', defaultSubject: 'Chemistry', requiresTwoSlots: true },
  { dayLabel: 'GAP 12', dateShort: '12 Jan', istDateYmd: '2027-01-12', phase: 'SOLO RE-SOLVE', s1Label: 'Final Solo Re-solve (N26–N27 ★ PYQs + Error Copy)', s2Label: null, sub: 'GAP', pri: 'GAP', defaultSubject: 'General', requiresTwoSlots: false },
  { dayLabel: 'M1', dateShort: '13 Jan', istDateYmd: '2027-01-13', phase: 'MOCK', s1Label: 'FULL MOCK 1 + Analysis + Error Copy', s2Label: null, sub: 'MOCK', pri: 'MOCK', defaultSubject: 'General', requiresTwoSlots: false },
  { dayLabel: 'M2', dateShort: '14 Jan', istDateYmd: '2027-01-14', phase: 'MOCK', s1Label: 'FULL MOCK 2 + Analysis + Error Copy', s2Label: null, sub: 'MOCK', pri: 'MOCK', defaultSubject: 'General', requiresTwoSlots: false },
  { dayLabel: 'M3', dateShort: '15 Jan', istDateYmd: '2027-01-15', phase: 'MOCK', s1Label: 'FULL MOCK 3 + Analysis + Error Copy', s2Label: null, sub: 'MOCK', pri: 'MOCK', defaultSubject: 'General', requiresTwoSlots: false },
  { dayLabel: 'R1', dateShort: '16 Jan', istDateYmd: '2027-01-16', phase: 'NICHOD REV', s1Label: 'Top-200 + Error Copy · PHYSICS', s2Label: null, sub: 'REV', pri: 'REV', defaultSubject: 'Physics', requiresTwoSlots: false },
  { dayLabel: 'R2', dateShort: '17 Jan', istDateYmd: '2027-01-17', phase: 'NICHOD REV', s1Label: 'Top-200 + Error Copy · CHEMISTRY', s2Label: null, sub: 'REV', pri: 'REV', defaultSubject: 'Chemistry', requiresTwoSlots: false },
  { dayLabel: 'R3', dateShort: '18 Jan', istDateYmd: '2027-01-18', phase: 'NICHOD REV', s1Label: 'Top-200 + Error Copy · MATHS', s2Label: null, sub: 'REV', pri: 'REV', defaultSubject: 'Mathematics', requiresTwoSlots: false },
  { dayLabel: 'M4', dateShort: '19 Jan', istDateYmd: '2027-01-19', phase: 'MOCK', s1Label: 'FULL MOCK 4 + Formula Sheet Review', s2Label: null, sub: 'MOCK', pri: 'MOCK', defaultSubject: 'General', requiresTwoSlots: false },
  { dayLabel: 'FINAL', dateShort: '20 Jan', istDateYmd: '2027-01-20', phase: 'FINAL', s1Label: 'LIGHT REVISION + Early Sleep - Exam Ready', s2Label: null, sub: 'FINAL', pri: 'FINAL', defaultSubject: 'General', requiresTwoSlots: false },
];

type ChecklistFilter = 'ALL' | 'SCHEDULED' | 'UNSCHEDULED';

const CHART_IMAGE_SRC = '/assets/aistudio/IMG-20261205-WA6454_d2b7b13e.jpg';

export const MaraPlanChecklistView: React.FC<MaraPlanChecklistViewProps> = ({
  classes,
  onSelectClass,
  onQuickSchedule,
}) => {
  const [filter, setFilter] = useState<ChecklistFilter>('ALL');
  const [showOriginalChart, setShowOriginalChart] = useState(false);

  const marathonClasses = useMemo(
    () => classes.filter((c) => c.category !== 'REVISION'),
    [classes]
  );

  const classesByDayAndDate = useMemo(() => {
    const byDate = new Map<string, LockedClassSession[]>();
    for (const c of marathonClasses) {
      const dateKey = getIstDateKey(c.startUtcMs);
      const arr = byDate.get(dateKey) ?? [];
      arr.push(c);
      byDate.set(dateKey, arr);
    }
    return byDate;
  }, [marathonClasses]);

  const evaluatedRows = useMemo(() => {
    return MARA_ROWS.map((row) => {
      const dateMatched = classesByDayAndDate.get(row.istDateYmd) ?? [];
      const dayMatched = marathonClasses.filter((c) => c.dayLabel === row.dayLabel);

      // Combine marathon/custom classes belonging to this dayLabel or scheduled on this IST date
      const combinedMap = new Map<string, LockedClassSession>();
      for (const c of dayMatched) combinedMap.set(c.id, c);
      for (const c of dateMatched) combinedMap.set(c.id, c);
      const dayClasses = Array.from(combinedMap.values()).sort(
        (a, b) => a.startUtcMs - b.startUtcMs
      );

      let s1Scheduled = false;
      let s2Scheduled = false;
      let s1Class: LockedClassSession | null = null;
      let s2Class: LockedClassSession | null = null;

      if (row.requiresTwoSlots) {
        const explicitS1 = dayClasses.find((c) => c.slotLabel?.startsWith('S1'));
        const explicitS2 = dayClasses.find((c) => c.slotLabel === 'S2');

        if (explicitS1) {
          s1Scheduled = true;
          s1Class = explicitS1;
        } else if (dayClasses.length >= 1) {
          s1Scheduled = true;
          s1Class = dayClasses[0];
        }

        if (explicitS2) {
          s2Scheduled = true;
          s2Class = explicitS2;
        } else if (dayClasses.length >= 2) {
          s2Scheduled = true;
          s2Class = dayClasses[dayClasses.length - 1];
        }
      } else {
        if (dayClasses.length >= 1) {
          s1Scheduled = true;
          s1Class = dayClasses[0];
        }
      }

      const fullyScheduled = row.requiresTwoSlots
        ? s1Scheduled && s2Scheduled
        : s1Scheduled;

      return {
        row,
        dayClasses,
        s1Scheduled,
        s2Scheduled,
        s1Class,
        s2Class,
        fullyScheduled,
      };
    });
  }, [classes, classesByDayAndDate]);

  const stats = useMemo(() => {
    const scheduledDays = evaluatedRows.filter((r) => r.fullyScheduled).length;
    const unscheduledDays = evaluatedRows.filter(
      (r) => !r.fullyScheduled && r.row.pri !== 'GAP'
    ).length;
    return { total: evaluatedRows.length, scheduledDays, unscheduledDays };
  }, [evaluatedRows]);

  const visibleRows = useMemo(() => {
    if (filter === 'SCHEDULED') return evaluatedRows.filter((r) => r.fullyScheduled);
    if (filter === 'UNSCHEDULED') {
      return evaluatedRows.filter((r) => !r.fullyScheduled && r.row.pri !== 'GAP');
    }
    return evaluatedRows;
  }, [evaluatedRows, filter]);

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            New Mara Plan · 2-On / 1-Gap Checklist (Ends 11 Jan)
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            10 Dec is a Full Gap Day (N4–N5 solo re-solve), then 2 marathon days + 1 gap day onward (N6–N27 finish 11 Jan; Mocks + Nichod 13–20 Jan).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/80">
            {(
              [
                { id: 'ALL', label: `All (${stats.total})` },
                { id: 'SCHEDULED', label: `Scheduled (${stats.scheduledDays})` },
                { id: 'UNSCHEDULED', label: `Missing (${stats.unscheduledDays})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  filter === tab.id
                    ? 'bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowOriginalChart((prev) => !prev)}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <ImageIcon className="w-3.5 h-3.5" />
            {showOriginalChart ? 'Hide Chart Image' : 'View Chart Image'}
          </button>
        </div>
      </div>

      {showOriginalChart && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
            <span>Reference Chart · 5 Dec – 15 Jan (No Gap Days)</span>
            <button
              type="button"
              onClick={() => setShowOriginalChart(false)}
              className="text-sky-600 dark:text-sky-400 hover:underline font-medium"
            >
              Close
            </button>
          </div>
          <div className="max-h-[540px] overflow-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#090D16]">
            <img
              src={CHART_IMAGE_SRC}
              alt="New Mara Plan 5 Dec to 15 Jan No Gap Days chart"
              referrerPolicy="no-referrer"
              className="w-full max-w-3xl mx-auto h-auto block"
            />
          </div>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1322] text-xs font-semibold text-slate-600 dark:text-slate-300">
                <th className="py-3 px-4 whitespace-nowrap">Day</th>
                <th className="py-3 px-4 whitespace-nowrap">Date</th>
                <th className="py-3 px-4 whitespace-nowrap">Phase</th>
                <th className="py-3 px-4">Chapter Name (S1 + S2)</th>
                <th className="py-3 px-4 whitespace-nowrap">Sub</th>
                <th className="py-3 px-3 text-center whitespace-nowrap">S1</th>
                <th className="py-3 px-3 text-center whitespace-nowrap">S2</th>
                <th className="py-3 px-4 whitespace-nowrap">Schedule Status</th>
                <th className="py-3 px-4 whitespace-nowrap">Pri</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {visibleRows.map(
                ({
                  row,
                  s1Scheduled,
                  s2Scheduled,
                  s1Class,
                  s2Class,
                  fullyScheduled,
                }) => {
                  const firstMissingTitle =
                    row.requiresTwoSlots && s1Scheduled && !s2Scheduled && row.s2Label
                      ? `${row.dayLabel} · S2: ${row.s2Label}`
                      : row.requiresTwoSlots
                      ? `${row.dayLabel} · S1: ${row.s1Label}`
                      : `${row.dayLabel}: ${row.s1Label}`;

                  return (
                    <tr
                      key={row.dayLabel}
                      className="hover:bg-slate-50 dark:hover:bg-slate-900/40 transition-colors"
                    >
                      <td className="py-3.5 px-4 font-mono font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {row.dayLabel}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {row.dateShort}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {row.phase}
                      </td>
                      <td className="py-3.5 px-4 text-slate-900 dark:text-slate-100 font-medium min-w-[260px]">
                        {row.s2Label ? (
                          <span>
                            S1: {row.s1Label}{' '}
                            <span className="text-slate-400 mx-1" aria-hidden="true">|</span>{' '}
                            S2: {row.s2Label}
                          </span>
                        ) : (
                          <span>{row.s1Label}</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {row.sub}
                      </td>

                      {/* S1 Auto Tick / Red Cross */}
                      <td className="py-3.5 px-3 text-center">
                        {row.pri === 'GAP' && !s1Scheduled ? (
                          <span className="text-slate-400 dark:text-slate-500 font-mono">GAP</span>
                        ) : s1Scheduled ? (
                          <span
                            title="Session 1 scheduled and locked"
                            aria-label="Session 1 scheduled"
                            className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                          >
                            <Check className="w-4 h-4 stroke-[2.5]" />
                          </span>
                        ) : (
                          <span
                            title="Session 1 not scheduled"
                            aria-label="Session 1 not scheduled"
                            className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-rose-500/15 text-rose-600 dark:text-rose-400"
                          >
                            <X className="w-4 h-4 stroke-[2.5]" />
                          </span>
                        )}
                      </td>

                      {/* S2 Auto Tick / Red Cross */}
                      <td className="py-3.5 px-3 text-center">
                        {!row.requiresTwoSlots ? (
                          <span className="text-slate-400 dark:text-slate-600 font-mono">—</span>
                        ) : s2Scheduled ? (
                          <span
                            title="Session 2 scheduled and locked"
                            aria-label="Session 2 scheduled"
                            className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                          >
                            <Check className="w-4 h-4 stroke-[2.5]" />
                          </span>
                        ) : (
                          <span
                            title="Session 2 not scheduled"
                            aria-label="Session 2 not scheduled"
                            className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-rose-500/15 text-rose-600 dark:text-rose-400"
                          >
                            <X className="w-4 h-4 stroke-[2.5]" />
                          </span>
                        )}
                      </td>

                      {/* Explicit Accessible Status Text */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {fullyScheduled ? (
                          <span className="inline-flex items-center gap-1.5 font-medium text-emerald-600 dark:text-emerald-400">
                            <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                            Scheduled
                          </span>
                        ) : row.pri === 'GAP' ? (
                          <span className="inline-flex items-center gap-1.5 font-medium text-amber-600 dark:text-amber-400">
                            Solo Re-solve Day
                          </span>
                        ) : s1Scheduled && row.requiresTwoSlots && !s2Scheduled ? (
                          <span className="inline-flex items-center gap-1.5 font-medium text-rose-600 dark:text-rose-400">
                            <X className="w-3.5 h-3.5 stroke-[2.5]" />
                            S2 Missing
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 font-medium text-rose-600 dark:text-rose-400">
                            <X className="w-3.5 h-3.5 stroke-[2.5]" />
                            Not Scheduled
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {row.pri}
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        {fullyScheduled && s1Class ? (
                          <button
                            type="button"
                            onClick={() => onSelectClass(s1Class.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          >
                            <Lock className="w-3 h-3" />
                            Open
                          </button>
                        ) : (
                          <div className="inline-flex items-center gap-2">
                            {(s1Class || s2Class) && (
                              <button
                                type="button"
                                onClick={() => onSelectClass((s1Class ?? s2Class)!.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                              >
                                S1
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                onQuickSchedule({
                                  dateYmd: row.istDateYmd,
                                  title: firstMissingTitle,
                                  subject: row.defaultSubject,
                                })
                              }
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-md bg-sky-600 hover:bg-sky-500 text-white transition-colors"
                            >
                              <Plus className="w-3 h-3" />
                              Schedule
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                }
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};

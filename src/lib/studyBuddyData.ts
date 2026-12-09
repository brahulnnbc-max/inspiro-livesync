import type { StudyBuddyDrillSlot } from '../types';

export interface StudyBuddyDaySpec {
  dayLabel: string;
  dateShort: string;
  istDateYmd: string;
  subjectsText: string;
  chaptersText: string;
}

export const STUDY_BUDDY_URL = 'https://my.newtonschool.co/study-buddy';
export const DRILL_DURATION_MS = 3 * 60 * 60 * 1000; // Strict 3-hour PYQ test
export const REVIEW_GAP_MS = 30 * 60 * 1000; // 30-min Review & Error Copy Gap

export const STUDY_BUDDY_DAYS: StudyBuddyDaySpec[] = [
  { dayLabel: 'N2', dateShort: '06 Dec', istDateYmd: '2026-12-06', subjectsText: 'Chemistry + Mathematics', chaptersText: 'General Organic Chemistry + Vector Algebra' },
  { dayLabel: 'N3', dateShort: '07 Dec', istDateYmd: '2026-12-07', subjectsText: 'Physics + Chemistry', chaptersText: 'Current Electricity + Structure of Atom' },
  { dayLabel: 'N4', dateShort: '08 Dec', istDateYmd: '2026-12-08', subjectsText: 'Mathematics + Physics', chaptersText: 'Definite Integration + Electrostatics' },
  { dayLabel: 'N5', dateShort: '09 Dec', istDateYmd: '2026-12-09', subjectsText: 'Chemistry + Mathematics', chaptersText: 'Chemical Bonding + Matrices & Determinants' },
  { dayLabel: 'N6', dateShort: '11 Dec', istDateYmd: '2026-12-11', subjectsText: 'Physics + Chemistry', chaptersText: 'EM Induction + AC + Chemical Kinetics' },
  { dayLabel: 'N7', dateShort: '12 Dec', istDateYmd: '2026-12-12', subjectsText: 'Mathematics + Physics', chaptersText: 'Differential Equations + Heat & Thermodynamics' },
  { dayLabel: 'N8', dateShort: '14 Dec', istDateYmd: '2026-12-14', subjectsText: 'Chemistry + Mathematics', chaptersText: 'Hydrocarbons + Area Under Curves' },
  { dayLabel: 'N9', dateShort: '15 Dec', istDateYmd: '2026-12-15', subjectsText: 'Physics + Chemistry', chaptersText: 'Semiconductors + Classification & Periodic' },
  { dayLabel: 'N10', dateShort: '17 Dec', istDateYmd: '2026-12-17', subjectsText: 'Mathematics + Physics', chaptersText: 'Binomial Theorem + Laws of Motion' },
  { dayLabel: 'N11', dateShort: '18 Dec', istDateYmd: '2026-12-18', subjectsText: 'Chemistry + Mathematics', chaptersText: 'd and f Block + Sets & Relations' },
  { dayLabel: 'N12', dateShort: '20 Dec', istDateYmd: '2026-12-20', subjectsText: 'Physics + Chemistry', chaptersText: 'Oscillations / SHM + Haloalkanes & Haloarenes' },
  { dayLabel: 'N13', dateShort: '21 Dec', istDateYmd: '2026-12-21', subjectsText: 'Mathematics + Physics', chaptersText: 'Quadratic Equation + Waves and Sound' },
  { dayLabel: 'N14', dateShort: '23 Dec', istDateYmd: '2026-12-23', subjectsText: 'Chemistry + Mathematics', chaptersText: 'Biomolecules + Continuity & Differentiability' },
  { dayLabel: 'N15', dateShort: '24 Dec', istDateYmd: '2026-12-24', subjectsText: 'Physics + Chemistry', chaptersText: 'Modern Physics (Dual Nature) + Mole Concept' },
  { dayLabel: 'N16', dateShort: '26 Dec', istDateYmd: '2026-12-26', subjectsText: 'Mathematics + Physics', chaptersText: 'Straight Line & Circle + Units & Dimensions + Vectors' },
  { dayLabel: 'N17', dateShort: '27 Dec', istDateYmd: '2026-12-27', subjectsText: 'Chemistry + Mathematics', chaptersText: 'p-Block + Permutation & Combination' },
  { dayLabel: 'N18', dateShort: '29 Dec', istDateYmd: '2026-12-29', subjectsText: 'Physics + Chemistry', chaptersText: 'Wave Optics + Amines' },
  { dayLabel: 'N19', dateShort: '30 Dec', istDateYmd: '2026-12-30', subjectsText: 'Mathematics + Physics', chaptersText: 'Functions + Capacitance' },
  { dayLabel: 'N20', dateShort: '01 Jan', istDateYmd: '2027-01-01', subjectsText: 'Chemistry + Mathematics', chaptersText: 'Solutions + Probability, Complex & Statistics' },
  { dayLabel: 'N21', dateShort: '02 Jan', istDateYmd: '2027-01-02', subjectsText: 'Physics + Chemistry', chaptersText: 'Work Power Energy + Electrochemistry' },
  { dayLabel: 'N22', dateShort: '04 Jan', istDateYmd: '2027-01-04', subjectsText: 'Mathematics + Physics', chaptersText: 'Conic Section + Electromagnetic Waves' },
  { dayLabel: 'N23', dateShort: '05 Jan', istDateYmd: '2027-01-05', subjectsText: 'Chemistry + Mathematics', chaptersText: 'Thermodynamics + Sequences and Series' },
  { dayLabel: 'N24', dateShort: '07 Jan', istDateYmd: '2027-01-07', subjectsText: 'Physics + Chemistry', chaptersText: 'Rotational Motion + Alcohols, Phenols & Ethers' },
  { dayLabel: 'N25', dateShort: '08 Jan', istDateYmd: '2027-01-08', subjectsText: 'Physics + Chemistry', chaptersText: 'Magnetic Effects + Aldehydes & Ketones' },
  { dayLabel: 'N26', dateShort: '10 Jan', istDateYmd: '2027-01-10', subjectsText: 'Chemistry', chaptersText: 'Chemical Equilibrium + Ionic Equilibrium' },
  { dayLabel: 'N27', dateShort: '11 Jan', istDateYmd: '2027-01-11', subjectsText: 'Chemistry', chaptersText: 'Coordination Compounds + Weak Chapters' },
];

export type StudyBuddyLifecycle =
  | 'UNSCHEDULED'
  | 'UPCOMING'
  | 'LIVE'
  | 'REVIEW_GAP'
  | 'COMPLETED'
  | 'MISSED';

export function getStudyBuddyStatus(
  slot: StudyBuddyDrillSlot | undefined,
  nowUtcMs: number
): StudyBuddyLifecycle {
  if (!slot) return 'UNSCHEDULED';
  if (slot.completedUtcMs) return 'COMPLETED';
  if (nowUtcMs < slot.startUtcMs) return 'UPCOMING';
  if (nowUtcMs < slot.drillEndUtcMs) return 'LIVE';
  if (nowUtcMs <= slot.reviewEndUtcMs && slot.checkedInUtcMs) return 'REVIEW_GAP';
  return 'MISSED';
}

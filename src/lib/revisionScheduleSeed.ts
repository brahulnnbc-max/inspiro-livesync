import type { JoinedStreamPart, Subject } from '../types';

export interface SeededRevisionRecord {
  id: string;
  title: string;
  subject: Subject;
  instructor: string;
  chapter: string;
  dayLabel: string;
  slotLabel: string;
  category: 'REVISION';
  seriesName: string;
  youtubeId: string;
  youtubeUrl: string;
  parts: JoinedStreamPart[];
  startUtcMs: number;
  durationMinutes: number;
  durationSeconds: number;
  endUtcMs: number;
  createdAtUtcMs: number;
  locked: true;
  immutable: true;
  needsExactDurationSync: false;
}

interface RawPartSpec {
  youtubeId: string;
  title: string;
  clipStartSeconds?: number;
  durationSeconds: number;
}

interface RevisionSessionSpec {
  slotLabel: string;
  title: string;
  subject: Subject;
  instructor: string;
  seriesName: string;
  chapter: string;
  startIstHms?: [number, number, number];
  parts: RawPartSpec[];
}

interface RevisionDaySpec {
  dayLabel: string;
  istDateYmd: string;
  sessions: RevisionSessionSpec[];
}

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const SESSION_GAP_SECONDS = 10 * 60; // Strict 10-minute gap between distinct sessions

function istTimeUtcMs(dateYmd: string, h: number, m: number, s: number): number {
  const [y, mo, d] = dateYmd.split('-').map(Number);
  return Date.UTC(y, mo - 1, d, h, m, s, 0) - IST_OFFSET_MS;
}

function ist6AmUtcMs(dateYmd: string): number {
  return istTimeUtcMs(dateYmd, 6, 0, 0);
}

// Revision sessions starting tomorrow (N2 · 06 Dec 2026) at 06:00:00 AM IST.
// Today (N1 · 05 Dec 2026) is intentionally skipped ("Left today from tomorrow").
// Only revision/concept lectures from the 3 playlists are scheduled (PYQ-only videos excluded).
// Multi-part chapters are joined in `parts` with 0-second gap; distinct sessions have a 10-minute break.
const REVISION_PLAN: RevisionDaySpec[] = [
  {
    dayLabel: 'N2',
    istDateYmd: '2026-12-06',
    sessions: [
      {
        slotLabel: 'REV-1',
        title: 'N2 · Rev 1: General Organic Chemistry & Isomerism',
        subject: 'Chemistry',
        instructor: 'Chaitanya Sir · DexterChem',
        seriesName: 'DexterChem · Revision Series',
        chapter: 'General Organic Chemistry (CHEM - P1)',
        parts: [
          {
            youtubeId: 'YNYGjR4NTlI',
            title: 'GOC - Isomerism in ONE SHOT (In-Depth Revision)',
            durationSeconds: 9695,
          },
        ],
      },
      {
        slotLabel: 'REV-2',
        title: 'N2 · Rev 2: Vector Algebra Rapid Revision',
        subject: 'Mathematics',
        instructor: 'Rapid Revision · Maths',
        seriesName: 'Rapid Revision · Maths',
        chapter: 'Vector Algebra (MATHS - P1)',
        parts: [
          {
            youtubeId: '1hM71q152lk',
            title: 'Vectors One Shot Revision',
            durationSeconds: 2268,
          },
        ],
      },
    ],
  },
  {
    dayLabel: 'N3',
    istDateYmd: '2026-12-07',
    sessions: [
      {
        slotLabel: 'REV-1',
        title: 'N3 · Rev 1: Current Electricity Revision',
        subject: 'Physics',
        instructor: 'Mohit Sir · Eduniti',
        seriesName: 'Eduniti · Revision Series',
        chapter: 'Current Electricity (PHYS - P1)',
        parts: [
          {
            youtubeId: 'gm8FUfjrX18',
            title: 'Current Electricity Formulae & Concept Revision',
            durationSeconds: 1557,
          },
        ],
      },
    ],
  },
  {
    dayLabel: 'N4',
    istDateYmd: '2026-12-08',
    sessions: [
      {
        slotLabel: 'REV-1',
        title: 'N4 · Rev 1: Electrostatics Revision',
        subject: 'Physics',
        instructor: 'Mohit Sir · Eduniti',
        seriesName: 'Eduniti · Revision Series',
        chapter: 'Electrostatics (PHYS - P1)',
        parts: [
          {
            youtubeId: '3stXbGRMcrk',
            title: 'Electrostatics Formulae & Concept Revision',
            durationSeconds: 1025,
          },
        ],
      },
    ],
  },
  {
    dayLabel: 'N5',
    istDateYmd: '2026-12-09',
    sessions: [
      {
        slotLabel: 'REV-1',
        title: 'N5 · Rev 1: Chemical Bonding Revision',
        subject: 'Chemistry',
        instructor: 'Chaitanya Sir · DexterChem',
        seriesName: 'DexterChem · Revision Series',
        chapter: 'Chemical Bonding (CHEM - P1)',
        startIstHms: [11, 25, 0],
        parts: [
          {
            youtubeId: '-D8hhV07GZo',
            title: 'Chemical Bonding in ONE SHOT (In-Depth Revision)',
            durationSeconds: 7404,
          },
        ],
      },
      {
        slotLabel: 'REV-2',
        title: 'N5 · Rev 2: Matrices Rapid Revision',
        subject: 'Mathematics',
        instructor: 'Rapid Revision · Maths',
        seriesName: 'Rapid Revision · Maths',
        chapter: 'Matrices & Determinants (MATHS - P1)',
        startIstHms: [8, 13, 24],
        parts: [
          {
            youtubeId: 'xMrJe8oM9NA',
            title: 'Matrices One Shot Revision',
            durationSeconds: 2405,
          },
        ],
      },
    ],
  },
  {
    dayLabel: 'N6',
    istDateYmd: '2026-12-11',
    sessions: [
      {
        slotLabel: 'REV-3',
        title: 'N6 · Rev 3: Chemical Kinetics Revision',
        subject: 'Chemistry',
        instructor: 'Chaitanya Sir · DexterChem',
        seriesName: 'DexterChem · Revision Series',
        chapter: 'Chemical Kinetics (CHEM - P1)',
        startIstHms: [7, 31, 0],
        parts: [
          {
            youtubeId: 'u6ftuayzHrQ',
            title: 'Chemical Kinetics in ONE SHOT (In-Depth Revision)',
            durationSeconds: 3087,
          },
        ],
      },
      {
        slotLabel: 'REV-1',
        title: 'N6 · Rev 1: Electromagnetic Induction Revision',
        subject: 'Physics',
        instructor: 'Mohit Sir · Eduniti',
        seriesName: 'Eduniti · Revision Series',
        chapter: 'EM Induction + AC (PHYS - P1)',
        startIstHms: [12, 25, 0],
        parts: [
          {
            youtubeId: 'puVavm_GFRM',
            title: 'Electromagnetic Induction Formulae & Concept Revision',
            durationSeconds: 1959,
          },
        ],
      },
      {
        slotLabel: 'REV-2',
        title: 'N6 · Rev 2: Alternating Current Revision',
        subject: 'Physics',
        instructor: 'Mohit Sir · Eduniti',
        seriesName: 'Eduniti · Revision Series',
        chapter: 'EM Induction + AC (PHYS - P1)',
        startIstHms: [13, 42, 0],
        parts: [
          {
            youtubeId: '74dTY-pzM_o',
            title: 'Alternating Current Formulae & Concept Revision',
            durationSeconds: 1291,
          },
        ],
      },
    ],
  },
  {
    dayLabel: 'N7',
    istDateYmd: '2026-12-12',
    sessions: [
      {
        slotLabel: 'REV-1',
        title: 'N7 · Rev 1: Thermal Properties of Matter Revision (From 25:00)',
        subject: 'Physics',
        instructor: 'Mohit Sir · Eduniti',
        seriesName: 'Eduniti · Revision Series',
        chapter: 'Heat & Thermodynamics (PHYS - P1)',
        startIstHms: [8, 11, 0],
        parts: [
          {
            youtubeId: 'OYjjyPIzddE',
            title: 'Thermal Properties of Matter Complete Revision',
            clipStartSeconds: 1500,
            durationSeconds: 1897,
          },
        ],
      },
      {
        slotLabel: 'REV-2',
        title: 'N7 · Rev 2: Heat Transfer (Conduction & Radiation)',
        subject: 'Physics',
        instructor: 'Mohit Sir · Eduniti',
        seriesName: 'Eduniti · Revision Series',
        chapter: 'Heat & Thermodynamics (PHYS - P1)',
        parts: [
          {
            youtubeId: 'PyNboHgtYzM',
            title: 'Heat Transfer Complete Revision',
            durationSeconds: 3662,
          },
        ],
      },
      {
        slotLabel: 'REV-3',
        title: 'N7 · Rev 3: Kinetic Theory of Gases Revision',
        subject: 'Physics',
        instructor: 'Mohit Sir · Eduniti',
        seriesName: 'Eduniti · Revision Series',
        chapter: 'Heat & Thermodynamics (PHYS - P1)',
        parts: [
          {
            youtubeId: 'XO1tvFhIa0I',
            title: 'Kinetic Theory of Gases Quick Revision',
            durationSeconds: 1688,
          },
        ],
      },
      {
        slotLabel: 'REV-4',
        title: 'N7 · Rev 4: Physics Thermodynamics Revision',
        subject: 'Physics',
        instructor: 'Mohit Sir · Eduniti',
        seriesName: 'Eduniti · Revision Series',
        chapter: 'Heat & Thermodynamics (PHYS - P1)',
        parts: [
          {
            youtubeId: 'iz_kf1jRDRw',
            title: 'Thermodynamics Quick Revision',
            durationSeconds: 3036,
          },
        ],
      },
    ],
  },
  {
    dayLabel: 'N8',
    istDateYmd: '2026-12-14',
    sessions: [
      {
        slotLabel: 'REV-1',
        title: 'N8 · Rev 1: Hydrocarbons & Organic Part-1 Revision',
        subject: 'Chemistry',
        instructor: 'Chaitanya Sir · DexterChem',
        seriesName: 'DexterChem · Revision Series',
        chapter: 'Hydrocarbons (CHEM - P1)',
        parts: [
          {
            youtubeId: 'TigjWdNhkks',
            title: 'Organic Chemistry (Part-1) in ONE SHOT (In-Depth Revision)',
            durationSeconds: 10291,
          },
        ],
      },
    ],
  },
  {
    dayLabel: 'N9',
    istDateYmd: '2026-12-15',
    sessions: [
      {
        slotLabel: 'REV-1',
        title: 'N9 · Rev 1: Semiconductors & Logic Gates (3 Parts Joined)',
        subject: 'Physics',
        instructor: 'Mohit Sir · Eduniti',
        seriesName: 'Eduniti · Revision Series',
        chapter: 'Semiconductors (PHYS - P1)',
        parts: [
          {
            youtubeId: '_A2JomQ7-50',
            title: 'Part 1: Zener Diode & Breakdown',
            durationSeconds: 1531,
          },
          {
            youtubeId: 'pZdQAzLbFTo',
            title: 'Part 2: Logic Gates & De Morgan Theorem',
            durationSeconds: 867,
          },
          {
            youtubeId: 'jwcKSC-Wkkw',
            title: 'Part 3: Logic Gates using Diode & Transistors',
            durationSeconds: 549,
          },
        ],
      },
    ],
  },
  {
    dayLabel: 'N10',
    istDateYmd: '2026-12-17',
    sessions: [
      {
        slotLabel: 'REV-1',
        title: 'N10 · Rev 1: Binomial Theorem Rapid Revision (Part 1 & 2 Joined)',
        subject: 'Mathematics',
        instructor: 'Rapid Revision · Maths',
        seriesName: 'Rapid Revision · Maths',
        chapter: 'Binomial Theorem (MATHS - P1)',
        parts: [
          {
            youtubeId: 'u8ietFSUGOI',
            title: 'Binomial Theorem One Shot (Part 1)',
            durationSeconds: 1571,
          },
          {
            youtubeId: 'XBPwc5tIMQY',
            title: 'Binomial Theorem One Shot (Part 2)',
            durationSeconds: 1774,
          },
        ],
      },
      {
        slotLabel: 'REV-2',
        title: 'N10 · Rev 2: Newton’s Laws of Motion Revision',
        subject: 'Physics',
        instructor: 'Mohit Sir · Eduniti',
        seriesName: 'Eduniti · Revision Series',
        chapter: 'Laws of Motion (PHYS - P1)',
        parts: [
          {
            youtubeId: '7JlR8gNRQIs',
            title: 'Newton’s Laws of Motion Complete Revision',
            durationSeconds: 2987,
          },
        ],
      },
      {
        slotLabel: 'REV-3',
        title: 'N10 · Rev 3: Friction Complete Revision',
        subject: 'Physics',
        instructor: 'Mohit Sir · Eduniti',
        seriesName: 'Eduniti · Revision Series',
        chapter: 'Laws of Motion (PHYS - P1)',
        parts: [
          {
            youtubeId: 'Rn1bLst7eGk',
            title: 'Friction Complete Revision',
            durationSeconds: 2065,
          },
        ],
      },
    ],
  },
  {
    dayLabel: 'N12',
    istDateYmd: '2026-12-20',
    sessions: [
      {
        slotLabel: 'REV-1',
        title: 'N12 · Rev 1: Simple Harmonic Motion (SHM) Revision',
        subject: 'Physics',
        instructor: 'Mohit Sir · Eduniti',
        seriesName: 'Eduniti · Revision Series',
        chapter: 'Oscillations / SHM (PHYS - P1)',
        parts: [
          {
            youtubeId: 'RIb7ofNG09I',
            title: 'Simple Harmonic Motion Formulae & Concept Revision',
            durationSeconds: 1583,
          },
        ],
      },
    ],
  },
  {
    dayLabel: 'N13',
    istDateYmd: '2026-12-21',
    sessions: [
      {
        slotLabel: 'REV-1',
        title: 'N13 · Rev 1: String Waves Revision (Part 1 & 2 Joined)',
        subject: 'Physics',
        instructor: 'Mohit Sir · Eduniti',
        seriesName: 'Eduniti · Revision Series',
        chapter: 'Waves and Sound (PHYS - P1)',
        parts: [
          {
            youtubeId: 'mZWNmH19wDQ',
            title: 'String Waves (Part 1): Wave Equation & Speed',
            durationSeconds: 2123,
          },
          {
            youtubeId: 'PDGq4d3xA6c',
            title: 'String Waves (Part 2): Standing Waves & Sonometer',
            durationSeconds: 2486,
          },
        ],
      },
      {
        slotLabel: 'REV-2',
        title: 'N13 · Rev 2: Beat Frequency & Sound Waves Revision',
        subject: 'Physics',
        instructor: 'Mohit Sir · Eduniti',
        seriesName: 'Eduniti · Revision Series',
        chapter: 'Waves and Sound (PHYS - P1)',
        parts: [
          {
            youtubeId: 'XScK3ppvmkA',
            title: 'Beat Frequency - Sound Wave Revision',
            durationSeconds: 959,
          },
        ],
      },
    ],
  },
  {
    dayLabel: 'N14',
    istDateYmd: '2026-12-23',
    sessions: [
      {
        slotLabel: 'REV-1',
        title: 'N14 · Rev 1: Biomolecules & Amines (OC-3) Revision',
        subject: 'Chemistry',
        instructor: 'Chaitanya Sir · DexterChem',
        seriesName: 'DexterChem · Revision Series',
        chapter: 'Biomolecules (CHEM - P1)',
        parts: [
          {
            youtubeId: 'Aj7wCVbe9LU',
            title: 'Amines-Biomolecules (OC-3) in ONE SHOT (In-Depth Revision)',
            durationSeconds: 2596,
          },
        ],
      },
      {
        slotLabel: 'REV-2',
        title: 'N14 · Rev 2: Continuity & Differentiability (2 Parts Joined)',
        subject: 'Mathematics',
        instructor: 'Rapid Revision · Maths',
        seriesName: 'Rapid Revision · Maths',
        chapter: 'Continuity & Differentiability (MATHS - P1)',
        parts: [
          {
            youtubeId: '3xf7caJvSNA',
            title: 'Continuity in One Shot: Rapid Revision',
            durationSeconds: 2144,
          },
          {
            youtubeId: '5jvbyELxnXY',
            title: 'Differentiability in One Shot: Rapid Revision',
            durationSeconds: 1945,
          },
        ],
      },
    ],
  },
  {
    dayLabel: 'N15',
    istDateYmd: '2026-12-24',
    sessions: [
      {
        slotLabel: 'REV-1',
        title: 'N15 · Rev 1: Complete Modern Physics (Parts 1–6 Joined)',
        subject: 'Physics',
        instructor: 'Mohit Sir · Eduniti',
        seriesName: 'Eduniti · Revision Series',
        chapter: 'Modern Physics - Dual (PHYS - P1)',
        parts: [
          {
            youtubeId: '9VKUnE3mpHk',
            title: 'Part 1: Atomic Structure',
            durationSeconds: 700,
          },
          {
            youtubeId: '24oTQp84jrk',
            title: 'Part 2: Photoelectric Effect',
            durationSeconds: 519,
          },
          {
            youtubeId: '0zoR_saMAQY',
            title: 'Part 3: Dual Nature of Light',
            durationSeconds: 487,
          },
          {
            youtubeId: 'AdX3YBhQyog',
            title: 'Part 4: Radioactivity',
            durationSeconds: 392,
          },
          {
            youtubeId: 'VDWqVahGixc',
            title: 'Part 5: Nuclear Physics',
            durationSeconds: 861,
          },
          {
            youtubeId: 'dSHXdzX7NX0',
            title: 'Part 6: X-Rays',
            durationSeconds: 854,
          },
        ],
      },
      {
        slotLabel: 'REV-2',
        title: 'N15 · Rev 2: Mole Concept & Redox Reactions Revision',
        subject: 'Chemistry',
        instructor: 'Chaitanya Sir · DexterChem',
        seriesName: 'DexterChem · Revision Series',
        chapter: 'Mole Concept (CHEM - P1)',
        parts: [
          {
            youtubeId: 'JNW5pk8zXZY',
            title: 'Mole Concept-Redox Reactions in ONE SHOT (In-Depth Revision)',
            durationSeconds: 2326,
          },
        ],
      },
    ],
  },
  {
    dayLabel: 'N16',
    istDateYmd: '2026-12-26',
    sessions: [
      {
        slotLabel: 'REV-1',
        title: 'N16 · Rev 1: Straight Line & Circle (2 Parts Joined)',
        subject: 'Mathematics',
        instructor: 'Rapid Revision · Maths',
        seriesName: 'Rapid Revision · Maths',
        chapter: 'Straight Line & Circle (MATHS - P2)',
        parts: [
          {
            youtubeId: '_ei9Wb9nCBY',
            title: 'Part 1: Straight Line Patterns & Concepts',
            durationSeconds: 1606,
          },
          {
            youtubeId: '95981kAbyts',
            title: 'Part 2: Circle One Shot Revision',
            durationSeconds: 2095,
          },
        ],
      },
      {
        slotLabel: 'REV-2',
        title: 'N16 · Rev 2: Units & Dimensions + Vectors (2 Parts Joined)',
        subject: 'Physics',
        instructor: 'Mohit Sir · Eduniti',
        seriesName: 'Eduniti · Revision Series',
        chapter: 'Units & Dimensions + Vector (PHYS - P1)',
        parts: [
          {
            youtubeId: 'wdd-wlZF4Hk',
            title: 'Part 1: Units and Dimensions Revision',
            durationSeconds: 1081,
          },
          {
            youtubeId: '3xiPpyLIDp8',
            title: 'Part 2: Vectors Complete One Shot',
            durationSeconds: 4292,
          },
        ],
      },
    ],
  },
  {
    dayLabel: 'N17',
    istDateYmd: '2026-12-27',
    sessions: [
      {
        slotLabel: 'REV-1',
        title: 'N17 · Rev 1: Permutation & Combination (Part 1 & 2 Joined)',
        subject: 'Mathematics',
        instructor: 'Rapid Revision · Maths',
        seriesName: 'Rapid Revision · Maths',
        chapter: 'Permutation Combination (MATHS - P3)',
        parts: [
          {
            youtubeId: 'Vr0KWOEqkfc',
            title: 'Permutation & Combination (Part 1)',
            durationSeconds: 739,
          },
          {
            youtubeId: 'EYrronfMg-I',
            title: 'Permutation & Combination (Part 2)',
            durationSeconds: 1202,
          },
        ],
      },
    ],
  },
  {
    dayLabel: 'N18',
    istDateYmd: '2026-12-29',
    sessions: [
      {
        slotLabel: 'REV-1',
        title: 'N18 · Rev 1: Wave Optics Revision (Part 1 & 2 Joined)',
        subject: 'Physics',
        instructor: 'Mohit Sir · Eduniti',
        seriesName: 'Eduniti · Revision Series',
        chapter: 'Wave Optics (PHYS - P2)',
        parts: [
          {
            youtubeId: 'LG5nlE8XTeI',
            title: 'Part 1: Interference & YDSE',
            durationSeconds: 1533,
          },
          {
            youtubeId: 'ymMyyJGGqnY',
            title: 'Part 2: Diffraction & Polarization',
            durationSeconds: 1051,
          },
        ],
      },
      {
        slotLabel: 'REV-2',
        title: 'N18 · Rev 2: Amines & Biomolecules (OC-3) Revision',
        subject: 'Chemistry',
        instructor: 'Chaitanya Sir · DexterChem',
        seriesName: 'DexterChem · Revision Series',
        chapter: 'Amines (CHEM - P2)',
        parts: [
          {
            youtubeId: 'Aj7wCVbe9LU',
            title: 'Amines-Biomolecules (OC-3) in ONE SHOT (In-Depth Revision)',
            durationSeconds: 2596,
          },
        ],
      },
    ],
  },
  {
    dayLabel: 'N19',
    istDateYmd: '2026-12-30',
    sessions: [
      {
        slotLabel: 'REV-1',
        title: 'N19 · Rev 1: Capacitance Revision',
        subject: 'Physics',
        instructor: 'Mohit Sir · Eduniti',
        seriesName: 'Eduniti · Revision Series',
        chapter: 'Capacitance (PHYS - P2)',
        parts: [
          {
            youtubeId: 'EXEiickNUkY',
            title: 'Capacitors Formulae & Concept Revision',
            durationSeconds: 1417,
          },
        ],
      },
    ],
  },
  {
    dayLabel: 'N20',
    istDateYmd: '2027-01-01',
    sessions: [
      {
        slotLabel: 'REV-1',
        title: 'N20 · Rev 1: Solutions Revision',
        subject: 'Chemistry',
        instructor: 'Chaitanya Sir · DexterChem',
        seriesName: 'DexterChem · Revision Series',
        chapter: 'Solutions (CHEM - P2)',
        parts: [
          {
            youtubeId: 'uZojPpQhzeg',
            title: 'Solution in ONE SHOT (In-Depth Revision)',
            durationSeconds: 2925,
          },
        ],
      },
    ],
  },
  {
    dayLabel: 'N21',
    istDateYmd: '2027-01-02',
    sessions: [
      {
        slotLabel: 'REV-1',
        title: 'N21 · Rev 1: Work Power Energy Revision',
        subject: 'Physics',
        instructor: 'Mohit Sir · Eduniti',
        seriesName: 'Eduniti · Revision Series',
        chapter: 'Work Power Energy (PHYS - P2)',
        parts: [
          {
            youtubeId: 'kjrXoE-kDI8',
            title: 'Work Energy Power Formulae & Concept Revision',
            durationSeconds: 548,
          },
        ],
      },
      {
        slotLabel: 'REV-2',
        title: 'N21 · Rev 2: Electrochemistry Revision',
        subject: 'Chemistry',
        instructor: 'Chaitanya Sir · DexterChem',
        seriesName: 'DexterChem · Revision Series',
        chapter: 'Electrochemistry (CHEM - P2)',
        parts: [
          {
            youtubeId: 'JtBaCnCqZaw',
            title: 'Electrochemistry in ONE SHOT (In-Depth Revision)',
            durationSeconds: 3000,
          },
        ],
      },
    ],
  },
  {
    dayLabel: 'N22',
    istDateYmd: '2027-01-04',
    sessions: [
      {
        slotLabel: 'REV-1',
        title: 'N22 · Rev 1: Conic Section Rapid Revision',
        subject: 'Mathematics',
        instructor: 'Rapid Revision · Maths',
        seriesName: 'Rapid Revision · Maths',
        chapter: 'Conic Section (MATHS - P3)',
        parts: [
          {
            youtubeId: 'ud5PPu3lgow',
            title: 'Conic Section One Shot (Concept Revision)',
            durationSeconds: 2326,
          },
        ],
      },
      {
        slotLabel: 'REV-2',
        title: 'N22 · Rev 2: Electromagnetic Waves Revision',
        subject: 'Physics',
        instructor: 'Mohit Sir · Eduniti',
        seriesName: 'Eduniti · Revision Series',
        chapter: 'EM Waves (PHYS - P2)',
        parts: [
          {
            youtubeId: 'bcVXgEkyQZY',
            title: 'Electromagnetic Waves Quick Revision',
            durationSeconds: 1217,
          },
        ],
      },
    ],
  },
  {
    dayLabel: 'N23',
    istDateYmd: '2027-01-05',
    sessions: [
      {
        slotLabel: 'REV-1',
        title: 'N23 · Rev 1: Thermodynamics & Thermochemistry Revision',
        subject: 'Chemistry',
        instructor: 'Chaitanya Sir · DexterChem',
        seriesName: 'DexterChem · Revision Series',
        chapter: 'Thermodynamics (CHEM - P2)',
        parts: [
          {
            youtubeId: '6ndQDTXPGKw',
            title: 'Thermodynamics & Thermochemistry in ONE SHOT (In-Depth Revision)',
            durationSeconds: 9553,
          },
        ],
      },
      {
        slotLabel: 'REV-2',
        title: 'N23 · Rev 2: Sequences & Series (Part 1 & 2 Joined)',
        subject: 'Mathematics',
        instructor: 'Rapid Revision · Maths',
        seriesName: 'Rapid Revision · Maths',
        chapter: 'Sequences and Series (MATHS - P3-SP)',
        parts: [
          {
            youtubeId: 'aXWpuSEcE9I',
            title: 'Sequence & Series in One Shot (Part 1)',
            durationSeconds: 1540,
          },
          {
            youtubeId: 'DZTXQhIs8iQ',
            title: 'Sequence & Series One Shot (Part 2)',
            durationSeconds: 1239,
          },
        ],
      },
    ],
  },
  {
    dayLabel: 'N24',
    istDateYmd: '2027-01-07',
    sessions: [
      {
        slotLabel: 'REV-1',
        title: 'N24 · Rev 1: Rotational Motion (Parts 1–3 Joined)',
        subject: 'Physics',
        instructor: 'Mohit Sir · Eduniti',
        seriesName: 'Eduniti · Revision Series',
        chapter: 'Rotational Motion (PHYS - P3)',
        parts: [
          {
            youtubeId: 'O6j1mLp06XI',
            title: 'Part 1: MOI, Torque & Static Equilibrium',
            durationSeconds: 3159,
          },
          {
            youtubeId: 'OHni1DRdfAQ',
            title: 'Part 2: Angular Momentum Conservation & Collision',
            durationSeconds: 2982,
          },
          {
            youtubeId: 'qugIqfYRCrk',
            title: 'Part 3: Rolling Motion & Toppling',
            durationSeconds: 2768,
          },
        ],
      },
    ],
  },
  {
    dayLabel: 'N25',
    istDateYmd: '2027-01-08',
    sessions: [
      {
        slotLabel: 'REV-1',
        title: 'N25 · Rev 1: Moving Charges & Magnetism Revision',
        subject: 'Physics',
        instructor: 'Mohit Sir · Eduniti',
        seriesName: 'Eduniti · Revision Series',
        chapter: 'Magnetic Effects (PHYS - P3)',
        parts: [
          {
            youtubeId: 'ULD2Ok1CGJk',
            title: 'Moving Charges Formulae & Concept Revision',
            durationSeconds: 810,
          },
        ],
      },
      {
        slotLabel: 'REV-2',
        title: 'N25 · Rev 2: Magnetic Materials & Magnetism Revision',
        subject: 'Physics',
        instructor: 'Mohit Sir · Eduniti',
        seriesName: 'Eduniti · Revision Series',
        chapter: 'Magnetic Effects (PHYS - P3)',
        parts: [
          {
            youtubeId: '63cwdYXNlYE',
            title: 'Magnetic Materials (Dia-Para-Ferro & Hysteresis)',
            durationSeconds: 1027,
          },
        ],
      },
      {
        slotLabel: 'REV-3',
        title: 'N25 · Rev 3: Aldehydes & Ketones (OC-2) Revision',
        subject: 'Chemistry',
        instructor: 'Chaitanya Sir · DexterChem',
        seriesName: 'DexterChem · Revision Series',
        chapter: 'Aldehydes & Ketones (CHEM - P2)',
        parts: [
          {
            youtubeId: 'FnaV5ovAec4',
            title: 'Aldehydes & Ketones (OC-2) in ONE SHOT (In-Depth Revision)',
            durationSeconds: 8360,
          },
        ],
      },
    ],
  },
  {
    dayLabel: 'N26',
    istDateYmd: '2027-01-10',
    sessions: [
      {
        slotLabel: 'REV-1',
        title: 'N26 · Rev 1: Chemical Equilibrium Revision',
        subject: 'Chemistry',
        instructor: 'Chaitanya Sir · DexterChem',
        seriesName: 'DexterChem · Revision Series',
        chapter: 'Chemical Equilibrium (CHEM - P2)',
        parts: [
          {
            youtubeId: 'UbJWytzeCIk',
            title: 'Chemical Equilibrium in ONE SHOT (In-Depth Revision)',
            durationSeconds: 2479,
          },
        ],
      },
      {
        slotLabel: 'REV-2',
        title: 'N26 · Rev 2: Ionic Equilibrium Revision',
        subject: 'Chemistry',
        instructor: 'Chaitanya Sir · DexterChem',
        seriesName: 'DexterChem · Revision Series',
        chapter: 'Ionic Equilibrium (CHEM - P2)',
        parts: [
          {
            youtubeId: 'tD7QlSx6Qkg',
            title: 'Ionic Equilibrium in ONE SHOT (In-Depth Revision)',
            durationSeconds: 4191,
          },
        ],
      },
    ],
  },
  {
    dayLabel: 'N27',
    istDateYmd: '2027-01-11',
    sessions: [
      {
        slotLabel: 'REV-1',
        title: 'N27 · Rev 1: Coordination Compounds Revision',
        subject: 'Chemistry',
        instructor: 'Chaitanya Sir · DexterChem',
        seriesName: 'DexterChem · Revision Series',
        chapter: 'Coordination Compounds (CHEM - P3)',
        parts: [
          {
            youtubeId: '62oFibC7Wfw',
            title: 'Coordination Compounds in ONE SHOT (In-Depth Revision)',
            durationSeconds: 7987,
          },
        ],
      },
    ],
  },
];

export function buildRevisionLockedClasses(): SeededRevisionRecord[] {
  const createdAt = Date.now();
  const sessions: SeededRevisionRecord[] = [];

  for (const day of REVISION_PLAN) {
    let cursorUtcMs = ist6AmUtcMs(day.istDateYmd);

    for (const spec of day.sessions) {
      if (spec.startIstHms) {
        cursorUtcMs = istTimeUtcMs(day.istDateYmd, ...spec.startIstHms);
      }
      let offsetCursor = 0;
      const joinedParts: JoinedStreamPart[] = spec.parts.map((part) => {
        const startOffsetSeconds = offsetCursor;
        const endOffsetSeconds = offsetCursor + part.durationSeconds;
        offsetCursor = endOffsetSeconds;
        return {
          youtubeId: part.youtubeId,
          title: part.title,
          ...(part.clipStartSeconds !== undefined
            ? { clipStartSeconds: part.clipStartSeconds }
            : {}),
          durationSeconds: part.durationSeconds,
          startOffsetSeconds,
          endOffsetSeconds,
        };
      });

      const totalSeconds = Math.min(43200, Math.max(60, offsetCursor));
      const endUtcMs = cursorUtcMs + totalSeconds * 1000;
      const leadId = joinedParts[0].youtubeId;

      sessions.push({
        id: `rev-${day.dayLabel.toLowerCase()}-${spec.slotLabel.toLowerCase()}-${leadId}`,
        title: spec.title,
        subject: spec.subject,
        instructor: spec.instructor,
        chapter: spec.chapter,
        dayLabel: day.dayLabel,
        slotLabel: spec.slotLabel,
        category: 'REVISION',
        seriesName: spec.seriesName,
        youtubeId: leadId,
        youtubeUrl: `https://www.youtube.com/watch?v=${leadId}`,
        parts: joinedParts,
        startUtcMs: cursorUtcMs,
        durationMinutes: Math.max(1, Math.round(totalSeconds / 60)),
        durationSeconds: totalSeconds,
        endUtcMs,
        createdAtUtcMs: createdAt,
        locked: true,
        immutable: true,
        needsExactDurationSync: false,
      });

      cursorUtcMs = endUtcMs + SESSION_GAP_SECONDS * 1000;
    }
  }

  return sessions;
}

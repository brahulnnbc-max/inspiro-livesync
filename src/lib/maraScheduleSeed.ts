import type { JoinedStreamPart } from '../types';
import {
  advanceOutOfDailyBreak,
  computeEndUtcAcrossDailyBreaks,
} from './dailyBreaks.ts';

export type MaraSubject = 'Physics' | 'Chemistry' | 'Mathematics' | 'Biology' | 'General';

export interface SeededClassRecord {
  id: string;
  title: string;
  subject: MaraSubject;
  instructor: string;
  chapter: string;
  dayLabel: string;
  slotLabel: string;
  category: 'MARATHON';
  seriesName: string;
  youtubeId: string;
  youtubeUrl: string;
  parts?: JoinedStreamPart[];
  startUtcMs: number;
  durationMinutes: number;
  durationSeconds: number;
  endUtcMs: number;
  createdAtUtcMs: number;
  locked: true;
  immutable: true;
  needsExactDurationSync: boolean;
}

interface RawPartSpec {
  youtubeId: string;
  title: string;
  clipStartSeconds?: number;
  durationSeconds: number;
}

interface DaySlotSpec {
  title: string;
  subject: MaraSubject;
  instructor: string;
  chapter: string;
  slotLabel: string;
  youtubeId: string;
  durationSeconds: number;
  parts?: RawPartSpec[];
  startIstHms?: [number, number, number];
  needsExactDurationSync?: boolean;
}

interface DayPlanSpec {
  dayLabel: string;
  istDateYmd: string;
  startIstHms?: [number, number, number];
  slots: DaySlotSpec[];
}

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const BREAK_SECONDS = 30 * 60; // 30-minute break after each class

function istTimeUtcMs(dateYmd: string, h: number, m: number, s: number): number {
  const [y, mo, d] = dateYmd.split('-').map(Number);
  return Date.UTC(y, mo - 1, d, h, m, s, 0) - IST_OFFSET_MS;
}

function ist10AmUtcMs(dateYmd: string): number {
  return istTimeUtcMs(dateYmd, 10, 0, 0);
}

const MARA_PLAN: DayPlanSpec[] = [
  {
    dayLabel: 'N1',
    istDateYmd: '2026-12-05',
    slots: [
      {
        slotLabel: 'S1',
        title: 'N1 · S1: 3D Geometry',
        subject: 'Mathematics',
        instructor: 'JEEfinity by Unacademy',
        chapter: '3D Geometry (MATHS - P1)',
        youtubeId: 'tIIod1_BL6I',
        durationSeconds: 14798, // 4h 06m 38s
      },
      {
        slotLabel: 'S2',
        title: 'N1 · S2: Ray Optics',
        subject: 'Physics',
        instructor: 'Sharad Sir · JEEfinity',
        chapter: 'Ray Optics (PHYS - P1)',
        youtubeId: 'bd50IU7ibzs',
        durationSeconds: 27810, // 7h 43m 30s
      },
    ],
  },
  {
    dayLabel: 'N2',
    istDateYmd: '2026-12-06',
    slots: [
      {
        slotLabel: 'S1',
        title: 'N2 · S1: General Organic Chemistry',
        subject: 'Chemistry',
        instructor: 'ChemShiksha',
        chapter: 'General Organic Chemistry (CHEM - P1)',
        youtubeId: 'F05lEt0Gj2c',
        durationSeconds: 23880, // 6h 38m 00s
      },
      {
        slotLabel: 'S2',
        title: 'N2 · S2: Vector Algebra',
        subject: 'Mathematics',
        instructor: 'JEEfinity by Unacademy',
        chapter: 'Vector Algebra (MATHS - P1)',
        youtubeId: 'ZOzea1YsfHk',
        durationSeconds: 6625, // 1h 50m 25s
      },
    ],
  },
  {
    dayLabel: 'N3',
    istDateYmd: '2026-12-07',
    slots: [
      {
        slotLabel: 'S1-A',
        title: 'N3 · S1 (Part 1): Current Electricity',
        subject: 'Physics',
        instructor: 'Sharad Sir · JEEfinity',
        chapter: 'Current Electricity Part 1 (PHYS - P1)',
        youtubeId: 'Q_3Fr8AfPnc',
        durationSeconds: 31095, // 8h 38m 15s
      },
      {
        slotLabel: 'S1-B',
        title: 'N3 · S1 (Part 2): Current Electricity',
        subject: 'Physics',
        instructor: 'Sharad Sir · JEEfinity',
        chapter: 'Current Electricity Part 2 (PHYS - P1)',
        youtubeId: 'ow0sqN1-vJY',
        durationSeconds: 6300, // ~1h 45m (syncs exact length on player ready)
        needsExactDurationSync: true,
      },
      {
        slotLabel: 'S2',
        title: 'N3 · S2: Structure of Atom',
        subject: 'Chemistry',
        instructor: 'ChemShiksha',
        chapter: 'Structure of Atom (CHEM - P1)',
        youtubeId: 'zLI-4VKi0yI',
        durationSeconds: 21983, // 6h 06m 23s
      },
    ],
  },
  {
    dayLabel: 'N4',
    istDateYmd: '2026-12-08',
    slots: [
      {
        slotLabel: 'S1',
        title: 'N4 · S1: Definite Integration',
        subject: 'Mathematics',
        instructor: 'Maths Unplugged!',
        chapter: 'Definite Integration (MATHS - P1)',
        youtubeId: 'japVpfaDU2o',
        durationSeconds: 25072, // 6h 57m 52s
      },
      {
        slotLabel: 'S2',
        title: 'N4 · S2: Electrostatics',
        subject: 'Physics',
        instructor: 'JEEfinity by Unacademy',
        chapter: 'Electrostatics (PHYS - P1)',
        youtubeId: 'idc7OZdd0vs',
        durationSeconds: 20278, // 5h 37m 58s
      },
    ],
  },
  {
    dayLabel: 'N5',
    istDateYmd: '2026-12-09',
    startIstHms: [13, 46, 0],
    slots: [
      {
        slotLabel: 'S1',
        title: 'N5 · S1: Chemical Bonding (2018-2026)',
        subject: 'Chemistry',
        instructor: 'ChemShiksha',
        chapter: 'Chemical Bonding (CHEM - P1)',
        youtubeId: 'MIKPZR3O6WE',
        durationSeconds: 27000, // ~7h 30m (syncs exact length on player ready)
        needsExactDurationSync: true,
      },
      {
        slotLabel: 'S2',
        title: 'N5 · S2: Matrices & Determinants',
        subject: 'Mathematics',
        instructor: 'JEEfinity by Unacademy',
        chapter: 'Matrices & Determinants (MATHS - P1)',
        youtubeId: 'N0OWWQbzlYg',
        durationSeconds: 14305, // 3h 58m 25s
      },
    ],
  },
  {
    dayLabel: 'N6',
    istDateYmd: '2026-12-11',
    slots: [
      {
        slotLabel: 'S1',
        title: 'N6 · S1: Chemical Kinetics',
        subject: 'Chemistry',
        instructor: 'ChemShiksha',
        chapter: 'Chemical Kinetics (CHEM - P1)',
        youtubeId: 'Re1k70tA7Rw',
        durationSeconds: 11797, // 3h 16m 37s
        startIstHms: [8, 33, 0],
      },
      {
        slotLabel: 'S2',
        title: 'N6 · S2: EM Induction + AC (PYQs · From 2:35:00)',
        subject: 'Physics',
        instructor: 'JEEfinity by Unacademy',
        chapter: 'EM Induction + AC (PHYS - P1)',
        youtubeId: 'OnYztj6Cgic',
        durationSeconds: 18871, // Remaining 1h 38m 57s (from 2:35:00) + 3h 35m 34s
        startIstHms: [23, 2, 0],
        parts: [
          {
            youtubeId: 'OnYztj6Cgic',
            title: 'All JEE Main ELECTROMAGNETIC INDUCTION PYQs (2002-2024)',
            clipStartSeconds: 9300, // Exact 2:35:00 resume timestamp
            durationSeconds: 5937, // 15237 - 9300
          },
          {
            youtubeId: 'acqd1jczqbY',
            title: 'All JEE Main ALTERNATING CURRENT PYQs (2002-2024)',
            durationSeconds: 12934,
          },
        ],
      },
    ],
  },
  {
    dayLabel: 'N7',
    istDateYmd: '2026-12-12',
    slots: [
      {
        slotLabel: 'S1',
        title: 'N7 · S1: Differential Equations',
        subject: 'Mathematics',
        instructor: 'Maths Unplugged!',
        chapter: 'Differential Equations (MATHS - P1)',
        youtubeId: 'ubEqQyA74zg',
        durationSeconds: 19213, // 5h 20m 13s
        startIstHms: [11, 20, 0],
      },
      {
        slotLabel: 'S2',
        title: 'N7 · S2: Heat & Thermodynamics',
        subject: 'Physics',
        instructor: 'JEEfinity by Unacademy',
        chapter: 'Heat & Thermodynamics (PHYS - P1)',
        youtubeId: '3xEOidBliuM',
        durationSeconds: 12300, // 3h 25m 00s
      },
    ],
  },
  {
    dayLabel: 'N8',
    istDateYmd: '2026-12-14',
    slots: [
      {
        slotLabel: 'S1',
        title: 'N8 · S1: Hydrocarbons',
        subject: 'Chemistry',
        instructor: 'ChemShiksha',
        chapter: 'Hydrocarbons (CHEM - P1)',
        youtubeId: 'yFqG6WzW0gE',
        durationSeconds: 29419, // 8h 10m 19s
      },
      {
        slotLabel: 'S2',
        title: 'N8 · S2: Area Under Curves',
        subject: 'Mathematics',
        instructor: 'JEEfinity by Unacademy',
        chapter: 'Area Under Curves (MATHS - P1)',
        youtubeId: 'u9u3zsAWBiA',
        durationSeconds: 11070, // 3h 04m 30s
      },
    ],
  },
  {
    dayLabel: 'N9',
    istDateYmd: '2026-12-15',
    slots: [
      {
        slotLabel: 'S1',
        title: 'N9 · S1: Semiconductors',
        subject: 'Physics',
        instructor: 'JEEfinity by Unacademy',
        chapter: 'Semiconductors (PHYS - P1)',
        youtubeId: 'SvZpi8m9rpE',
        durationSeconds: 8090, // 2h 14m 50s
      },
      {
        slotLabel: 'S2',
        title: 'N9 · S2: Classification & Periodic',
        subject: 'Chemistry',
        instructor: 'ChemShiksha',
        chapter: 'Classification & Periodic (CHEM - P1)',
        youtubeId: 'ajYa67cskCM',
        durationSeconds: 17623, // 4h 53m 43s
      },
    ],
  },
  {
    dayLabel: 'N10',
    istDateYmd: '2026-12-17',
    slots: [
      {
        slotLabel: 'S1',
        title: 'N10 · S1: Binomial Theorem',
        subject: 'Mathematics',
        instructor: 'Maths Unplugged!',
        chapter: 'Binomial Theorem (MATHS - P1)',
        youtubeId: 'rq40vN-kLng',
        durationSeconds: 27110, // 7h 31m 50s
      },
      {
        slotLabel: 'S2',
        title: 'N10 · S2: Laws of Motion',
        subject: 'Physics',
        instructor: 'JEEfinity by Unacademy',
        chapter: 'Laws of Motion (PHYS - P1)',
        youtubeId: 'JV1Wx0PYIcs',
        durationSeconds: 19295, // 5h 21m 35s
      },
    ],
  },
  {
    dayLabel: 'N11',
    istDateYmd: '2026-12-18',
    slots: [
      {
        slotLabel: 'S1',
        title: 'N11 · S1: d and f Block',
        subject: 'Chemistry',
        instructor: 'JEEfinity by Unacademy',
        chapter: 'd and f Block (CHEM - P1)',
        youtubeId: 'VZoMAstWqKE',
        durationSeconds: 30060, // 8h 21m 00s
      },
      {
        slotLabel: 'S2',
        title: 'N11 · S2: Sets & Relations',
        subject: 'Mathematics',
        instructor: 'Maths Unplugged!',
        chapter: 'Sets and Relations (MATHS - P1)',
        youtubeId: 'GbTPibqLLsc',
        durationSeconds: 25456, // 7h 04m 16s
      },
    ],
  },
  {
    dayLabel: 'N12',
    istDateYmd: '2026-12-20',
    slots: [
      {
        slotLabel: 'S1',
        title: 'N12 · S1: Oscillations / SHM',
        subject: 'Physics',
        instructor: 'Sharad Sir · JEEfinity',
        chapter: 'Oscillations / SHM (PHYS - P1)',
        youtubeId: 'SJw5_fXpf5w',
        durationSeconds: 23943, // 6h 39m 03s
      },
      {
        slotLabel: 'S2',
        title: 'N12 · S2: Haloalkanes & Haloarenes',
        subject: 'Chemistry',
        instructor: 'ChemShiksha',
        chapter: 'Haloalkanes & Haloarenes (CHEM - P1)',
        youtubeId: 'W4V-v5Zfees',
        durationSeconds: 20409, // 5h 40m 09s
      },
    ],
  },
  {
    dayLabel: 'N13',
    istDateYmd: '2026-12-21',
    slots: [
      {
        slotLabel: 'S1',
        title: 'N13 · S1: Quadratic Equation',
        subject: 'Mathematics',
        instructor: 'Maths Unplugged!',
        chapter: 'Quadratic Equation (MATHS - P1)',
        youtubeId: 'uWkP4TZtQJ4',
        durationSeconds: 13474, // 3h 44m 34s
      },
      {
        slotLabel: 'S2',
        title: 'N13 · S2: Waves and Sound',
        subject: 'Physics',
        instructor: 'Sharad Sir · JEEfinity',
        chapter: 'Waves and Sound (PHYS - P1)',
        youtubeId: 'SJw5_fXpf5w',
        durationSeconds: 23943, // 6h 39m 03s
      },
    ],
  },
  {
    dayLabel: 'N14',
    istDateYmd: '2026-12-23',
    slots: [
      {
        slotLabel: 'S1',
        title: 'N14 · S1: Biomolecules',
        subject: 'Chemistry',
        instructor: 'ChemShiksha',
        chapter: 'Biomolecules (CHEM - P1)',
        youtubeId: '24B9yKO20uU',
        durationSeconds: 9000, // ~2h 30m (syncs exact length on player ready)
        needsExactDurationSync: true,
      },
      {
        slotLabel: 'S2',
        title: 'N14 · S2: Continuity & Differentiability',
        subject: 'Mathematics',
        instructor: 'Maths Unplugged!',
        chapter: 'Continuity & Differentiability (MATHS - P1)',
        youtubeId: 'HUV7Amzn1j4',
        durationSeconds: 18583, // 5h 09m 43s
      },
    ],
  },
  {
    dayLabel: 'N15',
    istDateYmd: '2026-12-24',
    slots: [
      {
        slotLabel: 'S1',
        title: 'N15 · S1: Modern Physics - Dual',
        subject: 'Physics',
        instructor: 'Jonathan Sir · JEEfinity',
        chapter: 'Modern Physics - Dual (PHYS - P1)',
        youtubeId: 'ybIlzvXeCe0',
        durationSeconds: 8100, // ~2h 15m (syncs exact length on player ready)
        needsExactDurationSync: true,
      },
      {
        slotLabel: 'S2',
        title: 'N15 · S2: Mole Concept',
        subject: 'Chemistry',
        instructor: 'ChemShiksha',
        chapter: 'Mole Concept (CHEM - P1)',
        youtubeId: 'a-nJFwFF1Io',
        durationSeconds: 21983, // 6h 06m 23s
      },
    ],
  },
  {
    dayLabel: 'N16',
    istDateYmd: '2026-12-26',
    slots: [
      {
        slotLabel: 'S1',
        title: 'N16 · S1: Straight Line & Circle',
        subject: 'Mathematics',
        instructor: 'JEEfinity by Unacademy',
        chapter: 'Straight Line & Circle (MATHS - P2)',
        youtubeId: 'Xd0LzsEpkvI',
        durationSeconds: 14375, // 3h 59m 35s
      },
      {
        slotLabel: 'S2',
        title: 'N16 · S2: Units & Dimensions + Vector',
        subject: 'Physics',
        instructor: 'JEEfinity by Unacademy',
        chapter: 'Units & Dimensions + Vector (PHYS - P1)',
        youtubeId: '_YWyu1voTQU',
        durationSeconds: 10390, // 2h 53m 10s
      },
    ],
  },
  {
    dayLabel: 'N17',
    istDateYmd: '2026-12-27',
    slots: [
      {
        slotLabel: 'S1',
        title: 'N17 · S1: p-Block',
        subject: 'Chemistry',
        instructor: 'ChemShiksha',
        chapter: 'p-Block (CHEM - P1)',
        youtubeId: 'JDPZVhK_tlY',
        durationSeconds: 15867, // 4h 24m 27s
      },
      {
        slotLabel: 'S2',
        title: 'N17 · S2: Permutation Combination',
        subject: 'Mathematics',
        instructor: 'Maths Unplugged!',
        chapter: 'Permutation Combination (MATHS - P3)',
        youtubeId: '6ylG4Tp91uM',
        durationSeconds: 13418, // 3h 43m 38s
      },
    ],
  },
  {
    dayLabel: 'N18',
    istDateYmd: '2026-12-29',
    slots: [
      {
        slotLabel: 'S1',
        title: 'N18 · S1: Wave Optics',
        subject: 'Physics',
        instructor: 'Sharad Sir · JEEfinity',
        chapter: 'Wave Optics (PHYS - P2)',
        youtubeId: 'bd50IU7ibzs',
        durationSeconds: 27810, // 7h 43m 30s
      },
      {
        slotLabel: 'S2',
        title: 'N18 · S2: Amines',
        subject: 'Chemistry',
        instructor: 'ChemShiksha',
        chapter: 'Amines (CHEM - P2)',
        youtubeId: '4iQ-cFn4Odc',
        durationSeconds: 10800, // ~3h 00m (syncs exact length on player ready)
        needsExactDurationSync: true,
      },
    ],
  },
  {
    dayLabel: 'N19',
    istDateYmd: '2026-12-30',
    slots: [
      {
        slotLabel: 'S1',
        title: 'N19 · S1: Functions',
        subject: 'Mathematics',
        instructor: 'Ayush Patni Sir · JEEfinity',
        chapter: 'Functions (MATHS - P3)',
        youtubeId: 'KxG6EpWScvE',
        durationSeconds: 18291, // 5h 04m 51s
      },
      {
        slotLabel: 'S2',
        title: 'N19 · S2: Capacitance',
        subject: 'Physics',
        instructor: 'JEEfinity by Unacademy',
        chapter: 'Capacitance (PHYS - P2)',
        youtubeId: 'NmZJvSAXWg8',
        durationSeconds: 23638, // 6h 33m 58s
      },
    ],
  },
  {
    dayLabel: 'N20',
    istDateYmd: '2027-01-01',
    slots: [
      {
        slotLabel: 'S1',
        title: 'N20 · S1: Solutions',
        subject: 'Chemistry',
        instructor: 'ChemShiksha',
        chapter: 'Solutions (CHEM - P2)',
        youtubeId: '2WWJpBROdO8',
        durationSeconds: 26040, // 7h 14m 00s
      },
      {
        slotLabel: 'S2',
        title: 'N20 · S2: Probability + Complex + Stat',
        subject: 'Mathematics',
        instructor: 'JEEfinity by Unacademy',
        chapter: 'Probability + Complex + Stat (MATHS - P3)',
        youtubeId: 'mYAR82yFTzU',
        durationSeconds: 8815, // 2h 26m 55s
      },
    ],
  },
  {
    dayLabel: 'N21',
    istDateYmd: '2027-01-02',
    slots: [
      {
        slotLabel: 'S1',
        title: 'N21 · S1: Work Power Energy',
        subject: 'Physics',
        instructor: 'JEEfinity by Unacademy',
        chapter: 'Work Power Energy (PHYS - P2)',
        youtubeId: '88g9e9Kki68',
        durationSeconds: 18400, // 5h 06m 40s
      },
      {
        slotLabel: 'S2',
        title: 'N21 · S2: Electrochemistry',
        subject: 'Chemistry',
        instructor: 'ChemShiksha',
        chapter: 'Electrochemistry (CHEM - P2)',
        youtubeId: 'qNLDsKJ2GQo',
        durationSeconds: 14790, // 4h 06m 30s
      },
    ],
  },
  {
    dayLabel: 'N22',
    istDateYmd: '2027-01-04',
    slots: [
      {
        slotLabel: 'S1',
        title: 'N22 · S1: Conic Section',
        subject: 'Mathematics',
        instructor: 'Ayush Patni Sir · JEEfinity',
        chapter: 'Conic Section (MATHS - P3)',
        youtubeId: 'TJi_uet5_q8',
        durationSeconds: 9000, // ~2h 30m (syncs exact length on player ready)
        needsExactDurationSync: true,
      },
      {
        slotLabel: 'S2',
        title: 'N22 · S2: EM Waves',
        subject: 'Physics',
        instructor: 'JEEfinity by Unacademy',
        chapter: 'EM Waves (PHYS - P2)',
        youtubeId: 'qg1Wqhkb_ME',
        durationSeconds: 15397, // 4h 16m 37s
      },
    ],
  },
  {
    dayLabel: 'N23',
    istDateYmd: '2027-01-05',
    slots: [
      {
        slotLabel: 'S1',
        title: 'N23 · S1: Thermodynamics (Chem)',
        subject: 'Chemistry',
        instructor: 'ChemShiksha',
        chapter: 'Thermodynamics (CHEM - P2)',
        youtubeId: 'sHxayCVXBkI',
        durationSeconds: 29842, // 8h 17m 22s
      },
      {
        slotLabel: 'S2',
        title: 'N23 · S2: Sequences and Series',
        subject: 'Mathematics',
        instructor: 'Maths Unplugged!',
        chapter: 'Sequences and Series (MATHS - P3-SP)',
        youtubeId: 'pMWFnljfJIg',
        durationSeconds: 31255, // 8h 40m 55s
      },
    ],
  },
  {
    dayLabel: 'N24',
    istDateYmd: '2027-01-07',
    slots: [
      {
        slotLabel: 'S1',
        title: 'N24 · S1: Rotational Motion',
        subject: 'Physics',
        instructor: 'JEEfinity by Unacademy',
        chapter: 'Rotational Motion (PHYS - P3)',
        youtubeId: 'SvZpi8m9rpE',
        durationSeconds: 8090, // 2h 14m 50s
      },
      {
        slotLabel: 'S2',
        title: 'N24 · S2: Alcohols Phenols Ethers',
        subject: 'Chemistry',
        instructor: 'ChemShiksha',
        chapter: 'Alcohols Phenols Ethers (CHEM - P2)',
        youtubeId: 'G-0MFZhSFmk',
        durationSeconds: 2753, // 0h 45m 53s
      },
    ],
  },
  {
    dayLabel: 'N25',
    istDateYmd: '2027-01-08',
    slots: [
      {
        slotLabel: 'S1',
        title: 'N25 · S1: Magnetic Effects',
        subject: 'Physics',
        instructor: 'JEEfinity by Unacademy',
        chapter: 'Magnetic Effects (PHYS - P3)',
        youtubeId: 'qg1Wqhkb_ME',
        durationSeconds: 15397, // 4h 16m 37s
      },
      {
        slotLabel: 'S2',
        title: 'N25 · S2: Aldehydes & Ketones',
        subject: 'Chemistry',
        instructor: 'ChemShiksha',
        chapter: 'Aldehydes & Ketones (CHEM - P2)',
        youtubeId: 'cp8IYUaMv8M',
        durationSeconds: 18000, // ~5h 00m (syncs exact length on player ready)
        needsExactDurationSync: true,
      },
    ],
  },
  {
    dayLabel: 'N26',
    istDateYmd: '2027-01-10',
    slots: [
      {
        slotLabel: 'S1',
        title: 'N26 · S1: Chemical Equilibrium',
        subject: 'Chemistry',
        instructor: 'ChemShiksha',
        chapter: 'Chemical Equilibrium (CHEM - P2)',
        youtubeId: 'Ga_qMs4d6TM',
        durationSeconds: 19947, // 5h 32m 27s
      },
      {
        slotLabel: 'S2',
        title: 'N26 · S2: Ionic Equilibrium',
        subject: 'Chemistry',
        instructor: 'ChemShiksha',
        chapter: 'Ionic Equilibrium (CHEM - P2)',
        youtubeId: 'Wk2u5aGs2jY',
        durationSeconds: 29785, // 8h 16m 25s
      },
    ],
  },
  {
    dayLabel: 'N27',
    istDateYmd: '2027-01-11',
    slots: [
      {
        slotLabel: 'S1',
        title: 'N27 · S1: Coordination Compounds',
        subject: 'Chemistry',
        instructor: 'ChemShiksha',
        chapter: 'Coordination Compounds (CHEM - P3)',
        youtubeId: 'ob01KusSsVE',
        durationSeconds: 32646, // 9h 04m 06s
      },
    ],
  },
];

export function buildMaraLockedClasses(): SeededClassRecord[] {
  const createdAt = Date.now();
  const classes: SeededClassRecord[] = [];

  for (const day of MARA_PLAN) {
    const baseStartUtcMs = day.startIstHms
      ? istTimeUtcMs(day.istDateYmd, ...day.startIstHms)
      : ist10AmUtcMs(day.istDateYmd);
    let cursorUtcMs = advanceOutOfDailyBreak(baseStartUtcMs);

    for (let i = 0; i < day.slots.length; i++) {
      const slot = day.slots[i];
      if (slot.startIstHms) {
        cursorUtcMs = advanceOutOfDailyBreak(istTimeUtcMs(day.istDateYmd, ...slot.startIstHms));
      } else {
        cursorUtcMs = advanceOutOfDailyBreak(cursorUtcMs);
      }
      let joinedParts: JoinedStreamPart[] | undefined;
      let effectiveSeconds = slot.durationSeconds;
      if (slot.parts && slot.parts.length > 0) {
        let offsetCursor = 0;
        joinedParts = slot.parts.map((part) => {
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
        effectiveSeconds = offsetCursor;
      }

      const clampedSeconds = Math.min(43200, Math.max(60, effectiveSeconds));
      const endUtcMs = computeEndUtcAcrossDailyBreaks(cursorUtcMs, clampedSeconds);
      const leadYoutubeId = joinedParts?.[0]?.youtubeId ?? slot.youtubeId;

      classes.push({
        id: `mara-${day.dayLabel.toLowerCase()}-${slot.slotLabel.toLowerCase()}-${leadYoutubeId}`,
        title: slot.title,
        subject: slot.subject,
        instructor: slot.instructor,
        chapter: slot.chapter,
        dayLabel: day.dayLabel,
        slotLabel: slot.slotLabel,
        category: 'MARATHON',
        seriesName: '42-Day Mara Plan',
        youtubeId: leadYoutubeId,
        youtubeUrl: `https://www.youtube.com/watch?v=${leadYoutubeId}`,
        ...(joinedParts ? { parts: joinedParts } : {}),
        startUtcMs: cursorUtcMs,
        durationMinutes: Math.max(1, Math.round(clampedSeconds / 60)),
        durationSeconds: clampedSeconds,
        endUtcMs,
        createdAtUtcMs: createdAt,
        locked: true,
        immutable: true,
        needsExactDurationSync: joinedParts ? false : Boolean(slot.needsExactDurationSync),
      });

      cursorUtcMs = advanceOutOfDailyBreak(endUtcMs + BREAK_SECONDS * 1000);
    }
  }

  return classes;
}

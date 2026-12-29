import type { ScheduleProgram } from './types';

export const SCHEDULE_PROGRAMS: Array<{ id: ScheduleProgram; label: string }> = [
  { id: 'junior', label: 'Младшие классы' },
  { id: 'senior', label: 'Старшие классы' },
];

export const DEFAULT_PROGRAM: ScheduleProgram = 'senior';

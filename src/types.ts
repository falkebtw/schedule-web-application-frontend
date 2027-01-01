export interface DayEntry {
  day: string;
  subject: string;
  room: string;
}

export type ScheduleProgram = 'junior' | 'senior';

export interface AuthSession {
  sessionToken: string;
  username: string;
  program: ScheduleProgram;
  expiresAt: string;
}

export interface Lesson {
  number: string;
  days: DayEntry[];
}

export interface SchoolClass {
  name: string;
  lessons: Lesson[];
}

export interface Sheet {
  id: string;
  label: string;
  days: string[];
  classes: SchoolClass[];
}

export interface Schedule {
  sheets: Sheet[];
}

export interface CellUpdatePayload {
  lockToken: string;
  program: ScheduleProgram;
  sheetId: string;
  className: string;
  lessonNumber: string;
  day: string;
  subject?: string;
  room?: string;
}

export interface LessonAddPayload {
  program: ScheduleProgram;
  sheetId: string;
  className: string;
  /** День, в который сразу проставляются предмет и кабинет (остальные дни пустые). */
  day?: string;
  subject?: string;
  room?: string;
}

export interface LessonDeletePayload {
  program: ScheduleProgram;
  sheetId: string;
  className: string;
  lessonNumber: string;
}

export interface ClassAddPayload {
  program: ScheduleProgram;
  sheetId: string;
  className: string;
}

export interface ClassDeletePayload {
  program: ScheduleProgram;
  sheetId: string;
  className: string;
}

/** Ответ GET /api/schedule. */
export interface ScheduleSnapshot {
  program: ScheduleProgram;
  schedule: Schedule;
  revision: string;
}

/** Ответ успешного изменения расписания. */
export interface ScheduleMutationResult extends ScheduleSnapshot {
  ok: true;
  operationId: string | null;
  replayed?: boolean;
}

export interface TeacherDay {
  name: string;
  lessonCount: number;
}

export interface TeacherCell {
  dayIndex: number;
  lessonNumber: number;
  className: string;
}

export interface Teacher {
  id: number;
  name: string;
  cells: TeacherCell[];
}

export interface TeacherScheduleSnapshot {
  days: TeacherDay[];
  teachers: Teacher[];
  revision: string;
}

export interface TeacherMutationResult extends TeacherScheduleSnapshot {
  ok: true;
  operationId?: string | null;
  replayed?: boolean;
  teacherId?: number;
  teacherName?: string;
}

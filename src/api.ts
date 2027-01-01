import type {
  AuthSession,
  ScheduleSnapshot,
  ScheduleMutationResult,
  CellUpdatePayload,
  LessonAddPayload,
  LessonDeletePayload,
  ScheduleProgram,
  ClassAddPayload,
  ClassDeletePayload,
  TeacherMutationResult,
  TeacherScheduleSnapshot,
} from './types';

// Vite подставляет значение из .env на этапе сборки. Это общий ключ доступа
// к API, а не логин пользователя: он автоматически уходит в X-API-Key.
const API_KEY = (import.meta.env.VITE_API_KEY || '').trim();

const API_PORT = import.meta.env.VITE_API_PORT || '4000';
const API_BASE =
  import.meta.env.VITE_API_BASE ||
  (import.meta.env.DEV
    ? `${window.location.protocol}//${window.location.hostname}:${API_PORT}`
    : '');

const SESSION_KEY = 'schedule.session';
const REQUEST_TIMEOUT_MS = 15000;
const MUTATION_ATTEMPTS = 2;

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

function isProgram(value: unknown): value is ScheduleProgram {
  return value === 'junior' || value === 'senior';
}

export function getStoredSession(): AuthSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<AuthSession>;
    if (
      typeof value.sessionToken !== 'string' ||
      typeof value.username !== 'string' ||
      !isProgram(value.program) ||
      typeof value.expiresAt !== 'string'
    ) {
      return null;
    }
    return value as AuthSession;
  } catch {
    return null;
  }
}

function storeSession(session: AuthSession) {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearStoredSession() {
  sessionStorage.removeItem(SESSION_KEY);
}

function buildHeaders(extra?: HeadersInit, withSession = true): Headers {
  const headers = new Headers(extra);
  if (API_KEY) headers.set('X-API-Key', API_KEY);
  if (withSession) {
    const session = getStoredSession();
    if (session) headers.set('X-Session-Token', session.sessionToken);
  }
  return headers;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function createOperationId(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

// Повторяем только при сетевой ошибке или 5xx и только с тем же operationId.
// Сервер узнает повтор и не применит изменение второй раз.
async function fetchWithRetry(input: string, init: RequestInit): Promise<Response> {
  let lastError: unknown = null;

  for (let attempt = 0; attempt < MUTATION_ATTEMPTS; attempt += 1) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const res = await fetch(input, { ...init, signal: controller.signal });
      if (res.status >= 500 && attempt < MUTATION_ATTEMPTS - 1) {
        if (res.body) {
          try {
            await res.body.cancel();
          } catch {
            // Тело ответа уже закрыто — это не мешает повторить запрос.
          }
        }
        await sleep(250);
        continue;
      }
      return res;
    } catch (err) {
      lastError = err;
      if (attempt < MUTATION_ATTEMPTS - 1) await sleep(250);
    } finally {
      window.clearTimeout(timer);
    }
  }

  throw new Error(
    'Не удалось связаться с сервером. Проверьте соединение и повторите попытку. ' +
      (lastError instanceof Error ? lastError.message : '')
  );
}

async function handleResponse<T>(
  res: Response,
  { notifyUnauthorized = true }: { notifyUnauthorized?: boolean } = {}
): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    if (res.status === 401 && notifyUnauthorized) {
      window.dispatchEvent(new Event('schedule:unauthorized'));
    }
    throw new ApiError(body.error || `Ошибка запроса: ${res.status}`, res.status);
  }
  return res.json() as Promise<T>;
}

// ---------------------------------------------------------------------------
// Вход и сессия
// ---------------------------------------------------------------------------

export async function login(username: string, password: string): Promise<AuthSession> {
  const res = await fetchWithRetry(`${API_BASE}/api/login`, {
    method: 'POST',
    headers: buildHeaders({ 'Content-Type': 'application/json' }, false),
    body: JSON.stringify({ username, password }),
  });
  const body = await handleResponse<AuthSession & { ok: true }>(res, {
    notifyUnauthorized: false,
  });
  const session: AuthSession = {
    sessionToken: body.sessionToken,
    username: body.username,
    program: body.program,
    expiresAt: body.expiresAt,
  };
  storeSession(session);
  return session;
}

export async function logout(): Promise<void> {
  try {
    if (getStoredSession()) {
      await fetchWithRetry(`${API_BASE}/api/logout`, {
        method: 'POST',
        headers: buildHeaders({ 'Content-Type': 'application/json' }),
        body: '{}',
      });
    }
  } catch {
    // Локальную сессию всё равно очищаем.
  } finally {
    clearStoredSession();
  }
}

// ---------------------------------------------------------------------------
// Расписание классов
// ---------------------------------------------------------------------------

export async function fetchSchedule(program: ScheduleProgram): Promise<ScheduleSnapshot> {
  const res = await fetchWithRetry(
    `${API_BASE}/api/schedule?program=${encodeURIComponent(program)}`,
    { headers: buildHeaders() }
  );
  return handleResponse<ScheduleSnapshot>(res);
}

export async function updateCell(
  payload: CellUpdatePayload
): Promise<ScheduleMutationResult> {
  const operationId = createOperationId();
  const res = await fetchWithRetry(`${API_BASE}/api/schedule/cell`, {
    method: 'PATCH',
    headers: buildHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ ...payload, operationId }),
  });
  return handleResponse<ScheduleMutationResult>(res);
}

export async function addLesson(
  payload: LessonAddPayload
): Promise<ScheduleMutationResult> {
  const operationId = createOperationId();
  const res = await fetchWithRetry(`${API_BASE}/api/schedule/lesson`, {
    method: 'POST',
    headers: buildHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ ...payload, operationId }),
  });
  return handleResponse<ScheduleMutationResult>(res);
}

export async function deleteLesson(
  payload: LessonDeletePayload
): Promise<ScheduleMutationResult> {
  const operationId = createOperationId();
  const res = await fetchWithRetry(`${API_BASE}/api/schedule/lesson`, {
    method: 'DELETE',
    headers: buildHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ ...payload, operationId }),
  });
  return handleResponse<ScheduleMutationResult>(res);
}

export async function addClass(
  payload: ClassAddPayload
): Promise<ScheduleMutationResult> {
  const operationId = createOperationId();
  const res = await fetchWithRetry(`${API_BASE}/api/schedule/class`, {
    method: 'POST',
    headers: buildHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ ...payload, operationId }),
  });
  return handleResponse<ScheduleMutationResult>(res);
}

export async function deleteClass(
  payload: ClassDeletePayload
): Promise<ScheduleMutationResult> {
  const operationId = createOperationId();
  const res = await fetchWithRetry(`${API_BASE}/api/schedule/class`, {
    method: 'DELETE',
    headers: buildHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ ...payload, operationId }),
  });
  return handleResponse<ScheduleMutationResult>(res);
}

export interface HistoryEntry {
  id: string;
  timestamp: string;
  reason: string;
}

export async function importScheduleFile(
  file: File
): Promise<ScheduleMutationResult> {
  const operationId = createOperationId();
  const formData = new FormData();
  formData.append('file', file);
  formData.append('operationId', operationId);
  const res = await fetchWithRetry(`${API_BASE}/api/schedule/import`, {
    method: 'POST',
    headers: buildHeaders(),
    body: formData,
  });
  return handleResponse<ScheduleMutationResult>(res);
}

export async function fetchHistory(program: ScheduleProgram): Promise<HistoryEntry[]> {
  const res = await fetchWithRetry(
    `${API_BASE}/api/schedule/history?program=${encodeURIComponent(program)}`,
    { headers: buildHeaders() }
  );
  return handleResponse<HistoryEntry[]>(res);
}

export async function rollbackToVersion(
  program: ScheduleProgram,
  id: string
): Promise<ScheduleMutationResult> {
  const operationId = createOperationId();
  const res = await fetchWithRetry(`${API_BASE}/api/schedule/rollback`, {
    method: 'POST',
    headers: buildHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ program, id, operationId }),
  });
  return handleResponse<ScheduleMutationResult>(res);
}

export async function deleteHistoryEntry(
  program: ScheduleProgram,
  id: string
): Promise<{ ok: true; program: ScheduleProgram; id: string; replayed?: boolean }> {
  const operationId = createOperationId();
  const res = await fetchWithRetry(`${API_BASE}/api/schedule/history`, {
    method: 'DELETE',
    headers: buildHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ program, id, operationId }),
  });
  return handleResponse<{
    ok: true;
    program: ScheduleProgram;
    id: string;
    replayed?: boolean;
  }>(res);
}

// ---------------------------------------------------------------------------
// Расписание учителей
// ---------------------------------------------------------------------------

export async function fetchTeachers(): Promise<TeacherScheduleSnapshot> {
  const res = await fetchWithRetry(`${API_BASE}/api/teachers`, {
    headers: buildHeaders(),
  });
  return handleResponse<TeacherScheduleSnapshot>(res);
}

export async function addTeacher(name: string): Promise<TeacherMutationResult> {
  const operationId = createOperationId();
  const res = await fetchWithRetry(`${API_BASE}/api/teachers`, {
    method: 'POST',
    headers: buildHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ name, operationId }),
  });
  return handleResponse<TeacherMutationResult>(res);
}

export async function deleteTeacher(teacherId: number): Promise<TeacherMutationResult> {
  const operationId = createOperationId();
  const res = await fetchWithRetry(`${API_BASE}/api/teachers`, {
    method: 'DELETE',
    headers: buildHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ teacherId, operationId }),
  });
  return handleResponse<TeacherMutationResult>(res);
}

export async function updateTeacherCell(payload: {
  lockToken: string;
  teacherId: number;
  dayIndex: number;
  lessonNumber: number;
  className: string;
}): Promise<TeacherMutationResult> {
  const operationId = createOperationId();
  const res = await fetchWithRetry(`${API_BASE}/api/teachers/cell`, {
    method: 'PATCH',
    headers: buildHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ ...payload, operationId }),
  });
  return handleResponse<TeacherMutationResult>(res);
}

export type CellTarget =
  | { field: 'teacher'; teacherId: number; dayIndex: number; lessonNumber: number }
  | { field: 'subject' | 'room'; program: ScheduleProgram; sheetId: string;
      className: string; lessonNumber: string; day: string };

export interface Lease { token: string; value: string }

export async function listLocks() {
  const response = await fetch(`${API_BASE}/api/cell-locks`, {
    headers: buildHeaders(), signal: AbortSignal.timeout(5000),
  });
  return handleResponse<(string | number)[][]>(response);
}

async function lockRequest<T>(body: object, keepalive = false) {
  const response = await fetch(`${API_BASE}/api/cell-locks`, {
    method: 'POST',
    headers: buildHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(body),
    keepalive,
    signal: AbortSignal.timeout(8000),
  });
  return handleResponse<T>(response, { notifyUnauthorized: false });
}

export const acquireLock = (cell: CellTarget) => lockRequest<Lease>({ action: 'acquire', cell });
export const renewLock = (token: string) => lockRequest<void>({ action: 'renew', token });
export const releaseLock = (token: string) =>
  lockRequest<void>({ action: 'release', token }, true).catch(() => {
    // The server expires abandoned locks even if the tab is already offline.
  });

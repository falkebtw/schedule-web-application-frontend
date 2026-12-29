import { useEffect, useState, type FormEvent } from 'react';
import type { AuthSession, Schedule, ScheduleMutationResult } from './types';
import {
  ApiError,
  clearStoredSession,
  fetchSchedule,
  getStoredSession,
  login,
  logout,
  updateCell,
  addLesson,
  deleteLesson,
  addClass,
  deleteClass,
} from './api';
import { SCHEDULE_PROGRAMS } from './programs';
import { Tabs } from './components/Tabs';
import { ScheduleTable } from './components/ScheduleTable';
import { ImportButton } from './components/ImportButton';
import { HistoryPanel } from './components/HistoryPanel';
import { TeacherScheduleEditor } from './components/TeacherScheduleEditor';

type EditorView = 'classes' | 'teachers';

interface LoadError {
  message: string;
  status?: number;
}

export default function App() {
  const [session, setSession] = useState<AuthSession | null>(() => getStoredSession());
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [view, setView] = useState<EditorView>('classes');

  const [schedule, setSchedule] = useState<Schedule | null>(null);
  const [activeSheetId, setActiveSheetId] = useState<string | null>(null);
  const [error, setError] = useState<LoadError | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!session) {
      setSchedule(null);
      setActiveSheetId(null);
      return;
    }

    let cancelled = false;
    setError(null);
    setSchedule(null);
    setActiveSheetId(null);

    fetchSchedule(session.program)
      .then((data) => {
        if (cancelled) return;
        setSchedule(data.schedule);
        setActiveSheetId(data.schedule.sheets[0]?.id ?? null);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) return;
        setError({
          message: err instanceof Error ? err.message : 'Ошибка загрузки',
          status: err instanceof ApiError ? err.status : undefined,
        });
      });

    return () => {
      cancelled = true;
    };
  }, [session?.sessionToken, session?.program, reloadKey]);

  // Если сервер вернул 401 (сессия истекла после перезапуска или токен
  // неверный), возвращаем пользователя на экран входа.
  useEffect(() => {
    function handleUnauthorized() {
      clearStoredSession();
      setSession(null);
      setSchedule(null);
      setError(null);
      setAuthError('Сессия закончилась. Войдите снова.');
      setView('classes');
    }
    window.addEventListener('schedule:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('schedule:unauthorized', handleUnauthorized);
  }, []);

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    if (!loginUsername.trim() || !loginPassword || authBusy) return;

    setAuthBusy(true);
    setAuthError(null);
    try {
      const nextSession = await login(loginUsername, loginPassword);
      setLoginPassword('');
      setSession(nextSession);
      setView('classes');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Не удалось войти');
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleLogout() {
    await logout();
    setSession(null);
    setSchedule(null);
    setError(null);
    setAuthError(null);
    setView('classes');
  }

  if (!session) {
    return (
      <div style={{ padding: 24, maxWidth: 420, margin: '40px auto' }}>
        <h1
          style={{
            textAlign: 'center',
            fontWeight: 600,
            fontSize: 'clamp(18px, 3vw, 26px)',
            marginBottom: 18,
          }}
        >
          Расклад заняткаў — уваход
        </h1>
        <form onSubmit={handleLogin} style={{ display: 'grid', gap: 12 }}>
          <label style={{ display: 'grid', gap: 5, fontWeight: 'bold', fontSize: 14 }}>
            Логин
            <input
              autoFocus
              autoComplete="username"
              value={loginUsername}
              onChange={(e) => setLoginUsername(e.target.value)}
              disabled={authBusy}
              style={{ padding: '8px 10px', border: '1px solid #7fa0c4', borderRadius: 6, font: 'inherit' }}
            />
          </label>
          <label style={{ display: 'grid', gap: 5, fontWeight: 'bold', fontSize: 14 }}>
            Пароль
            <input
              type="password"
              autoComplete="current-password"
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              disabled={authBusy}
              style={{ padding: '8px 10px', border: '1px solid #7fa0c4', borderRadius: 6, font: 'inherit' }}
            />
          </label>
          {authError && <div style={{ color: '#a33', fontSize: 14 }}>{authError}</div>}
          <button
            type="submit"
            disabled={authBusy || !loginUsername.trim() || !loginPassword}
            style={{ marginTop: 4, padding: '9px 16px', cursor: 'pointer', font: 'inherit' }}
          >
            {authBusy ? 'Вход...' : 'Войти'}
          </button>
        </form>
      </div>
    );
  }

  const programLabel = SCHEDULE_PROGRAMS.find((item) => item.id === session.program)?.label ?? '';

  const header = (
    <>
      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          alignItems: 'center',
          gap: 10,
          fontSize: 13,
          color: '#4a5f78',
        }}
      >
        <span>
          {session.username} · {programLabel}
        </span>
        <button
          type="button"
          onClick={handleLogout}
          style={{ padding: '4px 10px', cursor: 'pointer' }}
        >
          Выйти
        </button>
      </div>
      <h1
        style={{
          textAlign: 'center',
          fontWeight: 600,
          fontSize: 'clamp(16px, 3vw, 26px)',
          margin: '8px 0 12px',
        }}
      >
        Расклад заняткаў — рэдагаванне
      </h1>
      <div className="program-switch" role="tablist" aria-label="Раздел редактора">
        <button
          type="button"
          className={`program-btn${view === 'classes' ? ' active' : ''}`}
          onClick={() => setView('classes')}
        >
          Расписание классов
        </button>
        <button
          type="button"
          className={`program-btn${view === 'teachers' ? ' active' : ''}`}
          onClick={() => setView('teachers')}
        >
          Расписание учителей
        </button>
      </div>
    </>
  );

  if (view === 'teachers') {
    return (
      <div style={{ padding: 16 }}>
        {header}
        <TeacherScheduleEditor />
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ padding: 16 }}>
        {header}
        <div style={{ padding: '24px 8px', maxWidth: 560 }}>
          <div style={{ color: '#a33' }}>
            Не удалось загрузить расписание: {error.message}
            <br />
            Проверьте, что backend запущен и доступен.
          </div>
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            style={{ marginTop: 12, padding: '8px 16px', cursor: 'pointer' }}
          >
            Повторить
          </button>
        </div>
      </div>
    );
  }

  if (!schedule) {
    return (
      <div style={{ padding: 16 }}>
        {header}
        <div style={{ padding: 24 }}>Загрузка...</div>
      </div>
    );
  }

  const activeSheet =
    schedule.sheets.find((s) => s.id === activeSheetId) ?? schedule.sheets[0] ?? null;
  const activeProgram = session.program;

  function applyMutationResult(result: ScheduleMutationResult) {
    setSchedule(result.schedule);
  }

  // После импорта/отката набор вкладок мог измениться — если текущая
  // активная вкладка пропала, переключаемся на первую доступную.
  function handleScheduleReplaced(result: ScheduleMutationResult) {
    applyMutationResult(result);
    if (!result.schedule.sheets.some((s) => s.id === activeSheetId)) {
      setActiveSheetId(result.schedule.sheets[0]?.id ?? null);
    }
  }

  async function handleCellSave(params: {
    className: string;
    lessonNumber: string;
    day: string;
    subject?: string;
    room?: string;
  }) {
    if (!activeSheet) return;
    const result = await updateCell({ program: activeProgram, sheetId: activeSheet.id, ...params });
    applyMutationResult(result);
  }

  async function handleAddLesson(params: {
    className: string;
    day?: string;
    subject?: string;
    room?: string;
  }) {
    if (!activeSheet) return;
    const result = await addLesson({ program: activeProgram, sheetId: activeSheet.id, ...params });
    applyMutationResult(result);
  }

  async function handleDeleteLesson(params: {
    className: string;
    lessonNumber: string;
  }) {
    if (!activeSheet) return;
    const result = await deleteLesson({ program: activeProgram, sheetId: activeSheet.id, ...params });
    applyMutationResult(result);
  }

  async function handleAddClass(params: { className: string }) {
    if (!activeSheet) return;
    const result = await addClass({ program: activeProgram, sheetId: activeSheet.id, ...params });
    applyMutationResult(result);
  }

  async function handleDeleteClass(params: { className: string }) {
    if (!activeSheet) return;
    const result = await deleteClass({ program: activeProgram, sheetId: activeSheet.id, ...params });
    applyMutationResult(result);
  }

  return (
    <div style={{ padding: 16 }}>
      {header}
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          gap: 8,
          marginBottom: 14,
        }}
      >
        <ImportButton onImported={handleScheduleReplaced} />
        <HistoryPanel
          key={activeProgram}
          program={activeProgram}
          onRolledBack={handleScheduleReplaced}
        />
      </div>
      {activeSheet ? (
        <>
          <Tabs
            tabs={schedule.sheets.map((s) => ({ id: s.id, label: s.label }))}
            activeId={activeSheet.id}
            onSelect={setActiveSheetId}
          />
          <ScheduleTable
            key={activeSheet.id}
            sheet={activeSheet}
            program={activeProgram}
            onCellSave={handleCellSave}
            onAddLesson={handleAddLesson}
            onDeleteLesson={handleDeleteLesson}
            onAddClass={handleAddClass}
            onDeleteClass={handleDeleteClass}
          />
        </>
      ) : (
        <div style={{ maxWidth: 900, margin: '24px auto', color: '#555' }}>
          Расписание для раздела «{programLabel}» пусто — импортируйте Excel-файл.
        </div>
      )}
    </div>
  );
}

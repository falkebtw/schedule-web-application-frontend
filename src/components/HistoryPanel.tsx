import { useEffect, useRef, useState } from 'react';
import {
  deleteHistoryEntry,
  fetchHistory,
  rollbackToVersion,
  type HistoryEntry,
} from '../api';
import type { ScheduleMutationResult, ScheduleProgram } from '../types';

interface HistoryPanelProps {
  program: ScheduleProgram;
  onRolledBack: (result: ScheduleMutationResult) => void;
}

export function HistoryPanel({ program, onRolledBack }: HistoryPanelProps) {
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  async function load() {
    setLoading(true);
    try {
      setEntries(await fetchHistory(program));
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Не удалось загрузить историю');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (open) load();
  }, [open, program]);

  // Клик вне панели и Escape закрывают историю.
  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const actionBusy = busyId !== null || deletingId !== null;

  async function handleRollback(entry: HistoryEntry) {
    const confirmed = window.confirm(
      `Восстановить расписание к версии от ${new Date(entry.timestamp).toLocaleString('ru-RU')} ` +
        `(снимок сделан перед: "${entry.reason}")? Текущее состояние тоже сохранится в историю.`
    );
    if (!confirmed) return;

    setBusyId(entry.id);
    try {
      const result = await rollbackToVersion(program, entry.id);
      onRolledBack(result);
      await load();
      alert('Расписание восстановлено.');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Не удалось откатить расписание');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(entry: HistoryEntry) {
    const confirmed = window.confirm(
      `Удалить снимок от ${new Date(entry.timestamp).toLocaleString('ru-RU')} ` +
        `(снимок перед: "${entry.reason}")? Текущее расписание не изменится, ` +
        'но вернуться к этому снимку будет уже нельзя.'
    );
    if (!confirmed) return;

    setDeletingId(entry.id);
    try {
      await deleteHistoryEntry(program, entry.id);
      await load();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Не удалось удалить снимок истории');
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div
      ref={rootRef}
      style={{ display: 'inline-block', position: 'relative' }}
    >
      <button className="tabbtn" style={{ borderRadius: 8 }} onClick={() => setOpen((v) => !v)}>
        История и откат
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="История и откат"
          style={{
            position: 'absolute',
            left: '50%',
            transform: 'translateX(-50%)',
            marginTop: 8,
            background: '#fff',
            border: '1px solid var(--border-color, #7fa0c4)',
            borderRadius: 8,
            padding: 12,
            boxShadow: '0 2px 10px rgba(44, 82, 130, 0.25)',
            zIndex: 10,
            width: 380,
            maxWidth: 'calc(100vw - 32px)',
            maxHeight: 400,
            overflowY: 'auto',
          }}
        >
          {loading && <div>Загрузка...</div>}
          {!loading && entries.length === 0 && (
            <div style={{ color: '#666' }}>История пуста — изменений ещё не было.</div>
          )}
          {!loading &&
            entries.map((entry) => (
              <div
                key={entry.id}
                style={{
                  padding: '8px 4px',
                  borderBottom: '1px solid #eee',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <div>
                  <div style={{ fontWeight: 'bold' }}>{new Date(entry.timestamp).toLocaleString('ru-RU')}</div>
                  <div style={{ fontSize: 12, color: '#666' }}>снимок перед: {entry.reason}</div>
                </div>
                <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                  <button
                    className="tabbtn"
                    style={{ borderRadius: 6, fontSize: 12, padding: '4px 10px' }}
                    disabled={actionBusy}
                    onClick={() => handleRollback(entry)}
                  >
                    {busyId === entry.id ? '...' : 'Восстановить'}
                  </button>
                  <button
                    className="history-delete"
                    title="Удалить этот снимок истории"
                    disabled={actionBusy}
                    onClick={() => handleDelete(entry)}
                  >
                    {deletingId === entry.id ? '...' : 'Удалить'}
                  </button>
                </div>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}

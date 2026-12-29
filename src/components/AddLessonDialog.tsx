import { useState, type FormEvent } from 'react';

interface AddLessonDialogProps {
  className: string;
  days: string[];
  onCancel: () => void;
  onSubmit: (data: { day: string; subject: string; room: string }) => Promise<void>;
}

// Небольшое модальное окно: спрашивает предмет, кабинет и день, в который
// нужно сразу проставить новый урок. Остальные дни у класса останутся пустыми.
export function AddLessonDialog({ className, days, onCancel, onSubmit }: AddLessonDialogProps) {
  const [subject, setSubject] = useState('');
  const [room, setRoom] = useState('');
  const [day, setDay] = useState(days[0] ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubmit = subject.trim() !== '' && !saving;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;

    setSaving(true);
    setError(null);
    try {
      await onSubmit({ day, subject: subject.trim(), room: room.trim() });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось добавить урок');
      setSaving(false);
    }
  }

  return (
    <div className="modal-overlay" onMouseDown={onCancel}>
      <form
        className="lesson-modal"
        onSubmit={handleSubmit}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <h2>Новый урок · {className}</h2>

        <label>
          Предмет
          <input
            autoFocus
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Например, Матэматыка"
            disabled={saving}
          />
        </label>

        <label>
          Кабинет
          <input
            value={room}
            onChange={(e) => setRoom(e.target.value)}
            placeholder="Например, 301"
            disabled={saving}
          />
        </label>

        <label>
          День
          <select value={day} onChange={(e) => setDay(e.target.value)} disabled={saving}>
            {days.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </label>

        {error && <div className="modal-error">{error}</div>}

        <div className="modal-actions">
          <button type="button" onClick={onCancel} disabled={saving}>
            Отмена
          </button>
          <button type="submit" className="primary" disabled={!canSubmit}>
            {saving ? 'Добавление...' : 'Добавить'}
          </button>
        </div>
      </form>
    </div>
  );
}

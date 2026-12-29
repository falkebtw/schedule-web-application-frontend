import { useState, type FormEvent } from 'react';

interface AddTeacherDialogProps {
  onCancel: () => void;
  onSubmit: (name: string) => Promise<void>;
}

export function AddTeacherDialog({ onCancel, onSubmit }: AddTeacherDialogProps) {
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canSubmit = name.trim() !== '' && !saving;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;

    setSaving(true);
    setError(null);
    try {
      await onSubmit(name.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось добавить учителя');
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
        <h2>Новый учитель</h2>
        <label>
          ФИО учителя
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Например, Іванова А.А."
            disabled={saving}
          />
        </label>
        <div style={{ color: '#666', fontSize: 12, marginTop: -4, marginBottom: 10 }}>
          Новый учитель появится в таблице без занятий.
        </div>
        {error && <div className="modal-error">{error}</div>}
        <div className="modal-actions">
          <button type="button" onClick={onCancel} disabled={saving}>
            Отмена
          </button>
          <button type="submit" className="primary" disabled={!canSubmit}>
            {saving ? 'Добавление...' : 'Добавить учителя'}
          </button>
        </div>
      </form>
    </div>
  );
}

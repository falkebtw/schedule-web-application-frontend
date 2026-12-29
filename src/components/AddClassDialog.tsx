import { useState, type FormEvent } from 'react';

interface AddClassDialogProps {
  sheetLabel: string;
  suggestedName: string;
  onCancel: () => void;
  onSubmit: (className: string) => Promise<void>;
}

export function AddClassDialog({
  sheetLabel,
  suggestedName,
  onCancel,
  onSubmit,
}: AddClassDialogProps) {
  const [name, setName] = useState(suggestedName);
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
      setError(err instanceof Error ? err.message : 'Не удалось добавить класс');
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
        <h2>Новый класс · {sheetLabel}</h2>

        <label>
          Название класса
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Например, 5Г или 10А"
            disabled={saving}
          />
        </label>

        <div style={{ color: '#666', fontSize: 12, marginTop: -4, marginBottom: 10 }}>
          Класс появится без уроков — затем добавьте нужные уроки кнопкой
          «+ Добавить урок».
        </div>

        {error && <div className="modal-error">{error}</div>}

        <div className="modal-actions">
          <button type="button" onClick={onCancel} disabled={saving}>
            Отмена
          </button>
          <button type="submit" className="primary" disabled={!canSubmit}>
            {saving ? 'Добавление...' : 'Добавить класс'}
          </button>
        </div>
      </form>
    </div>
  );
}

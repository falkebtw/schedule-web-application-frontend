import { useEffect, useRef, useState } from 'react';

interface EditableTeacherCellProps {
  value: string;
  title: string;
  disabled?: boolean;
  onSave: (value: string) => Promise<void>;
}

export function EditableTeacherCell({
  value,
  title,
  disabled = false,
  onSave,
}: EditableTeacherCellProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const committedRef = useRef(false);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editing]);

  function startEditing() {
    if (disabled) return;
    committedRef.current = false;
    setDraft(value);
    setEditing(true);
  }

  async function commit() {
    if (committedRef.current) return;
    committedRef.current = true;
    setEditing(false);

    const nextValue = draft.trim();
    if (nextValue === value) {
      setDraft(value);
      return;
    }

    setSaving(true);
    try {
      await onSave(nextValue);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Не удалось сохранить класс');
      setDraft(value);
    } finally {
      setSaving(false);
    }
  }

  if (editing) {
    return (
      <td className={`teacher-cell${value ? ' has-class' : ''}`}>
        <input
          ref={inputRef}
          className="teacher-cell-input"
          aria-label={title}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              commit();
            }
            if (e.key === 'Escape') {
              committedRef.current = true;
              setDraft(value);
              setEditing(false);
            }
          }}
        />
      </td>
    );
  }

  return (
    <td
      className={`teacher-cell${value ? ' has-class' : ''}`}
      title={`${title}${value ? ': ' + value : ''}. Нажмите, чтобы изменить; пустое значение удаляет класс.`}
      onClick={startEditing}
      style={{ cursor: 'pointer', opacity: saving ? 0.5 : 1 }}
    >
      {value || '\u00A0'}
    </td>
  );
}

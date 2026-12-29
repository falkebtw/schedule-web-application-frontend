import { Fragment, useState, useRef, useEffect } from 'react';

interface EditableCellProps {
  value: string;
  className: string;
  breakBeforeParenthesis?: boolean;
  onSave: (newValue: string) => Promise<void>;
}

function renderValue(value: string, breakBeforeParenthesis: boolean) {
  if (!value) return '\u00A0';
  if (!breakBeforeParenthesis) return value;

  const parts = value.split(/\s+(?=\()/);
  if (parts.length === 1) return value;
  return parts.map((part, index) => (
    <Fragment key={index}>
      {index > 0 && <br />}
      {part}
    </Fragment>
  ));
}

export function EditableCell({
  value,
  className,
  breakBeforeParenthesis = false,
  onSave,
}: EditableCellProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editing]);

  async function commit() {
    setEditing(false);
    if (draft === value) return; // ничего не изменилось — не дёргаем API
    setSaving(true);
    try {
      await onSave(draft);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Не удалось сохранить');
      setDraft(value); // откатываем на старое значение при ошибке
    } finally {
      setSaving(false);
    }
  }

  if (editing) {
    return (
      <td className={className}>
        <input
          ref={inputRef}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit();
            if (e.key === 'Escape') {
              setDraft(value);
              setEditing(false);
            }
          }}
          style={{
            width: '100%',
            border: 'none',
            outline: '2px solid var(--accent, #2c5282)',
            font: 'inherit',
            textAlign: 'center',
            background: '#fff',
          }}
        />
      </td>
    );
  }

  return (
    <td
      className={className}
      title={value}
      onClick={() => setEditing(true)}
      style={{ cursor: 'pointer', opacity: saving ? 0.5 : 1 }}
    >
      {renderValue(value, breakBeforeParenthesis)}
    </td>
  );
}

import { Fragment, useState, useRef, useEffect } from 'react';
import { acquireLock, releaseLock, renewLock, type CellTarget, type Lease } from '../api';
import { useCellLocked } from './CellLocks';

interface EditableCellProps {
  target: CellTarget;
  disabled?: boolean;
  title?: string;
  value: string;
  className: string;
  breakBeforeParenthesis?: boolean;
  onSave: (newValue: string, lockToken: string) => Promise<void>;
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
  value, className, target, disabled, title, breakBeforeParenthesis = false, onSave,
}: EditableCellProps) {
  const locked = useCellLocked(target);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState('');
  const inputCell = useRef<HTMLTableCellElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const lease = useRef<Lease | null>(null);
  const mounted = useRef(false);
  const pending = useRef(false);

  function release() {
    const current = lease.current;
    lease.current = null;
    if (current) void releaseLock(current.token);
  }

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      release();
    };
  }, []);

  useEffect(() => {
    if (!editing) return;
    input.current?.focus();
    input.current?.select();
    const timer = window.setInterval(async () => {
      const current = lease.current;
      if (!current) return;
      try {
        await renewLock(current.token);
      } catch {
        if (lease.current !== current) return;
        const text = input.current?.value ?? '';
        release();
        setEditing(false);
        window.prompt('Связь с сервером потеряна или блокировка истекла. Скопируйте черновик:', text);
      }
    }, 10000);
    function leavePage() {
      release();
      setEditing(false);
    }
    window.addEventListener('pagehide', leavePage);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('pagehide', leavePage);
    };
  }, [editing]);

  async function start() {
    if (disabled || pending.current || lease.current) return;
    pending.current = true;
    setBusy(true);
    try {
      const current = await acquireLock(target);
      if (!mounted.current || !inputCell.current?.getClientRects().length) {
        void releaseLock(current.token);
        return;
      }
      lease.current = current;
      setDraft(current.value);
      setEditing(true);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Не удалось начать редактирование');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  async function finish(cancel = false) {
    const current = lease.current;
    if (!current) return;
    lease.current = null;
    setEditing(false);
    const next = target.field === 'teacher' ? draft.trim() : draft;
    if (cancel || next === current.value) {
      void releaseLock(current.token);
      return;
    }
    pending.current = true;
    setBusy(true);
    try {
      await onSave(next, current.token);
    } catch (err) {
      void releaseLock(current.token);
      const reason = err instanceof Error ? err.message : 'Не удалось сохранить';
      window.prompt(reason + '. Скопируйте черновик перед повторной попыткой:', draft);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  const occupied = locked && !editing && !busy;
  return (
    <td ref={inputCell} className={className}
      title={occupied ? 'Ячейка занята другим редактором' : title || value}
      data-locked={occupied || undefined}
      onClick={editing ? undefined : start}
      style={{ cursor: busy ? 'wait' : occupied ? 'not-allowed' : 'pointer', opacity: busy ? 0.5 : 1 }}>
      {editing ? (
        <input ref={input} className={target.field === 'teacher' ? 'teacher-cell-input' : 'schedule-input'}
          aria-label={title || target.field} value={draft}
          onChange={event => setDraft(event.target.value)}
          onBlur={() => finish()}
          onKeyDown={event => {
            if (event.key === 'Enter' || event.key === 'Escape') {
              event.preventDefault();
              void finish(event.key === 'Escape');
            }
          }}
        />
      ) : renderValue(value, breakBeforeParenthesis)}
    </td>
  );
}

import { useRef, useState } from 'react';
import { importScheduleFile } from '../api';
import type { ScheduleMutationResult } from '../types';
import { SCHEDULE_PROGRAMS } from '../programs';

interface ImportButtonProps {
  onImported: (result: ScheduleMutationResult) => void;
}

export function ImportButton({ onImported }: ImportButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ''; // чтобы можно было выбрать тот же файл повторно
    if (!file) return;

    const confirmed = window.confirm(
      `Загрузить "${file.name}"? Тип расписания определится по шаблону: ` +
        'таблица старших или младших классов. Расписание этого раздела будет заменено, ' +
        'предыдущую версию можно вернуть через историю.'
    );
    if (!confirmed) return;

    setBusy(true);
    try {
      const result = await importScheduleFile(file);
      onImported(result);
      const label = SCHEDULE_PROGRAMS.find((item) => item.id === result.program)?.label;
      alert(`Расписание раздела «${label || result.program}» успешно обновлено из файла.`);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Не удалось загрузить файл');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx"
        style={{ display: 'none' }}
        onChange={handleFileChange}
      />
      <button
        className="tabbtn"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        style={{ borderRadius: 8 }}
      >
        {busy ? 'Загрузка...' : 'Импорт из Excel'}
      </button>
    </div>
  );
}

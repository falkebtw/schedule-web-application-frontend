import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { listLocks, type CellTarget } from '../api';

const Locked = createContext(new Set<string>());

export function CellLocks({ children }: { children: ReactNode }) {
  const [keys, setKeys] = useState(new Set<string>());
  useEffect(() => {
    let stopped = false;
    let timer: number;
    async function poll() {
      const cells = await listLocks().catch(() => []);
      if (stopped) return;
      const next = new Set(cells.map(key => JSON.stringify(key)));
      setKeys(old => old.size === next.size && [...next].every(k => old.has(k)) ? old : next);
      timer = window.setTimeout(poll, 2000);
    }
    void poll();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, []);
  return <Locked.Provider value={keys}>{children}</Locked.Provider>;
}

export function useCellLocked(cell: CellTarget) {
  const key = cell.field === 'teacher'
    ? ['teachers', cell.teacherId, cell.dayIndex, cell.lessonNumber]
    : [cell.program, cell.sheetId, cell.className, String(cell.lessonNumber), cell.day, cell.field];
  return useContext(Locked).has(JSON.stringify(key));
}

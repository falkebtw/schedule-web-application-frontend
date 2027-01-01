import { useEffect, useState } from 'react';
import type {
  Teacher,
  TeacherMutationResult,
  TeacherScheduleSnapshot,
} from '../types';
import {
  addTeacher,
  deleteTeacher,
  fetchTeachers,
  updateTeacherCell,
} from '../api';
import { EditableCell } from './EditableCell';
import { AddTeacherDialog } from './AddTeacherDialog';
import { LoadingState } from './LoadingState';

export function TeacherScheduleEditor() {
  const [snapshot, setSnapshot] = useState<TeacherScheduleSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    setSnapshot(null);
    fetchTeachers()
      .then((data) => {
        if (!cancelled) setSnapshot(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Не удалось загрузить расписание учителей');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  function applyResult(result: TeacherMutationResult) {
    setSnapshot({
      days: result.days,
      teachers: result.teachers,
      revision: result.revision,
    });
  }

  async function handleAddTeacher(name: string) {
    const result = await addTeacher(name);
    applyResult(result);
    setAdding(false);
  }

  async function handleDeleteTeacher(teacher: Teacher) {
    const confirmed = window.confirm(
      `Удалить учителя ${teacher.name} вместе со всеми его занятиями?`
    );
    if (!confirmed) return;

    setBusy(true);
    try {
      const result = await deleteTeacher(teacher.id);
      applyResult(result);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Не удалось удалить учителя');
    } finally {
      setBusy(false);
    }
  }

  async function handleCellSave(
    teacher: Teacher,
    dayIndex: number,
    lessonNumber: number,
    className: string,
    lockToken: string
  ) {
    setBusy(true);
    try {
      const result = await updateTeacherCell({
        lockToken,
        teacherId: teacher.id,
        dayIndex,
        lessonNumber,
        className,
      });
      applyResult(result);
    } finally {
      setBusy(false);
    }
  }

  if (error) {
    return (
      <div style={{ padding: '24px 8px', maxWidth: 560 }}>
        <div style={{ color: '#a33' }}>{error}</div>
        <button
          type="button"
          onClick={() => setReloadKey((key) => key + 1)}
          style={{ marginTop: 12, padding: '8px 16px', cursor: 'pointer' }}
        >
          Повторить
        </button>
      </div>
    );
  }

  if (!snapshot) return <LoadingState label="Загрузка расписания учителей…" />;

  const { days, teachers } = snapshot;
  const totalColumns = 2 + days.reduce((sum, day) => sum + day.lessonCount, 0);

  return (
    <div className="teacher-schedule-content">
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 8 }}>
        <div style={{ color: '#666', fontSize: 13 }}>
          Нажмите на ячейку, чтобы вписать класс. Очистите значение, чтобы удалить класс из ячейки.
        </div>
      </div>
      <div className="teacher-toolbar">
        <button
          type="button"
          className="class-add"
          disabled={busy}
          onClick={() => setAdding(true)}
        >
          + Добавить учителя
        </button>
      </div>
      <div className="table-wrap teachers-wrap">
        <table className="sched teachers">
          <colgroup>
            <col className="t-num" />
            <col className="t-name" />
            {days.flatMap((day, dayIndex) =>
              Array.from({ length: day.lessonCount }, (_, lessonIndex) => (
                <col key={`${dayIndex}-${lessonIndex}`} className="t-cell" />
              ))
            )}
          </colgroup>
          <tbody>
            <tr>
              <th rowSpan={2} className="cell-header teacher-num-head" title="#">
                #
              </th>
              <th rowSpan={2} className="cell-header teacher-name-head" title="Настаўнік">
                Настаўнік
              </th>
              {days.map((day, dayIndex) => (
                <th
                  key={dayIndex}
                  colSpan={day.lessonCount}
                  className="cell-header cell-day teacher-day"
                >
                  {day.name}
                </th>
              ))}
            </tr>
            <tr>
              {days.flatMap((day, dayIndex) =>
                Array.from({ length: day.lessonCount }, (_, lessonIndex) => (
                  <th
                    key={`${dayIndex}-${lessonIndex}`}
                    className="cell-header cell-subhead teacher-lesson-head"
                  >
                    {lessonIndex + 1}
                  </th>
                ))
              )}
            </tr>

            {teachers.map((teacher, teacherIndex) => {
              const cells = new Map(
                teacher.cells.map((cell) => [`${cell.dayIndex}-${cell.lessonNumber}`, cell.className])
              );
              return (
                <tr key={teacher.id}>
                  <td className="teacher-number">{teacherIndex + 1}</td>
                  <td className="teacher-name" title={teacher.name}>
                    <span>{teacher.name}</span>
                    <button
                      type="button"
                      className="teacher-delete"
                      disabled={busy}
                      onClick={() => handleDeleteTeacher(teacher)}
                    >
                      Удалить
                    </button>
                  </td>
                  {days.flatMap((day, dayIndex) =>
                    Array.from({ length: day.lessonCount }, (_, lessonIndex) => {
                      const lessonNumber = lessonIndex + 1;
                      const value = cells.get(`${dayIndex}-${lessonNumber}`) || '';
                      return (
                        <EditableCell
                          key={`${dayIndex}-${lessonNumber}`}
                          className={`teacher-cell${value ? ' has-class' : ''}`}
                          target={{ field: 'teacher', teacherId: teacher.id, dayIndex, lessonNumber }}
                          value={value}
                          title={`${teacher.name}, ${day.name}, урок ${lessonNumber}`}
                          disabled={busy}
                          onSave={(newValue, lockToken) =>
                            handleCellSave(teacher, dayIndex, lessonNumber, newValue, lockToken)
                          }
                        />
                      );
                    })
                  )}
                </tr>
              );
            })}
            {teachers.length === 0 && (
              <tr>
                <td colSpan={totalColumns} className="teacher-empty">
                  Учителей пока нет
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {adding && (
        <AddTeacherDialog
          onCancel={() => setAdding(false)}
          onSubmit={handleAddTeacher}
        />
      )}
    </div>
  );
}

import { Fragment, useState } from 'react';
import type { Lesson, ScheduleProgram, Sheet } from '../types';
import { EditableCell } from './EditableCell';
import { AddLessonDialog } from './AddLessonDialog';
import { AddClassDialog } from './AddClassDialog';

interface ScheduleTableProps {
  sheet: Sheet;
  program: ScheduleProgram;
  onCellSave: (params: {
    lockToken: string;
    className: string;
    lessonNumber: string;
    day: string;
    subject?: string;
    room?: string;
  }) => Promise<void>;
  onAddLesson: (params: {
    className: string;
    day?: string;
    subject?: string;
    room?: string;
  }) => Promise<void>;
  onDeleteLesson: (params: { className: string; lessonNumber: string }) => Promise<void>;
  onAddClass: (params: { className: string }) => Promise<void>;
  onDeleteClass: (params: { className: string }) => Promise<void>;
}

const CLASS_LETTERS = 'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ'.split('');

function suggestClassName(sheet: Sheet): string {
  const lastGrade = sheet.classes[sheet.classes.length - 1]?.name.match(/^\d+/)?.[0];
  const grade = lastGrade || sheet.label.match(/\d+/)?.[0] || '';
  if (!grade) return '';

  const usedLetters = new Set(
    sheet.classes
      .filter((cls) => cls.name.match(/^\d+/)?.[0] === grade)
      .map((cls) => cls.name.slice(grade.length))
  );
  const nextLetter = CLASS_LETTERS.find((letter) => !usedLetters.has(letter));
  return nextLetter ? `${grade}${nextLetter}` : grade;
}

export function ScheduleTable({
  sheet,
  program,
  onCellSave,
  onAddLesson,
  onDeleteLesson,
  onAddClass,
  onDeleteClass,
}: ScheduleTableProps) {
  const isJunior = program === 'junior';
  const [addingFor, setAddingFor] = useState<string | null>(null);
  const [addingClass, setAddingClass] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  async function handleDelete(clsName: string, lesson: Lesson) {
    const hasData = lesson.days.some((d) => d.subject.trim() !== '' || d.room.trim() !== '');
    const question =
      `Удалить урок №${lesson.number} у класса ${clsName}?` +
      (hasData ? ' Данные за все дни этой строки будут удалены.' : '');
    if (hasData && !window.confirm(question)) return;

    setBusyKey(`${clsName}-${lesson.number}`);
    try {
      await onDeleteLesson({ className: clsName, lessonNumber: lesson.number });
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Не удалось удалить урок');
    } finally {
      setBusyKey(null);
    }
  }

  async function handleAdd(data: { day: string; subject: string; room: string }) {
    if (!addingFor) return;
    await onAddLesson({ className: addingFor, ...data });
    setAddingFor(null);
  }

  async function handleAddClass(className: string) {
    await onAddClass({ className });
    setAddingClass(false);
  }

  async function handleDeleteClass(clsName: string) {
    const confirmed = window.confirm(
      `Удалить класс ${clsName} целиком? Все уроки и данные этого класса будут удалены. ` +
        'Текущее состояние расписания сохранится в истории.'
    );
    if (!confirmed) return;

    setBusyKey(`class-${clsName}`);
    try {
      await onDeleteClass({ className: clsName });
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Не удалось удалить класс');
    } finally {
      setBusyKey(null);
    }
  }

  function renderClassCell(clsName: string, rowSpan?: number) {
    return (
      <td rowSpan={rowSpan} className="cell-class" title={clsName}>
        <span className="class-name">{clsName}</span>
        <button
          type="button"
          className="class-del"
          title={`Удалить класс ${clsName} целиком`}
          aria-label={`Удалить класс ${clsName} целиком`}
          disabled={busyKey !== null}
          onClick={() => handleDeleteClass(clsName)}
        >
          Удалить
        </button>
      </td>
    );
  }

  return (
    <>
      <div className="class-toolbar">
        <button
          type="button"
          className="class-add"
          disabled={busyKey !== null}
          onClick={() => setAddingClass(true)}
        >
          + Добавить класс
        </button>
      </div>

      <div className="table-wrap">
        <table className={`sched ${sheet.id}`}>
          <colgroup>
            {Array.from({ length: 12 }).map((_, i) => (
              <col key={i} className={`c${i + 1}`} />
            ))}
          </colgroup>
          <tbody>
            <tr>
              <th className="cell-header cell-topleft" title="Клас">
                Клас
              </th>
              <th className="cell-header cell-topleft" title="Урок">
                Урок
              </th>
              {sheet.days.map((day) => (
                <th key={day} colSpan={2} className="cell-header cell-day" title={day}>
                  {day}
                </th>
              ))}
            </tr>
            <tr>
              <th colSpan={2} className="cell-header cell-subhead" />
              {sheet.days.map((day) => (
                <Fragment key={day}>
                  <th className="cell-header cell-subhead" title="Прадмет">
                    Прадмет
                  </th>
                  <th className="cell-header cell-subhead" title="каб.">
                    каб.
                  </th>
                </Fragment>
              ))}
            </tr>
          </tbody>

          {sheet.classes.map((cls) => (
            <tbody key={cls.name} className="class-block">
              {cls.lessons.map((lesson, i) => (
                <tr key={lesson.number} className="lesson-row">
                  {i === 0 && renderClassCell(cls.name, cls.lessons.length)}
                  <td className="cell-lesson" title={lesson.number}>
                    <span className="lesson-number">{lesson.number}</span>
                    <button
                      type="button"
                      className="lesson-del"
                      title={`Удалить урок №${lesson.number} у класса ${cls.name}`}
                      aria-label={`Удалить урок №${lesson.number} у класса ${cls.name}`}
                      disabled={busyKey !== null}
                      onClick={() => handleDelete(cls.name, lesson)}
                    >
                      −
                    </button>
                  </td>
                  {lesson.days.map((d) => (
                    <Fragment key={d.day}>
                      <EditableCell
                        className="cell-subject bg-subject"
                        target={{ field: 'subject', program, sheetId: sheet.id,
                          className: cls.name, lessonNumber: lesson.number, day: d.day }}
                        value={d.subject}
                        breakBeforeParenthesis={isJunior}
                        onSave={(newValue, lockToken) =>
                          onCellSave({
                            lockToken,
                            className: cls.name,
                            lessonNumber: lesson.number,
                            day: d.day,
                            subject: newValue,
                          })
                        }
                      />
                      <EditableCell
                        className="cell-room bg-room"
                        target={{ field: 'room', program, sheetId: sheet.id,
                          className: cls.name, lessonNumber: lesson.number, day: d.day }}
                        value={d.room}
                        onSave={(newValue, lockToken) =>
                          onCellSave({
                            lockToken,
                            className: cls.name,
                            lessonNumber: lesson.number,
                            day: d.day,
                            room: newValue,
                          })
                        }
                      />
                    </Fragment>
                  ))}
                </tr>
              ))}

              {/* Кнопка "+" показывается при наведении на последний урок класса. */}
              <tr className="lesson-add-row">
                {cls.lessons.length === 0 && renderClassCell(cls.name)}
                <td
                  colSpan={
                    cls.lessons.length === 0
                      ? 1 + sheet.days.length * 2
                      : 2 + sheet.days.length * 2
                  }
                  className="cell-add"
                >
                  <button
                    type="button"
                    className="lesson-add"
                    title={`Добавить урок классу ${cls.name}`}
                    disabled={busyKey !== null}
                    onClick={() => setAddingFor(cls.name)}
                  >
                    + Добавить урок
                  </button>
                </td>
              </tr>
            </tbody>
          ))}
        </table>
      </div>

      {addingFor && (
        <AddLessonDialog
          className={addingFor}
          days={sheet.days}
          onCancel={() => setAddingFor(null)}
          onSubmit={handleAdd}
        />
      )}

      {addingClass && (
        <AddClassDialog
          sheetLabel={sheet.label}
          suggestedName={suggestClassName(sheet)}
          onCancel={() => setAddingClass(false)}
          onSubmit={handleAddClass}
        />
      )}
    </>
  );
}

interface LoadingStateProps {
  label?: string;
}

export function LoadingState({ label = 'Загрузка расписания…' }: LoadingStateProps) {
  return (
    <div className="schedule-loading" role="status" aria-live="polite">
      <div className="schedule-loading__inner">
        <span className="schedule-loading__spinner" aria-hidden="true" />
        <span>{label}</span>
      </div>
    </div>
  );
}

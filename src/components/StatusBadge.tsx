import type { IncidentStatus } from '../../shared/schemas';

const STATUS_STYLE: Record<IncidentStatus, { pill: string; dot: string }> = {
  Submitted: {
    pill: 'bg-success-bg text-on-success-bg',
    dot: 'bg-success',
  },
  'Under Review': {
    pill: 'bg-warning-bg text-on-warning-bg',
    dot: 'bg-warning',
  },
  'In Progress': {
    pill: 'bg-light-blue text-on-light-blue',
    dot: 'bg-primary',
  },
  Resolved: {
    pill: 'bg-success-bg text-on-success-bg',
    dot: 'bg-success',
  },
  Closed: {
    pill: 'bg-surface-subtle text-on-surface-subtle',
    dot: 'bg-muted-text',
  },
};

export function StatusBadge({ status }: { status: IncidentStatus }) {
  const style = STATUS_STYLE[status] || STATUS_STYLE.Submitted;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-label-md ${style.pill}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}

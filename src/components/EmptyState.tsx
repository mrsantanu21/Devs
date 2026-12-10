import type { ReactNode } from 'react';

interface EmptyStateProps {
  icon: string;
  heading: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ icon, heading, description, action }: EmptyStateProps) {
  return (
    <div className="bg-surface border border-border rounded-xl p-8 text-center flex flex-col items-center gap-3">
      <div className="w-12 h-12 rounded-full bg-light-blue text-primary flex items-center justify-center">
        <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
          {icon}
        </span>
      </div>
      <div className="flex flex-col gap-1 max-w-md">
        <h2 className="font-headline text-title-md text-deep-navy">{heading}</h2>
        <p className="text-body-sm text-secondary-text">{description}</p>
      </div>
      {action && <div className="pt-1 flex flex-wrap items-center justify-center gap-2.5">{action}</div>}
    </div>
  );
}

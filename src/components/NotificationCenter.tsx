import { useNotifications } from '../context/NotificationContext';
import type { SoundEventType } from '../lib/soundManager';

const TOAST_STYLE: Record<
  SoundEventType,
  { icon: string; badgeClass: string; borderClass: string }
> = {
  SUCCESS: {
    icon: 'check_circle',
    badgeClass: 'bg-success-bg text-on-success-bg',
    borderClass: 'border-success/35',
  },
  NEW_REPORT: {
    icon: 'notifications_active',
    badgeClass: 'bg-light-blue text-primary',
    borderClass: 'border-primary/35',
  },
  STATUS_UPDATE: {
    icon: 'sync_alt',
    badgeClass: 'bg-light-blue text-primary',
    borderClass: 'border-primary/30',
  },
  WARNING: {
    icon: 'warning',
    badgeClass: 'bg-danger-bg text-danger',
    borderClass: 'border-danger/35',
  },
};

export function NotificationCenter() {
  const { notifications, dismissNotification } = useNotifications();

  if (notifications.length === 0) return null;

  return (
    <div
      aria-label="Application notifications"
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2.5rem)] pointer-events-none"
    >
      {notifications.map((item) => {
        const style = TOAST_STYLE[item.type];
        const isAlert = item.type === 'WARNING';
        return (
          <div
            key={item.id}
            role={isAlert ? 'alert' : 'status'}
            className={`pointer-events-auto bg-surface border ${style.borderClass} rounded-xl p-4 shadow-lg flex items-start gap-3 transition-all duration-surface-enter`}
          >
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${style.badgeClass}`}
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                {style.icon}
              </span>
            </div>
            <div className="flex-1 min-w-0 flex flex-col gap-0.5">
              <span className="text-label-md text-deep-navy font-semibold">{item.title}</span>
              <p className="text-body-sm text-secondary-text break-words">{item.message}</p>
            </div>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => dismissNotification(item.id)}
              className="w-7 h-7 rounded-full text-secondary-text hover:text-deep-navy hover:bg-surface-subtle flex items-center justify-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                close
              </span>
            </button>
          </div>
        );
      })}
    </div>
  );
}

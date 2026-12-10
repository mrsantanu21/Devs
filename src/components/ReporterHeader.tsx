import { Link } from 'react-router-dom';

interface ReporterHeaderProps {
  activeTab: 'report' | 'my-reports' | 'track' | 'none';
  showCoordinatorLink?: boolean;
}

export function ReporterHeader({
  activeTab,
  showCoordinatorLink = true,
}: ReporterHeaderProps) {
  const navClass = (tab: 'report' | 'my-reports' | 'track') =>
    activeTab === tab
      ? 'px-3.5 py-2 rounded-md bg-light-blue text-on-light-blue text-label-lg font-semibold'
      : 'px-3.5 py-2 rounded-md text-secondary-text hover:text-deep-navy hover:bg-surface-subtle text-label-lg transition-colors duration-state-change';

  return (
    <header className="bg-surface border-b border-border sticky top-0 z-30">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <Link
          to="/"
          className="flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-md"
        >
          <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
            <rect width="28" height="28" rx="8" fill="#101B35" />
            <circle cx="14" cy="14" r="6.5" stroke="#FFFFFF" strokeWidth="2" />
            <circle cx="14" cy="14" r="2.75" fill="#356AE6" />
          </svg>
          <span className="font-headline text-title-lg text-deep-navy tracking-tight">Record</span>
        </Link>

        <nav aria-label="Reporter Navigation" className="hidden md:flex items-center gap-2">
          <Link to="/report" className={navClass('report')}>
            New Report
          </Link>
          <Link to="/my-reports" className={navClass('my-reports')}>
            My Reports
          </Link>
          <Link to="/track" className={navClass('track')}>
            Track Report
          </Link>
        </nav>

        <div className="flex items-center gap-2.5">
          {showCoordinatorLink && (
            <Link
              to="/coordinator"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border text-label-md text-secondary-text hover:text-deep-navy hover:bg-surface-subtle transition-colors"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                admin_panel_settings
              </span>
              <span>Coordinator</span>
            </Link>
          )}
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface-subtle border border-border">
            <span className="w-2 h-2 rounded-full bg-success" aria-hidden="true" />
            <span className="text-label-md text-deep-navy">Guest Reporter</span>
          </div>
        </div>
      </div>
    </header>
  );
}

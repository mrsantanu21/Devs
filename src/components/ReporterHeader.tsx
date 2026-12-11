import { Link } from 'react-router-dom';
import { ThemeToggle } from './ThemeToggle';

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
      ? 'px-3.5 py-1.5 rounded-md bg-surface text-deep-navy shadow-sm text-label-md font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary'
      : 'px-3.5 py-1.5 rounded-md text-secondary-text hover:text-deep-navy hover:bg-surface/60 text-label-md transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary';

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

        <nav
          aria-label="Reporter Navigation"
          className="hidden md:flex items-center gap-1.5 bg-background border border-border rounded-lg p-1"
        >
          <Link
            to="/report"
            aria-current={activeTab === 'report' ? 'page' : undefined}
            className={navClass('report')}
          >
            New Report
          </Link>
          <Link
            to="/my-reports"
            aria-current={activeTab === 'my-reports' ? 'page' : undefined}
            className={navClass('my-reports')}
          >
            My Reports
          </Link>
          <Link
            to="/track"
            aria-current={activeTab === 'track' ? 'page' : undefined}
            className={navClass('track')}
          >
            Track Report
          </Link>
        </nav>

        <div className="flex items-center gap-2.5">
          <ThemeToggle variant="surface" />
          {showCoordinatorLink && (
            <Link
              to="/coordinator"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border bg-surface text-label-md text-secondary-text hover:text-deep-navy hover:border-border-strong transition-colors"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                admin_panel_settings
              </span>
              <span>Coordinator</span>
            </Link>
          )}
          <div className="inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full bg-surface border border-border-strong shadow-sm">
            <span className="w-6 h-6 rounded-full bg-light-blue text-on-light-blue flex items-center justify-center text-label-sm font-semibold">
              GR
            </span>
            <span className="text-label-md text-deep-navy">Guest Reporter</span>
            <span className="w-2 h-2 rounded-full bg-success" aria-hidden="true" />
          </div>
        </div>
      </div>

      {/* Mobile Navigation */}
      <nav
        aria-label="Mobile Reporter Navigation"
        className="flex md:hidden items-center justify-around gap-1 px-4 py-2 bg-background border-t border-border"
      >
        <Link
          to="/report"
          aria-current={activeTab === 'report' ? 'page' : undefined}
          className={navClass('report')}
        >
          New Report
        </Link>
        <Link
          to="/my-reports"
          aria-current={activeTab === 'my-reports' ? 'page' : undefined}
          className={navClass('my-reports')}
        >
          My Reports
        </Link>
        <Link
          to="/track"
          aria-current={activeTab === 'track' ? 'page' : undefined}
          className={navClass('track')}
        >
          Track Report
        </Link>
      </nav>
    </header>
  );
}

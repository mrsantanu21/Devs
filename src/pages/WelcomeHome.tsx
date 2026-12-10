import { Link, useNavigate } from 'react-router-dom';
import { useReportDraft } from '../context/ReportContext';

export function WelcomeHome() {
  const navigate = useNavigate();
  const { setDescription, flashNotice, setFlashNotice } = useReportDraft();

  const handlePreviewChoice = (riskChoice: string) => {
    setDescription(
      `There is a large hole in the road near my house. (${riskChoice})`,
    );
    navigate('/report');
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-on-background">
      {/* Header */}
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
            aria-label="Primary"
            className="hidden md:flex items-center gap-1.5 bg-background border border-border rounded-lg p-1"
          >
            <Link
              to="/"
              aria-current="page"
              className="px-3.5 py-1.5 rounded-md bg-surface text-deep-navy shadow-sm text-label-md font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Home
            </Link>
            <a
              href="#how-it-works"
              className="px-3.5 py-1.5 rounded-md text-secondary-text hover:text-deep-navy hover:bg-surface/60 text-label-md transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              How It Works
            </a>
            <Link
              to="/track"
              className="px-3.5 py-1.5 rounded-md text-secondary-text hover:text-deep-navy hover:bg-surface/60 text-label-md transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Track Report
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              to="/coordinator"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md border border-border-strong bg-surface text-label-md text-deep-navy hover:bg-surface-subtle hover:border-primary/40 transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span className="material-symbols-outlined text-[16px] text-secondary-text" aria-hidden="true">
                person
              </span>
              <span>Sign In</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero & Live Adaptive Preview */}
      <main className="flex-1">
        {flashNotice && (
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-6">
            <div
              role="status"
              className="flex items-center justify-between gap-3 p-4 rounded-xl bg-success-bg border border-success/35 text-on-success-bg text-body-md"
            >
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[20px] text-success" aria-hidden="true">
                  check_circle
                </span>
                <span className="font-medium">{flashNotice}</span>
              </div>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => setFlashNotice(null)}
                className="text-label-md hover:underline"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}
        <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 md:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Copy */}
            <div className="lg:col-span-6 flex flex-col gap-5">
              <div className="inline-flex items-center gap-2 self-start px-3 py-1.5 rounded-full bg-light-blue text-on-light-blue border border-primary/25">
                <span className="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">
                  bolt
                </span>
                <span className="text-label-md font-semibold">No forms. Just tell us what happened.</span>
              </div>

              <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-deep-navy text-balance">
                Every Problem Deserves to Be Heard.
              </h1>

              <p className="text-body-lg text-secondary-text max-w-prose text-pretty">
                Snap a photo, speak, or type in plain words. Record turns it into a clear, trackable report
                in seconds.
              </p>

              {/* Elevated Primary & Tracking CTAs */}
              <div className="flex flex-col gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    to="/report"
                    data-component-id="button-primary"
                    data-component-type="button"
                    data-component-variant="primary"
                    className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg bg-primary text-on-primary shadow-sm hover:bg-deep-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 transition-colors duration-state-change ease-state-change"
                  >
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                      add_circle
                    </span>
                    <span className="text-label-lg font-semibold">Report a Problem</span>
                  </Link>

                  <Link
                    to="/track"
                    data-component-id="button-secondary"
                    data-component-type="button"
                    data-component-variant="secondary"
                    className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg bg-deep-navy text-on-deep-navy shadow-sm hover:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 transition-colors duration-state-change ease-state-change"
                  >
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                      track_changes
                    </span>
                    <span className="text-label-lg font-semibold">Track Report</span>
                  </Link>
                </div>

                {/* Quick Snap or Voice Record Trigger */}
                <Link
                  to="/report/rapid"
                  className="inline-flex items-center gap-2 self-start px-3.5 py-2 rounded-lg bg-light-blue text-on-light-blue border border-primary/30 hover:border-primary transition-colors duration-state-change"
                >
                  <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                    photo_camera
                  </span>
                  <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                    mic
                  </span>
                  <span className="text-label-md font-semibold">Or Quick Snap / Voice Record</span>
                  <span className="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">
                    arrow_forward
                  </span>
                </Link>
              </div>

              {/* Concise Speed Comparison */}
              <div className="pt-4 border-t border-border grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex flex-col gap-0.5">
                  <span className="text-label-md text-secondary-text">Old forms</span>
                  <span className="text-body-sm text-secondary-text">
                    Hunt menus → Fill 15 fields → Wait
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-label-md text-primary font-semibold">With Record</span>
                  <span className="text-body-sm text-deep-navy font-semibold">
                    Share → Confirm → Track live
                  </span>
                </div>
              </div>
            </div>

            {/* Right Visual Representation of Conversational & Sensitive Media Reporting */}
            <div className="lg:col-span-6">
              <div className="bg-surface border border-border rounded-xl p-5 sm:p-6 shadow-sm flex flex-col gap-4">
                <div className="flex items-center justify-between pb-3 border-b border-border">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-success" aria-hidden="true" />
                    <span className="text-label-lg text-deep-navy">Adaptive Reporting Preview</span>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-light-blue text-on-light-blue text-label-md">
                    <span className="material-symbols-outlined text-[14px] text-primary" aria-hidden="true">
                      lock
                    </span>
                    <span>Private Media Handling</span>
                  </span>
                </div>

                {/* User Bubble with Media Attachment */}
                <div className="flex flex-col items-end gap-2">
                  <div className="bg-deep-navy text-on-deep-navy px-4 py-3 rounded-lg rounded-tr-sm max-w-[85%] flex flex-col gap-2">
                    <div className="flex items-center gap-2.5 p-2 rounded-md bg-surface/10">
                      <div className="w-12 h-10 rounded bg-primary/30 flex items-center justify-center shrink-0">
                        <span className="material-symbols-outlined text-[20px] text-light-blue" aria-hidden="true">
                          image
                        </span>
                      </div>
                      <div className="flex flex-col">
                        <span className="text-label-md text-on-deep-navy">road_hazard.jpg</span>
                        <span className="text-label-sm text-light-blue">Private until confirmed</span>
                      </div>
                    </div>
                    <p className="text-body-md">There is a large hole in the road near my house.</p>
                  </div>
                </div>

                {/* AI Message */}
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full bg-light-blue flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                      auto_awesome
                    </span>
                  </div>
                  <div className="flex-1 flex flex-col gap-3">
                    <div className="bg-background border border-border px-4 py-3 rounded-lg rounded-tl-sm">
                      <p className="text-body-md text-primary-text">
                        I&apos;ve received your photo and kept sensitive details private until you confirm.
                        This looks like a <strong className="font-semibold text-deep-navy">road safety issue</strong>.
                      </p>
                    </div>

                    {/* Adaptive Contextual Card */}
                    <div className="bg-surface border border-primary/30 rounded-lg p-4 flex flex-col gap-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-label-lg text-deep-navy">
                          Is it creating an immediate safety risk?
                        </span>
                        <span className="text-label-md text-on-light-blue bg-light-blue px-2 py-0.5 rounded-full">
                          Adaptive Card
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => handlePreviewChoice('Yes — Immediate hazard')}
                          className="px-3 py-2.5 rounded-md border border-primary bg-light-blue text-on-light-blue text-label-md text-center font-semibold hover:bg-primary hover:text-on-primary transition-colors"
                        >
                          Yes, vehicles swerve
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePreviewChoice('No — Minor surface wear')}
                          className="px-3 py-2.5 rounded-md border border-border bg-surface text-primary-text text-label-md text-center hover:border-primary transition-colors"
                        >
                          No, minor damage
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Simplified 3-Step Walkthrough */}
        <section id="how-it-works" className="bg-surface border-t border-border py-12">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <h2 className="font-headline text-headline-md text-deep-navy">How Record Works</h2>
                <p className="text-body-md text-secondary-text">
                  Three fast steps from plain words to live tracking.
                </p>
              </div>
              <Link
                to="/report/conversation"
                className="text-label-lg text-primary hover:underline inline-flex items-center gap-1"
              >
                <span>See it in action</span>
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
              <article className="bg-background border border-border rounded-xl p-6 flex flex-col gap-2.5 h-full">
                <div className="w-10 h-10 rounded-lg bg-light-blue flex items-center justify-center text-primary">
                  <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                    bolt
                  </span>
                </div>
                <h3 className="font-headline text-title-md text-deep-navy font-semibold">
                  1. Share in Seconds
                </h3>
                <p className="text-body-sm text-secondary-text">
                  Snap a photo, speak, or type what happened—no menus or long forms.
                </p>
              </article>

              <article className="bg-background border border-border rounded-xl p-6 flex flex-col gap-2.5 h-full">
                <div className="w-10 h-10 rounded-lg bg-light-blue flex items-center justify-center text-primary">
                  <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                    fact_check
                  </span>
                </div>
                <h3 className="font-headline text-title-md text-deep-navy font-semibold">
                  2. Confirm Details
                </h3>
                <p className="text-body-sm text-secondary-text">
                  Record organizes the summary for you. Edit or verify anything in one tap.
                </p>
              </article>

              <article className="bg-background border border-border rounded-xl p-6 flex flex-col gap-2.5 h-full">
                <div className="w-10 h-10 rounded-lg bg-light-blue flex items-center justify-center text-primary">
                  <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                    track_changes
                  </span>
                </div>
                <h3 className="font-headline text-title-md text-deep-navy font-semibold">
                  3. Track Live
                </h3>
                <p className="text-body-sm text-secondary-text">
                  Get a reference code right away and check clear progress updates anytime.
                </p>
              </article>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-background border-t border-border py-6">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-body-sm text-secondary-text">
          <span>Record — Universal Problem Reporting &amp; Response Coordination</span>
          <div className="flex items-center gap-4">
            <Link to="/report" className="hover:text-deep-navy">
              Start Report
            </Link>
            <Link to="/my-reports" className="hover:text-deep-navy">
              My Reports
            </Link>
            <Link to="/coordinator" className="hover:text-deep-navy">
              Coordinator View
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

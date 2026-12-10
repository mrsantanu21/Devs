import { Link, useNavigate } from 'react-router-dom';
import { useReportDraft } from '../context/ReportContext';

export function WelcomeHome() {
  const navigate = useNavigate();
  const { setDescription } = useReportDraft();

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

          <nav aria-label="Primary" className="hidden md:flex items-center gap-6">
            <Link to="/" className="text-label-lg text-primary font-semibold">
              Home
            </Link>
            <a
              href="#how-it-works"
              className="text-label-lg text-secondary-text hover:text-deep-navy transition-colors duration-state-change"
            >
              How It Works
            </a>
            <Link
              to="/track"
              className="text-label-lg text-secondary-text hover:text-deep-navy transition-colors duration-state-change"
            >
              Track Report
            </Link>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              to="/coordinator"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md border border-border-strong bg-surface text-label-lg text-deep-navy hover:bg-surface-subtle transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                login
              </span>
              <span>Sign In</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero & Live Adaptive Preview */}
      <main className="flex-1">
        <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 md:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Copy */}
            <div className="lg:col-span-6 flex flex-col gap-6">
              <div className="inline-flex items-center gap-2 self-start px-3 py-1.5 rounded-full bg-light-blue text-on-light-blue">
                <span className="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">
                  auto_awesome
                </span>
                <span className="text-label-md">Describe the problem. Let Record understand it.</span>
              </div>

              <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-deep-navy text-balance">
                Every Problem Deserves to Be Heard.
              </h1>

              <p className="text-body-lg text-secondary-text max-w-prose text-pretty">
                Describe any problem in your own words. Record&apos;s AI helps you turn it into a
                clear, organized, trackable report.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to="/report"
                  data-component-id="button-primary"
                  data-component-type="button"
                  data-component-variant="primary"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-md bg-primary text-on-primary shadow-sm hover:bg-deep-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 transition-colors duration-state-change ease-state-change"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    chat_bubble
                  </span>
                  <span className="text-label-lg">Report a Problem</span>
                </Link>

                <Link
                  to="/track"
                  data-component-id="button-secondary"
                  data-component-type="button"
                  data-component-variant="secondary"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-md bg-surface text-primary-text border border-border-strong hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 transition-colors duration-state-change ease-state-change"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    track_changes
                  </span>
                  <span className="text-label-lg">Track Existing Report</span>
                </Link>
              </div>

              {/* Death to Dashboards Contrast Strip */}
              <div className="pt-4 border-t border-border grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex flex-col gap-1">
                  <span className="text-label-md text-secondary-text">Traditional forms</span>
                  <span className="text-body-sm text-secondary-text">
                    Find a category → Open a form → Fill 15 fields → Wait
                  </span>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-label-md text-primary">Record adaptive flow</span>
                  <span className="text-body-sm text-deep-navy font-medium">
                    Describe naturally → UI adapts → Review → Track
                  </span>
                </div>
              </div>
            </div>

            {/* Right Visual Representation of Conversational Reporting */}
            <div className="lg:col-span-6">
              <div className="bg-surface border border-border rounded-xl p-5 sm:p-6 shadow-sm flex flex-col gap-4">
                <div className="flex items-center justify-between pb-3 border-b border-border">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-success" aria-hidden="true" />
                    <span className="text-label-lg text-deep-navy">Adaptive Reporting Preview</span>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-light-blue text-on-light-blue text-label-md">
                    Live AI Context
                  </span>
                </div>

                {/* User Bubble */}
                <div className="flex justify-end">
                  <div className="bg-deep-navy text-on-deep-navy px-4 py-3 rounded-lg rounded-tr-sm max-w-[85%]">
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
                        I understand. This appears to be a{' '}
                        <strong className="font-semibold text-deep-navy">road safety issue</strong>. Let me
                        collect a little more information.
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

        {/* How Record Works */}
        <section id="how-it-works" className="bg-surface border-t border-border py-12">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <h2 className="font-headline text-headline-md text-deep-navy">How Record Works</h2>
                <p className="text-body-md text-secondary-text">
                  Four simple steps from plain language to a trackable report.
                </p>
              </div>
              <Link
                to="/report/conversation"
                className="text-label-lg text-primary hover:underline inline-flex items-center gap-1"
              >
                <span>Explore adaptive examples</span>
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
              <article className="bg-background border border-border rounded-lg p-5 flex flex-col gap-2.5 h-full">
                <div className="w-9 h-9 rounded-md bg-light-blue flex items-center justify-center text-primary">
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    edit_note
                  </span>
                </div>
                <h3 className="font-headline text-title-md text-deep-navy">1. Describe</h3>
                <p className="text-body-sm text-secondary-text">
                  Explain what happened in your own words, by text or voice, without hunting for categories.
                </p>
              </article>

              <article className="bg-background border border-border rounded-lg p-5 flex flex-col gap-2.5 h-full">
                <div className="w-9 h-9 rounded-md bg-light-blue flex items-center justify-center text-primary">
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    auto_awesome
                  </span>
                </div>
                <h3 className="font-headline text-title-md text-deep-navy">2. AI Understands</h3>
                <p className="text-body-sm text-secondary-text">
                  Record detects the context and dynamically surfaces only the relevant follow-up controls.
                </p>
              </article>

              <article className="bg-background border border-border rounded-lg p-5 flex flex-col gap-2.5 h-full">
                <div className="w-9 h-9 rounded-md bg-light-blue flex items-center justify-center text-primary">
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    fact_check
                  </span>
                </div>
                <h3 className="font-headline text-title-md text-deep-navy">3. Review</h3>
                <p className="text-body-sm text-secondary-text">
                  Verify and edit every AI-suggested field before you confirm. You stay in full control.
                </p>
              </article>

              <article className="bg-background border border-border rounded-lg p-5 flex flex-col gap-2.5 h-full">
                <div className="w-9 h-9 rounded-md bg-light-blue flex items-center justify-center text-primary">
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    verified
                  </span>
                </div>
                <h3 className="font-headline text-title-md text-deep-navy">4. Submit and Track</h3>
                <p className="text-body-sm text-secondary-text">
                  Receive a unique tracking reference and follow transparent status updates anytime.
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

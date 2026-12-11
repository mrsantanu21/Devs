import { Link, useNavigate } from 'react-router-dom';
import { HeroDemoCard } from '../components/home/HeroDemoCard';
import { ThemeToggle } from '../components/ThemeToggle';
import { useReportDraft } from '../context/ReportContext';

const HERO_EXAMPLES = [
  'Road accidents',
  'Street hazards',
  'Public safety',
  'Campus issues',
  'Infrastructure damage',
];

const REPORT_CATEGORIES = [
  {
    icon: 'car_crash',
    title: 'Road Accidents',
    description: 'Collisions, vehicle incidents, or traffic situations that need documentation.',
  },
  {
    icon: 'warning',
    title: 'Street and Utility Hazards',
    description: 'Fallen branches, potholes, downed wires, or blocked sidewalks and lanes.',
  },
  {
    icon: 'construction',
    title: 'Public Infrastructure',
    description: 'Broken streetlights, leaking pipes, or damaged walkways and public fixtures.',
  },
  {
    icon: 'eco',
    title: 'Environmental Issues',
    description: 'Flooding, water discoloration, illegal dumping, or unusual odors.',
  },
  {
    icon: 'school',
    title: 'Campus and Local Issues',
    description: 'Building maintenance, classroom disruptions, or shared facility problems.',
  },
  {
    icon: 'shield',
    title: 'Safety Concerns',
    description: 'Missing barriers, unsafe crossings, or neighborhood security incidents.',
  },
  {
    icon: 'chat_bubble_outline',
    title: 'Other Problems',
    description: 'Any local issue that does not fit a standard form—just explain it in your own words.',
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    icon: 'chat',
    title: 'Tell Us What Happened',
    description: 'Describe the problem using text, voice or a photograph.',
  },
  {
    step: '02',
    icon: 'auto_awesome',
    title: 'AI Understands the Situation',
    description: 'Record analyzes the information and asks relevant follow-up questions.',
  },
  {
    step: '03',
    icon: 'fact_check',
    title: 'Review and Submit',
    description: 'Check the details, correct anything needed and confirm your report.',
  },
  {
    step: '04',
    icon: 'track_changes',
    title: 'Track Your Report',
    description: 'Receive a tracking reference and follow available status updates.',
  },
];

const TRUST_POINTS = [
  {
    icon: 'fact_check',
    text: 'You review and edit your report before submission.',
  },
  {
    icon: 'lock',
    text: 'Uploaded evidence is handled through Record’s secure attachment system.',
  },
  {
    icon: 'edit_note',
    text: 'AI-generated summaries and categories can be corrected anytime.',
  },
  {
    icon: 'help_outline',
    text: 'Uncertain AI interpretations are flagged clearly and never treated as confirmed facts.',
  },
  {
    icon: 'confirmation_number',
    text: 'You receive a tracking reference to follow your report’s status.',
  },
];

export function WelcomeHome() {
  const navigate = useNavigate();
  const { setDescription, flashNotice, setFlashNotice } = useReportDraft();

  const handleTryExample = (exampleDescription: string) => {
    setDescription(exampleDescription);
    navigate('/report');
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-on-background">
      {/* Navigation Header */}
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
            <ThemeToggle variant="surface" />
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

        {/* Mobile Navigation */}
        <nav
          aria-label="Mobile Primary"
          className="flex md:hidden items-center justify-around gap-1 px-4 py-2 bg-background border-t border-border"
        >
          <Link
            to="/"
            aria-current="page"
            className="px-3 py-1.5 rounded-md bg-surface text-deep-navy shadow-sm text-label-md font-semibold"
          >
            Home
          </Link>
          <a
            href="#how-it-works"
            className="px-3 py-1.5 rounded-md text-secondary-text hover:text-deep-navy text-label-md"
          >
            How It Works
          </a>
          <Link
            to="/track"
            className="px-3 py-1.5 rounded-md text-secondary-text hover:text-deep-navy text-label-md"
          >
            Track Report
          </Link>
        </nav>
      </header>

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

        {/* Hero Section */}
        <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 md:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Copy & Clear CTAs */}
            <div className="lg:col-span-6 flex flex-col gap-5">
              <div className="inline-flex items-center gap-2 self-start px-3 py-1.5 rounded-full bg-light-blue text-on-light-blue border border-primary/25">
                <span className="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">
                  campaign
                </span>
                <span className="text-label-md font-semibold tracking-wide">REPORT ANY PROBLEM</span>
              </div>

              <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-deep-navy text-balance">
                See a problem? Tell us. We&apos;ll help you report it.
              </h1>

              <p className="text-body-lg text-secondary-text max-w-prose text-pretty">
                Report accidents, road hazards, damaged infrastructure, safety concerns or other
                problems in your community. Anyone can report using a simple description, voice or
                photo.
              </p>

              {/* Dual Reporting Options */}
              <div className="flex flex-col gap-3 pt-1">
                <h2 className="text-label-lg text-deep-navy font-semibold">
                  Choose how you want to report
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-stretch">
                  {/* Option 1 — Primary: Describe a Problem */}
                  <Link
                    to="/report"
                    data-component-id="button-primary"
                    data-component-type="button"
                    data-component-variant="primary"
                    className="group flex flex-col justify-between gap-4 p-4 rounded-xl bg-primary text-on-primary shadow-sm hover:bg-[#101B35] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 transition-colors duration-state-change ease-state-change"
                  >
                    <div className="flex flex-col gap-2">
                      <div className="w-9 h-9 rounded-lg bg-white/15 flex items-center justify-center">
                        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                          chat
                        </span>
                      </div>
                      <div className="flex flex-col gap-1">
                        <span className="font-headline text-title-md font-semibold">
                          Describe a Problem
                        </span>
                        <span className="text-body-sm text-white/90">
                          Explain what happened in your own words. AI helps organize your report.
                        </span>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-label-lg font-semibold pt-1">
                      <span>Start with a Description</span>
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        arrow_forward
                      </span>
                    </span>
                  </Link>

                  {/* Option 2 — Secondary: Rapid Evidence-First Reporting */}
                  <Link
                    to="/report/rapid"
                    data-component-id="button-rapid"
                    data-component-type="button"
                    data-component-variant="secondary"
                    className="group flex flex-col justify-between gap-4 p-4 rounded-xl bg-surface border border-primary/35 text-deep-navy shadow-sm hover:bg-light-blue/50 hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 transition-colors duration-state-change ease-state-change"
                  >
                    <div className="flex flex-col gap-2">
                      <div className="w-9 h-9 rounded-lg bg-light-blue text-primary flex items-center justify-center">
                        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                          photo_camera
                        </span>
                      </div>
                      <div className="flex flex-col gap-1">
                        <span className="font-headline text-title-md font-semibold text-deep-navy">
                          Rapid Evidence-First Reporting
                        </span>
                        <span className="text-body-sm text-secondary-text">
                          Take a photo or upload evidence first. Gemini analyzes the visual
                          information and helps prepare your report.
                        </span>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-label-lg font-semibold text-primary pt-1">
                      <span>Report with a Photo</span>
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        arrow_forward
                      </span>
                    </span>
                  </Link>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <p className="text-body-sm text-secondary-text">
                    Review and confirm every detail before submitting.
                  </p>
                  <Link
                    to="/track"
                    className="inline-flex items-center gap-1 text-label-md text-primary font-semibold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      track_changes
                    </span>
                    <span>Track a Report</span>
                  </Link>
                </div>
              </div>

              {/* Compact Report Examples */}
              <div className="pt-3 border-t border-border flex flex-wrap items-center gap-2">
                {HERO_EXAMPLES.map((label) => (
                  <span
                    key={label}
                    className="px-2.5 py-1 rounded-full bg-surface border border-border text-label-md text-secondary-text"
                  >
                    {label}
                  </span>
                ))}
              </div>
            </div>

            {/* Right Illustrative Workflow Demonstration */}
            <div className="lg:col-span-6">
              <HeroDemoCard onTryExample={handleTryExample} />
            </div>
          </div>
        </section>

        {/* Report Categories Section */}
        <section id="categories" className="bg-surface border-t border-border py-12 md:py-16">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 flex flex-col gap-8">
            <div className="max-w-2xl flex flex-col gap-2">
              <h2 className="font-headline text-headline-md text-deep-navy">
                What You Can Report
              </h2>
              <p className="text-body-md text-secondary-text">
                You do not need to know which department handles an issue. Share what happened and
                Record helps organize it.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {REPORT_CATEGORIES.map((cat) => (
                <article
                  key={cat.title}
                  className="bg-background border border-border rounded-xl p-5 flex flex-col gap-2.5"
                >
                  <div className="w-10 h-10 rounded-lg bg-light-blue flex items-center justify-center text-primary">
                    <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                      {cat.icon}
                    </span>
                  </div>
                  <h3 className="font-headline text-title-md text-deep-navy font-semibold">
                    {cat.title}
                  </h3>
                  <p className="text-body-sm text-secondary-text">{cat.description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* How Record Works (4 Steps) */}
        <section id="how-it-works" className="bg-background border-t border-border py-12 md:py-16">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 flex flex-col gap-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="flex flex-col gap-1.5">
                <h2 className="font-headline text-headline-md text-deep-navy">How Record Works</h2>
                <p className="text-body-md text-secondary-text">
                  Four straightforward steps from plain words to a trackable report.
                </p>
              </div>
              <Link
                to="/report"
                className="text-label-lg text-primary hover:underline inline-flex items-center gap-1 self-start sm:self-auto"
              >
                <span>Start a report</span>
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
              {HOW_IT_WORKS_STEPS.map((item) => (
                <article
                  key={item.step}
                  className="bg-surface border border-border rounded-xl p-6 flex flex-col gap-3 h-full"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="w-10 h-10 rounded-lg bg-light-blue flex items-center justify-center text-primary">
                      <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                        {item.icon}
                      </span>
                    </div>
                    <span className="font-mono text-label-md text-secondary-text font-semibold">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="font-headline text-title-md text-deep-navy font-semibold">
                    {item.title}
                  </h3>
                  <p className="text-body-sm text-secondary-text">{item.description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Trust, Privacy & Transparency */}
        <section className="bg-surface border-t border-border py-12 md:py-14">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
            <div className="bg-background border border-border rounded-xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
              <div className="max-w-md flex flex-col gap-2">
                <div className="inline-flex items-center gap-1.5 text-label-md text-primary font-semibold">
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    verified_user
                  </span>
                  <span>TRANSPARENCY &amp; CONTROL</span>
                </div>
                <h2 className="font-headline text-headline-md text-deep-navy">
                  You Stay in Control of Every Report
                </h2>
                <p className="text-body-md text-secondary-text">
                  Record helps organize what you share—it never submits a report without your review
                  and confirmation.
                </p>
              </div>

              <ul className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {TRUST_POINTS.map((point) => (
                  <li
                    key={point.text}
                    className="flex items-start gap-2.5 p-3.5 rounded-lg bg-surface border border-border text-body-sm text-primary-text"
                  >
                    <span
                      className="material-symbols-outlined text-[18px] text-primary shrink-0 mt-0.5"
                      aria-hidden="true"
                    >
                      {point.icon}
                    </span>
                    <span>{point.text}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Final Call to Action */}
        <section className="bg-background border-t border-border py-12 md:py-16">
          <div className="max-w-[760px] mx-auto px-4 sm:px-6 text-center flex flex-col items-center gap-4">
            <h2 className="font-headline text-headline-lg text-deep-navy text-balance">
              Every problem deserves to be heard.
            </h2>
            <p className="text-body-lg text-secondary-text max-w-xl text-pretty">
              Notice something that needs attention? Start a report and help make your community
              safer.
            </p>
            <div className="flex flex-col items-center gap-3 pt-2">
              <Link
                to="/report"
                className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-lg bg-primary text-on-primary shadow-sm hover:bg-deep-navy hover:text-on-deep-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 transition-colors duration-state-change"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  add_circle
                </span>
                <span className="text-label-lg font-semibold">Report a Problem</span>
              </Link>
              <Link to="/track" className="text-body-sm text-primary hover:underline font-medium">
                Already submitted a report? Track it here.
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-surface border-t border-border py-6">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-body-sm text-secondary-text">
          <span>Record — Problem Reporting &amp; Response Coordination</span>
          <nav aria-label="Footer" className="flex flex-wrap items-center gap-4">
            <Link to="/report" className="hover:text-deep-navy transition-colors">
              Start Report
            </Link>
            <Link to="/my-reports" className="hover:text-deep-navy transition-colors">
              My Reports
            </Link>
            <Link to="/track" className="hover:text-deep-navy transition-colors">
              Track Report
            </Link>
            <Link to="/coordinator" className="hover:text-deep-navy transition-colors">
              Coordinator View
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}

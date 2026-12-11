interface HeroDemoCardProps {
  onTryExample: (description: string) => void;
}

const EXAMPLE_DESCRIPTION =
  'There is a large fallen tree branch blocking part of the road near my house.';

const EXAMPLE_FOLLOW_UPS = [
  'Is the road completely blocked?',
  'Are electrical wires visible near the fallen branch?',
  'Is anyone in immediate danger?',
];

export function HeroDemoCard({ onTryExample }: HeroDemoCardProps) {
  return (
    <div className="bg-surface border border-border-strong rounded-xl p-5 sm:p-6 shadow-sm flex flex-col gap-4">
      {/* Card Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
            auto_awesome
          </span>
          <span className="text-label-lg text-deep-navy">How a Report Flows</span>
        </div>
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-surface-subtle border border-border text-on-surface-subtle text-label-sm font-semibold">
          Illustrative Example
        </span>
      </div>

      {/* Step 1 & 2: User Description + Photo */}
      <div className="flex flex-col items-end gap-1.5">
        <span className="text-label-sm text-secondary-text">1. Describe &amp; attach evidence</span>
        <div className="bg-deep-navy text-on-deep-navy px-4 py-3 rounded-lg rounded-tr-sm max-w-[92%] flex flex-col gap-2">
          <div className="flex items-center gap-2.5 p-2 rounded-md bg-surface/10">
            <div className="w-9 h-9 rounded bg-primary/30 flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px] text-light-blue" aria-hidden="true">
                image
              </span>
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-label-md text-on-deep-navy truncate">fallen_branch.jpg</span>
              <span className="text-label-sm text-light-blue/90">Attached photo</span>
            </div>
          </div>
          <p className="text-body-md">&ldquo;{EXAMPLE_DESCRIPTION}&rdquo;</p>
        </div>
      </div>

      {/* Step 3 & 4: AI Understanding + Contextual Follow-up Questions */}
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded-full bg-light-blue flex items-center justify-center shrink-0 mt-0.5">
          <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
            auto_awesome
          </span>
        </div>
        <div className="flex-1 flex flex-col gap-3 min-w-0">
          <div className="bg-background border border-border px-4 py-3 rounded-lg rounded-tl-sm">
            <span className="block text-label-sm text-primary font-semibold mb-0.5">
              2. AI understands &amp; adapts
            </span>
            <p className="text-body-md text-primary-text">
              I can help you report this <strong className="font-semibold text-deep-navy">road obstruction</strong>.
            </p>
          </div>

          <div className="bg-background border border-primary/25 rounded-lg p-3.5 flex flex-col gap-2">
            <span className="text-label-md text-deep-navy font-semibold">
              3. Relevant follow-up questions
            </span>
            <ul className="flex flex-col gap-1.5 text-body-sm text-primary-text">
              {EXAMPLE_FOLLOW_UPS.map((question) => (
                <li key={question} className="flex items-start gap-2">
                  <span
                    className="material-symbols-outlined text-[16px] text-primary shrink-0 mt-0.5"
                    aria-hidden="true"
                  >
                    help_outline
                  </span>
                  <span>{question}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Step 5: Review & Try Action */}
      <div className="pt-3 border-t border-border flex flex-wrap items-center justify-between gap-3">
        <span className="inline-flex items-center gap-1.5 text-body-sm text-secondary-text">
          <span className="material-symbols-outlined text-[16px] text-success" aria-hidden="true">
            fact_check
          </span>
          <span>4. Review &amp; confirm before submitting</span>
        </span>
        <button
          type="button"
          onClick={() => onTryExample(EXAMPLE_DESCRIPTION)}
          className="inline-flex items-center gap-1 text-label-md text-primary font-semibold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
        >
          <span>Try this example</span>
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            arrow_forward
          </span>
        </button>
      </div>
    </div>
  );
}

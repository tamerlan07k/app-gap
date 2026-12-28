import { Plus } from "lucide-react";

const faqs = [
  {
    q: "What exactly does AppGap do?",
    a: "AppGap analyzes your academics, activities, and awards and shows you where your college application profile is strong and where the real gaps are — with concrete direction on what to work on before you apply.",
  },
  {
    q: "Is AppGap free to try?",
    a: "Yes. You can build your profile and get started for free. Advanced features like the Personal Statement workspace and additional analyses are part of AppGap Pro.",
  },
  {
    q: "Does AppGap guarantee admission or predict decisions?",
    a: "No. AppGap gives you an honest read on where your current profile stands and realistic chances by school — it is not a guarantee of any admissions outcome, and it isn't a substitute for a professional counselor.",
  },
  {
    q: "How are my chances calculated?",
    a: "A statistical model weighs your academics, course rigor, activities, and awards against each school's published admission rate and test-score ranges — shown as an estimated range with a confidence level. The estimates are based on published school data, never matched to specific individual applicants, and are not a prediction of any real decision.",
  },
  {
    q: "Can AppGap help with my essays?",
    a: "Yes — as a coach, not a ghostwriter. AppGap scores your activities and additional-info sections and gives line-by-line feedback on your personal statement and supplemental essays. For your essays it never writes or rewrites your prose; the words stay yours. For activity descriptions it may suggest tightened wording, but only from facts you've already entered.",
  },
  {
    q: "How does AppGap use AI — and what are its limits?",
    a: "AppGap uses AI to evaluate what you enter — scoring your profile across six categories, flagging gaps, and giving structured feedback on your writing. It does not decide admissions, speak for any college, or guarantee an outcome, and it can be wrong or miss context about your situation. Treat its feedback as one informed opinion to review and question, not the final word. It's a tool to help you think and self-edit — not a replacement for a counselor, teacher, or professional advice, and you remain the author of everything you submit.",
  },
];

export function Faq() {
  return (
    <section className="bg-card px-6 py-24">
      <div className="mx-auto max-w-3xl">
        <div className="mb-12 text-center scroll-reveal">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-teal">
            FAQ
          </p>
          <h2 className="mt-3 font-display text-4xl font-extrabold tracking-[-0.03em] sm:text-5xl">
            Frequently asked questions
          </h2>
          <p className="mt-3 text-lg text-muted-foreground">
            Everything you need to know about AppGap.
          </p>
        </div>

        <div className="space-y-3">
          {faqs.map((item) => (
            <details
              key={item.q}
              className="group rounded-2xl border border-border/70 bg-background px-6 py-5 transition-colors open:bg-brand-teal-wash/60"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-display text-lg font-bold tracking-tight [&::-webkit-details-marker]:hidden">
                {item.q}
                <Plus className="size-5 shrink-0 text-brand-teal transition-transform duration-200 group-open:rotate-45" />
              </summary>
              <p className="mt-4 text-base leading-relaxed text-muted-foreground">
                {item.a}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

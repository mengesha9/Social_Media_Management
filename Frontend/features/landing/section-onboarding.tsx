import React from "react"

// Define the Step interface for type safety
interface Step {
  number: string
  title: string
  description: string
  features: string[]
}

const SectionOnboarding = () => {
  const steps: Step[] = [
    {
      number: "01",
      title: "Demo Call",
      description:
        "Experience real examples of AI that sounds genuinely human. No robotic posts, no generic GPT content.",
      features: [
        "Real client examples & case studies",
        "Voice tuning process walkthrough",
        "Use-case specific Q&A",
        "Recording & follow-up summary",
      ],
    },
    {
      number: "02",
      title: "Instant Checkout",
      description:
        "Fast, simple payment to kick off your personalized agent creation. Your 4-week transformation begins here.",
      features: [
        "Secure payment processing",
        "Service terms & agreement",
        "Immediate onboarding kickoff",
        "Success page with next steps",
      ],
    },
    {
      number: "03",
      title: "Brand + Voice Interview",
      description:
        "Deep-dive session to understand your unique voice, tone, and personality. Like onboarding a new team member.",
      features: [
        "Comprehensive personality mapping",
        "Tone & style preferences",
        "Content samples & voice memos",
        "Interactive personality quiz",
      ],
    },
    {
      number: "04",
      title: "Tuning Sessions",
      description:
        "Two dedicated sessions to review, refine, and polish your agent until it sounds exactly like you.",
      features: [
        "Initial draft review & feedback",
        "Real-time voice adjustments",
        "Multi-platform content testing",
        "Final polish & go-live prep",
      ],
    },
  ]

  // Reusable component for rendering each step box
  const StepBox = ({ step }: { step: Step }) => (
    <div className="group relative cursor-pointer overflow-hidden rounded-3xl border border-gray-100 bg-white p-8 shadow-sm transition-all duration-300 ease-out hover:-translate-y-2 hover:shadow-xl">
      {/* Step Number Badge */}
      <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-xl bg-gray-200 shadow-sm">
        <span className="text-lg font-bold text-black">{step.number}</span>
      </div>

      {/* Title */}
      <h3 className="mb-4 text-xl font-bold text-gray-900">{step.title}</h3>

      {/* Mock Interface Elements */}
      <div className="mb-6 space-y-4">
        {step.number === "01" && (
          <div className="space-y-3">
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700">Email</label>
              <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-3">
                <span className="text-gray-500">jane.diaz@example.com</span>
              </div>
            </div>
          </div>
        )}

        {step.number === "02" && (
          <div className="space-y-3">
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700">
                Card information
              </label>
              <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-3">
                <div className="flex items-center justify-between">
                  <span className="text-gray-500">1234 1234 1234 1234</span>
                  <div className="flex gap-1">
                    <div className="flex h-6 w-8 items-center justify-center rounded bg-blue-600 text-xs font-bold text-white">
                      VISA
                    </div>
                    <div className="h-6 w-8 rounded bg-red-600"></div>
                    <div className="h-6 w-8 rounded bg-blue-700"></div>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-3">
                  <span className="text-gray-500">MM/YY</span>
                </div>
                <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-3">
                  <span className="text-gray-500">CVC</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {step.number === "03" && (
          <div className="space-y-3">
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700">
                Brand Voice
              </label>
              <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-3">
                <span className="text-gray-500">
                  Professional & Approachable
                </span>
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700">
                Tone Preference
              </label>
              <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-3">
                <span className="text-gray-500">Expert with personality</span>
              </div>
            </div>
          </div>
        )}

        {step.number === "04" && (
          <div className="space-y-3">
            <div className="rounded-lg border border-gray-200 bg-gray-50 p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-sm font-medium text-gray-700">
                  Tuning Progress
                </span>
                <span className="text-sm text-gray-500">85%</span>
              </div>
              <div className="h-2 rounded-full bg-gray-200">
                <div className="h-2 w-4/5 rounded-full bg-gradient-to-r from-[#9153C5] to-[#7C3AED]"></div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Description */}
      <p className="mb-6 text-sm leading-relaxed text-gray-600">
        {step.description}
      </p>

      {/* Features */}
      <div className="space-y-2">
        {step.features.map((feature, featureIndex) => (
          <div key={featureIndex} className="flex items-center gap-3">
            <div className="h-1.5 w-1.5 flex-shrink-0 rounded-full bg-[#9153C5]" />
            <span className="text-sm text-gray-600">{feature}</span>
          </div>
        ))}
      </div>

      {/* Hover Button */}
      <div className="absolute right-8 bottom-8 left-8 translate-y-4 opacity-0 transition-all duration-300 ease-out group-hover:translate-y-0 group-hover:opacity-100">
        <button className="w-full rounded-xl bg-gradient-to-r from-[#9153C5] to-[#7C3AED] py-3 text-sm font-semibold text-white shadow-lg transition-all duration-200 hover:shadow-xl">
          {step.number === "01" && "Schedule Demo"}
          {step.number === "02" && "Start Checkout"}
          {step.number === "03" && "Begin Interview"}
          {step.number === "04" && "Start Tuning"}
        </button>
      </div>
    </div>
  )

  // Component for vertical column with two stacked boxes
  const VerticalColumn = ({
    topStep,
    bottomStep,
  }: {
    topStep: Step
    bottomStep: Step
  }) => (
    <div className="flex-1 space-y-8">
      <StepBox step={topStep} />
      <StepBox step={bottomStep} />
    </div>
  )

  return (
    <section className="bg-white py-16">
      <div className="mx-auto max-w-6xl px-6 lg:px-8">
        {/* Header */}
        <div className="mb-16 text-center">
          <p className="mb-2 pb-2 text-left font-medium text-[#9153C5] sm:pb-0 sm:text-center">
            4-Week White-Glove Process
          </p>
          <h2 className="pb-3 text-3xl font-bold tracking-tight text-black sm:pb-2 sm:text-4xl">
            The first AI social agent that sounds like a human
          </h2>
          <p className="mx-auto mt-3 mb-12 max-w-2xl text-lg text-gray-500">
            Our human-in-the-loop process creates a 1:1 digital twin that
            captures your unique voice, personality, and expertise. No more
            robotic posts.
          </p>
        </div>

        {/* Off-centered Grid Layout */}
        <div className="space-y-8 lg:space-y-0">
          {/* Mobile: Vertical Stack */}
          <div className="flex flex-col gap-8 lg:hidden">
            {steps.map((step, index) => (
              <StepBox key={step.number} step={step} />
            ))}
          </div>

          {/* Desktop: 2x2 Grid */}
          <div className="hidden lg:grid lg:grid-cols-2 lg:gap-8">
            {steps.map((step, index) => (
              <StepBox key={step.number} step={step} />
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

export default SectionOnboarding

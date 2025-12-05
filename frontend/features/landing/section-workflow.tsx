"use client"

import { cn } from "@/utils/ui/utils"
import { CircleCheckBigIcon } from "lucide-react"
import { motion } from "motion/react"
import React, { memo, useEffect, useMemo, useState } from "react"

const WorkflowCard = memo(
  ({
    title,
    items,
    delay = 0,
    children,
  }: {
    title: string
    items: string[]
    delay?: number
    children?: React.ReactNode
  }) => {
    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        transition={{ delay, duration: 0.3 }}
        viewport={{ once: true, margin: "-100px" }}
        className="bg-background relative z-10 w-full rounded-lg border sm:w-[320px]"
      >
        <div className="flex items-center justify-between border-b border-zinc-300 p-3 dark:border-zinc-800">
          <span className="text-base font-medium text-zinc-800 sm:text-lg dark:text-zinc-200">
            {title}
          </span>
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            whileInView={{ opacity: 1, scale: 1 }}
            transition={{ delay: delay + 0.3 }}
            viewport={{ once: true }}
          >
            <CircleCheckBigIcon className="h-5 w-5 text-green-600/60" aria-hidden="true" />
          </motion.div>
        </div>

        {children && (
          <div className="border-b border-zinc-300 p-3 dark:border-zinc-800">{children}</div>
        )}

        <div className="space-y-2 p-3">
          {items.map((item, index) => (
            <motion.div
              key={item}
              initial={{ opacity: 0, x: -10 }}
              whileInView={{ opacity: 1, x: 0 }}
              transition={{ delay: delay + 0.05 * (index + 1) }}
              viewport={{ once: true }}
              className="flex items-center gap-2"
            >
              <div className="h-1.5 w-1.5 flex-shrink-0 rounded-full bg-zinc-700" />
              <span className="text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                {item}
              </span>
            </motion.div>
          ))}
        </div>
      </motion.div>
    )
  },
)

WorkflowCard.displayName = "WorkflowCard"

const Connector = memo(
  ({
    delay = 0,
    vertical = false,
    className = "",
  }: {
    delay?: number
    vertical?: boolean
    className?: string
  }) => {
    return (
      <div
        className={cn(
          "relative",
          vertical ? "h-12 w-[2px]" : "hidden h-[2px] w-12 lg:block",
          className,
        )}
      >
        <motion.div
          initial={{ scaleX: vertical ? 1 : 0, scaleY: vertical ? 0 : 1 }}
          whileInView={{ scaleX: 1, scaleY: 1 }}
          transition={{ delay, duration: 0.2 }}
          viewport={{ once: true }}
          className="absolute inset-0 bg-gradient-to-r from-zinc-200 to-zinc-100 dark:from-zinc-600 dark:to-zinc-700"
          style={{ transformOrigin: vertical ? "50% 0%" : "0% 50%" }}
        />
      </div>
    )
  },
)

Connector.displayName = "Connector"

const DotPattern = memo(() => {
  const dots = useMemo(() => {
    const result = []
    const spacing = 16
    const rows = 100
    const cols = 200 // Increased columns for wider screens

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        result.push(
          <circle
            key={`${row}-${col}`}
            cx={1 + col * spacing}
            cy={1 + row * spacing}
            r="1"
            fill="currentColor"
            className="text-neutral-400/80"
          />,
        )
      }
    }
    return result
  }, [])

  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[-10] h-full w-full"
      viewBox={`0 0 ${200 * 16} ${100 * 16}`}
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <radialGradient id="workflow-gradient">
          <stop offset="0%" stopColor="currentColor" stopOpacity="1" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </radialGradient>
      </defs>
      {dots}
    </svg>
  )
})

DotPattern.displayName = "DotPattern"

// Twitter/LinkedIn Component
const PlatformSelector = () => {
  const [selectedPlatform, setSelectedPlatform] = useState<"twitter" | "linkedin">("twitter")

  return (
    <div className="space-y-2">
      <label className="text-foreground-secondary mb-2 block text-xs font-medium sm:text-sm">
        Select Client Platform
      </label>
      <div className="grid grid-cols-2 gap-2">
        <div
          onClick={() => setSelectedPlatform("twitter")}
          className={`cursor-pointer rounded-lg border px-2 py-2.5 text-center transition-all sm:px-3 sm:py-3 ${
            selectedPlatform === "twitter"
              ? "border-primary bg-primary/5 hover:bg-primary/10"
              : "border-border bg-accent-background hover:bg-muted"
          }`}
        >
          <svg
            className={`mx-auto mb-1 h-6 w-6 transition-colors sm:h-8 sm:w-8 ${
              selectedPlatform === "twitter" ? "text-primary" : "text-muted-foreground"
            }`}
            viewBox="0 0 24 24"
            fill="currentColor"
          >
            <path d="M22.46 6c-.85.38-1.75.65-2.7.77a4.74 4.74 0 002.07-2.63 9.42 9.42 0 01-3 1.15 4.72 4.72 0 00-8.04 4.3A13.4 13.4 0 011.05 4.58a4.7 4.7 0 001.46 6.3 4.68 4.68 0 01-2.14-.59v.06a4.72 4.72 0 003.79 4.63 4.73 4.73 0 01-2.13.08 4.73 4.73 0 004.41 3.28A9.46 9.46 0 010 20.29a13.35 13.35 0 007.24 2.12c8.69 0 13.44-7.2 13.44-13.44l-.02-.61A9.6 9.6 0 0024 4.59a9.32 9.32 0 01-2.74.75 4.74 4.74 0 002.08-2.62z" />
          </svg>
          <div
            className={`text-xs font-medium transition-colors sm:text-sm ${
              selectedPlatform === "twitter" ? "text-primary" : "text-muted-foreground"
            }`}
          >
            Twitter
          </div>
        </div>
        <div
          onClick={() => setSelectedPlatform("linkedin")}
          className={`cursor-pointer rounded-lg border px-2 py-2.5 text-center transition-all sm:px-3 sm:py-3 ${
            selectedPlatform === "linkedin"
              ? "border-primary bg-primary/5 hover:bg-primary/10"
              : "border-border bg-accent-background hover:bg-muted"
          }`}
        >
          <svg
            className={`mx-auto mb-1 h-6 w-6 transition-colors sm:h-8 sm:w-8 ${
              selectedPlatform === "linkedin" ? "text-primary" : "text-muted-foreground"
            }`}
            viewBox="0 0 24 24"
            fill="currentColor"
          >
            <path d="M20.5 2h-17A1.5 1.5 0 002 3.5v17A1.5 1.5 0 003.5 22h17a1.5 1.5 0 001.5-1.5v-17A1.5 1.5 0 0020.5 2zM8 19H5v-9h3zM6.5 8.25A1.75 1.75 0 118.3 6.5a1.78 1.78 0 01-1.8 1.75zM19 19h-3v-4.74c0-1.42-.6-1.93-1.38-1.93A1.74 1.74 0 0013 14.19a.66.66 0 000 .14V19h-3v-9h2.9v1.3a3.11 3.11 0 012.7-1.4c1.55 0 3.36.86 3.36 3.66z" />
          </svg>
          <div
            className={`text-xs font-medium transition-colors sm:text-sm ${
              selectedPlatform === "linkedin" ? "text-primary" : "text-muted-foreground"
            }`}
          >
            LinkedIn
          </div>
        </div>
      </div>
    </div>
  )
}

// Chat Component
const ChatWithTwin = () => (
  <div className="space-y-2">
    <label className="text-foreground-secondary mb-2 block text-xs font-medium sm:text-sm">
      Train Client Persona
    </label>
    <div className="border-border bg-accent-background rounded-lg border p-2.5 sm:p-3">
      <div className="space-y-2">
        <div className="flex items-start gap-2">
          <div className="bg-primary/20 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full">
            <span className="text-primary text-xs font-medium">You</span>
          </div>
          <div className="bg-muted rounded-lg px-2.5 py-1.5 text-xs sm:px-3 sm:py-2 sm:text-sm">
            What makes your client unique?
          </div>
        </div>
        <div className="flex items-start justify-end gap-2">
          <div className="bg-primary/10 max-w-[80%] rounded-lg px-2.5 py-1.5 text-xs sm:px-3 sm:py-2 sm:text-sm">
            I help businesses scale...
          </div>
          <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-[#9153C5]">
            <span className="text-xs font-medium text-white">AI</span>
          </div>
        </div>
      </div>
    </div>
  </div>
)

// Twitter Connect Component
const TwitterConnect = () => (
  <div className="space-y-2">
    <label className="text-foreground-secondary mb-2 block text-xs font-medium sm:text-sm">
      Connect Client Account
    </label>
    <div className="border-border bg-accent-background rounded-lg border p-2.5 sm:p-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1DA1F2]/10">
            <svg className="h-5 w-5 text-[#1DA1F2]" fill="currentColor" viewBox="0 0 24 24">
              <path d="M22.46 6c-.85.38-1.75.65-2.7.77a4.74 4.74 0 002.07-2.63 9.42 9.42 0 01-3 1.15 4.72 4.72 0 00-8.04 4.3A13.4 13.4 0 011.05 4.58a4.7 4.7 0 001.46 6.3 4.68 4.68 0 01-2.14-.59v.06a4.72 4.72 0 003.79 4.63 4.73 4.73 0 01-2.13.08 4.73 4.73 0 004.41 3.28A9.46 9.46 0 010 20.29a13.35 13.35 0 007.24 2.12c8.69 0 13.44-7.2 13.44-13.44l-.02-.61A9.6 9.6 0 0024 4.59a9.32 9.32 0 01-2.74.75 4.74 4.74 0 002.08-2.62z" />
            </svg>
          </div>
          <div>
            <div className="text-xs font-medium sm:text-sm">@clientaccount</div>
            <div className="text-muted-foreground text-[10px] sm:text-xs">Ready to connect</div>
          </div>
        </div>
        <button className="bg-primary hover:bg-primary/90 rounded-md px-3 py-1 text-xs font-medium text-white transition-colors">
          Connect
        </button>
      </div>
    </div>
  </div>
)

// Deploy & Scale Component
const DeployScale = () => (
  <div className="space-y-2">
    <label className="text-foreground-secondary mb-2 block text-xs font-medium sm:text-sm">
      Client Persona Status
    </label>
    <div className="border-border bg-accent-background rounded-lg border p-2.5 sm:p-3">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="h-2 w-2 animate-pulse rounded-full bg-green-500"></div>
          <span className="text-foreground text-xs font-medium sm:text-sm">Active</span>
        </div>
        <span className="text-muted-foreground text-[10px] sm:text-xs">24/7 Operation</span>
      </div>
      <div className="grid grid-cols-3 gap-2 text-center">
        <div>
          <div className="text-primary text-base font-semibold sm:text-lg">247</div>
          <div className="text-muted-foreground text-[10px] sm:text-xs">Posts</div>
        </div>
        <div>
          <div className="text-primary text-base font-semibold sm:text-lg">1.2k</div>
          <div className="text-muted-foreground text-[10px] sm:text-xs">Engagements</div>
        </div>
        <div>
          <div className="text-primary text-base font-semibold sm:text-lg">89%</div>
          <div className="text-muted-foreground text-[10px] sm:text-xs">Growth</div>
        </div>
      </div>
    </div>
  </div>
)

export default function SectionWorkflow() {
  const [shouldAnimate, setShouldAnimate] = useState(false)

  useEffect(() => {
    // Check if we navigated here with a hash
    if (window.location.hash === "#workflow") {
      // Small delay to ensure the scroll has completed
      setTimeout(() => {
        setShouldAnimate(true)
      }, 100)
    } else {
      setShouldAnimate(true)
    }
  }, [])

  const workflowSteps = [
    {
      title: "Onboard Client",
      items: [
        "Select LinkedIn or Twitter",
        "AI-powered voice analysis",
        "Upload client content samples",
        "Instant persona creation",
      ],
      component: <PlatformSelector />,
    },
    {
      title: "Train Client Persona",
      items: [
        "Live chat with client's AI persona",
        "Brand voice slider controls",
        "Client approval workflows",
      ],
      component: <ChatWithTwin />,
    },
    {
      title: "Connect Client Accounts",
      items: [
        "Secure client platform connection",
        "Enterprise-grade security",
        "Multi-client account support",
        "OAuth authentication",
      ],
      component: <TwitterConnect />,
    },
    {
      title: "Deploy & Deliver Results",
      items: [
        "24/7 autonomous client growth",
        "Deploy across client portfolio",
        "Agent-specific analytics dashboard",
      ],
      component: <DeployScale />,
    },
  ]

  return (
    <section id="workflow" className="z-10 pt-6 pb-12 sm:pt-6 sm:pb-6 lg:pt-8 lg:pb-8">
      <div className="bg-background-secondary flex w-full flex-col items-center px-4 sm:px-6 lg:px-0">
        <motion.div
          className="relative z-10 my-8 flex max-w-screen-lg flex-col items-center text-center lg:my-12"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          viewport={{ once: true, margin: "-100px" }}
        >
          <p className="text-primary mb-2 text-sm font-medium sm:text-base">
            Simple 4-Step Process
          </p>
          <h3 className="mb-4 text-3xl font-medium tracking-tight text-balance sm:text-4xl md:text-5xl lg:text-6xl">
            From Client Onboarding to Digital Persona in Minutes
          </h3>
          <p className="text-muted-foreground text-base !leading-7 sm:text-lg sm:!leading-8 md:text-xl">
            Create, train, and deploy authentic digital personas for each client that sound exactly
            like them. No technical skills required - follow our guided process to automate client
            social presence and deliver measurable results.
          </p>
        </motion.div>
      </div>

      <div className="relative flex min-h-[1200px] items-center justify-center overflow-hidden rounded-xl p-4 py-12 sm:min-h-[600px] sm:p-8 sm:py-16 lg:py-32">
        <DotPattern />

        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: shouldAnimate ? 1 : 0 }}
          animate={shouldAnimate ? { opacity: 1 } : {}}
          transition={{ duration: 0.5 }}
          viewport={{ once: true, margin: "-100px" }}
          className="relative z-10 flex flex-col flex-wrap items-center justify-center gap-3 sm:gap-4 lg:flex-row"
        >
          <WorkflowCard title={workflowSteps[0].title} items={workflowSteps[0].items} delay={0}>
            {workflowSteps[0].component}
          </WorkflowCard>
          <Connector delay={0.5} />
          <Connector delay={0.5} vertical className="lg:hidden" />
          <WorkflowCard title={workflowSteps[1].title} items={workflowSteps[1].items} delay={0.7}>
            {workflowSteps[1].component}
          </WorkflowCard>
          <Connector delay={1.2} />
          <Connector delay={1.2} vertical className="lg:hidden" />
          <WorkflowCard title={workflowSteps[2].title} items={workflowSteps[2].items} delay={1.4}>
            {workflowSteps[2].component}
          </WorkflowCard>
          <Connector delay={1.9} />
          <Connector delay={1.9} vertical className="lg:hidden" />
          <WorkflowCard title={workflowSteps[3].title} items={workflowSteps[3].items} delay={2.1}>
            {workflowSteps[3].component}
          </WorkflowCard>
        </motion.div>
      </div>
    </section>
  )
}

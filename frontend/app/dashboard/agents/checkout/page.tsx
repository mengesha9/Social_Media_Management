import SignoutButton from "@/components/custom/sign-out-button"
import SquibIcon from "@/components/interface/squib-icon"
import Link from "next/link"
import React from "react"
import "@/styles/auth-styles.css"
import AgentTrialCheckout from "@/features/agent/agent-checkout/agent-trial-checkout"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { notFound } from "next/navigation"
import HoverArrow from "@/components/custom/hover-arrow"

export default async function AgentCheckoutPage() {
  const { data: user, error } = await getUserInfo()

  if (error || !user) {
    notFound()
  }

  // If user already has a paid plan, redirect to agents
  if (user.plan === "standard" || user.plan === "pro" || user.plan === "trial") {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <h2 className="mb-2 text-xl font-semibold">Already Subscribed</h2>
          <p className="text-muted-foreground mb-4">You already have an active subscription.</p>
          <Link href="/dashboard/agents" className="text-primary hover:underline">
            Go to Agents
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="relative mx-auto flex min-h-screen w-full flex-col overflow-hidden px-8 py-6">
      <nav className="mx-auto flex w-full max-w-7xl items-center justify-between">
        <Link href="/dashboard/agents" className="group/arrow -ml-6.5 flex w-fit items-center gap-2 px-2 py-2">
          <HoverArrow
            className="text-muted-foreground/50 group-hover/arrow:text-muted-foreground rotate-180"
            overrideGroupName
          />
          <SquibIcon className="xs:w-26 w-22" />
        </Link>
        <div className="hidden items-center gap-2 sm:flex">
          <SignoutButton />
        </div>
      </nav>

      <div className="mt-16 flex flex-col items-center gap-2">
        <h3 className="text-center text-2xl font-semibold">
          Start Your Agent with 3-Day Free Trial
        </h3>
        <p className="text-muted-foreground max-w-[520px] text-center text-base">
          Try your AI agent risk-free for 3 days, then continue with our monthly plan. Cancel
          anytime during the trial period.
        </p>
      </div>

      <div className="mx-auto mt-12 w-full max-w-7xl px-6">
        <AgentTrialCheckout user={user} />
      </div>

      <div className="auth-gradient-grid absolute top-0 left-0 h-screen w-screen" />
    </div>
  )
}

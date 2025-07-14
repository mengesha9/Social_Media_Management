import SignoutButton from "@/components/custom/sign-out-button"
import SquibIcon from "@/components/interface/squib-icon"
import Link from "next/link"
import React from "react"
import "@/styles/auth-styles.css"
import AgentTrialCheckout from "@/features/agent/agent-checkout/agent-trial-checkout"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { notFound } from "next/navigation"

export default async function AgentCheckoutPage() {
  const { data: user, error } = await getUserInfo()

  if (error || !user) {
    notFound()
  }

  // If user already has a paid plan, redirect to agents
  if (user.plan === "monthly" || user.plan === "trial") {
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
    <div className="relative mx-auto flex min-h-screen max-w-screen-xl flex-col overflow-hidden px-4 py-6">
      <nav className="flex items-center justify-between">
        <div className="flex flex-col">
          <Link href="/">
            <SquibIcon className="w-25" />
          </Link>
        </div>
        <div className="hidden items-center gap-2 sm:flex">
          <SignoutButton />
        </div>
      </nav>

      <div className="mt-24 flex flex-col items-center gap-2">
        <h3 className="text-center text-2xl font-semibold">
          Start Your Agent with 3-Day Free Trial
        </h3>
        <p className="text-muted-foreground max-w-[520px] text-center text-base">
          Try your AI agent risk-free for 3 days, then continue with our monthly plan. Cancel
          anytime during the trial period.
        </p>
      </div>

      <div className="mx-auto mt-24 w-full max-w-md">
        <AgentTrialCheckout user={user} />
      </div>

      <div className="auth-gradient-grid absolute top-0 left-0 h-screen w-screen" />
    </div>
  )
}

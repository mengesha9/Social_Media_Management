import SignoutButton from "@/components/custom/sign-out-button"
import SquibIcon from "@/components/interface/squib-icon"
import Link from "next/link"
import React from "react"
import "@/styles/auth-styles.css"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { notFound, redirect } from "next/navigation"
import HoverArrow from "@/components/custom/hover-arrow"
import AdditionalAgentCheckout from "@/features/agent/agent-checkout/additional-agent-checkout"

export default async function AdditionalAgentCheckoutPage() {
  const { data: user, error } = await getUserInfo()

  if (error || !user) {
    notFound()
  }

  // Only pro users can access this page
  if (user.plan !== "pro") {
    redirect("/dashboard/agents")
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
          Add More Concurrent Agents
        </h3>
        <p className="text-muted-foreground max-w-[520px] text-center text-base">
          Run multiple AI agents simultaneously. Each additional agent slot allows you to run one more agent concurrently.
        </p>
      </div>

      <div className="mx-auto mt-12 w-full max-w-4xl px-6">
        <AdditionalAgentCheckout user={user} />
      </div>

      <div className="auth-gradient-grid absolute top-0 left-0 h-screen w-screen" />
    </div>
  )
}
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { AlertCircle, Sparkles } from "lucide-react"
import Link from "next/link"

interface AgentLimitBannerProps {
  currentCount: number
  limit: number
  plan: string
}

export function AgentLimitBanner({ currentCount, limit, plan }: AgentLimitBannerProps) {
  const isAtLimit = currentCount >= limit
  const isNearLimit = currentCount >= limit * 0.8 // Show warning at 80% capacity

  if (!isNearLimit) return null

  const getUpgradeMessage = () => {
    if (plan === "free") {
      return {
        title: "Free Plan Limit",
        description:
          "Upgrade to Standard or Pro to create more agents and unlock advanced features.",
        buttonText: "View Plans",
        href:
          process.env.NEXT_PUBLIC_USE_FLOWGLAD === "true"
            ? "/dashboard/agents/checkout-new"
            : "/dashboard/agents/checkout",
      }
    } else if (plan === "standard") {
      return {
        title: "Standard Plan Limit",
        description: "Upgrade to Pro for up to 10 agents, unlimited actions, and AI scheduling.",
        buttonText: "Upgrade to Pro",
        href: "/dashboard/settings/subscription",
      }
    } else if (plan === "pro") {
      return {
        title: "Pro Plan Limit Reached",
        description:
          "You've reached the Pro plan limit of 10 agents. Contact our sales team for additional agents.",
        buttonText: "Contact Sales",
        href: "mailto:jack@squiblabs.ai?subject=Additional%20Agents%20Request",
        target: "_blank",
      }
    }
    return null
  }

  const message = getUpgradeMessage()
  if (!message) return null

  return (
    <Alert className="bg-muted/50 border-muted-foreground/20 py-4">
      <AlertTitle className="mb-2 flex items-center justify-between">
        <span className="text-base font-medium">
          {message.title} ({currentCount}/{limit} agents)
        </span>
        {plan !== "pro" && (
          <Link href={message.href}>
            <Button size="sm" variant="secondary" className="ml-4">
              <Sparkles className="mr-1 h-4 w-4" />
              {message.buttonText}
            </Button>
          </Link>
        )}
      </AlertTitle>
      <AlertDescription className="text-muted-foreground">
        {message.description}
        {plan === "pro" && (
          <div className="mt-3">
            <a
              href={message.href}
              className="text-primary hover:text-primary/80 underline underline-offset-2"
            >
              {message.buttonText}
            </a>
          </div>
        )}
      </AlertDescription>
    </Alert>
  )
}

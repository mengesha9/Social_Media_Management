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
        description: "Upgrade to Standard or Pro to create more agents and unlock advanced features.",
        buttonText: "View Plans",
        href: "/dashboard/agents/checkout"
      }
    } else if (plan === "standard") {
      return {
        title: "Standard Plan Limit", 
        description: "Upgrade to Pro for up to 10 agents, unlimited actions, and AI scheduling.",
        buttonText: "Upgrade to Pro",
        href: "/dashboard/agents/checkout"
      }
    } else if (plan === "pro") {
      return {
        title: "Pro Plan Limit Reached",
        description: "You've reached the Pro plan limit of 10 agents. Contact our sales team for additional agents.",
        buttonText: "Contact Sales",
        href: "mailto:sales@squib.ai?subject=Additional%20Agents%20Request"
      }
    }
    return null
  }
  
  const message = getUpgradeMessage()
  if (!message) return null
  
  return (
    <Alert className={`mb-6 ${isAtLimit ? 'border-orange-500' : 'border-yellow-500'}`}>
      <AlertCircle className={`h-4 w-4 ${isAtLimit ? 'text-orange-500' : 'text-yellow-500'}`} />
      <AlertTitle className="flex items-center justify-between">
        <span>{message.title} ({currentCount}/{limit} agents)</span>
        {plan !== "pro" && (
          <Link href={message.href}>
            <Button size="sm" variant="outline" className="ml-4">
              <Sparkles className="h-4 w-4 mr-1" />
              {message.buttonText}
            </Button>
          </Link>
        )}
      </AlertTitle>
      <AlertDescription>
        {message.description}
        {plan === "pro" && (
          <div className="mt-2">
            <a href={message.href} className="text-primary underline underline-offset-2 hover:text-primary/80">
              {message.buttonText}
            </a>
          </div>
        )}
      </AlertDescription>
    </Alert>
  )
}
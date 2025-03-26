import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { PlanType } from "@/hooks/subscription/types"
import { ArrowRightIcon, BoltIcon, DocumentTextIcon } from "@heroicons/react/24/outline"

interface PlanDetailsProps {
  plan: string
  agents?: number
  onUpdatePlan: (type: PlanType) => Promise<void>
}

export default function PlanDetails({
  plan,
  agents,
  onUpdatePlan,
}: PlanDetailsProps) {
  // Define plan details based on plan type
  const planDetails: Record<string, {
    title: string
    subtitle: string
    templateLimit: number
    agentLimit: number | null
    cost: string
    hourLimit: number | null
    bgColor: string
    icon: React.ReactNode
  }> = {
    starter: {
      title: "Free",
      subtitle:
        "You are currently on the Free plan. Upgrade to get more templates and agent access.",
      templateLimit: 1,
      agentLimit: 0,
      cost: "$0",
      hourLimit: null,
      bgColor: "bg-gray-50",
      icon: <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center">
        <span className="text-gray-600 font-semibold">F</span>
      </div>
    },
    basic: {
      title: "Hourly",
      subtitle:
        "You are currently on the Hourly plan. $17/hr with 40 hours/week limit. Base fee of $50.",
      templateLimit: 5,
      agentLimit: 1,
      cost: "$17/hr + $50 base",
      hourLimit: 40,
      bgColor: "bg-blue-50",
      icon: <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center">
        <BoltIcon className="w-4 h-4 text-blue-600" />
      </div>
    },
    growth: {
      title: "Monthly",
      subtitle: "You are currently on the Monthly plan with fixed pricing. $2,000/month with unlimited hours.",
      templateLimit: 20,
      agentLimit: null, // Unlimited based on payment
      cost: "$2,000/mo + $750/agent",
      hourLimit: null, // Unlimited
      bgColor: "bg-green-50",
      icon: <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center">
        <span className="text-green-600 font-semibold">∞</span>
      </div>
    },
  }

  // Override the agent limit for growth plan if agents prop is provided
  const currentAgentLimit = plan === "growth" && agents !== undefined 
    ? agents 
    : planDetails[plan]?.agentLimit || 0;
    
  const currentPlan = planDetails[plan] || planDetails.starter;

  return (
    <Card className="w-full">
      <CardHeader className={`pb-3 ${currentPlan.bgColor}`}>
        <div className="flex items-center gap-3">
          {currentPlan.icon}
          <div>
            <CardTitle className="text-xl">{currentPlan.title} Plan</CardTitle>
            <p className="text-sm font-medium mt-1">{currentPlan.cost}</p>
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-4 space-y-4">
        <p className="text-sm text-gray-600">{currentPlan.subtitle}</p>
        
        <div className="grid grid-cols-3 gap-4">
          <div className="border border-gray-200 p-4 rounded-md">
            <div className="flex items-center gap-2 mb-1">
              <DocumentTextIcon className="w-4 h-4 text-gray-500" />
              <p className="text-sm font-medium text-gray-600">Templates</p>
            </div>
            <p className="text-2xl font-medium text-gray-900 flex items-end">
              {planDetails[plan]?.templateLimit || 0}
              <span className="text-sm font-normal text-gray-500 ml-1 mb-1">
                limit
              </span>
            </p>
          </div>
          <div className="border border-gray-200 p-4 rounded-md">
            <div className="flex items-center gap-2 mb-1">
              <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
              <p className="text-sm font-medium text-gray-600">Agents</p>
            </div>
            <p className="text-2xl font-medium text-gray-900 flex items-end">
              {currentAgentLimit === 0 ? "None" : currentAgentLimit}
              {plan === "growth" && (
                <span className="text-sm font-normal text-gray-500 ml-1 mb-1">
                  + $750 each
                </span>
              )}
            </p>
          </div>
          <div className="border border-gray-200 p-4 rounded-md">
            <div className="flex items-center gap-2 mb-1">
              <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <p className="text-sm font-medium text-gray-600">Hours</p>
            </div>
            <p className="text-2xl font-medium text-gray-900 flex items-end">
              {currentPlan.hourLimit === null ? (
                <>
                  ∞
                  <span className="text-sm font-normal text-gray-500 ml-1 mb-1">
                    unlimited
                  </span>
                </>
              ) : currentPlan.hourLimit === 0 ? (
                "None"
              ) : (
                <>
                  {currentPlan.hourLimit}
                  <span className="text-sm font-normal text-gray-500 ml-1 mb-1">
                    /week
                  </span>
                </>
              )}
            </p>
          </div>
        </div>
        
        <div className="flex flex-col sm:flex-row gap-2 pt-2">
          <Button
            variant="outline"
            className="w-full sm:w-auto"
            onClick={() => onUpdatePlan(PlanType.HOURLY)}
          >
            Switch to Hourly <BoltIcon className="w-4 h-4 ml-2" />
          </Button>
          <Button
            variant="primary"
            className="w-full sm:w-auto"
            onClick={() => onUpdatePlan(PlanType.MONTHLY)}
          >
            Switch to Monthly <ArrowRightIcon className="w-4 h-4 ml-2" />
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

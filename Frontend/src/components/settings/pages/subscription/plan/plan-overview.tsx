import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { ClockIcon, CurrencyDollarIcon, DocumentTextIcon, ExclamationTriangleIcon, XCircleIcon } from "@heroicons/react/24/outline"

interface PlanOverviewProps {
  plan: string
  stats?: {
    totalCost?: number
    hoursUsed?: number
    hoursLimit?: number
  }
  remainingDays?: number | null
  onCancelSubscription?: () => Promise<void>
  templates?: {
    count: number
    limit: number
  }
  isCancelled?: boolean
}

export default function PlanOverview({
  plan,
  stats,
  remainingDays,
  onCancelSubscription,
  templates,
  isCancelled
}: PlanOverviewProps) {
  const getPlanName = (planId: string): string => {
    const planNames: Record<string, string> = {
      starter: "Starter (Free)",
      basic: "Basic (Hourly)",
      growth: "Growth (Monthly)",
    }

    return planNames[planId] || planId
  }

  const formatCurrency = (amount?: number): string => {
    if (amount === undefined) return "$0.00"
    return new Intl.NumberFormat('en-US', { 
      style: 'currency', 
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(amount)
  }
  
  // Determine plan status badges
  const getBadgeForPlan = () => {
    if (isCancelled) {
      return <Badge variant="destructive" className="ml-2">Cancelled</Badge>
    }
    
    switch(plan) {
      case 'starter':
        return <Badge variant="outline" className="ml-2">Free</Badge>
      case 'basic':
        return <Badge variant="secondary" className="ml-2">Pay-as-you-go</Badge>
      case 'growth':
        return <Badge variant="default" className="ml-2">Premium</Badge>
      default:
        return null
    }
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center">
          Current Plan
          {getBadgeForPlan()}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <h2 className="text-2xl font-bold">{getPlanName(plan)}</h2>
        
        {isCancelled && (
          <div className="rounded-md border border-yellow-300 bg-yellow-50 p-3">
            <div className="flex">
              <div className="flex-shrink-0">
                <ExclamationTriangleIcon className="h-5 w-5 text-yellow-400" aria-hidden="true" />
              </div>
              <div className="ml-3">
                <h3 className="text-sm font-medium text-yellow-800">Subscription Cancelled</h3>
                <div className="mt-2 text-sm text-yellow-700">
                  <p>
                    Your subscription has been cancelled but will remain active until the end of the billing period
                    {remainingDays !== null && remainingDays !== undefined ? ` (${remainingDays} days remaining)` : ''}.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
        
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {stats.totalCost !== undefined && (
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center">
                  <CurrencyDollarIcon className="w-4 h-4 text-blue-600" />
                </div>
                <div>
                  <p className="text-sm text-gray-500">Total Cost</p>
                  <p className="font-medium">{formatCurrency(stats.totalCost)}</p>
                </div>
              </div>
            )}
            
            {stats.hoursUsed !== undefined && (
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center">
                  <ClockIcon className="w-4 h-4 text-green-600" />
                </div>
                <div>
                  <p className="text-sm text-gray-500">Hours</p>
                  <p className="font-medium">
                    {stats.hoursUsed} / {stats.hoursLimit === 0 ? "∞" : stats.hoursLimit}
                  </p>
                </div>
              </div>
            )}
            
            {templates && (
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-purple-100 flex items-center justify-center">
                  <DocumentTextIcon className="w-4 h-4 text-purple-600" />
                </div>
                <div>
                  <p className="text-sm text-gray-500">Templates</p>
                  <p className="font-medium">
                    {templates.count} / {templates.limit}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
        
        {remainingDays !== null && remainingDays !== undefined && !isCancelled && (
          <div className="rounded-md border border-yellow-200 bg-yellow-50 p-3 mt-3">
            <p className="text-yellow-800 text-sm flex items-center">
              <ClockIcon className="w-4 h-4 mr-2 text-yellow-600" />
              Your subscription will end in {remainingDays} days
            </p>
          </div>
        )}
      </CardContent>
      
      {onCancelSubscription && !isCancelled && (
        <CardFooter className="pt-0">
          <Button 
            variant="outline" 
            className="text-red-600 hover:text-red-700 border-red-200 hover:border-red-300 hover:bg-red-50"
            onClick={onCancelSubscription}
          >
            <XCircleIcon className="w-4 h-4 mr-2" /> 
            Cancel Subscription
          </Button>
        </CardFooter>
      )}
    </Card>
  )
}

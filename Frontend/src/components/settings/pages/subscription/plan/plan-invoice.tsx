import Separator from "@/components/interface/separator/separator"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { FormattedHourlyUsage, Stats } from "@/hooks/subscription/types"
import { DocumentTextIcon } from "@heroicons/react/24/outline"
import { useEffect, useState } from "react"

interface PlanInvoiceProps {
  nextPaymentDate?: Date
  testimonial?: string[]
  hourlyUsage?: FormattedHourlyUsage | null
  stats?: Stats
  templates?: {
    count: number
    limit: number
  }
}

export default function PlanInvoice({
  nextPaymentDate,
  testimonial = [],
  hourlyUsage,
  stats,
  templates
}: PlanInvoiceProps) {
  const [invoice, setInvoice] = useState<string[]>(testimonial || [])
  
  useEffect(() => {
    setInvoice(testimonial || [])
  }, [testimonial])

  if (invoice?.length === 0 && !nextPaymentDate && !hourlyUsage && !stats) {
    return null
  }
  
  // Format currency function
  const formatCurrency = (amount: number, currency = "USD") => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
    }).format(amount)
  }
  
  // Format percentage
  const formatPercentage = (value?: number) => {
    if (value === undefined) return "0%"
    return `${Math.round(value)}%`
  }
  
  // Format date
  const formatDate = (date?: Date) => {
    if (!date) return "N/A"
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    })
  }

  // Calculate a progress bar value for usage percentage
  const usageProgress = stats?.usagePercentage !== undefined 
    ? Math.min(Math.max(stats.usagePercentage, 0), 100) 
    : 0

  // Calculate template usage percentage for the progress bar
  const templateUsageProgress = templates 
    ? Math.min((templates.count / templates.limit) * 100, 100)
    : 0

  return (
    <Card className="w-full">
      <CardHeader className="pb-2">
        <CardTitle className="text-xl flex justify-between items-center">
          <span>Billing & Usage</span>
          {stats?.usagePercentage !== undefined && (
            <Badge variant={usageProgress > 80 ? "destructive" : usageProgress > 60 ? "default" : "secondary"}>
              {formatPercentage(stats.usagePercentage)} Usage
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Current Billing Period */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <h3 className="text-sm font-medium text-gray-700">Current Billing Period</h3>
            {nextPaymentDate && (
              <span className="text-xs font-medium bg-blue-50 text-blue-700 px-2 py-1 rounded-full">
                Next payment: {formatDate(nextPaymentDate)}
              </span>
            )}
          </div>
          
          <span className="text-xs text-gray-600 block">
            {hourlyUsage?.cycleStartDate ? 
              `${formatDate(hourlyUsage.cycleStartDate)} - ${formatDate(hourlyUsage.cycleEndDate)}` : 
              "Current Period"}
          </span>
          
          {/* Usage metrics */}
          {stats && (
            <div className="grid grid-cols-2 gap-4 mt-3">
              {stats.currentMonthUsage !== undefined && (
                <div className="bg-gray-50 p-3 rounded-lg">
                  <span className="text-xs text-gray-500 block">Current Usage</span>
                  <span className="text-lg font-medium">{formatCurrency(stats.currentMonthUsage)}</span>
                </div>
              )}
              
              {stats.nextBillingAmount !== undefined && (
                <div className="bg-gray-50 p-3 rounded-lg">
                  <span className="text-xs text-gray-500 block">Next Billing</span>
                  <span className="text-lg font-medium">{formatCurrency(stats.nextBillingAmount)}</span>
                </div>
              )}
            </div>
          )}
          
          {stats?.hoursUsed !== undefined && (
            <div className="mt-3 space-y-1">
              <div className="flex justify-between items-center">
                <span className="text-xs text-gray-500">Hours Used</span>
                <span className="text-xs font-medium">
                  {stats.hoursUsed} / {stats.hoursLimit === 0 ? "∞" : stats.hoursLimit}
                </span>
              </div>
              <Progress value={usageProgress} className="h-2" />
            </div>
          )}
          
          {templates && (
            <div className="mt-3 space-y-1">
              <div className="flex justify-between items-center">
                <span className="text-xs text-gray-500">Templates Used</span>
                <span className="text-xs font-medium">
                  {templates.count} / {templates.limit}
                </span>
              </div>
              <Progress 
                value={templateUsageProgress} 
                className={`h-2 ${
                  templateUsageProgress > 80 
                    ? "bg-red-100 [&>div]:bg-red-500" 
                    : templateUsageProgress > 60 
                    ? "bg-yellow-100 [&>div]:bg-yellow-500" 
                    : ""
                }`}
              />
            </div>
          )}
        </div>
        
        <Separator />
        
        {/* Detailed Usage */}
        {hourlyUsage && (
          <div className="space-y-3">
            <h3 className="text-sm font-medium text-gray-700">Detailed Usage</h3>
            
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Total for this period</span>
              <span className="text-md font-semibold">{formatCurrency(hourlyUsage.totalAmount, hourlyUsage.currency)}</span>
            </div>
            
            {hourlyUsage.averageDailyUsage !== undefined && (
              <div className="flex justify-between items-center text-xs text-gray-500">
                <span>Average daily usage</span>
                <span>{formatCurrency(hourlyUsage.averageDailyUsage, hourlyUsage.currency)}</span>
              </div>
            )}
            
            <div className="space-y-2 mt-2">
              {hourlyUsage.periods.map((period, index) => (
                <div key={index} className="bg-gray-50 p-3 rounded-lg">
                  <div className="flex justify-between">
                    <p className="text-sm font-medium">{period.description || `Usage period ${index + 1}`}</p>
                    <p className="text-sm font-medium">{formatCurrency(period.amount, hourlyUsage.currency)}</p>
                  </div>
                  <div className="flex justify-between mt-1">
                    <p className="text-xs text-gray-500">
                      {formatDate(period.startDate)} - {formatDate(period.endDate)}
                    </p>
                    {period.hours > 0 && (
                      <p className="text-xs text-gray-500">{period.hours} hours</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Activity History */}
        {testimonial.length > 0 && (
          <>
            <Separator />
            <div className="space-y-2">
              <h3 className="text-sm font-medium text-gray-700">Recent Activity</h3>
              <div className="border border-gray-200 rounded-md overflow-hidden">
                <ul className="divide-y divide-gray-200 max-h-48 overflow-y-auto">
                  {testimonial.map((item, index) => (
                    <li key={index} className="px-3 py-2 text-sm flex items-center">
                      <span className="w-2 h-2 bg-blue-500 rounded-full mr-2"></span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </>
        )}
        
        {templates && templates.count > 0 && (
          <div className="mt-2 p-3 bg-purple-50 rounded-md flex items-center">
            <DocumentTextIcon className="w-4 h-4 text-purple-500 mr-2" />
            <div>
              <p className="text-sm font-medium text-purple-700">
                {templates.count} Template{templates.count !== 1 && 's'} Active
              </p>
              <p className="text-xs text-purple-600">
                {templates.limit - templates.count} remaining in your plan
              </p>
            </div>
          </div>
        )}
        
        {/* Invoice Actions */}
        <div className="flex flex-col sm:flex-row gap-2 pt-2">
          <Button variant="outline" size="sm" className="w-full sm:w-auto">
            View All Invoices
          </Button>
          <Button variant="outline" size="sm" className="w-full sm:w-auto">
            Download Receipt
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

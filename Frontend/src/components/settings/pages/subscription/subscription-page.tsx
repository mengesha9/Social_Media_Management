"use client"

import SectionLayout from "@/components/layout/section-layout"
import { useSubscription } from "@/hooks/subscription/use-subscription"
import { useToast } from "@/hooks/use-toast"
import { createClient } from "@/lib/utils/supabase/client"
import { ArrowPathIcon } from "@heroicons/react/24/outline"
import { User } from "@supabase/supabase-js"
import { useSearchParams } from "next/navigation"
import { useEffect, useState } from "react"
import DialogReduce from "../dialog/dialog-reduce"
import BillingPanel from "./billing-panel"
import PlanAgents from "./plan/plan-agents"
import PlanDetails from "./plan/plan-details"
import PlanInvoice from "./plan/plan-invoice"
import PlanManagement from "./plan/plan-management"
import PlanOverview from "./plan/plan-overview"
import PlanTemplates from "./plan/plan-templates"

export default function SubscriptionPage() {
  const { toast } = useToast()
  const [user, setUser] = useState<User | null>(null)
  const searchParams = useSearchParams()
  
  useEffect(() => {
    const getUser = async () => {
      const supabase = createClient()
      const { data, error } = await supabase.auth.getUser()
      if (error) {
        toast({
          title: "Error fetching user",
          description: error.message,
          variant: "destructive"
        })
      } else {
        setUser(data.user)
      }
    }
    getUser()
  }, [toast])

  const {
    planDetails,
    isLoading,
    showReduceDialog,
    setShowReduceDialog,
    hourlyUsage,
    remainingDays,
    status,
    isCancelled,
    isPaidPlan,
    
    // Actions
    handleUpdatePlan,
    handleAddAgent,
    handleReduceConfirm,
    handleCancelSubscription,
    updateAgentsAsync,
    getUniqueRenewalDates,
    removeAgent,
    
    // Template management
    addTemplate,
    removeTemplate,
    updateTemplate,
    getTemplateUsagePercentage,
    
    // Additional helper functions
    shouldShowBilling,
  } = useSubscription({ user: user || undefined })

  // Handle subscription success/cancel from Stripe redirect
  useEffect(() => {
    const success = searchParams.get("success")
    const canceled = searchParams.get("canceled")
    
    if (success === "true") {
      // Handle successful subscription
      console.log("Subscription successful")
    } else if (canceled === "true") {
      // Handle canceled subscription
      console.log("Subscription canceled")
    }
  }, [searchParams])

  if (isLoading) {
    return <div className="flex justify-center p-8">Loading...</div>
  }

  return (
    <>
      <DialogReduce
        open={showReduceDialog}
        setOpen={setShowReduceDialog}
        totalAgents={planDetails.agents}
        agents={planDetails.planDetails?.map(agent => ({ 
          id: agent.id, 
          name: agent.name,
          renewalDate: agent.renewalDate 
        })) || []}
        renewDate={getUniqueRenewalDates()}
        recommendedSelection={{
          primaryAgent: planDetails.planDetails?.[0]?.id || null,
          extraAgents: planDetails.planDetails?.slice(1).map(agent => agent.id) || []
        }}
        onConfirm={(selectedAgents, renewalDates) => {
          handleReduceConfirm(selectedAgents, renewalDates || {})
        }}
      />
      <SectionLayout flexDirection="column" gap="md">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-2xl font-bold">Subscription Management</h1>
            <p className="text-gray-600 mt-1">Manage your subscription plan, billing details, and agent allocation</p>
          </div>
        </div>
        
        {isLoading ? (
          <div className="flex items-center justify-center p-16 bg-gray-50 rounded-lg border border-gray-200">
            <div className="text-center">
              <ArrowPathIcon className="w-10 h-10 text-gray-400 animate-spin mx-auto mb-4" />
              <p className="text-gray-500">Loading subscription details...</p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              <PlanOverview 
                plan={planDetails.plan} 
                stats={planDetails.stats}
                remainingDays={remainingDays}
                onCancelSubscription={status.isActive && !isCancelled && isPaidPlan() ? handleCancelSubscription : undefined}
                templates={planDetails.templates}
                isCancelled={isCancelled}
              />
              <PlanDetails
                plan={planDetails.plan}
                agents={planDetails.agents}
                onUpdatePlan={handleUpdatePlan}
              />
              {planDetails.plan === "growth" && !isCancelled && (
                <PlanManagement
                  plan={planDetails.plan}
                  extraAgents={planDetails.agents ? planDetails.agents - 1 : 0}
                  updateAgentsAsync={updateAgentsAsync}
                  onAddAgent={handleAddAgent}
                  onRemoveAgent={removeAgent}
                  agentDetails={planDetails.planDetails}
                />
              )}
              <PlanAgents
                planDetails={planDetails}
                onAddAgent={handleAddAgent}
                onUpdateAgents={updateAgentsAsync}
                showReduceDialog={showReduceDialog}
                setShowReduceDialog={setShowReduceDialog}
                onReduceConfirm={handleReduceConfirm}
                getUniqueRenewalDates={getUniqueRenewalDates}
                isCancelled={isCancelled}
              />
              <PlanTemplates
                plan={planDetails.plan}
                templates={planDetails.templates}
                addTemplate={!isCancelled ? addTemplate : undefined}
                removeTemplate={!isCancelled ? removeTemplate : undefined}
                updateTemplate={!isCancelled ? updateTemplate : undefined}
                getTemplateUsagePercentage={getTemplateUsagePercentage}
              />
            </div>
            <div>
              {shouldShowBilling() && (
                <PlanInvoice
                  nextPaymentDate={planDetails.nextPaymentDate}
                  testimonial={planDetails.testimonial}
                  hourlyUsage={hourlyUsage}
                  stats={planDetails.stats}
                  templates={planDetails.templates}
                />
              )}
            </div>
          </div>
        )}
      </SectionLayout>
      {shouldShowBilling() && (
        <BillingPanel
          planDetails={planDetails}
          hourlyUsage={hourlyUsage}
          isCancelled={isCancelled}
        />
      )}
    </>
  )
}


import { FormattedHourlyUsage, HourlyUsage } from "../types/billing-types"
import { PlanDetails, PlanType } from "../types/plan-types"
import { AgentDetails } from "../types/user-types"

/**
 * Get the status of the subscription based on plan details
 */
export const getSubscriptionStatus = (planDetails: PlanDetails) => {
  const isActive = !!planDetails.subscriptionId
  const isHourly = planDetails.type === PlanType.HOURLY
  const isMonthly = planDetails.type === PlanType.MONTHLY
  const hasAgents = (planDetails.agents || 0) > 0

  return {
    isActive,
    isHourly,
    isMonthly,
    hasAgents,
  }
}

/**
 * Format raw hourly usage data from Stripe into a more usable format
 */
export const formatHourlyUsage = (usage: HourlyUsage | null): FormattedHourlyUsage | null => {
  if (!usage) return null

  // Calculate current month start and end dates
  const now = new Date()
  const cycleStartDate = new Date(now.getFullYear(), now.getMonth(), 1)
  const cycleEndDate = new Date(now.getFullYear(), now.getMonth() + 1, 0)
  
  const periods = usage.lines.data.map((line) => {
    const startDate = new Date(line.period.start * 1000)
    const endDate = new Date(line.period.end * 1000)
    
    // Calculate hours based on the period length and a conversion factor
    // This is a simplistic approach; in reality this would be based on actual usage data
    const periodDays = (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)
    const hours = Math.round(line.amount / 100 * 0.02 * periodDays) // Approximately 0.02 hours per $1 per day
    
    return {
      amount: line.amount / 100,
      description: line.description,
      startDate,
      endDate,
      hours
    }
  })
  
  // Calculate daily average
  const totalDays = (cycleEndDate.getTime() - cycleStartDate.getTime()) / (1000 * 60 * 60 * 24)
  const averageDailyUsage = usage.amount_due / 100 / totalDays
  
  return {
    totalAmount: usage.amount_due / 100,
    currency: usage.currency.toUpperCase(),
    periods,
    cycleStartDate,
    cycleEndDate,
    isProrated: false,
    averageDailyUsage
  }
}

/**
 * Get recommended agents based on renewal dates
 */
export const getAgentRecommendations = (
  agentDetails: AgentDetails[],
  totalNeeded: number
) => {
  if (!agentDetails || agentDetails.length === 0) {
    return { primaryAgent: null, extraAgents: [] }
  }

  const sortedAgents = [...agentDetails].sort(
    (a, b) => {
      const dateA = typeof a.renewalDate === 'string' ? new Date(a.renewalDate) : a.renewalDate
      const dateB = typeof b.renewalDate === 'string' ? new Date(b.renewalDate) : b.renewalDate
      return dateB.getTime() - dateA.getTime()
    }
  )

  return {
    primaryAgent: sortedAgents[0]?.id || null,
    extraAgents: sortedAgents.slice(1, totalNeeded).map((agent) => agent.id),
  }
}

/**
 * Get unique renewal dates from agents
 * Ensures dates are properly parsed if they're stored as strings
 */
export const getUniqueRenewalDates = (agents: AgentDetails[]): Date[] => {
  const uniqueDates: Date[] = [];
  
  agents.forEach(agent => {
    // Handle the case where renewalDate might be a string
    if (!agent.renewalDate) return;
    
    let date: Date;
    if (typeof agent.renewalDate === 'string') {
      date = new Date(agent.renewalDate);
    } else {
      date = agent.renewalDate;
    }
    
    // Check if this date already exists in our array
    const dateExists = uniqueDates.some(existingDate => 
      existingDate.getTime() === date.getTime()
    );
    
    if (!dateExists) {
      uniqueDates.push(date);
    }
  });
  
  // Sort dates in ascending order
  return uniqueDates.sort((a, b) => a.getTime() - b.getTime());
};

/**
 * Get redirect URLs for Stripe checkout
 */
export const getRedirectUrls = (origin: string) => {
  return {
    success: `${origin}/settings/subscription?success=true`,
    cancel: `${origin}/settings/subscription?canceled=true`,
  }
}

/**
 * Validate subscription type
 */
export const validateSubscriptionType = (type: PlanType): boolean => {
  return type === PlanType.HOURLY || type === PlanType.MONTHLY
}

/**
 * Get display data for a plan
 */
export const getPlanDisplayData = (plan: string) => {
  const planData = {
    starter: {
      name: "Starter Plan",
      monthlyPrice: "$0.00",
      features: ["1 Agent", "Basic Support", "Community Access"],
    },
    basic: {
      name: "Hourly Plan",
      features: ["Pay per use", "No commitment", "Flexible scaling"],
    },
    growth: {
      name: "Monthly Plan",
      monthlyPrice: "$2,000.00",
      features: ["Unlimited Agents", "24/7 Support", "Custom Features"],
    },
  }

  return planData[plan as keyof typeof planData]
}

/**
 * Check if a plan is a paid plan
 * Free plans don't have billing and can't be cancelled
 */
export const isPaidPlan = (planDetails: PlanDetails): boolean => {
  return planDetails.type !== PlanType.STARTER;
};

/**
 * Check if a user should see billing information
 * Only paid plans should see billing information
 * 
 * @param planDetails The plan details
 * @returns boolean indicating if billing should be visible
 */
export const shouldShowBilling = (planDetails: PlanDetails): boolean => {
  return isPaidPlan(planDetails);
}; 
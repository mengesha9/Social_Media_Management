import { PlanDetails, PlanType } from "../types"

// NOTE: This file contains mock data for testing purposes only.
// In production, this data would come from Stripe API.

const baseDate = new Date()
const nextMonth = new Date(baseDate)
nextMonth.setMonth(baseDate.getMonth() + 1)

// Helper to create mock template data
const createTemplates = (count: number, limit: number) => {
  return {
    count,
    limit,
    details: Array.from({ length: count }, (_, i) => {
      const createdDate = new Date()
      createdDate.setDate(createdDate.getDate() - Math.floor(Math.random() * 30))
      
      const lastUsedDate = new Date()
      lastUsedDate.setDate(lastUsedDate.getDate() - Math.floor(Math.random() * 7))
      
      return {
        id: `template-${i + 1}`,
        name: `Template ${i + 1}`,
        createdAt: createdDate,
        lastUsed: i < count * 0.7 ? lastUsedDate : undefined, // Only 70% of templates have been used
      }
    })
  }
}

export const dataPlans: Record<string, PlanDetails> = {
  // Free starter plan - default
  starter: {
    plan: "starter",
    type: PlanType.STARTER,
    testimonial: [
      "Created first agent",
      "Completed onboarding",
    ],
    agents: 1,
    planDetails: [
      {
        id: "agent-1",
        name: "Default Agent",
        email: "default@example.com",
        renewalDate: nextMonth,
      },
    ],
    templates: createTemplates(1, 1), // Free plan: 1 template
    stats: {
      totalCost: 0,
      totalSaved: 0,
      averageResponseTime: 0,
      totalChats: 0,
      hoursUsed: 0,
      hoursLimit: 10,
    },
    email: "user@example.com",
    customerId: "cus_123",
    subscriptionId: "sub_123",
    nextPaymentDate: nextMonth,
  },
  // Hourly billing plan (basic)
  basic: {
    plan: "basic",
    type: PlanType.HOURLY,
    testimonial: [
      "Switched to hourly billing",
      "Pay as you go enabled",
    ],
    agents: 5,
    planDetails: Array.from({ length: 5 }, (_, i) => ({
      id: `hourly-agent-${i + 1}`,
      name: `Hourly Agent ${i + 1}`,
      email: `hourly${i+1}@example.com`,
      renewalDate: nextMonth,
    })),
    templates: createTemplates(3, 5), // Basic plan: up to 5 templates
    stats: {
      totalCost: 250,
      totalSaved: 350,
      averageResponseTime: 1.2,
      totalChats: 200,
      hoursUsed: 15,
      hoursLimit: 40, // 40 hours/week limit
    },
    email: "user@example.com",
    customerId: "cus_hourly",
    subscriptionId: "sub_hourly",
    nextPaymentDate: nextMonth,
  },
  // Monthly billing plan (growth)
  growth: {
    plan: "growth",
    type: PlanType.MONTHLY,
    testimonial: [
      "Switched to monthly billing",
      "Fixed-price plan activated",
      "Unlimited agents enabled",
    ],
    agents: 10,
    planDetails: Array.from({ length: 10 }, (_, i) => ({
      id: `monthly-agent-${i + 1}`,
      name: `Monthly Agent ${i + 1}`,
      email: `monthly${i+1}@example.com`,
      renewalDate: nextMonth,
    })),
    templates: createTemplates(12, 20), // Growth plan: up to 20 templates
    stats: {
      totalCost: 2000,
      totalSaved: 1500,
      averageResponseTime: 0.8,
      totalChats: 350,
      hoursUsed: 100,
      hoursLimit: 0, // Unlimited hours
    },
    email: "user@example.com",
    customerId: "cus_monthly",
    subscriptionId: "sub_monthly",
    nextPaymentDate: nextMonth,
  },
  hourly: {
    plan: "hourly",
    type: PlanType.HOURLY,
    testimonial: [
      "Switched to hourly billing",
      "Pay as you go enabled",
    ],
    agents: 5,
    planDetails: Array.from({ length: 5 }, (_, i) => ({
      id: `agent-${i + 1}`,
      name: `Agent ${i + 1}`,
      email: `hourly${i+1}@example.com`,
      renewalDate: nextMonth,
    })),
    templates: createTemplates(3, 5), // Basic plan: up to 5 templates
    stats: {
      totalCost: 1500,
      totalSaved: 500,
      averageResponseTime: 1.2,
      totalChats: 200,
      hoursUsed: 15,
      hoursLimit: 40, // 40 hours/week limit
    },
    email: "user@example.com",
    customerId: "cus_hourly",
    subscriptionId: "sub_hourly",
    nextPaymentDate: nextMonth,
  },
  monthly: {
    plan: "monthly",
    type: PlanType.MONTHLY,
    testimonial: [
      "Switched to monthly billing",
      "Fixed-price plan activated",
    ],
    agents: 3,
    planDetails: Array.from({ length: 3 }, (_, i) => ({
      id: `monthly-agent-${i + 1}`,
      name: `Monthly Agent ${i + 1}`,
      email: `monthly${i+1}@example.com`,
      renewalDate: nextMonth,
    })),
    templates: createTemplates(10, 20), // Growth plan: up to 20 templates
    stats: {
      totalCost: 2000,
      totalSaved: 1500,
      averageResponseTime: 1.0,
      totalChats: 350,
      hoursUsed: 100,
      hoursLimit: 0, // Unlimited hours
    },
    email: "user@example.com",
    customerId: "cus_monthly",
    subscriptionId: "sub_monthly",
    nextPaymentDate: nextMonth,
  },
} 
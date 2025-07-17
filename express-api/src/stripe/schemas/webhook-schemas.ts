import { z } from "zod"

// Base Stripe object schemas
const stripeCustomerSchema = z.union([
  z.string(),
  z.object({
    id: z.string(),
  }),
])

// Stripe Invoice schema
export const stripeInvoiceSchema = z.object({
  id: z.string(),
  customer: stripeCustomerSchema.nullable(),
  total: z.number().optional(),
  invoice_pdf: z.string().nullable().optional(),
  attempt_count: z.number().optional(),
  billing_reason: z.string().optional(),
})

// Stripe Subscription schema
export const stripeSubscriptionSchema = z.object({
  id: z.string(),
  customer: stripeCustomerSchema,
})

// Webhook payload schemas
export const paymentFailedSchema = z.object({
  invoice: stripeInvoiceSchema,
  eventType: z.string(),
  eventId: z.string().optional(),
})

export const paymentSucceededSchema = z.object({
  invoice: stripeInvoiceSchema,
  eventType: z.string(),
  eventId: z.string().optional(),
})

export const trialEndingSchema = z.object({
  subscription: stripeSubscriptionSchema,
  eventType: z.string(),
  eventId: z.string().optional(),
})

export const subscriptionPausedSchema = z.object({
  subscription: stripeSubscriptionSchema,
  eventType: z.string(),
  eventId: z.string().optional(),
})

// Type exports
export type PaymentFailedPayload = z.infer<typeof paymentFailedSchema>
export type PaymentSucceededPayload = z.infer<typeof paymentSucceededSchema>
export type TrialEndingPayload = z.infer<typeof trialEndingSchema>
export type SubscriptionPausedPayload = z.infer<typeof subscriptionPausedSchema>
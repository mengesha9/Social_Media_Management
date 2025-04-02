/**
 * Agent details for subscription
 */
export interface AgentDetails {
  id: string
  name: string
  email: string
  renewalDate: Date | string
}

/**
 * Testimonial information for user feedback
 */
export interface Testimonial {
  item: string
  quantity: number
  rate: number
} 
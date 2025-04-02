import { PlanDetails } from './plan-types';

/**
 * Action types for the subscription reducer
 */
export type SubscriptionAction =
  | { type: "SET_PLAN_DETAILS"; payload: PlanDetails }
  | { type: "UPDATE_AGENTS"; payload: number }
  | {
      type: "REDUCE_AGENTS"
      payload: {
        selectedAgents: string[]
        renewalDates: Record<string, Date>
      }
    }
  | { type: "ADD_TEMPLATE"; payload: { name: string } }
  | { type: "REMOVE_TEMPLATE"; payload: { id: string } }
  | { type: "UPDATE_TEMPLATE"; payload: { id: string, name: string } } 
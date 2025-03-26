import { SubscriptionAction } from "../types/action-types";
import { PlanDetails } from "../types/plan-types";

/**
 * Convert all date fields from strings to Date objects
 */
const convertDatesToDateObjects = (payload: Partial<PlanDetails>) => {
  // Deep clone the payload to avoid mutations
  const result = JSON.parse(JSON.stringify(payload));
  
  // Parse agent renewal dates
  if (result.planDetails && Array.isArray(result.planDetails)) {
    result.planDetails = result.planDetails.map((agent: Partial<{ id: string; name: string; email: string; renewalDate: string | Date }>) => {
      const parsedAgent = { ...agent };
      
      // Convert string renewal dates to Date objects
      if (typeof parsedAgent.renewalDate === 'string') {
        try {
          parsedAgent.renewalDate = new Date(parsedAgent.renewalDate);
        } catch (e) {
          console.error(`Error parsing renewal date for agent ${parsedAgent.id}:`, e);
          // Provide fallback date if parsing fails
          parsedAgent.renewalDate = new Date();
        }
      }
      
      return parsedAgent;
    });
  }
  
  // Parse nextPaymentDate
  if (typeof result.nextPaymentDate === 'string') {
    try {
      result.nextPaymentDate = new Date(result.nextPaymentDate);
    } catch (e) {
      console.error('Error parsing nextPaymentDate:', e);
      // Provide fallback
      result.nextPaymentDate = new Date();
    }
  }
  
  // Parse template dates
  if (result.templates && result.templates.details && Array.isArray(result.templates.details)) {
    result.templates.details = result.templates.details.map((template: Partial<{ id: string; name: string; createdAt: string | Date; lastUsed?: string | Date }>) => {
      const parsedTemplate = { ...template };
      
      // Convert string dates to Date objects
      if (typeof parsedTemplate.createdAt === 'string') {
        try {
          parsedTemplate.createdAt = new Date(parsedTemplate.createdAt);
        } catch (e) {
          console.error(`Error parsing createdAt for template ${parsedTemplate.id}:`, e);
          parsedTemplate.createdAt = new Date();
        }
      }
      
      if (parsedTemplate.lastUsed && typeof parsedTemplate.lastUsed === 'string') {
        try {
          parsedTemplate.lastUsed = new Date(parsedTemplate.lastUsed);
        } catch (e) {
          console.error(`Error parsing lastUsed for template ${parsedTemplate.id}:`, e);
          parsedTemplate.lastUsed = new Date();
        }
      }
      
      return parsedTemplate;
    });
  }
  
  return result;
};

export const subscriptionReducer = (
  state: PlanDetails,
  action: SubscriptionAction
): PlanDetails => {
  switch (action.type) {
    case "SET_PLAN_DETAILS": {
      return convertDatesToDateObjects(action.payload);
    }

    case "UPDATE_AGENTS":
      return {
        ...state,
        agents: action.payload,
      }

    case "REDUCE_AGENTS": {
      const { selectedAgents, renewalDates } = action.payload
      if (!state.planDetails) {
        return state
      }
      
      const updatedPlanDetails = state.planDetails.filter((agent) =>
        selectedAgents.includes(agent.id)
      )

      // Update renewal dates for remaining agents
      updatedPlanDetails.forEach((agent) => {
        if (renewalDates[agent.id]) {
          // Handle both Date objects and string dates
          if (typeof renewalDates[agent.id] === 'string') {
            try {
              agent.renewalDate = new Date(renewalDates[agent.id]);
            } catch (e) {
              console.error(`Error parsing renewal date for agent ${agent.id}:`, e);
              // Keep existing date if parsing fails
            }
          } else {
            agent.renewalDate = renewalDates[agent.id]
          }
        }
      })

      return {
        ...state,
        agents: selectedAgents.length,
        planDetails: updatedPlanDetails,
      }
    }

    case "ADD_TEMPLATE": {
      if (!state.templates) {
        return state
      }

      // Check if we've reached the template limit
      if (state.templates.count >= state.templates.limit) {
        return state
      }

      const newTemplate = {
        id: `template-${Date.now()}`,
        name: action.payload.name,
        createdAt: new Date(),
      }

      const updatedDetails = state.templates.details ? 
        [...state.templates.details, newTemplate] : 
        [newTemplate]

      return {
        ...state,
        templates: {
          ...state.templates,
          count: (state.templates.count || 0) + 1,
          details: updatedDetails
        }
      }
    }

    case "REMOVE_TEMPLATE": {
      if (!state.templates || !state.templates.details) {
        return state
      }

      const updatedDetails = state.templates.details.filter(
        template => template.id !== action.payload.id
      )

      return {
        ...state,
        templates: {
          ...state.templates,
          count: updatedDetails.length,
          details: updatedDetails
        }
      }
    }

    case "UPDATE_TEMPLATE": {
      if (!state.templates || !state.templates.details) {
        return state
      }

      const updatedDetails = state.templates.details.map(template => 
        template.id === action.payload.id
          ? { ...template, name: action.payload.name }
          : template
      )

      return {
        ...state,
        templates: {
          ...state.templates,
          details: updatedDetails
        }
      }
    }

    default:
      return state
  }
}

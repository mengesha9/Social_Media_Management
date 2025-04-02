import { AgentDetails } from "./types/user-types";

/**
 * Get unique renewal dates from agents
 * Ensures dates are properly parsed if they're stored as strings
 */
export const getUniqueRenewalDates = (agents: AgentDetails[]): Date[] => {
  const uniqueDates: Date[] = [];
  
  agents.forEach(agent => {
    // Skip if no renewal date
    if (!agent.renewalDate) return;
    
    // Convert the date properly, handling multiple possible formats
    let date: Date;
    
    if (agent.renewalDate instanceof Date) {
      date = agent.renewalDate;
    } else if (typeof agent.renewalDate === 'string') {
      // Parse ISO string to Date
      date = new Date(agent.renewalDate);
    } else {
      // Fallback if it's some other format
      console.warn('Unknown renewal date format', agent.renewalDate);
      return;
    }
    
    // Validate the date is valid
    if (isNaN(date.getTime())) {
      console.warn('Invalid date found', agent.renewalDate);
      return;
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
} 
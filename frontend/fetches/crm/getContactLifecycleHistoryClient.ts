import { ContactLifecycleJourney } from "./getContactLifecycleHistory";

export interface LifecycleFunnelData {
  stageDistribution: { stage: string; count: number }[];
  transitions: { from: string; to: string; count: number }[];
  avgTimeInStage: { stage: string; avgDays: number }[];
}

/**
 * Fetch lifecycle history for a specific contact (client-side)
 */
export async function fetchContactLifecycleHistory(contactId: string): Promise<ContactLifecycleJourney | null> {
  try {
    const response = await fetch(`/api/admin/crm/lifecycle-history?action=single&contactId=${contactId}`);
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const result = await response.json();
    return result.success ? result.data : null;
  } catch (error) {
    console.error("Error fetching contact lifecycle history:", error);
    return null;
  }
}

/**
 * Fetch lifecycle history for multiple contacts (client-side)
 */
export async function fetchContactsLifecycleHistory(options: {
  limit?: number;
  offset?: number;
  stage?: string;
} = {}): Promise<{ data: ContactLifecycleJourney[]; total: number; hasMore: boolean } | null> {
  try {
    const params = new URLSearchParams();
    if (options.limit) params.append('limit', options.limit.toString());
    if (options.offset) params.append('offset', options.offset.toString());
    if (options.stage) params.append('stage', options.stage);
    
    const response = await fetch(`/api/admin/crm/lifecycle-history?${params}`);
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const result = await response.json();
    return result.success ? {
      data: result.data,
      total: result.total,
      hasMore: result.pagination.hasMore
    } : null;
  } catch (error) {
    console.error("Error fetching contacts lifecycle history:", error);
    return null;
  }
}

/**
 * Fetch lifecycle funnel data (client-side)
 */
export async function fetchLifecycleFunnelData(): Promise<LifecycleFunnelData | null> {
  try {
    const response = await fetch('/api/admin/crm/lifecycle-history?action=funnel');
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const result = await response.json();
    return result.success ? result.data : null;
  } catch (error) {
    console.error("Error fetching lifecycle funnel data:", error);
    return null;
  }
} 
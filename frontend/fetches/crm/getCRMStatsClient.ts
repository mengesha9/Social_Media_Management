import type { CRMStatsResponse } from "@/types/crm";
import { handleCRMError } from "@/lib/crm-utils";

export async function getCRMStatsClient(): Promise<CRMStatsResponse> {
  try {
    const response = await fetch('/api/admin/crm/stats');
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const result = await response.json();
    return result;

  } catch (error) {
    return {
      data: null,
      error: handleCRMError(error, "fetch CRM stats"),
    };
  }
} 
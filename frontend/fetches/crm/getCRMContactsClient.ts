import type { 
  CRMContactsFilters, 
  CRMContactsPagination, 
  CRMContactsResponse 
} from "@/types/crm";
import { handleCRMError } from "@/lib/crm-utils";

export async function getCRMContactsClient(
  filters: CRMContactsFilters = {},
  pagination: CRMContactsPagination = {}
): Promise<CRMContactsResponse> {
  try {
    const params = new URLSearchParams();
    
    // Add filters
    if (filters.search) params.append('search', filters.search);
    if (filters.lifecycleStage) params.append('lifecycleStage', filters.lifecycleStage);
    if (filters.leadSource) params.append('leadSource', filters.leadSource);
    if (filters.companyId) params.append('companyId', filters.companyId);
    
    // Add pagination
    if (pagination.page) params.append('page', pagination.page.toString());
    if (pagination.limit) params.append('limit', pagination.limit.toString());
    if (pagination.sortBy) params.append('sortBy', pagination.sortBy);
    if (pagination.sortOrder) params.append('sortOrder', pagination.sortOrder);

    const response = await fetch(`/api/admin/crm/contacts?${params.toString()}`);
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const result = await response.json();
    return result;

  } catch (error) {
    return {
      data: null,
      error: handleCRMError(error, "fetch CRM contacts"),
      total: 0,
    };
  }
} 
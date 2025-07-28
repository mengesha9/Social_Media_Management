import type { CRMContact, CRMStats, CRMContactsFilters, CRMContactsPagination } from "@/types/crm";
import { handleCRMError } from "@/lib/crm-utils";

interface CRMDashboardData {
  contacts: CRMContact[] | null;
  contactsTotal: number;
  stats: CRMStats | null;
}

interface CRMDashboardResponse {
  data: CRMDashboardData | null;
  error: string | null;
}

interface GetCRMDashboardOptions {
  include?: ('contacts' | 'stats')[];
  filters?: CRMContactsFilters;
  pagination?: CRMContactsPagination;
}

export async function getCRMDashboardDataClient(
  options: GetCRMDashboardOptions = {}
): Promise<CRMDashboardResponse> {
  try {
    const {
      include = ['contacts', 'stats'],
      filters = {},
      pagination = { limit: 20 }
    } = options;

    const params = new URLSearchParams();
    
    // Add include parameter
    params.append('include', include.join(','));
    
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

    // Determine the base URL - use window.location.origin for client side, or build from env for server side
    const baseUrl = typeof window !== 'undefined' 
      ? window.location.origin 
      : process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3001';
    
    const url = `${baseUrl}/api/admin/crm/dashboard?${params.toString()}`;

    const response = await fetch(url);
    
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`HTTP error! status: ${response.status}, text: ${errorText}`);
    }
    
    const result = await response.json();
    
    // Check for any errors in the response
    const hasErrors = Object.keys(result.errors || {}).length > 0;
    if (hasErrors) {
      const errorMessages = Object.values(result.errors).filter(Boolean);
      return {
        data: null,
        error: errorMessages.join(', ')
      };
    }

    return {
      data: {
        contacts: result.data.contacts || null,
        contactsTotal: result.data.contactsTotal || 0,
        stats: result.data.stats || null
      },
      error: null
    };

  } catch (error) {
    return {
      data: null,
      error: handleCRMError(error, "fetch CRM dashboard data"),
    };
  }
} 
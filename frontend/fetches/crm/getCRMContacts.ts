import type { 
  CRMContactsFilters, 
  CRMContactsPagination, 
  CRMContactsResponse 
} from "@/types/crm";
import { transformContactsForClient, handleCRMError } from "@/lib/crm-utils";

// Types for multi-contact search
export interface UnifiedSearchResult {
  id: string;
  type: "crm" | "user" | "inbound";
  email: string;
  name: string;
  additionalInfo?: string;
}

interface UnifiedSearchResponse {
  data: UnifiedSearchResult[] | null;
  error: string | null;
}

export async function getCRMContacts(
  filters: CRMContactsFilters = {},
  pagination: CRMContactsPagination = {}
): Promise<CRMContactsResponse> {
  try {
    const {
      search,
      lifecycleStage,
      leadSource,
      companyId,
    } = filters;

    const {
      page = 1,
      limit = 20,
      sortBy = "createdAt",
      sortOrder = "desc",
    } = pagination;

    // Build query parameters
    const searchParams = new URLSearchParams();
    
    if (search) searchParams.set("search", search);
    if (lifecycleStage) searchParams.set("lifecycleStage", lifecycleStage);
    if (leadSource) searchParams.set("leadSource", leadSource);
    if (companyId) searchParams.set("companyId", companyId);
    
    searchParams.set("page", page.toString());
    searchParams.set("limit", limit.toString());
    searchParams.set("sortBy", sortBy);
    searchParams.set("sortOrder", sortOrder);

    // Determine the base URL - use window.location.origin for client side, or build from env for server side
    const baseUrl = typeof window !== 'undefined' 
      ? window.location.origin 
      : process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
    
    const response = await fetch(`${baseUrl}/api/admin/crm/contacts?${searchParams.toString()}`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
    }

    const result = await response.json();

    if (!result.success) {
      throw new Error(result.error || "Failed to fetch contacts");
    }

    return {
      data: transformContactsForClient(result.data),
      error: null,
      total: result.total,
    };

  } catch (error) {
    return {
      data: null,
      error: handleCRMError(error, "fetch contacts"),
      total: 0,
    };
  }
}

/**
 * Search across all contact types (CRM, Users, Inbound)
 * This function calls the backend API to search across all contact systems
 */
export async function searchAllContactTypes(
  query: string,
  limit: number = 20
): Promise<UnifiedSearchResponse> {
  try {
    if (!query || query.trim().length < 2) {
      return {
        data: [],
        error: null,
      };
    }

    // Determine the base URL - use window.location.origin for client side, or build from env for server side
    const baseUrl = typeof window !== 'undefined' 
      ? window.location.origin 
      : process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

    const response = await fetch(`${baseUrl}/api/admin/crm/contacts?q=${encodeURIComponent(query)}&limit=${limit}`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.message || `HTTP error! status: ${response.status}`);
    }

    const result = await response.json();

    if (!result.success) {
      throw new Error(result.message || "Search failed");
    }

    return {
      data: result.data || [],
      error: null,
    };

  } catch (error) {
    return {
      data: null,
      error: handleCRMError(error, "search all contact types"),
    };
  }
}
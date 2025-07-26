"use server";

import type { 
  CRMContactsFilters, 
  CRMContactsPagination, 
  CRMContactsResponse 
} from "@/types/crm";
import { getCRMContacts } from "./getCRMContacts";
import checkIsAdmin from "@/fetches/checkIsAdmin";

export async function getCRMContactsClient(
  filters: CRMContactsFilters = {},
  pagination: CRMContactsPagination = {}
): Promise<CRMContactsResponse> {
  try {
    // Check if user is admin
    const isAdmin = await checkIsAdmin();
    if (!isAdmin) {
      return {
        data: null,
        error: "Unauthorized - Admin access required",
        total: 0,
      };
    }

    // Direct server-side call - no API route needed
    return await getCRMContacts(filters, pagination);
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error.message : "Failed to fetch CRM contacts",
      total: 0,
    };
  }
} 
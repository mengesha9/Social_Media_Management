import type { UnifiedSearchResult } from "./getCRMContacts";

// Types for contact linking
export interface ContactLinkRequest {
  primaryContact: { type: "crm" | "user" | "inbound"; id: string };
  contactsToLink: Array<{ type: "crm" | "user" | "inbound"; id: string }>;
  adminUserId: string;
  notes?: string;
}

export interface ContactLinkResponse {
  success: boolean;
  message: string;
  data?: {
    linksCreated: number;
    errors: string[];
  };
  error?: string;
}

export interface UnifiedContactGroup {
  linkedContacts: {
    crmContacts: Array<{
      id: string;
      email: string;
      firstName: string | null;
      lastName: string | null;
      jobTitle: string | null;
      lifecycleStage: string | null;
    }>;
    platformUsers: Array<{
      id: string;
      email: string;
      fullName: string;
      plan: string;
      trialStartedAt: string | null;
      trialEndsAt: string | null;
      createdAt: string;
    }>;
    inboundContacts: Array<{
      id: string;
      email: string;
      name: string | null;
      message: string | null;
      createdAt: string;
    }>;
  };
  linkHistory: Array<{
    id: string;
    primaryContactType: string;
    primaryContactId: string;
    linkedContactType: string;
    linkedContactId: string;
    createdAt: string;
    createdBy: string;
    notes: string | null;
    createdByUser?: {
      fullName: string;
      email: string;
    };
  }>;
  totalActivities: number;
}

/**
 * Link multiple contacts together
 */
export async function linkContacts(request: ContactLinkRequest): Promise<ContactLinkResponse> {
  try {
    const response = await fetch("/api/admin/crm/contacts/link", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(request),
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || `HTTP error! status: ${response.status}`);
    }

    return result;
  } catch (error) {
    return {
      success: false,
      message: "Failed to link contacts",
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Get unified view of linked contact group
 */
export async function getLinkedContactGroup(
  contactType: "crm" | "user" | "inbound",
  contactId: string
): Promise<{ data: UnifiedContactGroup | null; error: string | null }> {
  try {
    const response = await fetch(`/api/admin/crm/contacts/linked?type=${contactType}&id=${contactId}`, {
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
      throw new Error(result.message || "Failed to get linked contacts");
    }

    return {
      data: result.data,
      error: null,
    };
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Remove a contact link
 */
export async function unlinkContacts(
  linkId: string,
  adminUserId: string
): Promise<{ success: boolean; message: string; error?: string }> {
  try {
    const response = await fetch(`/api/admin/crm/contacts/link/${linkId}`, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ adminUserId }),
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || `HTTP error! status: ${response.status}`);
    }

    return result;
  } catch (error) {
    return {
      success: false,
      message: "Failed to unlink contacts",
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Get link history for audit trail
 */
export async function getLinkHistory(
  limit: number = 50
): Promise<{ data: any[] | null; error: string | null }> {
  try {
    const response = await fetch(`/api/admin/crm/contacts/links/history?limit=${limit}`, {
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
      throw new Error(result.message || "Failed to get link history");
    }

    return {
      data: result.data,
      error: null,
    };
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}
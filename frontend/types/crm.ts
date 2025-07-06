// Shared CRM types for both server and client components

export interface CRMContact {
  id: string;
  hubspotId?: string | null;
  email: string;
  firstName?: string | null;
  lastName?: string | null;
  phone?: string | null;
  jobTitle?: string | null;
  lifecycleStage?: string | null;
  leadSource?: string | null;
  companyId?: string | null;
  hubspotScore?: number | null;
  firstConversionDate?: string | null;
  closeDate?: string | null;
  dealAmount?: number | null;
  website?: string | null;
  linkedinUrl?: string | null;
  twitterUrl?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  postalCode?: string | null;
  customProperties?: Record<string, unknown>;
  hubspotCreatedAt?: string | null;
  hubspotUpdatedAt?: string | null;
  lastSyncedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  company?: CRMCompany | null;
}

export interface CRMCompany {
  id: string;
  name: string;
  domain?: string | null;
  industry?: string | null;
  employeeCount?: number | null;
  description?: string | null;
  website?: string | null;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  postalCode?: string | null;
}

export interface CRMStats {
  totalContacts: number;
  totalCompanies: number;
  contactsByLifecycleStage: Record<string, number>;
  contactsByLeadSource: Record<string, number>;
  lastSyncInfo?: {
    completedAt: string;
    contactsProcessed: number;
    companiesProcessed: number;
    status: string;
  } | null;
}

export interface CRMContactsFilters {
  search?: string;
  lifecycleStage?: string;
  leadSource?: string;
  companyId?: string;
}

export interface CRMContactsPagination {
  page?: number;
  limit?: number;
  sortBy?: "createdAt" | "updatedAt" | "firstName" | "lastName" | "lifecycleStage";
  sortOrder?: "asc" | "desc";
}

export interface CRMContactsResponse {
  data: CRMContact[] | null;
  error: string | null;
  total: number;
}

export interface CRMStatsResponse {
  data: CRMStats | null;
  error: string | null;
} 
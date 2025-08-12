import { type InferSelectModel } from "@squib/db";
import { crmContactsTable, crmCompaniesTable } from "@squib/db";
import type { CRMContact } from "@/types/crm";

type DatabaseContact = InferSelectModel<typeof crmContactsTable> & {
  company?: InferSelectModel<typeof crmCompaniesTable> | null;
};

/**
 * Transform database contact objects to client-safe format
 * Converts Date objects to ISO strings for serialization
 */
export function transformContactsForClient(contacts: DatabaseContact[]): CRMContact[] {
  return contacts.map(contact => ({
    ...contact,
    firstConversionDate: contact.firstConversionDate?.toISOString() || null,
    closeDate: contact.closeDate?.toISOString() || null,
    hubspotCreatedAt: contact.hubspotCreatedAt?.toISOString() || null,
    hubspotUpdatedAt: contact.hubspotUpdatedAt?.toISOString() || null,
    lastSyncedAt: contact.lastSyncedAt?.toISOString() || null,
    createdAt: contact.createdAt.toISOString(),
    updatedAt: contact.updatedAt.toISOString(),
  })) as CRMContact[];
}

/**
 * Standard error handling for CRM fetch operations
 */
export function handleCRMError(error: unknown, operation: string): string {
  console.error(`Error ${operation}:`, error);
  
  if (error === null || error === undefined) {
    return `Failed to ${operation}: Unknown error occurred`;
  }
  
  if (error instanceof Error) {
    return error.message;
  }
  
  if (typeof error === 'string') {
    return error;
  }
  
  return `Failed to ${operation}: Unexpected error`;
} 
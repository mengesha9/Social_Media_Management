import { 
  db, 
  crmContactsTable, 
  crmCompaniesTable,
  crmSyncLogsTable,
  eq,
  desc,
  sql,
  isNotNull
} from "@squib/db";
import type { CRMStatsResponse } from "@/types/crm";
import { handleCRMError } from "@/lib/crm-utils";

export async function getCRMStats(): Promise<CRMStatsResponse> {
  try {
    // Get total counts
    const [contactCount] = await db
      .select({ count: sql`count(*)` })
      .from(crmContactsTable);

    const [companyCount] = await db
      .select({ count: sql`count(*)` })
      .from(crmCompaniesTable);

    // Get contacts by lifecycle stage
    const lifecycleStageResults = await db
      .select({
        lifecycleStage: crmContactsTable.lifecycleStage,
        count: sql`count(*)`
      })
      .from(crmContactsTable)
      .groupBy(crmContactsTable.lifecycleStage);

    const contactsByLifecycleStage = lifecycleStageResults.reduce(
      (acc, row) => {
        if (row.lifecycleStage) {
          acc[row.lifecycleStage] = Number(row.count);
        }
        return acc;
      },
      {} as Record<string, number>
    );

    // Get contacts by lead source
    const leadSourceResults = await db
      .select({
        leadSource: crmContactsTable.leadSource,
        count: sql`count(*)`
      })
      .from(crmContactsTable)
      .where(isNotNull(crmContactsTable.leadSource))
      .groupBy(crmContactsTable.leadSource);

    const contactsByLeadSource = leadSourceResults.reduce(
      (acc, row) => {
        if (row.leadSource) {
          acc[row.leadSource] = Number(row.count);
        }
        return acc;
      },
      {} as Record<string, number>
    );

    // Get last sync info
    const lastSync = await db.query.crmSyncLogsTable.findFirst({
      where: eq(crmSyncLogsTable.status, "completed"),
      orderBy: [desc(crmSyncLogsTable.completedAt)],
    });

    const lastSyncInfo = lastSync ? {
      completedAt: lastSync.completedAt?.toISOString() || "",
      contactsProcessed: lastSync.contactsProcessed || 0,
      companiesProcessed: lastSync.companiesProcessed || 0,
      status: lastSync.status,
    } : null;

    return {
      data: {
        totalContacts: Number(contactCount?.count || 0),
        totalCompanies: Number(companyCount?.count || 0),
        contactsByLifecycleStage,
        contactsByLeadSource,
        lastSyncInfo,
      },
      error: null,
    };

  } catch (error) {
    return {
      data: null,
      error: handleCRMError(error, "fetch CRM stats"),
    };
  }
} 
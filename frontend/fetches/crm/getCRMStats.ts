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

export async function getCRMStats(): Promise<{ data: CRMStats | null; error: string | null }> {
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
    console.error("Error fetching CRM stats:", error);
    return {
      data: null,
      error: error instanceof Error ? error.message : "Failed to fetch CRM stats",
    };
  }
} 
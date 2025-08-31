import {
  db,
  crmContactsTable,
  crmCompaniesTable,
  crmSyncLogsTable,
} from "@squib/db";
import { eq, desc, sql } from "drizzle-orm";
import HubSpotService from "../hubspot/hubspot-service";
import logger from "@squib/logger";

interface HubSpotContactFull {
  id: string;
  properties: {
    email?: string;
    firstname?: string;
    lastname?: string;
    phone?: string;
    jobtitle?: string;
    lifecyclestage?: string;
    from_where?: string;
    company?: string;
    website?: string;
    linkedin_url?: string;
    twitter_url?: string;
    address?: string;
    city?: string;
    state?: string;
    country?: string;
    zip?: string;
    hubspot_score?: string;
    first_conversion_date?: string;
    closedate?: string;
    deal_amount?: string;
    [key: string]: any;
  };
  createdAt: string;
  updatedAt: string;
  associations?: {
    companies?: { id: string }[];
  };
}

interface HubSpotCompanyFull {
  id: string;
  properties: {
    name?: string;
    domain?: string;
    industry?: string;
    numberofemployees?: string;
    description?: string;
    website?: string;
    phone?: string;
    address?: string;
    city?: string;
    state?: string;
    country?: string;
    zip?: string;
    [key: string]: any;
  };
  createdAt: string;
  updatedAt: string;
}

interface SyncOptions {
  syncType: "full" | "incremental" | "manual";
  since?: Date;
  batchSize?: number;
  includeActivities?: boolean;
}

export class CRMSyncService {
  private hubspotService: HubSpotService;

  constructor() {
    this.hubspotService = new HubSpotService();
  }

  /**
   * Main sync method that orchestrates the entire sync process
   */
  async syncFromHubSpot(options: SyncOptions = { syncType: "incremental" }) {
    const syncLog = await this.createSyncLog(options.syncType);

    try {
      await this.updateSyncLogStatus(syncLog.id, "in_progress");

      const startTime = Date.now();

      // Step 1: Sync companies first (contacts may reference them)
      const companiesResult = await this.syncCompanies(syncLog.id, options);

      // Step 2: Sync contacts
      const contactsResult = await this.syncContacts(syncLog.id, options);

      // Step 3: Sync activities (if requested)
      let activitiesResult = {
        processed: 0,
        created: 0,
        updated: 0,
        skipped: 0,
      };
      if (options.includeActivities) {
        activitiesResult = await this.syncActivities(syncLog.id, options);
      }

      const duration = Math.floor((Date.now() - startTime) / 1000);

      // Update final sync log
      await db
        .update(crmSyncLogsTable)
        .set({
          status: "completed",
          companiesProcessed: companiesResult.processed,
          companiesCreated: companiesResult.created,
          companiesUpdated: companiesResult.updated,
          companiesSkipped: companiesResult.skipped,
          contactsProcessed: contactsResult.processed,
          contactsCreated: contactsResult.created,
          contactsUpdated: contactsResult.updated,
          contactsSkipped: contactsResult.skipped,
          activitiesProcessed: activitiesResult.processed,
          activitiesCreated: activitiesResult.created,
          activitiesUpdated: activitiesResult.updated,
          activitiesSkipped: activitiesResult.skipped,
          completedAt: new Date(),
          duration,
          updatedAt: new Date(),
        })
        .where(eq(crmSyncLogsTable.id, syncLog.id));

      return {
        success: true,
        syncLogId: syncLog.id,
        results: {
          companies: companiesResult,
          contacts: contactsResult,
          activities: activitiesResult,
        },
        duration,
      };
    } catch (error) {
      logger.error("CRM sync failed:", error);

      await this.updateSyncLogStatus(syncLog.id, "failed", {
        error: error instanceof Error ? error.message : "Unknown error",
        stack: error instanceof Error ? error.stack : undefined,
      });

      return {
        success: false,
        syncLogId: syncLog.id,
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }

  /**
   * Sync companies from HubSpot
   */
  private async syncCompanies(syncLogId: string, options: SyncOptions) {
    let processed = 0;
    let created = 0;
    let updated = 0;
    let skipped = 0;

    try {
      // Get companies from HubSpot
      const companies = await this.fetchHubSpotCompanies(options);

      for (const hubspotCompany of companies) {
        try {
          const existingCompany = hubspotCompany.id
            ? await db.query.crmCompaniesTable.findFirst({
                where: eq(crmCompaniesTable.hubspotId, hubspotCompany.id),
              })
            : null;

          const companyData = this.mapHubSpotCompanyToDb(hubspotCompany);

          if (existingCompany) {
            await db
              .update(crmCompaniesTable)
              .set({
                ...companyData,
                lastSyncedAt: new Date(),
                updatedAt: new Date(),
              })
              .where(eq(crmCompaniesTable.id, existingCompany.id));
            updated++;
          } else {
            await db.insert(crmCompaniesTable).values({
              ...companyData,
              lastSyncedAt: new Date(),
            });
            created++;
          }

          processed++;
        } catch (error) {
          logger.error(`Failed to sync company ${hubspotCompany.id}:`, error);
          skipped++;
        }
      }
    } catch (error) {
      logger.error("Failed to fetch companies from HubSpot:", error);
      throw error;
    }

    return { processed, created, updated, skipped };
  }

  /**
   * Sync contacts from HubSpot
   */
  private async syncContacts(syncLogId: string, options: SyncOptions) {
    let processed = 0;
    let created = 0;
    let updated = 0;
    let skipped = 0;

    try {
      // Get contacts from HubSpot
      const contacts = await this.fetchHubSpotContacts(options);

      for (const hubspotContact of contacts) {
        try {
          const existingContact = hubspotContact.id
            ? await db.query.crmContactsTable.findFirst({
                where: eq(crmContactsTable.hubspotId, hubspotContact.id),
              })
            : null;

          const contactData = await this.mapHubSpotContactToDb(hubspotContact);

          if (existingContact) {
            await db
              .update(crmContactsTable)
              .set({
                ...contactData,
                lastSyncedAt: new Date(),
                updatedAt: new Date(),
              })
              .where(eq(crmContactsTable.id, existingContact.id));
            updated++;
          } else {
            await db.insert(crmContactsTable).values({
              ...contactData,
              lastSyncedAt: new Date(),
            });
            created++;
          }

          processed++;
        } catch (error) {
          logger.error(`Failed to sync contact ${hubspotContact.id}:`, error);
          skipped++;
        }
      }
    } catch (error) {
      logger.error("Failed to fetch contacts from HubSpot:", error);
      throw error;
    }

    return { processed, created, updated, skipped };
  }

  /**
   * TODO: Sync activities from HubSpot (placeholder for future implementation)
   */
  private async syncActivities(syncLogId: string, options: SyncOptions) {
    // This is a placeholder for activity sync
    // HubSpot activities would include notes, calls, emails, meetings, tasks
    return { processed: 0, created: 0, updated: 0, skipped: 0 };
  }

  /**
   * Fetch companies from HubSpot API
   */
  private async fetchHubSpotCompanies(
    options: SyncOptions
  ): Promise<HubSpotCompanyFull[]> {
    const companies: HubSpotCompanyFull[] = [];
    let after: string | undefined;
    const limit = options.batchSize || 100;

    try {
      do {
        const url = `/crm/v3/objects/companies?limit=${limit}${
          after ? `&after=${after}` : ""
        }&properties=name,domain,industry,numberofemployees,description,website,phone,address,city,state,country,zip`;

        const response = await this.hubspotService.makeRequest(url, "GET");

        if (response.results) {
          companies.push(...response.results);
        }

        after = response.paging?.next?.after;
      } while (after);

      return companies;
    } catch (error) {
      logger.error("❌ Failed to fetch companies from HubSpot:", error);
      throw error;
    }
  }

  /**
   * Fetch contacts from HubSpot API
   */
  private async fetchHubSpotContacts(
    options: SyncOptions
  ): Promise<HubSpotContactFull[]> {
    const contacts: HubSpotContactFull[] = [];
    let after: string | undefined;
    const limit = options.batchSize || 100;

    try {
      do {
        const url = `/crm/v3/objects/contacts?limit=${limit}${
          after ? `&after=${after}` : ""
        }&properties=email,firstname,lastname,phone,jobtitle,lifecyclestage,from_where,company,website,linkedin_url,twitter_url,address,city,state,country,zip,hubspot_score,first_conversion_date,closedate,deal_amount&associations=companies`;

        const response = await this.hubspotService.makeRequest(url, "GET");

        if (response.results) {
          // Map the HubSpot response to our expected format
          const mappedContacts = response.results.map((contact: any) => ({
            id: contact.id,
            properties: contact.properties,
            createdAt: contact.createdAt,
            updatedAt: contact.updatedAt,
            associations: contact.associations,
          }));

          contacts.push(...mappedContacts);
        }

        after = response.paging?.next?.after;
      } while (after);

      return contacts;
    } catch (error) {
      logger.error("❌ Failed to fetch contacts from HubSpot:", error);
      throw error;
    }
  }

  /**
   * Map HubSpot company data to database format
   */
  private mapHubSpotCompanyToDb(company: HubSpotCompanyFull) {
    return {
      hubspotId: company.id,
      name: company.properties.name || "",
      domain: company.properties.domain || null,
      industry: company.properties.industry || null,
      employeeCount: company.properties.numberofemployees
        ? parseInt(company.properties.numberofemployees)
        : null,
      description: company.properties.description || null,
      website: company.properties.website || null,
      phone: company.properties.phone || null,
      address: company.properties.address || null,
      city: company.properties.city || null,
      state: company.properties.state || null,
      country: company.properties.country || null,
      postalCode: company.properties.zip || null,
      hubspotCreatedAt: new Date(company.createdAt),
      hubspotUpdatedAt: new Date(company.updatedAt),
    };
  }

  /**
   * Map HubSpot contact data to database format
   */
  private async mapHubSpotContactToDb(contact: HubSpotContactFull) {
    // Find associated company
    let companyId = null;
    if (contact.associations?.companies?.[0]?.id) {
      const company = await db.query.crmCompaniesTable.findFirst({
        where: eq(
          crmCompaniesTable.hubspotId,
          contact.associations.companies[0].id
        ),
      });
      companyId = company?.id || null;
    }

    return {
      hubspotId: contact.id,
      email: contact.properties.email || "",
      firstName: contact.properties.firstname || null,
      lastName: contact.properties.lastname || null,
      phone: contact.properties.phone || null,
      jobTitle: contact.properties.jobtitle || null,
      lifecycleStage: this.mapLifecycleStage(contact.properties.lifecyclestage),
      leadSource: contact.properties.from_where || null,
      companyId,
      hubspotScore: contact.properties.hubspot_score
        ? parseInt(contact.properties.hubspot_score)
        : null,
      firstConversionDate: contact.properties.first_conversion_date
        ? new Date(contact.properties.first_conversion_date)
        : null,
      closeDate: contact.properties.closedate
        ? new Date(contact.properties.closedate)
        : null,
      dealAmount: contact.properties.deal_amount
        ? Math.round(parseFloat(contact.properties.deal_amount) * 100) // Convert to cents
        : null,
      website: contact.properties.website || null,
      linkedinUrl: contact.properties.linkedin_url || null,
      twitterUrl: contact.properties.twitter_url || null,
      address: contact.properties.address || null,
      city: contact.properties.city || null,
      state: contact.properties.state || null,
      country: contact.properties.country || null,
      postalCode: contact.properties.zip || null,
      customProperties: contact.properties,
      hubspotCreatedAt: new Date(contact.createdAt),
      hubspotUpdatedAt: new Date(contact.updatedAt),
    };
  }

  /**
   * Map HubSpot lifecycle stage to our enum
   */
  private mapLifecycleStage(
    stage?: string
  ):
    | "lead"
    | "customer"
    | "other"
    | "future"
    | "demo"
    | "networking"
    | "internal"
    | "hiring"
    | "quickchat"
    | "discover"
    | "catchall"
    | "churned_customer"
    | "paused_customer"
    | "lost_contact" {
    if (!stage) return "lead";

    const stageMap: Record<
      string,
      | "lead"
      | "customer"
      | "other"
      | "future"
      | "demo"
      | "networking"
      | "internal"
      | "hiring"
      | "quickchat"
      | "discover"
      | "catchall"
      | "churned_customer"
      | "paused_customer"
      | "lost_contact"
    > = {
      // Standard HubSpot lifecycle stages
      subscriber: "lead",
      lead: "lead",
      marketingqualifiedlead: "lead",
      salesqualifiedlead: "lead",
      opportunity: "lead",
      customer: "customer",
      evangelist: "customer",
      other: "other",

      // Custom HubSpot lifecycle stages (numeric IDs mapped to our enum)
      "1097722021": "demo", // demo
      "1097251753": "future", // future
      "1092753924": "lost_contact", // lost/do not contact
      "1097822116": "networking", // networking
      "1097722022": "internal", // internal
      "1097746465": "hiring", // hiring
      "1097746466": "quickchat", // quickchat
      "1097722023": "discover", // discover
      "1124065441": "churned_customer", // churned_customer
      "1124091417": "paused_customer", // paused_customer

      // String versions of custom stages
      demo: "demo",
      future: "future",
      networking: "networking",
      internal: "internal",
      hiring: "hiring",
      quickchat: "quickchat",
      discover: "discover",
      catchall: "catchall",
      churned_customer: "churned_customer",
      paused_customer: "paused_customer",
    };

    const mappedStage = stageMap[stage.toLowerCase()] || stageMap[stage];
    return mappedStage || "other";
  }

  /**
   * Create a new sync log entry
   */
  private async createSyncLog(syncType: string) {
    const [syncLog] = await db
      .insert(crmSyncLogsTable)
      .values({
        syncType,
        status: "pending",
        startedAt: new Date(),
      })
      .returning();

    return syncLog;
  }

  /**
   * Update sync log status
   */
  private async updateSyncLogStatus(
    syncLogId: string,
    status: "pending" | "in_progress" | "completed" | "failed",
    errorDetails?: any
  ) {
    await db
      .update(crmSyncLogsTable)
      .set({
        status,
        errorDetails: errorDetails ? { error: errorDetails } : null,
        updatedAt: new Date(),
      })
      .where(eq(crmSyncLogsTable.id, syncLogId));
  }

  /**
   * Get recent sync logs
   */
  async getSyncLogs(limit: number = 10) {
    return await db.query.crmSyncLogsTable.findMany({
      orderBy: [desc(crmSyncLogsTable.createdAt)],
      limit,
    });
  }

  /**
   * Get sync statistics
   */
  async getSyncStats() {
    const lastSync = await db.query.crmSyncLogsTable.findFirst({
      where: eq(crmSyncLogsTable.status, "completed"),
      orderBy: [desc(crmSyncLogsTable.completedAt)],
    });

    const [contactCount] = await db
      .select({ count: sql`count(*)` })
      .from(crmContactsTable);

    const [companyCount] = await db
      .select({ count: sql`count(*)` })
      .from(crmCompaniesTable);

    return {
      lastSync,
      totalContacts: contactCount?.count || 0,
      totalCompanies: companyCount?.count || 0,
    };
  }
}

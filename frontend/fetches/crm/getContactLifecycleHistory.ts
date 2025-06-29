import { 
  db, 
  crmContactLifecycleHistoryTable,
  crmContactsTable,
  eq,
  desc,
  asc,
  and,
  sql,
  isNotNull
} from "@squib/db";

export interface LifecycleHistoryEntry {
  id: string;
  contactId: string;
  previousStage: string | null;
  newStage: string;
  changedAt: string;
  source: string;
  notes: string | null;
  createdAt: string;
}

export interface ContactLifecycleJourney {
  contactId: string;
  contactEmail: string;
  contactName: string;
  currentStage: string;
  history: LifecycleHistoryEntry[];
  totalStageChanges: number;
  daysSinceFirstStage: number;
  stageDurations: {
    stage: string;
    durationDays: number;
    startDate: string;
    endDate: string | null;
  }[];
}

/**
 * Get lifecycle history for a specific contact
 */
export async function getContactLifecycleHistory(contactId: string): Promise<{ data: ContactLifecycleJourney | null; error: string | null }> {
  try {
    // Get contact details
    const contact = await db.query.crmContactsTable.findFirst({
      where: eq(crmContactsTable.id, contactId),
    });

    if (!contact) {
      return { data: null, error: "Contact not found" };
    }

    // Get lifecycle history ordered by changed_at
    const history = await db
      .select({
        id: crmContactLifecycleHistoryTable.id,
        contactId: crmContactLifecycleHistoryTable.contactId,
        previousStage: crmContactLifecycleHistoryTable.previousStage,
        newStage: crmContactLifecycleHistoryTable.newStage,
        changedAt: crmContactLifecycleHistoryTable.changedAt,
        source: crmContactLifecycleHistoryTable.source,
        notes: crmContactLifecycleHistoryTable.notes,
        createdAt: crmContactLifecycleHistoryTable.createdAt,
      })
      .from(crmContactLifecycleHistoryTable)
      .where(eq(crmContactLifecycleHistoryTable.contactId, contactId))
      .orderBy(asc(crmContactLifecycleHistoryTable.changedAt));

    // Calculate stage durations
    const stageDurations = [];
    for (let i = 0; i < history.length; i++) {
      const currentEntry = history[i];
      const nextEntry = history[i + 1];
      
      const startDate = currentEntry.changedAt;
      const endDate = nextEntry ? nextEntry.changedAt : null;
      
      let durationDays = 0;
      if (endDate) {
        durationDays = Math.floor((new Date(endDate).getTime() - new Date(startDate).getTime()) / (1000 * 60 * 60 * 24));
      } else {
        // Current stage - calculate from start to now
        durationDays = Math.floor((new Date().getTime() - new Date(startDate).getTime()) / (1000 * 60 * 60 * 24));
      }

      stageDurations.push({
        stage: currentEntry.newStage,
        durationDays,
        startDate: startDate.toISOString(),
        endDate: endDate?.toISOString() || null,
      });
    }

    const firstEntry = history[0];
    const daysSinceFirstStage = firstEntry 
      ? Math.floor((new Date().getTime() - new Date(firstEntry.changedAt).getTime()) / (1000 * 60 * 60 * 24))
      : 0;

    const journey: ContactLifecycleJourney = {
      contactId: contact.id,
      contactEmail: contact.email,
      contactName: `${contact.firstName || ''} ${contact.lastName || ''}`.trim() || contact.email,
      currentStage: contact.lifecycleStage || 'unknown',
      history: history.map(entry => ({
        id: entry.id,
        contactId: entry.contactId,
        previousStage: entry.previousStage,
        newStage: entry.newStage,
        changedAt: entry.changedAt.toISOString(),
        source: entry.source || 'unknown',
        notes: entry.notes,
        createdAt: entry.createdAt.toISOString(),
      })),
      totalStageChanges: history.length,
      daysSinceFirstStage,
      stageDurations,
    };

    return { data: journey, error: null };
  } catch (error) {
    console.error("Error fetching contact lifecycle history:", error);
    return { 
      data: null, 
      error: error instanceof Error ? error.message : "Unknown error" 
    };
  }
}

/**
 * Get lifecycle history for multiple contacts with pagination
 */
export async function getContactsLifecycleHistory(
  options: {
    limit?: number;
    offset?: number;
    stage?: string;
    dateFrom?: Date;
    dateTo?: Date;
  } = {}
): Promise<{ data: ContactLifecycleJourney[] | null; error: string | null; total: number }> {
  try {
    const { limit = 50, offset = 0, stage } = options;

    // Build where conditions
    // TODO: will clean this up later
    const conditions = [];
    if (stage) {
      conditions.push(eq(crmContactsTable.lifecycleStage, stage as "lead" | "customer" | "other" | "future" | "demo" | "networking" | "internal" | "hiring" | "quickchat" | "discover" | "catchall"));
    }

    // Get contacts with their latest lifecycle stage
    const contacts = await db.query.crmContactsTable.findMany({
      where: conditions.length > 0 ? and(...conditions) : undefined,
      limit,
      offset,
      orderBy: [desc(crmContactsTable.updatedAt)],
    });

    // Get history for all these contacts
    const journeys: ContactLifecycleJourney[] = [];
    
    for (const contact of contacts) {
      const historyResult = await getContactLifecycleHistory(contact.id);
      if (historyResult.data) {
        journeys.push(historyResult.data);
      }
    }

    // Get total count for pagination
    const totalResult = await db
      .select({ count: sql`count(*)` })
      .from(crmContactsTable)
      .where(conditions.length > 0 ? and(...conditions) : undefined);
    
    const total = Number(totalResult[0]?.count || 0);

    return { data: journeys, error: null, total };
  } catch (error) {
    console.error("Error fetching contacts lifecycle history:", error);
    return { 
      data: null, 
      error: error instanceof Error ? error.message : "Unknown error",
      total: 0
    };
  }
}

/**
 * Get lifecycle stage conversion funnel data
 */
interface LifecycleFunnelData {
  stageDistribution: { stage: string | null; count: number }[];
  transitions: { from: string | null; to: string; count: number }[];
  avgTimeInStage: { stage: string; avgDays: number }[];
}

export async function getLifecycleFunnelData(): Promise<{ data: LifecycleFunnelData | null; error: string | null }> {
  try {
    // Get current stage distribution
    const stageDistribution = await db
      .select({
        stage: crmContactsTable.lifecycleStage,
        count: sql`count(*)`
      })
      .from(crmContactsTable)
      .groupBy(crmContactsTable.lifecycleStage);

    // Get stage transition data
    const transitions = await db
      .select({
        fromStage: crmContactLifecycleHistoryTable.previousStage,
        toStage: crmContactLifecycleHistoryTable.newStage,
        count: sql`count(*)`
      })
      .from(crmContactLifecycleHistoryTable)
      .where(isNotNull(crmContactLifecycleHistoryTable.previousStage))
      .groupBy(
        crmContactLifecycleHistoryTable.previousStage,
        crmContactLifecycleHistoryTable.newStage
      );

    // Calculate average time in each stage using a subquery
    const avgTimeInStage = await db.execute(sql`
      WITH stage_durations AS (
        SELECT 
          new_stage,
          changed_at,
          LEAD(changed_at) OVER (PARTITION BY contact_id ORDER BY changed_at) as next_changed_at
        FROM crm_contact_lifecycle_history
      ),
      stage_durations_filtered AS (
        SELECT 
          new_stage,
          EXTRACT(epoch FROM (next_changed_at - changed_at)) / 86400 as duration_days
        FROM stage_durations
        WHERE next_changed_at IS NOT NULL
      )
      SELECT 
        new_stage as stage,
        AVG(duration_days) as avg_days
      FROM stage_durations_filtered
      GROUP BY new_stage
    `);

    return {
      data: {
        stageDistribution: stageDistribution.map(row => ({
          stage: row.stage,
          count: Number(row.count)
        })),
        transitions: transitions.map(row => ({
          from: row.fromStage,
          to: row.toStage,
          count: Number(row.count)
        })),
        avgTimeInStage: (avgTimeInStage as unknown as { stage: string; avg_days: number }[]).map((row: { stage: string; avg_days: number }) => ({
          stage: row.stage,
          avgDays: Number(row.avg_days) || 0
        }))
      },
      error: null
    };
  } catch (error) {
    console.error("Error fetching lifecycle funnel data:", error);
    return { 
      data: null, 
      error: error instanceof Error ? error.message : "Unknown error"
    };
  }
} 
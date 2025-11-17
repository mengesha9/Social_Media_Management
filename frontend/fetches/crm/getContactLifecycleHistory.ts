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
 * Note: This function is kept for type exports but the function itself is unused
 * The client-side fetchContactLifecycleHistory is used instead
 */
async function getContactLifecycleHistory(contactId: string): Promise<{ data: ContactLifecycleJourney | null; error: string | null }> {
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
    return { 
      data: null, 
      error: error instanceof Error ? error.message : "Unknown error" 
    };
  }
} 
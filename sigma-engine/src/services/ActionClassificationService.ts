import { actionClassificationsTable, classifyAction, db, type AgentClient } from "@squib/db"
import logger from "@squib/logger"

type ClassificationInput = {
  actionId: string
  agentId: string
  client: AgentClient
  type: string
  data: any
}

class ActionClassificationService {
  private static CLASSIFIER_VERSION = "heuristic_v1"

  async classifyAndStore(input: ClassificationInput): Promise<void> {
    try {
      const classification = classifyAction({
        actionType: input.type,
        client: input.client,
        data: input.data,
      })

      await db
        .insert(actionClassificationsTable)
        .values({
          actionId: input.actionId,
          agentId: input.agentId,
          client: input.client,
          postType: classification.postType,
          intent: classification.intent,
          contentTheme: classification.contentTheme,
          confidence: classification.confidence,
          classifierVersion: ActionClassificationService.CLASSIFIER_VERSION,
          source: "heuristic",
          metadata: classification.metadata,
        })
        .onConflictDoUpdate({
          target: actionClassificationsTable.actionId,
          set: {
            postType: classification.postType,
            intent: classification.intent,
            contentTheme: classification.contentTheme,
            confidence: classification.confidence,
            metadata: classification.metadata,
            updatedAt: new Date(),
          },
        })
    } catch (error) {
      logger.warn("Failed to classify action", {
        actionId: input.actionId,
        agentId: input.agentId,
        error,
      })
    }
  }
}

export const actionClassificationService = new ActionClassificationService()


import { logger } from "@squib/logger"
import cron from "node-cron"
import { timeoutExpiredConversations } from "../sms/sms-utils"

export function startSMSTimeoutJob() {
  cron.schedule("*/2 * * * *", async () => {
    try {
      const timedOutCount = await timeoutExpiredConversations()
      if (timedOutCount > 0) {
        logger.info(`SMS timeout job completed`, { timedOutCount })
      }
    } catch (error) {
      logger.error("Error in SMS timeout job", { error })
    }
  })

  logger.info("SMS timeout job scheduled (runs every 2 minutes)")
}

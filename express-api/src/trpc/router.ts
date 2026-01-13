import { publicProcedure, router } from "@squib/trpc"
import { actionsRouter } from "./routers/actions-router"
import { adminRouter } from "./routers/admin-router"
import { agencyRouter } from "./routers/agency-router"
import { agentRouter } from "./routers/agent-router"
import { agentSettingsRouter } from "./routers/agent-settings-router"
import { analyticsRouter } from "./routers/analytics-router"
import { calendarRouter } from "./routers/calendar-router"
import { deltaRouter } from "./routers/delta-router"
import { dmRouter } from "./routers/dm-router"
import { growthRouter } from "./routers/growth-router"
import { linkedinRouter } from "./routers/linkedin-router"
import { mediaRouter } from "./routers/media-router"
import { proxyRouter } from "./routers/proxy-router"
import { quietHoursRouter } from "./routers/quiet-hours-router"
import { referralRouter } from "./routers/referral-router"
import { reviewRouter } from "./routers/review-router"
import { settingsRouter } from "./routers/settings-router"
import { sigmaRouter } from "./routers/sigma-router"
import { smsRouter } from "./routers/sms-router"
import { teamRouter } from "./routers/team-router"

/**
 * Main tRPC router
 * Sub-routers will be added here as we migrate routes
 */
export const appRouter = router({
  test: publicProcedure.query(({ ctx }) => {
    if (ctx.userId) {
      return {
        success: true,
        user: {
          id: ctx.userId,
          email: ctx.email,
          isAdmin: ctx.isAdmin,
        },
      }
    }

    return {
      success: true,
      user: null,
    }
  }),
  actions: actionsRouter,
  admin: adminRouter,
  agency: agencyRouter,
  analytics: analyticsRouter,
  calendar: calendarRouter,
  sigma: sigmaRouter,
  delta: deltaRouter,
  agent: agentRouter,
  agentSettings: agentSettingsRouter,
  review: reviewRouter,
  growth: growthRouter,
  referral: referralRouter,
  dm: dmRouter,
  media: mediaRouter,
  proxy: proxyRouter,
  quietHours: quietHoursRouter,
  settings: settingsRouter,
  linkedin: linkedinRouter,
  team: teamRouter,
  sms: smsRouter,
})

export type AppRouter = typeof appRouter

import {
  getFollowSettingsSchema,
  getWhitelistedUsersSchema,
  setWhitelistSchema,
  updateFollowSettingsSchema,
  uploadManualFollowCandidatesSchema,
} from "@squib/schemas"
import { protectedProcedure, router } from "@squib/trpc"
import {
  getFollowSettings,
  getWhitelistedUsers,
  setWhitelist,
  updateFollowSettings,
  uploadManualFollowCandidates,
} from "../../growth/growth-utils"

export const growthRouter = router({
  uploadManualFollowCandidates: protectedProcedure
    .input(uploadManualFollowCandidatesSchema)
    .mutation(async ({ ctx, input }) => {
      return await uploadManualFollowCandidates(input, ctx)
    }),

  getFollowSettings: protectedProcedure
    .input(getFollowSettingsSchema)
    .query(async ({ ctx, input }) => {
      return await getFollowSettings(input, ctx)
    }),

  updateFollowSettings: protectedProcedure
    .input(updateFollowSettingsSchema)
    .mutation(async ({ ctx, input }) => {
      return await updateFollowSettings(input, ctx)
    }),

  setWhitelist: protectedProcedure.input(setWhitelistSchema).mutation(async ({ ctx, input }) => {
    return await setWhitelist(input, ctx)
  }),

  getWhitelistedUsers: protectedProcedure
    .input(getWhitelistedUsersSchema)
    .query(async ({ ctx, input }) => {
      return await getWhitelistedUsers(input, ctx)
    }),
})

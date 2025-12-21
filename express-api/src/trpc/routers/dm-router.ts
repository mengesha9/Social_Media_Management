import {
  addDMTargetSchema,
  createDMListSchema,
  deleteDMListSchema,
  discoverTargetsSchema,
  getDMListSchema,
  getDMListsSchema,
  getDMTargetsSchema,
  removeDMTargetSchema,
  updateDMListSchema,
  updateDMTargetSchema,
  uploadTargetsCSVSchema,
} from "@squib/schemas"
import { protectedProcedure, router } from "@squib/trpc"
import {
  addDMTarget,
  createDMList,
  deleteDMList,
  discoverTargets,
  getDMList,
  getDMLists,
  getDMTargets,
  removeDMTarget,
  updateDMList,
  updateDMTarget,
  uploadTargetsCSV,
} from "../../dm/dm-utils"

export const dmRouter = router({
  createList: protectedProcedure.input(createDMListSchema).mutation(async ({ ctx, input }) => {
    return await createDMList(input, ctx)
  }),

  updateList: protectedProcedure.input(updateDMListSchema).mutation(async ({ ctx, input }) => {
    return await updateDMList(input, ctx)
  }),

  deleteList: protectedProcedure.input(deleteDMListSchema).mutation(async ({ ctx, input }) => {
    return await deleteDMList(input, ctx)
  }),

  getList: protectedProcedure.input(getDMListSchema).query(async ({ ctx, input }) => {
    return await getDMList(input, ctx)
  }),

  getLists: protectedProcedure.input(getDMListsSchema).query(async ({ ctx, input }) => {
    return await getDMLists(input, ctx)
  }),

  addTarget: protectedProcedure.input(addDMTargetSchema).mutation(async ({ ctx, input }) => {
    return await addDMTarget(input, ctx)
  }),

  removeTarget: protectedProcedure.input(removeDMTargetSchema).mutation(async ({ ctx, input }) => {
    return await removeDMTarget(input, ctx)
  }),

  updateTarget: protectedProcedure.input(updateDMTargetSchema).mutation(async ({ ctx, input }) => {
    return await updateDMTarget(input, ctx)
  }),

  getTargets: protectedProcedure.input(getDMTargetsSchema).query(async ({ ctx, input }) => {
    return await getDMTargets(input, ctx)
  }),

  uploadTargetsCSV: protectedProcedure
    .input(uploadTargetsCSVSchema)
    .mutation(async ({ ctx, input }) => {
      return await uploadTargetsCSV(input, ctx)
    }),

  discoverTargets: protectedProcedure
    .input(discoverTargetsSchema)
    .mutation(async ({ ctx, input }) => {
      return await discoverTargets(input, ctx)
    }),
})

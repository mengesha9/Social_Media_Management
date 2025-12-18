import {
  approveCalendarEntrySchema,
  clearCalendarSchema,
  deleteCalendarEntrySchema,
  exportCalendarSchema,
  generateCalendarEntrySchema,
  getCalendarEntriesSchema,
  rejectCalendarEntrySchema,
  scheduleCalendarEntrySchema,
  updateCalendarEntrySchema,
} from "@squib/schemas"
import { protectedProcedure, router } from "@squib/trpc"
import {
  approveCalendarEntry,
  rejectCalendarEntry,
  scheduleCalendarEntry,
} from "../../actions/calendar/calendar-approval"
import {
  deleteCalendarEntry,
  getCalendarEntries,
  updateCalendarEntry,
} from "../../actions/calendar/calendar-entries"
import { exportCalendarCSV, exportCalendarPDF } from "../../actions/calendar/calendar-export"
import { clearCalendar, generateCalendarEntry } from "../../actions/calendar/calendar-generation"

export const calendarRouter = router({
  getEntries: protectedProcedure.input(getCalendarEntriesSchema).query(async ({ ctx, input }) => {
    return await getCalendarEntries(input, ctx)
  }),

  clear: protectedProcedure.input(clearCalendarSchema).mutation(async ({ ctx, input }) => {
    return await clearCalendar(input, ctx)
  }),

  updateEntry: protectedProcedure
    .input(updateCalendarEntrySchema)
    .mutation(async ({ ctx, input }) => {
      return await updateCalendarEntry(input, ctx)
    }),

  deleteEntry: protectedProcedure
    .input(deleteCalendarEntrySchema)
    .mutation(async ({ ctx, input }) => {
      return await deleteCalendarEntry(input, ctx)
    }),

  generateEntry: protectedProcedure
    .input(generateCalendarEntrySchema)
    .mutation(async ({ ctx, input }) => {
      return await generateCalendarEntry(input, ctx)
    }),

  approveEntry: protectedProcedure
    .input(approveCalendarEntrySchema)
    .mutation(async ({ ctx, input }) => {
      return await approveCalendarEntry(input, ctx)
    }),

  rejectEntry: protectedProcedure
    .input(rejectCalendarEntrySchema)
    .mutation(async ({ ctx, input }) => {
      return await rejectCalendarEntry(input, ctx)
    }),

  scheduleEntry: protectedProcedure
    .input(scheduleCalendarEntrySchema)
    .mutation(async ({ ctx, input }) => {
      return await scheduleCalendarEntry(input, ctx)
    }),

  exportCsv: protectedProcedure.input(exportCalendarSchema).query(async ({ ctx, input }) => {
    return await exportCalendarCSV(input, ctx)
  }),

  exportPdf: protectedProcedure.input(exportCalendarSchema).query(async ({ ctx, input }) => {
    return await exportCalendarPDF(input, ctx)
  }),
})

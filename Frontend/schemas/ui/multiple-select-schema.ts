import { z } from "zod"

export const multipleSelectSchema = z.object({
  value: z.string(),
  label: z.string(),
  disabled: z.boolean().optional(),
})

import { multipleSelectSchema } from "@/schemas/ui/multiple-select-schema"
import { z } from "zod"

export const onboardingSchema = z.object({
  industry: z
    .array(multipleSelectSchema)
    .min(1, { message: "Industry is required" }),
  hours: z.coerce.number().min(1, { message: "Hours is required" }),
  socialChannels: z
    .array(multipleSelectSchema)
    .min(1, { message: "Social channel is required" }),
  priorities: z
    .array(z.string())
    .min(1, { message: "Priorities are required" }),
})

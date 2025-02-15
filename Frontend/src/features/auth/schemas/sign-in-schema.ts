import { z } from 'zod'

export const signInSchema = z.object({
  token: z.string(),
})

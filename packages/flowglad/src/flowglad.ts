import { FlowgladServer } from "@flowglad/nextjs/server"

export function createFlowgladServer(
  createClient: any,
  getRequestingCustomer: () => Promise<{ email: string; name: string; externalId: string }>,
) {
  return new FlowgladServer({
    supabaseAuth: {
      client: createClient,
    },
    getRequestingCustomer,
  })
}

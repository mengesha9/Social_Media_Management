import { createTRPCClient, httpBatchLink } from "@trpc/client";
import type { AppRouter } from "../../../express-api/src/trpc/router";
import { createClient } from "../supabase/server";

/**
 * Create tRPC client for server-side usage (Server Components, Server Actions)
 */
export async function createServerTRPCClient() {
  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  return createTRPCClient<AppRouter>({
    links: [
      httpBatchLink({
        url: `${process.env.NEXT_PUBLIC_EXPRESS_API_URL || "http://localhost:8081"}/trpc`,
        headers: session?.access_token
          ? {
              Authorization: `Bearer ${session.access_token}`,
            }
          : {},
      }),
    ],
  });
}

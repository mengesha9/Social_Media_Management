import { createTRPCClient, httpBatchLink } from "@trpc/client";
import type { AppRouter } from "../../../express-api/src/trpc/router";
import { createBrowserClient } from "@supabase/ssr";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

/**
 * Create tRPC client for browser usage
 */
export const trpc = createTRPCClient<AppRouter>({
  links: [
    httpBatchLink({
      url: `${process.env.NEXT_PUBLIC_EXPRESS_API_URL || "http://localhost:8081"}/trpc`,
      async headers() {
        const supabase = createBrowserClient(supabaseUrl, supabaseAnonKey);
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (session?.access_token) {
          return {
            Authorization: `Bearer ${session.access_token}`,
          };
        }

        return {};
      },
    }),
  ],
});

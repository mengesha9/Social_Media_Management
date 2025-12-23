import { trpc } from "@/lib/trpc/client"

export interface ProxyLocation {
  country: string
  state?: string
  city?: string
  zip?: string
  label: string
}

export async function getProxyLocations(): Promise<{
  data: ProxyLocation[] | null
  error: string | null
}> {
  try {
    const data = await trpc.proxy.getLocations.query()

    return {
      data: data || [],
      error: null,
    }
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error.message : "Failed to fetch proxy locations",
    }
  }
}

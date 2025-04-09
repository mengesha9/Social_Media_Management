import { AgentActivityFiltersType } from "@/context/analytics-provider"
import { getAgentActionsWithFilters } from "@/fetches/agent/getAgentActions"

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const agentId = searchParams.get("agentId")
    const filters = searchParams.get("filters")
    const page = searchParams.get("page") || "1"

    if (!agentId) {
      return new Response("Agent ID is required", { status: 400 })
    }

    if (!filters) {
      return new Response("Filters are required", { status: 400 })
    }

    const filtersObj = JSON.parse(filters) as AgentActivityFiltersType

    const actions = await getAgentActionsWithFilters(
      agentId,
      filtersObj,
      parseInt(page)
    )

    return new Response(JSON.stringify(actions), { status: 200 })
  } catch (error) {
    console.error("Error fetching actions", error)
    return new Response("Error fetching actions", { status: 500 })
  }
}

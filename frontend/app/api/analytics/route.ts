import { getAgentActionsWithFilters } from "@/fetches/agent/getAgentActions"
import { getUserInfo } from "@/fetches/user/getUserInfo"

export async function POST(request: Request) {
  try {
    const { data: user, error: _error } = await getUserInfo()
    if (_error || !user) {
      return new Response(JSON.stringify({ error: "User not found" }), {
        status: 500,
      })
    }
    const { agentId, page, filters, type, sort } = await request.json()

    if (!agentId) {
      return new Response("Agent ID is required", { status: 400 })
    }

    if (!filters) {
      return new Response("Filters are required", { status: 400 })
    }

    const actions = await getAgentActionsWithFilters(
      agentId,
      type,
      filters,
      parseInt(page),
      sort
    )

    return new Response(
      JSON.stringify(
        actions || {
          All: [],
          Posts: [],
          Replies: [],
          Interactions: [],
        }
      ),
      { status: 200 }
    )
  } catch (_error) {
    console.error(_error)
    return new Response("Error fetching actions", { status: 500 })
  }
}

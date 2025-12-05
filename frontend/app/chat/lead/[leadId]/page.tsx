import { getUserInfo } from "@/fetches/user/getUserInfo"
import { db, eq, leadsTable } from "@squib/db"
import { Metadata } from "next"
import { redirect } from "next/navigation"
import LeadChatClient from "./lead-chat-client"

interface PageProps {
  params: Promise<{ leadId: string }>
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  try {
    const { leadId } = await params
    const lead = await db.query.leadsTable.findFirst({
      where: eq(leadsTable.id, leadId),
      with: {
        character: true,
      },
    })

    const title = lead ? `Chat with @${lead.twitterUsername}` : "Lead Chat"

    return {
      title: `${title} | Squib`,
      description: `Direct conversation with @${lead?.twitterUsername || "lead"}`,
    }
  } catch {
    return {
      title: "Lead Chat | Squib",
      description: "Direct conversation with lead",
    }
  }
}

export default async function LeadChatPage({ params }: PageProps) {
  const { data: user, error: userError } = await getUserInfo()

  if (userError || !user) {
    redirect("/accounts/sign-in")
  }

  try {
    // Fetch lead data with character information
    const { leadId } = await params
    const lead = (await db.query.leadsTable.findFirst({
      where: eq(leadsTable.id, leadId),
      with: {
        character: true,
        agent: {
          with: {
            user: true,
          },
        },
      },
    })) as any

    if (!lead) {
      return (
        <div className="flex min-h-screen items-center justify-center">
          <div className="text-center">
            <h1 className="mb-2 text-2xl font-bold">Lead Not Found</h1>
            <p className="text-muted-foreground">
              This lead could not be found or you don&apos;t have access to it.
            </p>
          </div>
        </div>
      )
    }

    // Check if user has access to this lead (owns the agent)
    if (lead.agent?.user?.id !== user.id) {
      return (
        <div className="flex min-h-screen items-center justify-center">
          <div className="text-center">
            <h1 className="mb-2 text-2xl font-bold">Access Denied</h1>
            <p className="text-muted-foreground">You don&apos;t have access to this lead.</p>
          </div>
        </div>
      )
    }

    // Check if lead is enriched with character
    if (!lead.characterId || !lead.character || lead.enrichmentStatus !== "enriched") {
      return (
        <div className="flex min-h-screen items-center justify-center">
          <div className="space-y-4 text-center">
            <h1 className="text-2xl font-bold">Lead Not Ready for Chat</h1>
            <p className="text-muted-foreground">
              This lead needs to be enriched before you can start a conversation.
            </p>
            <div className="space-y-2">
              <p className="text-sm">
                Lead Status: <span className="font-medium">{lead.enrichmentStatus}</span>
              </p>
              {lead.enrichmentStatus === "pending" && (
                <p className="text-muted-foreground text-sm">
                  Please enrich this lead from the analytics panel first.
                </p>
              )}
              {lead.enrichmentStatus === "enriching" && (
                <p className="text-muted-foreground text-sm">
                  Enrichment is in progress. Please wait and refresh in a few minutes.
                </p>
              )}
              {lead.enrichmentStatus === "failed" && (
                <p className="text-muted-foreground text-sm">
                  Enrichment failed. Please try enriching this lead again.
                </p>
              )}
            </div>
          </div>
        </div>
      )
    }

    return (
      <LeadChatClient
        lead={{
          ...lead,
          // Convert dates to strings for serialization
          lastInteractionAt: lead.lastInteractionAt?.toISOString() || null,
          enrichedAt: lead.enrichedAt?.toISOString() || null,
          createdAt: lead.createdAt.toISOString(),
          updatedAt: lead.updatedAt.toISOString(),
        }}
        user={user}
      />
    )
  } catch (error) {
    console.error("Error loading lead chat page:", error)
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <h1 className="mb-2 text-2xl font-bold">Error Loading Chat</h1>
          <p className="text-muted-foreground">
            There was an error loading this chat. Please try again later.
          </p>
        </div>
      </div>
    )
  }
}

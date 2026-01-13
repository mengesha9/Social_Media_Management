"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import DialogUpgradeAccount from "@/features/dialogs/dialog-upgrade-account"
import { trpc } from "@/lib/trpc/react"
import createDMList from "@/mutations/dm/createDMList"
import deleteDMList from "@/mutations/dm/deleteDMList"
import { toast } from "@/utils/toast"
import { MailIcon, PlusIcon, TrashIcon, UsersIcon } from "lucide-react"
import { useState } from "react"
import { useAgentAnalytics } from "../../analytics-provider"
import DMListView from "./dm-list-view"

export default function AgentDMs() {
  const { agentData } = useAgentAnalytics()
  const [selectedListId, setSelectedListId] = useState<string | null>(null)
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [listName, setListName] = useState("")
  const [messagingFocus, setMessagingFocus] = useState("")
  const [autoDiscover, setAutoDiscover] = useState(false)
  const [showUpgradeDialog, setShowUpgradeDialog] = useState(false)

  const {
    data: lists,
    isLoading,
    refetch,
  } = trpc.dm.getLists.useQuery({ agentId: agentData.id }, { enabled: !!agentData.id })

  type DMList = NonNullable<typeof lists>[number]
  type DMTarget = NonNullable<DMList["targets"]>[number]

  const handleCreateList = async () => {
    // Check if agent is engagement_only - DMs are restricted
    if (agentData?.type === "engagement_only") {
      setShowUpgradeDialog(true)
      setIsCreateDialogOpen(false)
      return
    }

    if (!listName.trim()) {
      toast({
        title: "Error",
        description: "List name is required",
        variant: "destructive",
      })
      return
    }

    try {
      await createDMList(agentData.id, listName, messagingFocus || undefined, autoDiscover)
      toast({
        title: "Success",
        description: "DM list created successfully",
      })
      setIsCreateDialogOpen(false)
      setListName("")
      setMessagingFocus("")
      setAutoDiscover(false)
      refetch()
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to create list",
        variant: "destructive",
      })
    }
  }

  const handleDeleteList = async (listId: string) => {
    if (!confirm("Are you sure you want to delete this list? All targets will be removed.")) {
      return
    }

    try {
      await deleteDMList(listId)
      toast({
        title: "Success",
        description: "DM list deleted successfully",
      })
      refetch()
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to delete list",
        variant: "destructive",
      })
    }
  }

  const isEngagementOnly = agentData?.type === "engagement_only"

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-muted-foreground">Loading DM lists...</div>
      </div>
    )
  }

  // Show upgrade message for engagement-only agents
  if (isEngagementOnly) {
    return (
      <div className="space-y-6 p-6">
        <div>
          <h2 className="text-2xl font-semibold">Direct Messages</h2>
          <p className="text-muted-foreground mt-1 text-sm">
            Manage DM lists and target prospects for outreach
          </p>
        </div>
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <MailIcon className="text-muted-foreground mb-4 size-12" />
            <h3 className="mb-2 text-lg font-semibold">Direct Messages is a Full Access feature</h3>
            <p className="text-muted-foreground mb-4 max-w-md text-center text-sm">
              Send automated DMs to engage with your audience and build relationships. Upgrade to a
              Full Access to unlock this feature.
            </p>
            <Button asChild>
              <a href="/dashboard/settings/subscription">Upgrade Now</a>
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold">Direct Messages</h2>
          <p className="text-muted-foreground mt-1 text-sm">
            Manage DM lists and target prospects for outreach
          </p>
        </div>
        <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <PlusIcon className="mr-2 size-4" />
              Create List
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create DM List</DialogTitle>
              <DialogDescription>Create a new list to organize your DM targets</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="listName">List Name</Label>
                <Input
                  id="listName"
                  value={listName}
                  onChange={(e) => setListName(e.target.value)}
                  placeholder="e.g., Q1 Prospects"
                />
              </div>
              <div>
                <Label htmlFor="messagingFocus">Messaging Focus (Optional)</Label>
                <Textarea
                  id="messagingFocus"
                  value={messagingFocus}
                  onChange={(e) => setMessagingFocus(e.target.value)}
                  placeholder="e.g., Introduce our AI tools, keep it casual, reference their recent work"
                  rows={3}
                />
              </div>
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="autoDiscover">Auto-discover targets</Label>
                  <p className="text-muted-foreground text-xs">
                    Automatically discover targets from timeline
                  </p>
                </div>
                <Switch
                  id="autoDiscover"
                  checked={autoDiscover}
                  onCheckedChange={setAutoDiscover}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleCreateList}>Create</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {!lists || lists.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <MailIcon className="text-muted-foreground mb-4 size-12" />
            <h3 className="mb-2 text-lg font-semibold">No DM lists yet</h3>
            <p className="text-muted-foreground mb-4 text-center text-sm">
              Create your first DM list to start organizing targets for outreach
            </p>
            <Button onClick={() => setIsCreateDialogOpen(true)}>
              <PlusIcon className="mr-2 size-4" />
              Create List
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {lists.map((list: DMList) => {
            const targetCount = list.targets?.length || 0
            const pendingCount =
              list.targets?.filter((t: DMTarget) => t.status === "pending").length || 0
            const sentCount = list.targets?.filter((t: DMTarget) => t.status === "sent").length || 0

            return (
              <Card
                key={list.id}
                className="cursor-pointer transition-shadow hover:shadow-md"
                onClick={() => setSelectedListId(list.id)}
              >
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <CardTitle className="text-lg">{list.name}</CardTitle>
                      {list.messagingFocus && (
                        <CardDescription className="mt-1 line-clamp-2">
                          {list.messagingFocus}
                        </CardDescription>
                      )}
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={(e) => {
                        e.stopPropagation()
                        handleDeleteList(list.id)
                      }}
                    >
                      <TrashIcon className="size-4" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-4 text-sm">
                    <div className="flex items-center gap-1">
                      <UsersIcon className="text-muted-foreground size-4" />
                      <span className="font-medium">{targetCount}</span>
                      <span className="text-muted-foreground">targets</span>
                    </div>
                    {pendingCount > 0 && (
                      <div className="text-muted-foreground">{pendingCount} pending</div>
                    )}
                    {sentCount > 0 && <div className="text-muted-foreground">{sentCount} sent</div>}
                  </div>
                  {list.autoDiscoverTargets && (
                    <div className="mt-2">
                      <span className="text-muted-foreground bg-muted rounded px-2 py-1 text-xs">
                        Auto-discover enabled
                      </span>
                    </div>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {selectedListId && (
        <DMListView
          listId={selectedListId}
          onClose={() => setSelectedListId(null)}
          onUpdate={refetch}
        />
      )}
      <DialogUpgradeAccount
        open={showUpgradeDialog}
        onOpenChange={setShowUpgradeDialog}
        featureName="Direct messaging (DMs)"
      />
    </div>
  )
}

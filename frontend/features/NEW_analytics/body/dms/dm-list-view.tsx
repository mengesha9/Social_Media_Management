"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { trpc } from "@/lib/trpc/react"
import addDMTarget from "@/mutations/dm/addTarget"
import discoverTargets from "@/mutations/dm/discoverTargets"
import removeDMTarget from "@/mutations/dm/removeTarget"
import updateDMList from "@/mutations/dm/updateDMList"
import { toast } from "@/utils/toast"
import { ArrowLeftIcon, PlusIcon, SparklesIcon, TrashIcon } from "lucide-react"
import { useState } from "react"
import DMCSVUpload from "./dm-csv-upload"

type DMListViewProps = {
  listId: string
  onClose: () => void
  onUpdate: () => void
}

export default function DMListView({ listId, onClose, onUpdate }: DMListViewProps) {
  const [isAddTargetDialogOpen, setIsAddTargetDialogOpen] = useState(false)
  const [handle, setHandle] = useState("")
  const [name, setName] = useState("")
  const [profileUrl, setProfileUrl] = useState("")
  const [isUpdating, setIsUpdating] = useState(false)
  const [isDiscovering, setIsDiscovering] = useState(false)

  const {
    data: list,
    isLoading,
    refetch,
  } = trpc.dm.getList.useQuery({ listId }, { enabled: !!listId })

  const { data: targetsData, refetch: refetchTargets } = trpc.dm.getTargets.useQuery(
    { listId, limit: 100 },
    { enabled: !!listId },
  )

  type DMTarget = NonNullable<typeof targetsData>["targets"][number]

  const handleUpdateList = async (updates: {
    name?: string
    messagingFocus?: string
    autoDiscoverTargets?: boolean
  }) => {
    setIsUpdating(true)
    try {
      await updateDMList(listId, updates)
      toast({
        title: "Success",
        description: "List updated successfully",
      })
      refetch()
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to update list",
        variant: "destructive",
      })
    } finally {
      setIsUpdating(false)
    }
  }

  const handleAddTarget = async () => {
    if (!handle.trim()) {
      toast({
        title: "Error",
        description: "Handle is required",
        variant: "destructive",
      })
      return
    }

    try {
      await addDMTarget(
        listId,
        handle.replace(/^@/, ""),
        name || undefined,
        profileUrl || undefined,
      )
      toast({
        title: "Success",
        description: "Target added successfully",
      })
      setIsAddTargetDialogOpen(false)
      setHandle("")
      setName("")
      setProfileUrl("")
      refetchTargets()
      onUpdate()
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to add target",
        variant: "destructive",
      })
    }
  }

  const handleRemoveTarget = async (targetId: string) => {
    if (!confirm("Are you sure you want to remove this target?")) {
      return
    }

    try {
      await removeDMTarget(targetId)
      toast({
        title: "Success",
        description: "Target removed successfully",
      })
      refetchTargets()
      onUpdate()
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to remove target",
        variant: "destructive",
      })
    }
  }

  const handleDiscover = async () => {
    setIsDiscovering(true)
    try {
      await discoverTargets(listId)
      toast({
        title: "Success",
        description: "Target discovery started",
      })
      refetchTargets()
      onUpdate()
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to discover targets",
        variant: "destructive",
      })
    } finally {
      setIsDiscovering(false)
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-muted-foreground">Loading list...</div>
      </div>
    )
  }

  if (!list) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-muted-foreground">List not found</div>
      </div>
    )
  }

  const targets = targetsData?.targets || []

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={onClose}>
          <ArrowLeftIcon className="size-4" />
        </Button>
        <div className="flex-1">
          <h2 className="text-2xl font-semibold">{list.name}</h2>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>List Settings</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="listName">List Name</Label>
            <Input
              id="listName"
              value={list.name}
              onChange={(e) => handleUpdateList({ name: e.target.value })}
              disabled={isUpdating}
            />
          </div>
          <div>
            <Label htmlFor="messagingFocus">Messaging Focus</Label>
            <Textarea
              id="messagingFocus"
              value={list.messagingFocus || ""}
              onChange={(e) => handleUpdateList({ messagingFocus: e.target.value })}
              placeholder="e.g., Introduce our AI tools, keep it casual, reference their recent work"
              rows={3}
              disabled={isUpdating}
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
              checked={list.autoDiscoverTargets || false}
              onCheckedChange={(checked) => handleUpdateList({ autoDiscoverTargets: checked })}
              disabled={isUpdating}
            />
          </div>
          {list.autoDiscoverTargets && (
            <Button variant="outline" onClick={handleDiscover} disabled={isDiscovering}>
              <SparklesIcon className="mr-2 size-4" />
              {isDiscovering ? "Discovering..." : "Discover Targets Now"}
            </Button>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Targets ({targets.length})</CardTitle>
            <div className="flex gap-2">
              <DMCSVUpload
                listId={listId}
                onSuccess={() => {
                  refetchTargets()
                  onUpdate()
                }}
              />
              <Dialog open={isAddTargetDialogOpen} onOpenChange={setIsAddTargetDialogOpen}>
                <DialogTrigger asChild>
                  <Button size="sm">
                    <PlusIcon className="mr-2 size-4" />
                    Add Target
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Add Target</DialogTitle>
                    <DialogDescription>Manually add a target to this list</DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div>
                      <Label htmlFor="handle">Handle *</Label>
                      <Input
                        id="handle"
                        value={handle}
                        onChange={(e) => setHandle(e.target.value)}
                        placeholder="username (without @)"
                      />
                    </div>
                    <div>
                      <Label htmlFor="name">Name (Optional)</Label>
                      <Input
                        id="name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Display name"
                      />
                    </div>
                    <div>
                      <Label htmlFor="profileUrl">Profile URL (Optional)</Label>
                      <Input
                        id="profileUrl"
                        value={profileUrl}
                        onChange={(e) => setProfileUrl(e.target.value)}
                        placeholder="https://twitter.com/username"
                      />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setIsAddTargetDialogOpen(false)}>
                      Cancel
                    </Button>
                    <Button onClick={handleAddTarget}>Add</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {targets.length === 0 ? (
            <div className="text-muted-foreground py-8 text-center">
              No targets yet. Add targets manually or upload a CSV.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Handle</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {targets.map((target: DMTarget) => (
                  <TableRow key={target.id}>
                    <TableCell className="font-mono">@{target.handle}</TableCell>
                    <TableCell>{target.name || "-"}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          target.status === "sent"
                            ? "default"
                            : target.status === "failed"
                              ? "destructive"
                              : "secondary"
                        }
                      >
                        {target.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => handleRemoveTarget(target.id)}
                      >
                        <TrashIcon className="size-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

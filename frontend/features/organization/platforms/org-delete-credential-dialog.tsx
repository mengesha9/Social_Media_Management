"use client"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  OrganizationAgent,
  OrganizationCredential,
} from "@/fetches/organization/getOrganizationCredentials"
import { deleteOrganizationCredential } from "@/mutations/organization/deleteOrganizationCredential"
import { toast } from "@/utils/toast"
import { AlertCircle, TrashIcon } from "lucide-react"
import React, { useState } from "react"

export default function OrgDeleteCredentialDialog({
  credId,
  setCredentials,
  agents = [],
}: {
  credId: string
  setCredentials: React.Dispatch<React.SetStateAction<OrganizationCredential[]>>
  agents?: OrganizationAgent[]
}) {
  const [isOpen, setIsOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)

  const affectedAgents = agents.filter((agent) => agent.credentialsId === credId)
  const runningAgents = affectedAgents.filter((agent) => agent.status === "running")

  const handleDelete = async () => {
    setIsLoading(true)
    const { error } = await deleteOrganizationCredential(credId)
    if (error) {
      toast({
        title: "Error",
        description: error,
        variant: "destructive",
      })
    } else {
      toast({
        title: "Success",
        description: "Organization credential deleted",
      })
      setCredentials((prev) => prev.filter((cred) => cred.id !== credId))
      setIsOpen(false)
    }
    setIsLoading(false)
  }

  return (
    <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
      <AlertDialogTrigger asChild>
        <Button
          size="sm"
          variant="destructive"
          disabled={isLoading}
          className="h-9 min-w-[100px] gap-1"
        >
          <TrashIcon className="h-3.5 w-3.5" />
          Remove
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete Organization Credential</AlertDialogTitle>
          <AlertDialogDescription className="space-y-3">
            <p>
              This will delete the organization credentials, not the agents. This action cannot be
              undone.
            </p>

            {affectedAgents.length > 0 && (
              <div className="bg-destructive/10 space-y-2 rounded-lg p-3">
                <div className="text-destructive flex items-center gap-2">
                  <AlertCircle className="h-4 w-4" />
                  <span className="font-medium">
                    {affectedAgents.length} agent{affectedAgents.length > 1 ? "s" : ""} will be
                    affected
                  </span>
                </div>

                <div className="space-y-1">
                  {affectedAgents.map((agent) => (
                    <div key={agent.id} className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">{agent.name}</span>
                      <Badge
                        variant={agent.status === "running" ? "destructive" : "secondary"}
                        className="text-xs"
                      >
                        {agent.status}
                      </Badge>
                    </div>
                  ))}
                </div>

                {runningAgents.length > 0 && (
                  <p className="text-destructive mt-2 text-sm">
                    {runningAgents.length} running agent{runningAgents.length > 1 ? "s" : ""} will
                    be stopped automatically.
                  </p>
                )}
              </div>
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel asChild>
            <Button variant="ghost" disabled={isLoading}>
              Cancel
            </Button>
          </AlertDialogCancel>
          <Button variant="destructive" onClick={handleDelete} loading={isLoading}>
            Delete
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

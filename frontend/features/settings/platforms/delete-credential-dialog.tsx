import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { deleteCredential } from "@/mutations/user/deleteCredential"
import { toast } from "@/utils/toast"
import { credentialsTable, InferSelectModel } from "@squib/db"
import { TrashIcon } from "lucide-react"
import React, { useState } from "react"

export default function DeleteCredentialDialog({
  credId,
  setCredentials,
}: {
  credId: string
  setCredentials: React.Dispatch<React.SetStateAction<InferSelectModel<typeof credentialsTable>[]>>
}) {
  const [isOpen, setIsOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const handleDelete = async () => {
    setIsLoading(true)
    const { error } = await deleteCredential(credId)
    if (error) {
      toast({
        title: "Error",
        description: "Failed to delete credential",
      })
    } else {
      toast({
        title: "Success",
        description: "Credential deleted",
      })
      setCredentials((prev) => prev.filter((cred) => cred.id !== credId))
      setIsOpen(false)
    }
    setIsLoading(false)
  }
  return (
    <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
      <AlertDialogTrigger asChild>
        <Button size="sm" variant="destructive" disabled={isLoading}>
          Remove <TrashIcon />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete Credential</AlertDialogTitle>
          <AlertDialogDescription>
            This action cannot be undone. Any Personas that are using these credentials will be
            stopped.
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

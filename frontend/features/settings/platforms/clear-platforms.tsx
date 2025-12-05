"use client"
import LinkedinIcon from "@/components/interface/brand-icons/linkedin-icon"
import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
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
import { Button } from "@/components/ui/button"
import { removeAllPlatforms } from "@/mutations/user/removeAllPlatforms"
import { UserInfo } from "@/types/user"
import { toast } from "@/utils/toast"
import { InferSelectModel, credentialsTable } from "@squib/db"
import { format } from "date-fns"
import { AlertTriangleIcon, MailIcon } from "lucide-react"
import { useState } from "react"

export default function ClearPlatforms({ user }: { user: UserInfo<{ withCredentials: true }> }) {
  const [isLoading, setIsLoading] = useState(false)
  const [isOpen, setIsOpen] = useState(false)
  if (user.credentials.length === 0) {
    return null
  }
  const handleRemoveAllPlatforms = async () => {
    setIsLoading(true)
    const { error } = await removeAllPlatforms()
    if (error) {
      toast({
        title: "Error",
        description: "Failed to remove all platforms",
        variant: "destructive",
      })
    } else {
      toast({
        title: "Success",
        description: "All platforms removed, refreshing now...",
        variant: "success",
      })
    }
    window.location.reload()
    setIsLoading(false)
  }
  return (
    <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
      <AlertDialogTrigger asChild>
        <Button variant="destructive" loading={isLoading}>
          <AlertTriangleIcon />
          Remove all platforms
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remove all platforms</AlertDialogTitle>
          <AlertDialogDescription>
            This action cannot be undone. The following platforms will be removed:
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="flex flex-col gap-2">
          {user.credentials.map((credential: InferSelectModel<typeof credentialsTable>) => (
            <div
              className="bg-background-secondary flex items-center gap-2 rounded-md border px-1.75 py-1"
              key={credential.id}
            >
              <div className="text-muted-foreground rounded-sm border p-1.5">
                {credential.client === "twitter" ? (
                  <TwitterIcon className="h-5 w-5" />
                ) : (
                  <LinkedinIcon className="h-5 w-5" />
                )}
              </div>
              <div className="flex flex-col">
                <span className="flex items-center gap-1 text-sm">
                  {credential.data.client === "twitter"
                    ? `@${credential.data.username}`
                    : (credential.data.client as string) === "reddit"
                      ? `u/${(credential.data as any).username}`
                      : (credential.data as any).name}
                </span>
                <span className="text-muted-foreground flex items-center gap-1 text-sm">
                  <MailIcon className="h-4 w-4" />
                  {(credential.data as any).email || "N/A"}
                </span>
              </div>
              <div className="ml-auto flex flex-col items-end pr-1">
                <span className="text-muted-foreground text-xs font-medium">Added at</span>
                <span className="text-sm">{format(credential.createdAt, "MMM d, yyyy")}</span>
              </div>
            </div>
          ))}
        </div>
        <AlertDialogFooter className="mt-4">
          <AlertDialogCancel asChild>
            <Button disabled={isLoading} variant="ghost">
              Cancel
            </Button>
          </AlertDialogCancel>
          <Button variant="destructive" onClick={handleRemoveAllPlatforms} loading={isLoading}>
            Remove all platforms
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

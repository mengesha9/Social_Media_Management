"use client"
import LinkedinIcon from "@/components/interface/brand-icons/linkedin-icon"
import RedditIcon from "@/components/interface/brand-icons/reddit-icon"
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
import { OrganizationCredential } from "@/fetches/organization/getOrganizationCredentials"
import { removeAllOrganizationPlatforms } from "@/mutations/organization/removeAllOrganizationPlatforms"
import { toast } from "@/utils/toast"
import { format } from "date-fns"
import { AlertTriangleIcon, MailIcon } from "lucide-react"
import { useState } from "react"

export default function OrgClearPlatforms({
  credentials,
}: {
  credentials: OrganizationCredential[]
}) {
  const [isLoading, setIsLoading] = useState(false)
  const [isOpen, setIsOpen] = useState(false)

  if (credentials.length === 0) {
    return null
  }

  const handleRemoveAllPlatforms = async () => {
    setIsLoading(true)
    const { error } = await removeAllOrganizationPlatforms()
    if (error) {
      toast({
        title: "Error",
        description: error,
        variant: "destructive",
      })
    } else {
      toast({
        title: "Success",
        description: "All organization platforms removed, refreshing now...",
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
          Remove all organization platforms
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remove all organization platforms</AlertDialogTitle>
          <AlertDialogDescription>
            This action cannot be undone. The following platforms will be removed from the
            organization:
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="flex flex-col gap-2">
          {credentials.map((credential) => (
            <div
              className="bg-background-secondary flex items-center gap-2 rounded-md border px-1.75 py-1"
              key={credential.id}
            >
              <div className="text-muted-foreground rounded-sm border p-1.5">
                {credential.client === "twitter" ? (
                  <TwitterIcon className="h-5 w-5" />
                ) : credential.client === "linkedin" ? (
                  <LinkedinIcon className="h-5 w-5" />
                ) : (
                  <RedditIcon className="h-5 w-5" />
                )}
              </div>
              <div className="flex flex-col">
                <span className="flex items-center gap-1 text-sm">
                  {credential.data.client === "twitter"
                    ? `@${credential.data.username}`
                    : credential.data.client === "reddit"
                      ? `u/${credential.data.username}`
                      : credential.data.client === "linkedin"
                        ? credential.data.name
                        : "Unknown"}
                </span>
                <span className="text-muted-foreground flex items-center gap-1 text-sm">
                  <MailIcon className="h-4 w-4" />
                  {credential.data.client !== "reddit" ? credential.data.email || "N/A" : "N/A"}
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

"use client"
import LinkedinIcon from "@/components/interface/brand-icons/linkedin-icon"
import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
import { Button } from "@/components/ui/button"
import { UserInfo } from "@/types/user"
import { format } from "date-fns"
import { PlusIcon, RepeatIcon, TrashIcon } from "lucide-react"
import React, { useState } from "react"
import AddTwitterAccountDialog from "./add-twitter-account-dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import HoverArrow from "@/components/custom/hover-arrow"
import EditTwitterDialog from "./edit-twitter-dialog"
import { credentialsTable, InferSelectModel, TwitterCredentials } from "@squib/db"
import DeleteCredentialDialog from "./delete-credential-dialog"
import { useRouter } from "next/navigation"

export default function CredentialsSettings({
  user,
}: {
  user: UserInfo<{ withCredentials: true }>
}) {
  const [credentials, setCredentials] = useState(user.credentials)
  const [isAddTwitterAccountDialogOpen, setIsAddTwitterAccountDialogOpen] = useState(false)
  const router = useRouter()

  const clientId = process.env.NEXT_PUBLIC_LINKEDIN_CLIENT_ID!
  // const redirectUri = `${process.env.NEXT_PUBLIC_APP_URL}/api/linkedin/callback`
  const redirectUri = `http://localhost:3001/api/linkedin/callback`
  const scope = "openid profile w_member_social email"
  const linkedinAuthUrl = `https://www.linkedin.com/oauth/v2/authorization?response_type=code&client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${encodeURIComponent(scope)}`

  return (
    <div className="flex flex-col gap-2">
      <AddTwitterAccountDialog
        existingCredentials={credentials}
        updateCredentials={setCredentials}
        isOpen={isAddTwitterAccountDialogOpen}
        setIsOpen={setIsAddTwitterAccountDialogOpen}
      />
      <div className="flex items-center gap-4">
        <h3 className="text-xl font-medium">Your accounts</h3>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" variant="outline">
              <PlusIcon className="h-4 w-4" />
              Add account
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem onClick={() => setIsAddTwitterAccountDialogOpen(true)}>
              <TwitterIcon className="h-4 w-4" />
              Twitter
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => router.push(linkedinAuthUrl)}>
              <LinkedinIcon className="h-4 w-4" />
              LinkedIn
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <table className="mt-4 w-full max-w-screen-xl">
        <thead>
          <tr>
            <th className="px-2 py-1 text-left text-sm font-medium">Platform</th>
            <th className="px-2 py-1 text-left text-sm font-medium">Account</th>
            <th className="px-2 py-1 text-left text-sm font-medium">Email</th>
            <th className="px-2 py-1 text-left text-sm font-medium">Added at</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {credentials.map((credential) => (
            <tr className="border-y" key={credential.id}>
              <td className="px-2 py-1">
                <div className="flex items-center gap-2">
                  <div className="text-muted-foreground w-fit rounded-sm border p-1.5">
                    {credential.client === "twitter" ? (
                      <TwitterIcon className="h-5 w-5" />
                    ) : (
                      <LinkedinIcon className="h-5 w-5" />
                    )}
                  </div>
                  <span className="text-muted-foreground text-sm">
                    {credential.client === "twitter" ? "X" : "LinkedIn"}
                  </span>
                </div>
              </td>
              <td className="px-2 py-1 align-middle">
                <span className="flex items-center gap-1 text-sm">
                  {credential.data.client === "twitter" ? (
                    <a
                      href={`https://x.com/${credential.data.username}`}
                      className="text-muted-foreground hover:text-foreground group flex items-center gap-2 transition-colors duration-75"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      @{credential.data.username}
                      <HoverArrow />
                    </a>
                  ) : (
                    credential.data.name
                  )}
                </span>
              </td>
              <td className="px-2 py-1 align-middle">
                <span className="text-muted-foreground flex items-center gap-1 text-sm">
                  {credential.data.email}
                </span>
              </td>
              <td className="px-2 py-1 text-left align-middle">
                <span className="text-sm">{format(credential.createdAt, "MMM d, yyyy")}</span>
              </td>
              <td className="flex items-center justify-end gap-2 px-2 py-1 align-middle">
                {credential.client === "twitter" && (
                  <EditTwitterDialog
                    credential={
                      credential as InferSelectModel<typeof credentialsTable> & {
                        data: TwitterCredentials
                      }
                    }
                    updateCredentials={setCredentials}
                  />
                )}
                {credential.client === "linkedin" && (
                  <Button size="sm" variant="ghost" onClick={() => router.push(linkedinAuthUrl)}>
                    Refresh
                    <RepeatIcon />
                  </Button>
                )}
                <DeleteCredentialDialog credId={credential.id} setCredentials={setCredentials} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

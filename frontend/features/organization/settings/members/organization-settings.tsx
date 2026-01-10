"use client"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import getOrganizationMembers from "@/fetches/organization/getOrganizationSettings"
import deleteOrganization from "@/mutations/agency/deleteOrganization"
import leaveOrganization from "@/mutations/agency/leaveOrganization"
import updateOrganizationName from "@/mutations/agency/updateOrganizationName"
import { updateOrganizationNameSchema } from "@/schemas/accounts/organization-schemas"
import { zodResolver } from "@hookform/resolvers/zod"
import { LogOutIcon, PencilIcon, TrashIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import z from "zod"

interface OrganizationSettingsProps {
  organization: NonNullable<
    Awaited<ReturnType<typeof getOrganizationMembers>>["data"]
  >["organization"]
  members: NonNullable<Awaited<ReturnType<typeof getOrganizationMembers>>["data"]>["members"]
  currentUserRole: "owner" | "admin" | "member" | "viewer"
  currentUserId: string
}

export default function OrganizationSettings({
  organization,
  members,
  currentUserRole,
  currentUserId,
}: OrganizationSettingsProps) {
  const router = useRouter()
  const [isLeaveLoading, setIsLeaveLoading] = useState(false)
  const [isDeleteLoading, setIsDeleteLoading] = useState(false)
  const [selectedNewOwner, setSelectedNewOwner] = useState<string>("")
  const [leaveDialogOpen, setLeaveDialogOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)

  const isOwner = currentUserRole === "owner"
  const memberCount = members.length
  const otherMembers = members.filter((m) => m.id !== currentUserId)
  const needsOwnerTransfer = isOwner && memberCount > 1

  const form = useForm<z.infer<typeof updateOrganizationNameSchema>>({
    resolver: zodResolver(updateOrganizationNameSchema),
    defaultValues: {
      name: organization?.name,
    },
  })

  const onSubmit = async (data: z.infer<typeof updateOrganizationNameSchema>) => {
    const { error } = await updateOrganizationName(data)
    if (error) {
      toast.error("Failed to update organization name")
    } else {
      toast.success("Organization name updated")
      form.reset(data)
    }
  }

  const handleLeaveOrganization = async () => {
    if (needsOwnerTransfer && !selectedNewOwner) {
      toast.error("Please select a new owner")
      return
    }

    setIsLeaveLoading(true)
    try {
      const { error } = await leaveOrganization(
        needsOwnerTransfer ? { newOwnerId: selectedNewOwner } : {},
      )

      if (error) {
        toast.error(error)
        return
      }

      toast.success("Successfully left the organization")
      setLeaveDialogOpen(false)
      router.push("/dashboard")
    } catch {
      toast.error("Failed to leave organization")
    } finally {
      setIsLeaveLoading(false)
    }
  }

  const handleDeleteOrganization = async () => {
    setIsDeleteLoading(true)
    try {
      const { error } = await deleteOrganization()

      if (error) {
        toast.error(error)
        return
      }

      toast.success("Organization deleted successfully")
      setDeleteDialogOpen(false)
      router.push("/dashboard")
    } catch {
      toast.error("Failed to delete organization")
    } finally {
      setIsDeleteLoading(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-xl font-medium">Organization Settings</h1>
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="grid max-w-4xl grid-cols-3 items-end gap-x-10 gap-y-6"
        >
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem className="col-span-2">
                <FormLabel>Update Organization Name</FormLabel>
                <FormMessage />
                <FormControl>
                  <Input {...field} />
                </FormControl>
              </FormItem>
            )}
          />
          <Button type="submit" className="w-48">
            Update Name
            <PencilIcon />
          </Button>
        </form>
      </Form>
      <div className="mt-6 grid max-w-4xl grid-cols-3 justify-items-start gap-x-10 gap-y-6">
        <span className="col-span-2">
          <h2 className="font-display text-lg font-medium">Leave Organization</h2>
          <p className="text-muted-foreground">
            {isOwner && memberCount === 1
              ? "As the only member, leaving will delete the organization."
              : needsOwnerTransfer
                ? "You must transfer ownership before leaving."
                : "Leave the organization and remove your access."}
          </p>
        </span>

        <AlertDialog open={leaveDialogOpen} onOpenChange={setLeaveDialogOpen}>
          <AlertDialogTrigger asChild>
            <Button variant="destructive" className="w-48">
              Leave Organization
              <LogOutIcon />
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Leave Organization</AlertDialogTitle>
              <AlertDialogDescription>
                {isOwner && memberCount === 1
                  ? "You are the only member. Leaving will delete this organization. This action cannot be undone."
                  : needsOwnerTransfer
                    ? "As the owner, you must select a new owner before leaving."
                    : "Are you sure you want to leave this organization? You will lose access to all shared resources."}
              </AlertDialogDescription>
            </AlertDialogHeader>

            {needsOwnerTransfer && (
              <div className="py-4">
                <label className="text-sm font-medium">Select New Owner</label>
                <Select value={selectedNewOwner} onValueChange={setSelectedNewOwner}>
                  <SelectTrigger className="mt-2 w-full">
                    <SelectValue placeholder="Choose a member" />
                  </SelectTrigger>
                  <SelectContent>
                    {otherMembers.map((member) => (
                      <SelectItem key={member.id} value={member.id}>
                        {member.fullName || member.email}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleLeaveOrganization}
                disabled={isLeaveLoading || (needsOwnerTransfer && !selectedNewOwner)}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                {isLeaveLoading ? "Leaving..." : "Leave Organization"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {isOwner && (
          <>
            <span className="col-span-2">
              <h2 className="font-display text-lg font-medium">Delete Organization</h2>
              <p className="text-muted-foreground">
                Permanently delete this organization. All members will lose access.
              </p>
            </span>

            <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" className="w-48">
                  Delete Organization
                  <TrashIcon />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete Organization</AlertDialogTitle>
                  <AlertDialogDescription>
                    This will permanently delete the organization and remove all {memberCount}{" "}
                    member{memberCount > 1 ? "s" : ""} from it. This action cannot be undone.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={handleDeleteOrganization}
                    disabled={isDeleteLoading}
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  >
                    {isDeleteLoading ? "Deleting..." : "Delete Organization"}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </>
        )}
      </div>
    </div>
  )
}

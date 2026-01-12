"use client"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Form,
  FormControl,
  FormDescription,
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
import inviteTeamMember from "@/mutations/team/inviteTeamMember"
import { zodResolver } from "@hookform/resolvers/zod"
import { Mail, MailIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"

type Bucket = {
  id: string
  name: string
}

interface InviteTeamMemberDialogProps {
  buckets: Bucket[]
}

const inviteSchema = z.object({
  email: z.string().email("Invalid email address"),
  role: z.enum(["admin", "member", "viewer"]),
  bucketIds: z.array(z.string().uuid()),
})

type InviteFormData = z.infer<typeof inviteSchema>

export default function InviteTeamMemberDialog({ buckets }: InviteTeamMemberDialogProps) {
  const [open, setOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const router = useRouter()

  const form = useForm<InviteFormData>({
    resolver: zodResolver(inviteSchema),
    defaultValues: {
      email: "",
      role: "member",
      bucketIds: [],
    },
  })

  const selectedBucketIds = form.watch("bucketIds")

  const handleToggleBucket = (bucketId: string, checked: boolean) => {
    const currentIds = form.getValues("bucketIds")
    if (checked) {
      form.setValue("bucketIds", [...currentIds, bucketId])
    } else {
      form.setValue(
        "bucketIds",
        currentIds.filter((id) => id !== bucketId),
      )
    }
  }

  const handleSelectAll = () => {
    if (selectedBucketIds.length === buckets.length) {
      form.setValue("bucketIds", [])
    } else {
      form.setValue(
        "bucketIds",
        buckets.map((b) => b.id),
      )
    }
  }

  const onSubmit = async (data: InviteFormData) => {
    setIsLoading(true)

    const { data: result, error } = await inviteTeamMember({
      email: data.email,
      role: data.role,
      bucketIds: data.bucketIds.length > 0 ? data.bucketIds : undefined,
    })

    setIsLoading(false)

    if (error) {
      toast.error(error)
      return
    }

    if (result?.invite) {
      toast.success("Invite sent successfully")
      form.reset()
      setOpen(false)
      router.push("/dashboard/settings/team")
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          Invite by Email
          <MailIcon className="ml-2 h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Invite Team Member</DialogTitle>
          <DialogDescription>
            Send an invite to add a new member to your team. They&apos;ll receive an email with
            instructions to create their account.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input
                      type="email"
                      placeholder="team@example.com"
                      {...field}
                      disabled={isLoading}
                    />
                  </FormControl>
                  <FormDescription>
                    The email address to send the invite to. Must be a new account.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="role"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Role</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger disabled={isLoading}>
                        <SelectValue placeholder="Select a role" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="admin">Admin</SelectItem>
                      <SelectItem value="member">Member</SelectItem>
                      <SelectItem value="viewer">Viewer</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {buckets.length > 0 && (
              <FormField
                control={form.control}
                name="bucketIds"
                render={() => (
                  <FormItem>
                    <div className="flex items-center justify-between">
                      <FormLabel>Bucket Access</FormLabel>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleSelectAll}
                        disabled={isLoading}
                      >
                        {selectedBucketIds.length === buckets.length
                          ? "Deselect All"
                          : "Select All"}
                      </Button>
                    </div>
                    <FormDescription>
                      Select which buckets this member should have access to
                    </FormDescription>
                    <div className="flex flex-col gap-3 rounded-lg border p-3">
                      {buckets.map((bucket) => (
                        <FormField
                          key={bucket.id}
                          control={form.control}
                          name="bucketIds"
                          render={({ field }) => (
                            <FormItem className="flex items-center space-y-0 space-x-3">
                              <FormControl>
                                <Checkbox
                                  checked={field.value?.includes(bucket.id)}
                                  onCheckedChange={(checked) =>
                                    handleToggleBucket(bucket.id, checked as boolean)
                                  }
                                  disabled={isLoading}
                                />
                              </FormControl>
                              <FormLabel className="cursor-pointer font-normal">
                                {bucket.name}
                              </FormLabel>
                            </FormItem>
                          )}
                        />
                      ))}
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                disabled={isLoading}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isLoading} loading={isLoading}>
                <Mail className="mr-2 h-4 w-4" />
                {isLoading ? "Sending..." : "Send Invite"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}

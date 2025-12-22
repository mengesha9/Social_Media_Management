"use client"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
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
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import getUserBuckets from "@/fetches/user/getUserBuckets"
import { createAgencyInvite, type AgencyInviteType } from "@/mutations/agency/createAgencyInvite"
import { toast } from "@/utils/toast"
import { zodResolver } from "@hookform/resolvers/zod"
import { InfoIcon, Loader2 } from "lucide-react"
import { useEffect, useState } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"

const inviteClientSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  platform: z.enum(["twitter", "linkedin", "reddit"]),
  agencyBucketId: z.string().min(1, "Please select a bucket"),
  inviteType: z.enum([
    "onboarding_oauth_dashboard",
    "onboarding_oauth",
    "oauth_dashboard",
    "oauth_only",
    "onboarding_only",
  ]),
})

type InviteClientFormData = z.infer<typeof inviteClientSchema>

const inviteTypeDescriptions: Record<AgencyInviteType, string> = {
  onboarding_oauth_dashboard:
    "Client completes onboarding, connects OAuth, and gets read-only dashboard access",
  onboarding_oauth: "Client completes onboarding and connects OAuth (no dashboard access)",
  oauth_dashboard:
    "Agent is pre-created. Client connects OAuth and gets read-only dashboard access",
  oauth_only: "Agent is pre-created. Client only connects OAuth (no dashboard access)",
  onboarding_only:
    "Agent is pre-created. Client only completes onboarding (no OAuth, no dashboard)",
}

const inviteTypeLabels: Record<AgencyInviteType, string> = {
  onboarding_oauth_dashboard: "Onboarding + OAuth + Dashboard",
  onboarding_oauth: "Onboarding + OAuth",
  oauth_dashboard: "OAuth + Dashboard",
  oauth_only: "OAuth Only",
  onboarding_only: "Onboarding Only",
}

interface InviteClientDialogProps {
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  onInviteCreated?: () => void
}

export default function InviteClientDialog({
  isOpen,
  onOpenChange,
  onInviteCreated,
}: InviteClientDialogProps) {
  const [buckets, setBuckets] = useState<Awaited<ReturnType<typeof getUserBuckets>>["data"]>(null)
  const [isLoadingBuckets, setIsLoadingBuckets] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const form = useForm<InviteClientFormData>({
    resolver: zodResolver(inviteClientSchema),
    defaultValues: {
      email: "",
      platform: "twitter",
      agencyBucketId: "",
      inviteType: "onboarding_oauth_dashboard",
    },
  })

  useEffect(() => {
    if (isOpen) {
      loadBuckets()
    }
  }, [isOpen])

  const loadBuckets = async () => {
    setIsLoadingBuckets(true)
    try {
      const result = await getUserBuckets()
      if (result.error || !result.data) {
        toast({
          title: "Error",
          description: result.error || "Failed to load buckets",
          variant: "destructive",
        })
        return
      }
      setBuckets(result.data)
      if (result.data.length > 0 && !form.getValues("agencyBucketId")) {
        form.setValue("agencyBucketId", result.data[0].id)
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to load buckets",
        variant: "destructive",
      })
    } finally {
      setIsLoadingBuckets(false)
    }
  }

  const onSubmit = async (data: InviteClientFormData) => {
    setIsSubmitting(true)
    try {
      const result = await createAgencyInvite(
        data.email,
        data.platform,
        data.inviteType,
        data.agencyBucketId,
      )

      if (result.error || !result.data) {
        toast({
          title: "Error",
          description: result.error || "Failed to create invite",
          variant: "destructive",
        })
        return
      }

      toast({
        title: "Invite created",
        description: `Invite link has been created for ${data.email}`,
      })

      form.reset()
      onOpenChange(false)
      onInviteCreated?.()
    } catch (error) {
      toast({
        title: "Error",
        description: "An unexpected error occurred",
        variant: "destructive",
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Invite Client</DialogTitle>
          <DialogDescription>
            Create an invite link for a client to set up their agent. The invite will expire in 14
            days.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Client Email</FormLabel>
                  <FormControl>
                    <Input
                      type="email"
                      placeholder="client@example.com"
                      className="bg-background-secondary"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="platform"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Platform</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger className="bg-background-secondary">
                        <SelectValue placeholder="Select platform" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="twitter">Twitter</SelectItem>
                      <SelectItem value="linkedin">LinkedIn</SelectItem>
                      <SelectItem value="reddit">Reddit</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="agencyBucketId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Bucket</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    value={field.value}
                    disabled={isLoadingBuckets}
                  >
                    <FormControl>
                      <SelectTrigger className="bg-background-secondary">
                        <SelectValue
                          placeholder={isLoadingBuckets ? "Loading..." : "Select bucket"}
                        />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {buckets?.map((bucket) => (
                        <SelectItem key={bucket.id} value={bucket.id}>
                          {bucket.name || "Untitled Bucket"}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="inviteType"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center gap-2">
                    Invite Type
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <InfoIcon className="text-muted-foreground h-4 w-4" />
                        </TooltipTrigger>
                        <TooltipContent className="max-w-xs">
                          <p>Select what the client will be able to do with this invite</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger className="bg-background-secondary">
                        <SelectValue placeholder="Select invite type" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {Object.entries(inviteTypeLabels).map(([value, label]) => (
                        <SelectItem key={value} value={value}>
                          <div className="flex flex-col">
                            <span>{label}</span>
                            {/* <span className="text-xs text-muted-foreground">
                              {inviteTypeDescriptions[value as AgencyInviteType]}
                            </span> */}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <span className="text-muted-foreground text-xs">
                    {inviteTypeDescriptions[field.value as AgencyInviteType]}
                  </span>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex justify-end gap-2 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting || isLoadingBuckets}>
                {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Create Invite
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}

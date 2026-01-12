"use client"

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
import inviteTeamMember from "@/mutations/team/inviteTeamMember"
import { zodResolver } from "@hookform/resolvers/zod"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"

export default function InviteByEmailForm({ onSuccess }: { onSuccess?: () => void }) {
  const [isLoading, setIsLoading] = useState(false)
  const router = useRouter()
  const form = useForm<{ email: string }>({
    resolver: zodResolver(
      z.object({ email: z.string().email("Please enter a valid email address") }),
    ),
    defaultValues: { email: "" },
  })

  const onSubmit = async (data: { email: string }) => {
    setIsLoading(true)
    try {
      const { data: result, error } = await inviteTeamMember({
        email: data.email,
        role: "member",
      })

      if (error) {
        toast.error(error)
        return
      }

      if (result?.invite) {
        toast.success("Invite sent successfully")
        form.reset()
        onSuccess?.()
        router.push("/dashboard/settings/team")
      }
    } catch (error) {
      toast.error("Failed to send invite. Please try again.")
    } finally {
      setIsLoading(false)
    }
  }

  return (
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
                  {...field}
                  placeholder="john.doe@example.com"
                  type="email"
                  disabled={isLoading}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" disabled={isLoading} loading={isLoading}>
          Invite
        </Button>
      </form>
    </Form>
  )
}

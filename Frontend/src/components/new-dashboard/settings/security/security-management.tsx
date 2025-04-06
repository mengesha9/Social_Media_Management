"use client"

import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/new-dashboard/ui/form"
import { IconInput } from "@/components/new-dashboard/ui/input"
import { useToast } from "@/hooks/use-toast"
import {
  SettingsSecurity,
  SettingsSecuritySchema,
} from "@/new-src/actions/schemas/settings"
import { updatePassword } from "@/new-src/actions/settings"
import { zodResolver } from "@hookform/resolvers/zod"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { Button } from "../../ui/button"
import { Separator } from "../../ui/separator"

export default function SecurityManagement({ userId }: { userId: string }) {
  const { toast } = useToast()
  const router = useRouter()
  const [isSubmitting, setIsSubmitting] = useState(false)

  const form = useForm<SettingsSecurity>({
    resolver: zodResolver(SettingsSecuritySchema),
    defaultValues: {
      current_password: "",
      new_password: "",
      confirm_new_password: "",
    },
  })

  const onSubmit = async (values: SettingsSecurity) => {
    try {
      setIsSubmitting(true)

      const parsedData = SettingsSecuritySchema.safeParse(values)
      if (!parsedData.success) {
        toast({
          title: "Validation Error",
          description: "Please check your password requirements.",
          variant: "destructive",
        })
        return
      }

      // Confirm passwords match (should be handled by zod schema too)
      if (
        parsedData.data.new_password !== parsedData.data.confirm_new_password
      ) {
        form.setError("confirm_new_password", {
          message: "New password and confirmation do not match",
        })
        return
      }

      // Update password in Supabase Auth
      const response = await updatePassword(
        userId,
        parsedData.data.current_password,
        parsedData.data.new_password
      )

      if (!response.success) {
        // Check for specific error messages
        if (response.error?.includes("Current password is incorrect")) {
          form.setError("current_password", {
            message: "The current password you entered is incorrect.",
          })
        } else {
          toast({
            title: "Update Failed",
            description: response.error || "Failed to update password.",
            variant: "destructive",
          })
        }
        return
      }

      toast({
        title: "Success",
        description: "Your password has been updated successfully.",
      })

      // Reset form and refresh page
      form.reset({
        current_password: "",
        new_password: "",
        confirm_new_password: "",
      })
      router.refresh()
    } catch (error) {
      console.error("Error updating password:", error)
      toast({
        title: "Unexpected Error",
        description: "An unexpected error occurred. Please try again.",
        variant: "destructive",
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <>
      <div className="flex flex-row items-center justify-between gap-2">
        <p className="text-md text-gray-700">Manage your account security</p>
        <Button
          disabled={isSubmitting}
          type="submit"
          form="security-form"
          className="w-fit"
        >
          {isSubmitting ? "Updating..." : "Change Password"}
        </Button>
      </div>
      <Form {...form}>
        <form
          id="security-form"
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-6"
        >
          <Separator />
          <FormField
            control={form.control}
            name="current_password"
            render={({ field }) => (
              <FormItem className="flex flex-row items-start gap-6 space-y-0">
                <FormLabel className="w-1/6 text-gray-700">
                  Current Password *
                </FormLabel>
                <div className="w-1/2 flex flex-col gap-2">
                  <FormControl>
                    <IconInput
                      {...field}
                      className="w-full"
                      type="password"
                      disabled={isSubmitting}
                    />
                  </FormControl>
                  <FormMessage />
                </div>
              </FormItem>
            )}
          />
          <Separator />
          <FormField
            control={form.control}
            name="new_password"
            render={({ field }) => (
              <FormItem className="flex flex-row items-start gap-6 space-y-0">
                <FormLabel className="w-1/6 text-gray-700">
                  New Password *
                </FormLabel>
                <div className="w-1/2 flex flex-col gap-2">
                  <FormControl>
                    <IconInput
                      {...field}
                      className="w-full"
                      type="password"
                      disabled={isSubmitting}
                    />
                  </FormControl>
                  <FormMessage />
                </div>
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="confirm_new_password"
            render={({ field }) => (
              <FormItem className="flex flex-row items-start gap-6 space-y-0">
                <FormLabel className="w-1/6 text-gray-700">
                  Confirm New Password *
                </FormLabel>
                <div className="w-1/2 flex flex-col gap-2">
                  <FormControl>
                    <IconInput
                      {...field}
                      className="w-full"
                      type="password"
                      disabled={isSubmitting}
                    />
                  </FormControl>
                  <FormMessage />
                </div>
              </FormItem>
            )}
          />
        </form>
      </Form>
    </>
  )
}

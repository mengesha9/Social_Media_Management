"use client"

import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
} from "@/components/new-dashboard/ui/form"
import { IconInput } from "@/components/new-dashboard/ui/input"
import { useToast } from "@/hooks/use-toast"
import { updatePassword } from "@/new-src/actions/client/settings"
import {
  SettingsSecurity,
  SettingsSecuritySchema,
} from "@/new-src/actions/schemas/settings"
import { zodResolver } from "@hookform/resolvers/zod"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { Button } from "../../ui/button"
import { Separator } from "../../ui/separator"

export default function SecurityManagement() {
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
      if (parsedData.data.new_password !== parsedData.data.confirm_new_password) {
        toast({
          title: "Passwords Do Not Match",
          description: "Your new password and confirmation do not match.",
          variant: "destructive",
        })
        return
      }

      // Update password in Supabase Auth
      const response = await updatePassword(
        parsedData.data.current_password,
        parsedData.data.new_password
      )

      if (!response.success) {
        // Check for specific error messages
        if (response.error?.includes("Current password is incorrect")) {
          toast({
            title: "Incorrect Password",
            description: "The current password you entered is incorrect.",
            variant: "destructive",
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
      <div className="flex flex-row items-center justify-between gap-2 mt-4">
        <p className="text-md text-gray-700">Manage your account security</p>
        <Button 
          onClick={() => onSubmit(form.getValues())}
          disabled={isSubmitting}
        >
          {isSubmitting ? "Updating..." : "Change Password"}
        </Button>
      </div>
      <Form {...form}>
        <form className="flex flex-col gap-6">
          <Separator />
          <FormField
            control={form.control}
            name="current_password"
            render={({ field }) => (
              <FormItem className="flex flex-row items-start gap-6 space-y-0">
                <FormLabel className="w-1/6">Current Password *</FormLabel>
                <FormControl>
                  <IconInput 
                    {...field} 
                    className="w-1/2" 
                    type="password" 
                    disabled={isSubmitting}
                  />
                </FormControl>
              </FormItem>
            )}
          />
          <Separator />
          <FormField
            control={form.control}
            name="new_password"
            render={({ field }) => (
              <FormItem className="flex flex-row items-start gap-6 space-y-0">
                <FormLabel className="w-1/6">New Password *</FormLabel>
                <FormControl>
                  <IconInput 
                    {...field} 
                    className="w-1/2" 
                    type="password" 
                    disabled={isSubmitting}
                  />
                </FormControl>
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="confirm_new_password"
            render={({ field }) => (
              <FormItem className="flex flex-row items-start gap-6 space-y-0">
                <FormLabel className="w-1/6">Confirm New Password *</FormLabel>
                <FormControl>
                  <IconInput 
                    {...field} 
                    className="w-1/2" 
                    type="password" 
                    disabled={isSubmitting}
                  />
                </FormControl>
              </FormItem>
            )}
          />
          <Separator />
        </form>
      </Form>
    </>
  )
}

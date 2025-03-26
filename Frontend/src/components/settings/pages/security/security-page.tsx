"use client"
import { useToast } from "@/hooks/use-toast"
import { createClient } from "@/lib/utils/supabase/client"

import StandardInput from "@/components/agents/build/forms/items/standard-input"
import StandardHeader from "@/components/interface/header/standard-header"
import SectionLayout from "@/components/layout/section-layout"
import { Button } from "@/components/ui/button"
import { Form } from "@/components/ui/form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { z } from "zod"

const securitySchema = z.object({
  password: z.string().min(8),
  newPassword: z.string().min(8),
  confirmPassword: z.string().min(8),
})

const SecurityPage = () => {
  const { toast } = useToast()
  const form = useForm<z.infer<typeof securitySchema>>({
    resolver: zodResolver(securitySchema),
    defaultValues: {
      password: "",
      newPassword: "",
      confirmPassword: "",
    },
  })

  const onSubmit = async (values: z.infer<typeof securitySchema>) => {
    try {
      // Validate the data using the Zod schema
      const parsedData = securitySchema.safeParse(values)

      if (!parsedData.success) {
        toast({
          title: "Validation Error",
          description: "Please check your password requirements.",
          variant: "destructive",
        })
        return
      }

      // Check if newPassword and confirmPassword match
      if (values.newPassword !== values.confirmPassword) {
        toast({
          title: "Passwords Don't Match",
          description: "New password and confirm password must match.",
          variant: "destructive",
        })
        return
      }

      const supabase = await createClient()

      // Update the user's password using the validated data
      const { error } = await supabase.auth.updateUser({
        password: parsedData.data.newPassword,
      })

      if (error) {
        toast({
          title: "Error",
          description: error.message || "Failed to update password.",
          variant: "destructive",
        })
      } else {
        toast({
          title: "Success",
          description: "Your password has been updated successfully.",
          variant: "default",
        })
        form.reset()
      }
    } catch (error) {
      console.error(error)
      toast({
        title: "Error",
        description: "An unexpected error occurred. Please try again.",
        variant: "destructive",
      })
    }
  }

  const onCancel = () => {
    console.log("Cancel")
    form.reset()
  }

  return (
    <SectionLayout flexDirection="column" gap="md">
      <StandardHeader
        title="Security"
        subtitle="Please enter your current password to change your password."
        size="xs"
        className="justify-between"
      >
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={onCancel}>
            Cancel
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={form.handleSubmit(onSubmit)}
          >
            Save Changes
          </Button>
        </div>
      </StandardHeader>
      <Form {...form}>
        <form className="flex flex-col gap-6">
          <div className="border-t border-gray-200 pt-4">
            <StandardInput
              label="Current password"
              control={form.control}
              name="password"
              type="password"
              displayType="row"
              required
            />
          </div>
          <div className="border-t border-gray-200 pt-4">
            <StandardInput
              label="New password"
              control={form.control}
              name="newPassword"
              type="password"
              displayType="row"
              required
            />
          </div>
          <div className="border-t border-gray-200 pt-4">
            <StandardInput
              label="Confirm new password"
              control={form.control}
              name="confirmPassword"
              type="password"
              displayType="row"
              required
            />
          </div>
        </form>
      </Form>
    </SectionLayout>
  )
}

export default SecurityPage

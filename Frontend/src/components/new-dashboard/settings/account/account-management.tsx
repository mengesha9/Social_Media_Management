"use client"

import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
} from "@/components/new-dashboard/ui/form"
import { Input } from "@/components/new-dashboard/ui/input"
import { useToast } from "@/hooks/use-toast"
import { deleteUser, updateUser } from "@/new-src/actions/client/settings"
import {
  SettingsAccount,
  SettingsAccountSchema,
} from "@/new-src/actions/schemas/settings"
import { zodResolver } from "@hookform/resolvers/zod"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { Button, buttonVariants } from "../../ui/button"
import { Separator } from "../../ui/separator"
import DeleteButton from "../actions/delete-button"

export default function AccountManagement({
  userId,
  email,
  name,
}: {
  userId: string
  email?: string
  name?: string
}) {
  const { toast } = useToast()
  const router = useRouter()
  const [isSubmitting, setIsSubmitting] = useState(false)

  const form = useForm<SettingsAccount>({
    resolver: zodResolver(SettingsAccountSchema),
    defaultValues: {
      name: name ?? "",
      email: email ?? "",
    },
  })

  const onSave = async (values: SettingsAccount) => {
    try {
      setIsSubmitting(true)

      const parsedData = SettingsAccountSchema.safeParse(values)
      if (!parsedData.success) {
        toast({
          title: "Validation Error",
          description: "Please check your input values.",
          variant: "destructive",
        })
        return
      }

      // Check if values actually changed
      const valueChanged =
        parsedData.data.name !== name || parsedData.data.email !== email

      if (!valueChanged) {
        toast({
          title: "No Changes",
          description: "No changes were made to your account information.",
        })
        return
      }

      // Update both user_metadata and public user
      const response = await updateUser(
        userId,
        parsedData.data.name,
        parsedData.data.email
      )

      if (!response.success) {
        toast({
          title: "Update Failed",
          description:
            response.error || "Failed to update account information.",
          variant: "destructive",
        })
        return
      }

      toast({
        title: "Success",
        description: "Your account information has been updated successfully.",
      })

      // Reset form with new values and refresh page
      form.reset(parsedData.data)
      router.refresh()
    } catch (error) {
      console.error("Error saving account information:", error)
      toast({
        title: "Unexpected Error",
        description: "An unexpected error occurred. Please try again.",
        variant: "destructive",
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  const onDelete = async () => {
    try {
      setIsSubmitting(true)
      const response = await deleteUser(userId)
      if (!response.success) {
        toast({
          title: "Delete Failed",
          description: response.error || "Failed to delete account.",
          variant: "destructive",
        })
        return
      }
      toast({
        title: "Success",
        description: "Your account has been deleted successfully.",
      })
      router.push("/dashboard/accounts/sign-in")
    } catch (error) {
      console.error("Error deleting account:", error)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <>
      <div className="flex flex-row items-center justify-between gap-2">
        <p className="text-md text-gray-700">Manage your account information</p>
        <Button
          onClick={() => onSave(form.getValues())}
          disabled={isSubmitting}
        >
          {isSubmitting ? "Saving..." : "Save Changes"}
        </Button>
      </div>
      <Form {...form}>
        <div className="flex flex-col gap-6">
          <Separator />
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem className="flex flex-row items-start gap-6 space-y-0">
                <FormLabel className="w-1/6">Name *</FormLabel>
                <FormControl>
                  <Input {...field} className="w-1/2" disabled={isSubmitting} />
                </FormControl>
              </FormItem>
            )}
          />
          <Separator />
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem className="flex flex-row items-start gap-6 space-y-0">
                <FormLabel className="w-1/6">Email *</FormLabel>
                <FormControl>
                  <Input {...field} className="w-1/2" disabled={isSubmitting} />
                </FormControl>
              </FormItem>
            )}
          />
        </div>
      </Form>
      <Separator className="my-2" />
      <div className="flex flex-row items-start gap-6">
        <h4 className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 w-1/6">
          Account Actions
        </h4>
        <div className="flex flex-col gap-2 border border-gray-200 w-1/2 rounded-md">
          <div className="flex flex-row items-center gap-2 justify-between p-4 border-b border-gray-200">
            <div className="flex flex-col gap-1">
              <h5 className="text-sm font-medium">Delete Account</h5>
              <p className="text-sm text-gray-500">
                Permanently delete your account
              </p>
            </div>
            <DeleteButton onDelete={onDelete} />
          </div>
          <div className="flex flex-row items-center gap-2 justify-between p-4">
            <div className="flex flex-col gap-1">
              <h5 className="text-sm font-medium">Change Password</h5>
              <p className="text-sm text-gray-500">
                Change your account password
              </p>
            </div>
            <Link
              href="/new-dashboard/settings?page=security"
              className={buttonVariants({
                variant: "destructive-outline",
                size: "sm",
              })}
            >
              Change Password
            </Link>
          </div>
        </div>
      </div>
    </>
  )
}

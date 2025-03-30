"use client"
import React, { useState, useEffect } from "react"
import StandardHeader from "@/components/interface/header/standard-header"
import SectionLayout from "@/components/layout/section-layout"
import { Button } from "@/components/ui/button"
import { z } from "zod"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Form } from "@/components/ui/form"
import StandardInput from "@/components/agents/build/forms/items/standard-input"
import SwitchInput from "@/components/agents/build/forms/items/switch-input"
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogAction,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog"
import { createClient } from "@/lib/utils/supabase/client"
import { useToast } from "@/hooks/use-toast"
import { deleteUser } from "@/lib/utils/supabase/deleteUser"
import Link from "next/link"

// Define the user data type using Zod
const UserDataSchema = z.object({
  name: z.string().default(""),
  email: z.string().email().optional().or(z.literal("")).default(""),
  country: z.string().default(""),
  shareData: z.boolean().default(true),
})

type UserData = z.infer<typeof UserDataSchema>

const AccountPage = () => {
  const supabase = createClient()
  const { toast } = useToast()
  const [userData, setUserData] = useState<UserData>({
    name: "",
    email: "",
    country: "",
    shareData: true,
  })

  const form = useForm<UserData>({
    resolver: zodResolver(UserDataSchema),
    defaultValues: {
      name: "",
      email: "",
      country: "",
      shareData: true,
    },
  })

  useEffect(() => {
    const loadUserData = async () => {
      // Get the current authenticated user from auth
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser()

      // Get the user's profile data from the users table
      const { data: userData } = await supabase
        .schema("public")
        .from("users")
        .select("*")
        .eq("id", authUser?.id)
        .single()

      if (userData) {
        const formattedUserData = UserDataSchema.safeParse({
          name: userData.full_name ?? "",
          email: userData.email ?? "",
        })

        if (formattedUserData.success) {
          setUserData(formattedUserData.data)
          form.reset(formattedUserData.data)
        }
      }
    }
    loadUserData()
  }, [form, supabase])

  const onSave = async (values: z.infer<typeof UserDataSchema>) => {
    try {
      // Validate the data using the Zod schema
      const parsedData = UserDataSchema.safeParse(values)

      if (!parsedData.success) {
        toast({
          title: "Validation Error",
          description: "Please check your input values.",
          variant: "destructive",
        })
        return
      }

      // Get current user
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser()

      if (!authUser) {
        toast({
          title: "Error",
          description: "No authenticated user found.",
          variant: "destructive",
        })
        return
      }

      // Update user's public profile in the database
      const { error: profileError } = await supabase
        .schema("public")
        .from("users")
        .update({
          full_name: parsedData.data.name,
          email: parsedData.data.email,
        })
        .eq("id", authUser.id)

      if (profileError) {
        toast({
          title: "Error",
          description: profileError.message || "Failed to update profile.",
          variant: "destructive",
        })
        return
      }

      // Update successful
      setUserData(parsedData.data)
      toast({
        title: "Success",
        description: "Your profile has been updated successfully.",
        variant: "default",
      })
      form.reset(parsedData.data)
    } catch (err: unknown) {
      const errorMessage =
        err instanceof Error ? err.message : "An unexpected error occurred"
      toast({
        title: "Error",
        description:
          errorMessage || "An unexpected error occurred. Please try again.",
        variant: "destructive",
      })
    }
  }

  const onCancel = async () => {
    form.reset(userData)
  }

  const onDelete = async () => {
    try {
      // Get the current authenticated user
      const { data } = await supabase.auth.getUser()
      const authUser = data.user

      if (!authUser) {
        toast({
          title: "Error",
          description: "No authenticated user found.",
          variant: "destructive",
        })
        return
      }

      console.log("Starting account deletion process for user:", authUser.id)

      // Now we can safely pass authUser.id as it's guaranteed to exist
      await deleteUser(authUser.id)

      // Show loading toast
      toast({
        title: "Processing",
        description: "Deleting your account. This may take a moment...",
      })

      // Sign out after successful deletion
      console.log("User deleted successfully, signing out...")

      toast({
        title: "Success",
        description:
          "Your account has been deleted successfully. Redirecting to login page...",
      })

      // Sign out and redirect
      await supabase.auth.signOut()

      // Use a timeout to ensure the toast is seen before redirecting
      setTimeout(() => {
        window.location.href = "/login"
      }, 2000)
    } catch (error: unknown) {
      console.error("Unexpected error during account deletion:", error)
      const errorMessage =
        error instanceof Error ? error.message : "An unexpected error occurred"
      toast({
        title: "Error",
        description:
          errorMessage ||
          "An unexpected error occurred while deleting your account.",
        variant: "destructive",
      })
    }
  }

  return (
    <SectionLayout flexDirection="column" gap="md">
      <StandardHeader
        title="Personal info"
        subtitle="Update you personal details below"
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
            onClick={form.handleSubmit(onSave)}
          >
            Save
          </Button>
        </div>
      </StandardHeader>
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onSave)}
          className="flex flex-col gap-6"
        >
          <div className="flex flex-col gap-4 border-t border-gray-200 py-4">
            <div className="border-b border-gray-200 pb-4">
              <StandardInput
                label="Full Name"
                control={form.control}
                name="name"
                type="text"
                displayType="row"
                required
              />
            </div>
            <div>
              <StandardInput
                label="Email address"
                control={form.control}
                name="email"
                type="email"
                displayType="row"
                required
              />
            </div>
          </div>
          <div className="flex flex-col gap-4 border-t border-gray-200 py-4">
            <div className="border-b border-gray-200 pb-4">
              <StandardInput
                label="Country"
                control={form.control}
                name="country"
                type="text"
                displayType="row"
                required
              />
            </div>
            <div>
              <SwitchInput
                label="Share data for training purposes"
                labelDescription="Let Agents by Squib use your data to improve your agents' responses and experiences"
                control={form.control}
                name="shareData"
              />
            </div>
          </div>
          <div className="flex flex-col border-t border-gray-200 py-4">
            <div className="flex flex-row">
              <div className="w-[25%] pr-5">
                <p className="text-sm font-medium text-gray-800">Legal</p>
              </div>
              <div className="w-[60%] flex gap-4">
                <Button variant="outline" size="sm" type="button" asChild>
                  <Link href="/terms" target="_blank" rel="noopener noreferrer">
                    Terms of Service
                  </Link>
                </Button>
                <Button variant="outline" size="sm" type="button" asChild>
                  <Link
                    href="/privacy"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Privacy Policy
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </form>
      </Form>
      <div className="flex flex-col gap-4 pt-4 border-t">
        <p className="text-sm font-medium text-gray-800">
          Delete account or data?
        </p>
        <div className="flex gap-2">
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" size="sm">
                Delete account
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Confirm Deletion</AlertDialogTitle>
                <AlertDialogDescription>
                  Are you sure you want to delete your account? This action
                  cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={onDelete}>
                  Confirm
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <Button variant="destructive-outline" size="sm">
            Delete data
          </Button>
        </div>
      </div>
    </SectionLayout>
  )
}

export default AccountPage

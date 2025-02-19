import React from "react"
import { createClient } from "@/lib/utils/supabase/client"
import StandardHeader from "@/components/interface/header/standard-header"
import SectionLayout from "@/components/layout/section-layout"
import { Button } from "@/components/ui/button"
import { z } from "zod"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Form } from "@/components/ui/form"
import StandardInput from "@/components/agents/build/forms/items/standard-input"
import SwitchInput from "@/components/agents/build/forms/items/switch-input"

const accountSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  country: z.string().min(1),
  shareData: z.boolean(),
})

const AccountPage = () => {
  const form = useForm<z.infer<typeof accountSchema>>({
    resolver: zodResolver(accountSchema),
    defaultValues: {
      name: "",
      email: "",
      country: "",
      shareData: true,
    },
  })

  const onSubmit = (values: z.infer<typeof accountSchema>) => {
    console.log(values)
  }

  const deleteUser = async () => {
    const supabase = createClient()

    // Get the authenticated user's ID
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser()

    console.log(user)

    if (userError) {
      console.error('Error fetching user:', userError)
      return
    }

    if (!user) {
      console.error('No authenticated user found')
      return
    }

    // Delete the user using the admin API
    const { error } = await supabase.auth.admin.deleteUser(user.id)

    if (error) {
      console.error('Error deleting user:', error)
    } else {
      console.log('User deleted successfully')
    }
  }

  const onDeleteData = () => {
    console.log("Delete data")
  }

  const onCancel = () => {
    console.log("Cancel")
    form.reset()
  }

  return (
    <SectionLayout flexDirection="column" gap="md">
      <StandardHeader
        title="Personal info"
        subtitle="Update your photo and personal details here."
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
            Save
          </Button>
        </div>
      </StandardHeader>
      <Form {...form}>
        <form className="flex flex-col gap-6">
          <div className="flex flex-col gap-4 border-y border-gray-200 py-4">
            <div className="border-b border-gray-200 pb-4">
              <StandardInput
                label="Name"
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
          <div className="flex flex-col gap-4 border-y border-gray-200 py-4">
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
                labelDescription="Agents by Squib use your data to improve agent’s response and experience"
                control={form.control}
                name="shareData"
              />
            </div>
          </div>
        </form>
      </Form>
      <div className="flex flex-col gap-4">
        <p className="text-sm font-medium text-gray-800">
          Delete account or data?
        </p>
        <div className="flex gap-2">
          <Button variant="destructive" size="sm" onClick={deleteUser}>
            Delete account
          </Button>
          <Button variant="destructive-outline" size="sm" onClick={onDeleteData}>
            Delete data
          </Button>
        </div>
      </div>
    </SectionLayout>
  )
}

export default AccountPage

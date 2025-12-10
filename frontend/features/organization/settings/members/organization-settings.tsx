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
import getOrganizationMembers from "@/fetches/organization/getOrganizationSettings"
import updateOrganizationName from "@/mutations/agency/updateOrganizationName"
import { updateOrganizationNameSchema } from "@/schemas/accounts/organization-schemas"
import { zodResolver } from "@hookform/resolvers/zod"
import { LogOutIcon, PencilIcon, TrashIcon } from "lucide-react"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import z from "zod"

interface OrganizationSettingsProps {
  organization: NonNullable<
    Awaited<ReturnType<typeof getOrganizationMembers>>["data"]
  >["organization"]
}

export default function OrganizationSettings({ organization }: OrganizationSettingsProps) {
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
            Leave the organization and remove all your data from the organization.
          </p>
        </span>
        <Button variant="destructive" className="w-48">
          Leave Organization
          <LogOutIcon />
        </Button>
        <span className="col-span-2">
          <h2 className="font-display text-lg font-medium">Delete Organization</h2>
          <p className="text-muted-foreground">This action is irreversible.</p>
        </span>
        <Button variant="destructive" className="w-48">
          Delete Organization
          <TrashIcon />
        </Button>
      </div>
    </div>
  )
}

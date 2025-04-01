"use client"

import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
} from "@/components/new-dashboard/ui/form"
import { Input } from "@/components/new-dashboard/ui/input"
import {
    SettingsAccount,
    SettingsAccountSchema,
} from "@/new-src/actions/schemas/settings"
import { zodResolver } from "@hookform/resolvers/zod"
import Link from "next/link"
import { useForm } from "react-hook-form"
import { Button, buttonVariants } from "../../ui/button"
import { Separator } from "../../ui/separator"
import DeleteButton from "../actions/delete-button"

export default function AccountManagement({
  email,
  name,
}: {
  email?: string
  name?: string
}) {
  const form = useForm<SettingsAccount>({
    resolver: zodResolver(SettingsAccountSchema),
    defaultValues: {
      name: name ?? "",
      email: email ?? "",
    },
  })

  const onSave = async (values: SettingsAccount) => {
    console.log(values)
  }

  return (
    <>
      <div className="flex flex-row items-center justify-between gap-2 mt-4">
        <p className="text-md text-gray-700">Manage your account information</p>
        <Button onClick={() => onSave(form.getValues())}>Save Changes</Button>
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
                  <Input {...field} className="w-1/2" />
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
                  <Input {...field} className="w-1/2" />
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
            <DeleteButton />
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

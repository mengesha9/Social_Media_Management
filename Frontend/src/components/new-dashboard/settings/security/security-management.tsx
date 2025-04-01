"use client"

import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
} from "@/components/new-dashboard/ui/form"
import { IconInput } from "@/components/new-dashboard/ui/input"
import {
  SettingsSecurity,
  SettingsSecuritySchema,
} from "@/new-src/actions/schemas/settings"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { Button } from "../../ui/button"
import { Separator } from "../../ui/separator"

export default function SecurityManagement() {
  const form = useForm<SettingsSecurity>({
    resolver: zodResolver(SettingsSecuritySchema),
    defaultValues: {
      current_password: "",
      new_password: "",
      confirm_new_password: "",
    },
  })

  const onSubmit = async (values: SettingsSecurity) => {
    console.log(values)
  }

  return (
    <>
      <div className="flex flex-row items-center justify-between gap-2 mt-4">
        <p className="text-md text-gray-700">Manage your account security</p>
        <Button onClick={() => onSubmit(form.getValues())}>
          Change Password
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
                  <IconInput {...field} className="w-1/2" type="password" />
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
                  <IconInput {...field} className="w-1/2" type="password" />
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
                  <IconInput {...field} className="w-1/2" type="password" />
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

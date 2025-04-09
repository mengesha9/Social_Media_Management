"use client"
import { PasswordCheckItem } from "@/components/custom/password-check-item"
import { PasswordInput } from "@/components/custom/password-input"
import { Button } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Separator } from "@/components/ui/separator"
import { useToast } from "@/hooks/use-toast"
import { createClient } from "@/lib/supabase/client"
import { newPasswordSchema } from "@/schemas/settings/settings-page-schemas"
import { zodResolver } from "@hookform/resolvers/zod"
import React from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"

export default function SecuritySettings() {
  const { toast } = useToast()
  const form = useForm<z.infer<typeof newPasswordSchema>>({
    resolver: zodResolver(newPasswordSchema),
    defaultValues: {
      password: "",
      confirmPassword: "",
    },
  })
  const newPassword = form.watch("password")

  const passwordLongEnough = newPassword.length >= 8
  const passwordCapitalLetter = /[A-Z]/.test(newPassword)
  const passwordSpecialCharacter = /[^A-Za-z0-9]/.test(newPassword)
  const passwordNumber = /[0-9]/.test(newPassword)

  const onSubmit = async (values: z.infer<typeof newPasswordSchema>) => {
    try {
      const supabase = createClient()
      const { data, error } = await supabase.auth.getUser()
      if (!data || error) {
        toast({
          title: "Error",
          description: error?.message || "Failed to update password.",
          variant: "destructive",
        })
        return
      }
      const { error: updateError } = await supabase.auth.updateUser({
        password: values.password,
      })
      if (updateError) {
        toast({
          title: "Error",
          description: updateError?.message || "Failed to update password.",
          variant: "destructive",
        })
        return
      }
      toast({
        title: "Success",
        description: "Password updated successfully.",
        variant: "default",
      })
      form.reset()
    } catch (error) {
      console.error(error)
      toast({
        title: "Error",
        description: "Failed to update password.",
        variant: "destructive",
      })
    }
  }

  return (
    <div className="mt-6 flex flex-col gap-4">
      <div className="flex flex-col">
        <h2 className="text-xl font-medium">Security</h2>
        <p className="text-muted-foreground text-sm">
          Enter your current password and choose a new one
        </p>
      </div>
      <Separator />
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)}>
          <div className="flex flex-col gap-4">
            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem className="grid grid-cols-5">
                  <FormLabel>New password</FormLabel>
                  <div className="col-span-4 flex flex-col">
                    <FormControl>
                      <PasswordInput
                        {...field}
                        placeholder="Set a new password"
                      />
                    </FormControl>
                    <FormMessage />
                    <div className="mt-4 flex flex-col gap-2">
                      <PasswordCheckItem
                        label="Must be at least 8 characters"
                        condition={passwordLongEnough}
                      />
                      <PasswordCheckItem
                        label="Must contain at least one capital letter"
                        condition={passwordCapitalLetter}
                      />
                      <PasswordCheckItem
                        label="Must contain at least one special character"
                        condition={passwordSpecialCharacter}
                      />
                      <PasswordCheckItem
                        label="Must contain at least one number"
                        condition={passwordNumber}
                      />
                    </div>
                  </div>
                </FormItem>
              )}
            />
            <Separator />
            <FormField
              control={form.control}
              name="confirmPassword"
              render={({ field }) => (
                <FormItem className="grid grid-cols-5">
                  <FormLabel>Confirm new password</FormLabel>
                  <div className="col-span-4 flex flex-col">
                    <FormControl>
                      <PasswordInput
                        {...field}
                        placeholder="Make sure they match"
                      />
                    </FormControl>
                    <FormMessage />
                  </div>
                </FormItem>
              )}
            />
            <Separator />
            <div className="flex gap-2">
              <Button
                variant="outline"
                type="button"
                disabled={
                  form.formState.isSubmitting || !form.formState.isDirty
                }
                onClick={() => {
                  form.reset()
                }}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={!form.formState.isDirty}>
                Save changes
              </Button>
            </div>
            <Separator />
          </div>
        </form>
      </Form>
    </div>
  )
}

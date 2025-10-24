"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"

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
import { toast } from "@/utils/toast"
import { createClient } from "@/lib/supabase/client"
import {
  securitySchema,
  SecuritySchemaType,
} from "@/schemas/settings/settings-page-schemas"

export default function SecuritySettings() {
  const supabase = createClient()

  const form = useForm<SecuritySchemaType>({
    resolver: zodResolver(securitySchema),
    defaultValues: {
      currentPassword: "",
      password: "",
      confirmPassword: "",
    },
  })

  const newPassword = form.watch("password")
  const checks = {
    longEnough: newPassword.length >= 8,
    hasCapital: /[A-Z]/.test(newPassword),
    hasSpecial: /[^A-Za-z0-9]/.test(newPassword),
    hasNumber: /[0-9]/.test(newPassword),
  }

  const onSubmit = async (values: SecuritySchemaType) => {
    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser()

      if (values.password !== values.confirmPassword) {
        form.setError("confirmPassword", {
          message: "The new password and confirm password must match.",
        })
        return
      }

      if (userError || !user?.email) {
        form.setError("currentPassword", {
          message: "Unable to retrieve your account information.",
        })
        return
      }

      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: values.currentPassword,
      })

      if (signInErr) {
        form.setError("currentPassword", {
          message: "Incorrect current password.",
        })
        return
      }

      const { error: updateError } = await supabase.auth.updateUser({
        password: values.password,
      })

      if (updateError) {
        toast({
          title: "Error updating password",
          description: updateError.message,
          variant: "destructive",
        })
        return
      }

      toast({
        title: "Password updated",
        description: "Your password has been successfully updated.",
        variant: "default",
      })

      form.reset()
    } catch (unexpected) {
      toast({
        title: "Unexpected error",
        description: (unexpected as Error).message,
        variant: "destructive",
      })
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold">Security settings</h2>
        <p className="text-muted-foreground text-sm mt-1">
          Enter your current password, then choose a new one.
        </p>
      </div>
      
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
          <div className="rounded-lg border bg-card">
            <div className="p-6 space-y-6">
              {/* Current password */}
              <FormField
                control={form.control}
                name="currentPassword"
                render={({ field }) => (
                  <FormItem>
                    <div className="space-y-2">
                      <FormLabel className="text-sm font-medium">Current password</FormLabel>
                      <div className="max-w-md">
                        <FormControl>
                          <PasswordInput
                            withBackground
                            {...field}
                            placeholder="Enter current password"
                          />
                        </FormControl>
                      </div>
                      <FormMessage />
                    </div>
                  </FormItem>
                )}
              />
              
              <Separator />
              
              {/* New password */}
              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <div className="space-y-2">
                      <FormLabel className="text-sm font-medium">New password</FormLabel>
                      <div className="max-w-md">
                        <FormControl>
                          <PasswordInput 
                            withBackground
                            {...field} 
                            placeholder="Set a new password" 
                          />
                        </FormControl>
                      </div>
                      <FormMessage />
                      <div className="mt-3 space-y-2 rounded-lg bg-muted/50 p-4">
                        <p className="text-xs font-medium text-muted-foreground mb-2">Password requirements:</p>
                        <PasswordCheckItem
                          label="At least 8 characters"
                          condition={checks.longEnough}
                        />
                        <PasswordCheckItem
                          label="One capital letter"
                          condition={checks.hasCapital}
                        />
                        <PasswordCheckItem
                          label="One special character"
                          condition={checks.hasSpecial}
                        />
                        <PasswordCheckItem
                          label="One number"
                          condition={checks.hasNumber}
                        />
                      </div>
                    </div>
                  </FormItem>
                )}
              />
              
              <Separator />
              
              {/* Confirm password */}
              <FormField
                control={form.control}
                name="confirmPassword"
                render={({ field }) => (
                  <FormItem>
                    <div className="space-y-2">
                      <FormLabel className="text-sm font-medium">Confirm new password</FormLabel>
                      <div className="max-w-md">
                        <FormControl>
                          <PasswordInput
                            withBackground
                            {...field}
                            placeholder="Re-enter new password"
                          />
                        </FormControl>
                      </div>
                      <FormMessage />
                    </div>
                  </FormItem>
                )}
              />
            </div>
            
            <div className="border-t bg-muted/50 px-6 py-4">
              <div className="flex justify-end gap-3">
                <Button
                  variant="outline"
                  type="button"
                  disabled={form.formState.isSubmitting || !form.formState.isDirty}
                  onClick={() => form.reset()}
                >
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  disabled={!form.formState.isDirty}
                  loading={form.formState.isSubmitting}
                >
                  Save changes
                </Button>
              </div>
            </div>
          </div>
        </form>
      </Form>
    </div>
  )
}

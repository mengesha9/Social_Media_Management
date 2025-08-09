"use client"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Switch } from "@/components/ui/switch"
import { PasswordCheckItem } from "@/components/custom/password-check-item"
import { PasswordInput } from "@/components/custom/password-input"
import { useAgentStatus, AgentStatus } from "@/context/agent-status/agent-status-provider"
import { toast } from "@/utils/toast"
import { deleteUser } from "@/mutations/user/deleteUser"
import { updateUser } from "@/mutations/user/updateUser"
import { personalUserInfoSchema, securitySchema, SecuritySchemaType } from "@/schemas/settings/settings-page-schemas"
import { UserInfo } from "@/types/user"
import { zodResolver } from "@hookform/resolvers/zod"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { createClient } from "@/lib/supabase/client"
import { trackFeatureUsed } from "@/lib/posthog-events"
import { trackFeatureDiscovery } from "@/lib/posthog-product-events"
import { useEffect } from "react"

interface EmailPreferencesFormData {
  retention: boolean
  marketing: boolean
  weekly_digest: boolean
  product_updates: boolean
  first_action: boolean
}

const emailPreferencesSchema = z.object({
  retention: z.boolean(),
  marketing: z.boolean(),
  weekly_digest: z.boolean(),
  product_updates: z.boolean(),
  first_action: z.boolean(),
})

export default function AccountSettings({ user }: { user: UserInfo }) {
  const router = useRouter()
  const { agentStatus } = useAgentStatus()
  const supabase = createClient()
  const [showCreatePostDialog, setShowCreatePostDialog] = useState(true)

  useEffect(() => {
    // Check localStorage on mount
    const hideDialog = localStorage.getItem('hideCreatePostDialog')
    setShowCreatePostDialog(hideDialog !== 'true')
  }, [])
  
  const form = useForm<z.infer<typeof personalUserInfoSchema>>({
    resolver: zodResolver(personalUserInfoSchema),
    defaultValues: {
      name: user.fullName,
      email: user.email,
      // country: "",
      // shareData: true,
    },
  })
  
  const emailPreferencesForm = useForm<EmailPreferencesFormData>({
    resolver: zodResolver(emailPreferencesSchema),
    defaultValues: {
      retention: user.emailPreferences?.retention ?? true,
      marketing: user.emailPreferences?.marketing ?? true,
      weekly_digest: user.emailPreferences?.weekly_digest ?? true,
      product_updates: user.emailPreferences?.product_updates ?? true,
      first_action: user.emailPreferences?.first_action ?? true,
    },
  })
  
  const passwordForm = useForm<SecuritySchemaType>({
    resolver: zodResolver(securitySchema),
    defaultValues: {
      currentPassword: "",
      password: "",
      confirmPassword: "",
    },
  })
  
  const [isDeleteAccountLoading, setIsDeleteAccountLoading] = useState(false)

  const agentsRunning = agentStatus?.filter((agent: AgentStatus) => agent.status === "running") || []
  
  const newPassword = passwordForm.watch("password")
  const checks = {
    longEnough: newPassword.length >= 8,
    hasCapital: /[A-Z]/.test(newPassword),
    hasSpecial: /[^A-Za-z0-9]/.test(newPassword),
    hasNumber: /[0-9]/.test(newPassword),
  }

  const onSubmit = async (values: z.infer<typeof personalUserInfoSchema>) => {
    const { data, error } = await updateUser(values)
    if (error) {
      toast({
        title: "Error",
        description: error,
        variant: "destructive",
      })
      return
    }
    if (data === "email_changed") {
      toast({
        title: "Success",
        description: "Your email has been updated successfully",
      })
      return
    }
    toast({
      title: "Success",
      description: "Your account has been updated successfully",
    })
    form.reset(values)
  }
  
  const onEmailPreferencesSubmit = async (values: EmailPreferencesFormData) => {
    try {
      const response = await fetch("/api/user/email-preferences", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(values),
      })
      
      if (!response.ok) {
        throw new Error("Failed to update preferences")
      }
      
      toast({
        title: "Success",
        description: "Your email preferences have been updated",
      })
      
      emailPreferencesForm.reset(values)
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to update email preferences",
        variant: "destructive",
      })
    }
  }
  
  const onPasswordSubmit = async (values: SecuritySchemaType) => {
    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser()

      if (values.password !== values.confirmPassword) {
        passwordForm.setError("confirmPassword", {
          message: "The new password and confirm password must match.",
        })
        return
      }

      if (userError || !user?.email) {
        passwordForm.setError("currentPassword", {
          message: "Unable to retrieve your account information.",
        })
        return
      }

      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: values.currentPassword,
      })

      if (signInErr) {
        passwordForm.setError("currentPassword", {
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

      passwordForm.reset()
    } catch (unexpected) {
      toast({
        title: "Unexpected error",
        description: (unexpected as Error).message,
        variant: "destructive",
      })
    }
  }

  const onDelete = async () => {
    try {
      setIsDeleteAccountLoading(true)
      const runningAgents = agentStatus?.filter((agent: AgentStatus) => agent.status === "running") || []
      if (runningAgents.length > 0) {
        toast({
          title: "Error",
          description: "You have agents that are still running.",
          variant: "destructive",
        })
        return
      }
      const { error } = await deleteUser()
      if (error) {
        toast({
          title: "Error",
          description: error,
          variant: "destructive",
        })
        return
      }
      toast({
        title: "Success",
        description: "Your account has been deleted successfully",
      })
      setTimeout(() => {
        router.push("/")
      }, 2000)
    } catch {
      toast({
        title: "Error",
        description: "Failed to delete account",
        variant: "destructive",
      })
    } finally {
      setIsDeleteAccountLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold">Account settings</h2>
        <p className="text-muted-foreground text-sm mt-1">Update your account details and security preferences</p>
      </div>
      
      <div className="space-y-6">
        {/* Account Information Form */}
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
            <div className="rounded-lg border bg-card">
              <div className="p-6 space-y-6">
                <div>
                  <h3 className="text-lg font-semibold">Account Information</h3>
                  <p className="text-muted-foreground text-sm mt-1">Update your personal details</p>
                </div>
                
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <div className="space-y-2">
                        <FormLabel className="text-sm font-medium">Full name</FormLabel>
                        <FormControl>
                          <Input {...field} placeholder="John Doe" />
                        </FormControl>
                        <FormMessage />
                      </div>
                    </FormItem>
                  )}
                />
                
                <Separator />
                
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <div className="space-y-2">
                        <FormLabel className="text-sm font-medium">Email</FormLabel>
                        <FormControl>
                          <Input {...field} placeholder="john.doe@example.com" />
                        </FormControl>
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
        
        {/* Password Reset Form */}
        <Form {...passwordForm}>
          <form onSubmit={passwordForm.handleSubmit(onPasswordSubmit)} className="space-y-8">
            <div className="rounded-lg border bg-card">
              <div className="p-6 space-y-6">
                <div>
                  <h3 className="text-lg font-semibold">Password</h3>
                  <p className="text-muted-foreground text-sm mt-1">Enter your current password, then choose a new one</p>
                </div>
                
                {/* Current password */}
                <FormField
                  control={passwordForm.control}
                  name="currentPassword"
                  render={({ field }) => (
                    <FormItem>
                      <div className="space-y-2">
                        <FormLabel className="text-sm font-medium">Current password</FormLabel>
                        <div className="max-w-md">
                          <FormControl>
                            <PasswordInput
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
                  control={passwordForm.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <div className="space-y-2">
                        <FormLabel className="text-sm font-medium">New password</FormLabel>
                        <div className="max-w-md">
                          <FormControl>
                            <PasswordInput 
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
                  control={passwordForm.control}
                  name="confirmPassword"
                  render={({ field }) => (
                    <FormItem>
                      <div className="space-y-2">
                        <FormLabel className="text-sm font-medium">Confirm new password</FormLabel>
                        <div className="max-w-md">
                          <FormControl>
                            <PasswordInput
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
                    disabled={passwordForm.formState.isSubmitting || !passwordForm.formState.isDirty}
                    onClick={() => passwordForm.reset()}
                  >
                    Cancel
                  </Button>
                  <Button 
                    type="submit" 
                    disabled={!passwordForm.formState.isDirty}
                    loading={passwordForm.formState.isSubmitting}
                  >
                    Update password
                  </Button>
                </div>
              </div>
            </div>
          </form>
        </Form>
        
        {/* Email Preferences Form */}
        <Form {...emailPreferencesForm}>
          <form onSubmit={emailPreferencesForm.handleSubmit(onEmailPreferencesSubmit)} className="space-y-8">
            <div className="rounded-lg border bg-card">
              <div className="p-6 space-y-6">
                <div>
                  <h3 className="text-lg font-semibold">Email Notifications</h3>
                  <p className="text-muted-foreground text-sm mt-1">Manage when and how you receive emails from Squib</p>
                </div>
                
                <FormField
                  control={emailPreferencesForm.control}
                  name="retention"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between">
                      <div className="space-y-0.5">
                        <FormLabel className="text-base">Retention emails</FormLabel>
                        <p className="text-sm text-muted-foreground">
                          Helpful reminders to keep you engaged with your agents
                        </p>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
                
                <Separator />
                
                <FormField
                  control={emailPreferencesForm.control}
                  name="first_action"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between">
                      <div className="space-y-0.5">
                        <FormLabel className="text-base">First action notifications</FormLabel>
                        <p className="text-sm text-muted-foreground">
                          Get notified when your agent takes their first action
                        </p>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
                
                <Separator />
                
                <FormField
                  control={emailPreferencesForm.control}
                  name="weekly_digest"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between">
                      <div className="space-y-0.5">
                        <FormLabel className="text-base">Weekly scheduling reminders</FormLabel>
                        <p className="text-sm text-muted-foreground">
                          Sunday reminders to schedule your week's posts
                        </p>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
                
                <Separator />
                
                <FormField
                  control={emailPreferencesForm.control}
                  name="product_updates"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between">
                      <div className="space-y-0.5">
                        <FormLabel className="text-base">Product updates</FormLabel>
                        <p className="text-sm text-muted-foreground">
                          New features, improvements, and important announcements
                        </p>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
                
                <Separator />
                
                <FormField
                  control={emailPreferencesForm.control}
                  name="marketing"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between">
                      <div className="space-y-0.5">
                        <FormLabel className="text-base">Marketing emails</FormLabel>
                        <p className="text-sm text-muted-foreground">
                          Tips, best practices, and occasional promotional offers
                        </p>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </div>
              
              <div className="border-t bg-muted/50 px-6 py-4">
                <div className="flex justify-end gap-3">
                  <Button
                    variant="outline"
                    type="button"
                    disabled={emailPreferencesForm.formState.isSubmitting || !emailPreferencesForm.formState.isDirty}
                    onClick={() => emailPreferencesForm.reset()}
                  >
                    Cancel
                  </Button>
                  <Button 
                    type="submit" 
                    disabled={!emailPreferencesForm.formState.isDirty}
                    loading={emailPreferencesForm.formState.isSubmitting}
                  >
                    Save preferences
                  </Button>
                </div>
              </div>
            </div>
          </form>
        </Form>

        <Separator className="my-6" />

        {/* UI Preferences */}
        <div className="space-y-4">
          <div>
            <h3 className="text-lg font-semibold">UI Preferences</h3>
            <p className="text-muted-foreground text-sm mt-1">Customize your interface experience</p>
          </div>
          
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <p className="text-sm font-medium">AI Post Creation Dialog</p>
                <p className="text-sm text-muted-foreground">Show confirmation dialog when creating AI posts</p>
              </div>
              <Switch
                checked={showCreatePostDialog}
                onCheckedChange={(checked) => {
                  setShowCreatePostDialog(checked)
                  if (checked) {
                    localStorage.removeItem('hideCreatePostDialog')
                    toast({
                      title: "Success",
                      description: "You will now see the confirmation dialog when creating AI posts",
                    })
                  } else {
                    localStorage.setItem('hideCreatePostDialog', 'true')
                    toast({
                      title: "Success",
                      description: "You will no longer see the confirmation dialog when creating AI posts",
                    })
                  }
                }}
              />
            </div>
          </div>
        </div>

        <Separator className="my-6" />
        
        {/* More Options and Danger Zone in a single row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          {/* More Options */}
          <div className="space-y-4">
            <div>
              <h3 className="text-lg font-semibold">More options</h3>
              <p className="text-muted-foreground text-sm mt-1">Manage your account preferences and data</p>
            </div>
            
            <div className="flex flex-col gap-3">
              <a 
                target="_blank" 
                href="/terms" 
                className={buttonVariants({ 
                  variant: "outline",
                  className: "justify-center w-full" 
                })}
              >
                Terms of Service
              </a>
              <a 
                target="_blank" 
                href="/privacy" 
                className={buttonVariants({ 
                  variant: "outline",
                  className: "justify-center w-full" 
                })}
              >
                Privacy Policy
              </a>
            </div>
          </div>
          
          {/* Danger Zone */}
          <div className="space-y-4">
            <div>
              <h3 className="text-lg font-semibold text-destructive">Danger zone</h3>
              <p className="text-muted-foreground text-sm mt-1">Irreversible and destructive actions</p>
            </div>
            
            <div className="flex flex-col gap-3">
              <AlertDialog>
                {agentsRunning.length > 0 ? (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div>
                        <Button 
                          variant="outline" 
                          className="border-destructive/50 text-destructive hover:bg-destructive/10 w-full"
                          disabled 
                          loading={isDeleteAccountLoading}
                        >
                          Delete account
                        </Button>
                      </div>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p>You must stop all running agents before deleting your account.</p>
                    </TooltipContent>
                  </Tooltip>
                ) : (
                  <AlertDialogTrigger asChild>
                    <Button 
                      variant="outline" 
                      className="border-destructive/50 text-destructive hover:bg-destructive/10 w-full"
                      loading={isDeleteAccountLoading}
                    >
                      Delete account
                    </Button>
                  </AlertDialogTrigger>
                )}
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This action cannot be undone. This will permanently delete your account and remove your data from our servers.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <Button variant="destructive" loading={isDeleteAccountLoading} onClick={onDelete}>
                      Delete account
                    </Button>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
              
              <Button 
                variant="outline" 
                className="border-destructive/50 text-destructive hover:bg-destructive/10 w-full"
              >
                Delete data
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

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
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import { toast } from "@/utils/toast"
import { deleteUser } from "@/mutations/user/deleteUser"
import { updateUser } from "@/mutations/user/updateUser"
import { personalUserInfoSchema } from "@/schemas/settings/settings-page-schemas"
import { UserInfo } from "@/types/user"
import { zodResolver } from "@hookform/resolvers/zod"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"

export default function AccountSettings({ user }: { user: UserInfo }) {
  const router = useRouter()
  const { agentStatus } = useAgentStatus()
  const form = useForm<z.infer<typeof personalUserInfoSchema>>({
    resolver: zodResolver(personalUserInfoSchema),
    defaultValues: {
      name: user.fullName,
      email: user.email,
      // country: "",
      // shareData: true,
    },
  })
  const [isDeleteAccountLoading, setIsDeleteAccountLoading] = useState(false)

  const agentsRunning = agentStatus?.filter((agent) => agent.status === "running") || []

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

  const onDelete = async () => {
    try {
      setIsDeleteAccountLoading(true)
      const runningAgents = agentStatus?.filter((agent) => agent.status === "running") || []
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
        <p className="text-muted-foreground text-sm mt-1">Update your account details below</p>
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="space-y-6">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
              <div className="rounded-lg border bg-card">
                <div className="p-6 space-y-6">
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

          <Separator className="my-6" />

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

        <div className="space-y-6">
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
      </div>
    </div>
  )
}

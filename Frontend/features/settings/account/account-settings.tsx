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
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import { useToast } from "@/hooks/use-toast"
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
  const { toast } = useToast()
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
      if (agentStatus.length > 0) {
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
    } catch (error) {
      console.error(error)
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
    <div className="mt-6 flex flex-col gap-4">
      <div className="flex flex-col">
        <h2 className="text-xl font-medium">Account settings</h2>
        <p className="text-muted-foreground text-sm">
          Update your account details below
        </p>
      </div>
      <Separator />
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)}>
          <div className="flex flex-col gap-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem className="grid grid-cols-5">
                  <FormLabel>Full name</FormLabel>
                  <div className="col-span-4 flex flex-col">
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
                <FormItem className="grid grid-cols-5">
                  <FormLabel>Email</FormLabel>
                  <div className="col-span-4 flex flex-col">
                    <FormControl>
                      <Input {...field} placeholder="john.doe@example.com" />
                    </FormControl>
                    <FormMessage />
                  </div>
                </FormItem>
              )}
            />
            <Separator />
            {/* <FormField
              control={form.control}
              name="country"
              render={({ field }) => (
                <FormItem className="grid grid-cols-5">
                  <FormLabel>Country</FormLabel>
                  <div className="col-span-4 flex flex-col">
                    <FormControl>
                      <Input {...field} placeholder="United States" />
                    </FormControl>
                    <FormMessage />
                  </div>
                </FormItem>
              )}
            />
            <Separator />
            <FormField
              control={form.control}
              name="shareData"
              render={({ field }) => (
                <FormItem className="grid grid-cols-5 items-center">
                  <div className="flex flex-col">
                    <FormLabel>Share data for training purposes</FormLabel>
                    <FormDescription>
                      Let Agents by Squib use your data to improve your agents'
                      responses and experiences
                    </FormDescription>
                  </div>
                  <div className="col-span-4 flex flex-col">
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                    <FormMessage />
                  </div>
                </FormItem>
              )}
            />
            <Separator /> */}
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
              <Button
                type="submit"
                disabled={!form.formState.isDirty}
                loading={form.formState.isSubmitting}
              >
                Save changes
              </Button>
            </div>
            <Separator />
          </div>
        </form>
      </Form>
      <h2 className="mt-4 text-lg font-medium">More options</h2>
      <div className="flex gap-2">
        <a
          target="_blank"
          href="/terms"
          className={buttonVariants({ variant: "outline" })}
        >
          Terms of Service
        </a>
        <a
          target="_blank"
          href="/privacy"
          className={buttonVariants({ variant: "outline" })}
        >
          Privacy Policy
        </a>
        <AlertDialog>
          {agentStatus.length > 0 ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <div>
                  <Button
                    variant="destructive"
                    disabled
                    loading={isDeleteAccountLoading}
                  >
                    Delete account
                  </Button>
                </div>
              </TooltipTrigger>
              <TooltipContent>
                <p>
                  You must stop all running agents before deleting your account.
                </p>
              </TooltipContent>
            </Tooltip>
          ) : (
            <AlertDialogTrigger asChild>
              <Button variant="destructive" loading={isDeleteAccountLoading}>
                Delete account
              </Button>
            </AlertDialogTrigger>
          )}
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Are you sure?</AlertDialogTitle>
              <AlertDialogDescription>
                This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>

              <Button
                variant="destructive"
                loading={isDeleteAccountLoading}
                onClick={onDelete}
              >
                Delete account
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        <Button variant={"destructive-outline"}>Delete data</Button>
      </div>
    </div>
  )
}

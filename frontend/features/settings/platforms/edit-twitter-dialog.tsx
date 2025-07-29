import { PasswordInput } from "@/components/custom/password-input"
import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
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
import { updateTwitterCredentials } from "@/mutations/credentials/updateTwitterCredentials"
import { configLoginSchema } from "@/schemas/onboarding/config-schemas"
import { toast } from "@/utils/toast"
import { zodResolver } from "@hookform/resolvers/zod"
import { credentialsTable, InferSelectModel, TwitterCredentials } from "@squib/db"
import { InfoIcon, PencilIcon } from "lucide-react"
import React, { useState } from "react"
import { useForm } from "react-hook-form"
import z from "zod"

interface TwitterAccountDialogProps {
  updateCredentials: React.Dispatch<
    React.SetStateAction<InferSelectModel<typeof credentialsTable>[]>
  >
  credential: InferSelectModel<typeof credentialsTable> & {
    data: TwitterCredentials
  }
}

export default function EditTwitterDialog({
  credential,
  updateCredentials,
}: TwitterAccountDialogProps) {
  const form = useForm<z.infer<typeof configLoginSchema>>({
    resolver: zodResolver(configLoginSchema),
    defaultValues: {
      username: credential.data.username,
      password: credential.data.password,
      email: credential.data.email,
    },
  })
  const [isOpen, setIsOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (values: z.infer<typeof configLoginSchema>) => {
    setIsLoading(true)
    setError(null)

    const { data, error } = await updateTwitterCredentials(values)
    if (error || !data) {
      console.error("[AddTwitterAccountDialog] Failed to add Twitter account", error)
      switch (error) {
        case "ACCOUNT_BLOCKED":
          setError("This account is blocked. Please try again later.")
          break
        case "PASSWORD_WRONG":
          setError("These credentials seem to be incorrect. Please try again.")
          break
        case "PASSKEY_VERIFICATION_ON":
          setError(
            "Your account has passkey verification enabled. Persona by Squib does not support this.",
          )
          break
        default:
          toast({
            title: "Error",
            description: "Failed to add Twitter account",
            variant: "destructive",
          })
      }
    } else {
      toast({
        title: "Success",
        description: "Twitter account added",
      })
      setIsOpen(false)
      form.reset(values)
      updateCredentials((prev) => [...prev, data])
    }
    setIsLoading(false)
  }

  return (
    <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
      <AlertDialogTrigger asChild>
        <Button size="sm" variant="ghost">
          Edit <PencilIcon />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Add Twitter account</AlertDialogTitle>
          <AlertDialogDescription></AlertDialogDescription>
        </AlertDialogHeader>
        <div className="bg-background-elevated text-muted-foreground flex items-center gap-2 rounded-lg border p-3 text-sm">
          <InfoIcon className="h-5 w-5 flex-shrink-0" />
          <span>Your credentials are encrypted with industry standard AES-256 Encryption.</span>
        </div>
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(handleSubmit)}
            className="bg-background-elevated flex flex-col gap-2 rounded-lg border px-4 py-3"
            id="add-twitter-account-form"
          >
            <FormField
              control={form.control}
              name="username"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Username</FormLabel>
                  <FormControl>
                    <Input className="bg-background-secondary" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input className="bg-background-secondary" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Password</FormLabel>
                  <FormControl>
                    <PasswordInput className="bg-background-secondary" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </form>
        </Form>
        {error && (
          <div className="bg-destructive-background text-destructive-foreground border-destructive-border flex items-center gap-2 rounded-lg border p-3 text-sm">
            <InfoIcon className="h-5 w-5 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel asChild>
            <Button disabled={isLoading} variant="ghost">
              Cancel
            </Button>
          </AlertDialogCancel>
          <Button loading={isLoading} type="submit" form="add-twitter-account-form">
            Save
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

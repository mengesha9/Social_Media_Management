"use client"
import React, { useState } from "react"
import { useConfig } from "./config-provider"
import { configLoginSchema } from "@/schemas/onboarding/config-schemas"
import z from "zod"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  Form,
  FormLabel,
  FormItem,
  FormField,
  FormControl,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { PasswordInput } from "@/components/custom/password-input"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { ChevronRightIcon, InfoIcon } from "lucide-react"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { twitterLogin } from "@/mutations/onboarding/twitterLogin"
import { toast } from "@/utils/toast"

export default function ConfigLogin({
  defaultValues,
}: {
  defaultValues: z.infer<typeof configLoginSchema>
}) {
  const { handleInputChange, handleSetFormStep } = useConfig()
  const [isAuthenticated, setIsAuthenticated] = useState(
    defaultValues.password !== ""
  )

  const form = useForm({
    defaultValues,
    resolver: zodResolver(configLoginSchema),
  })

  const onSubmit = async (data: z.infer<typeof configLoginSchema>) => {
    const { error } = await twitterLogin(data)
    if (error) {
      toast({
        title: "Error",
        description: "Failed to authenticate account",
        variant: "destructive",
      })
      return
    }
    handleInputChange(data, "login")
    setIsAuthenticated(true)
    toast({
      title: "Success",
      description: "Account authenticated successfully",
    })
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-col gap-2">
          <h2 className="text-2xl font-medium">X Authentication</h2>
          <p className="text-muted-foreground text-sm">
            Please provide your X credentials to get started.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {isAuthenticated ? (
            <Button type="button" onClick={() => handleSetFormStep(1)}>
              Save & Continue
              <ChevronRightIcon className="size-4" />
            </Button>
          ) : (
            <Tooltip>
              <TooltipTrigger asChild>
                <div>
                  <Button type="button" disabled>
                    Save & Continue
                    <ChevronRightIcon className="size-4" />
                  </Button>
                </div>
              </TooltipTrigger>
              <TooltipContent>
                <p>Please authenticate your account to continue.</p>
              </TooltipContent>
            </Tooltip>
          )}
        </div>
      </div>

      <Separator className="my-4" />

      <div className="rounded-lg">
        <div className="grid grid-cols-2 gap-4">
          <Form {...form}>
            <form
              className="flex flex-col gap-4 rounded-md"
              id="target-form"
              // @ts-ignore - we can safely ignore this because we are using the form prop
              onSubmit={form.handleSubmit(onSubmit)}
            >
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        disabled={isAuthenticated}
                        placeholder="science@squiblabs.ai"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="username"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Username</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        disabled={isAuthenticated}
                        placeholder="SquibLabs"
                      />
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
                      <PasswordInput
                        {...field}
                        disabled={isAuthenticated}
                        placeholder="********"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="flex items-center justify-end gap-2">
                {isAuthenticated && (
                  <Button
                    type="button"
                    onClick={() => setIsAuthenticated(false)}
                    variant="outline"
                  >
                    Reset Authentication
                  </Button>
                )}
                <Button
                  type="submit"
                  form="target-form"
                  disabled={isAuthenticated}
                  loading={form.formState.isSubmitting}
                >
                  Authenticate account
                </Button>
              </div>
            </form>
          </Form>
          <div className="flex flex-col gap-4 rounded-md border p-4 text-center">
            <InfoIcon className="size-8" />
            <div className="flex flex-col gap-2">
              <h3 className="font-medium">Secure Authentication</h3>
              <p className="text-muted-foreground text-sm">
                Your credentials are encrypted using industry-standard AES-256
                encryption before being stored. We never store your password in
                plain text, and all data transmission occurs over secure HTTPS
                connections.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

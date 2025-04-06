"use client"
import React from "react"
import { useAgentBuild } from "@/context/build/agent-build-provider"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { buildStep1Schema } from "@/schemas/build/build-schemas"
import { z } from "zod"
import {
  Form,
  FormItem,
  FormField,
  FormControl,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"

export default function BuildStep1() {
  const { setStep, setFormData, handleStartScraping, formData } =
    useAgentBuild()
  const form = useForm<z.infer<typeof buildStep1Schema>>({
    resolver: zodResolver(buildStep1Schema),
    defaultValues: {
      username: formData?.username || "",
      email: formData?.email || "",
      password: formData?.password || "",
    },
  })

  const onSubmit = (data: z.infer<typeof buildStep1Schema>) => {
    setFormData({
      ...formData,
      ...{
        username: data.username,
        email: data.email,
        password: data.password,
      },
    })
    if (data.shouldScrape) {
      handleStartScraping()
    } else {
      setStep(3)
    }
  }
  return (
    <Form {...form}>
      <form
        className="mx-auto flex max-w-125 flex-col gap-4"
        onSubmit={form.handleSubmit(onSubmit)}
      >
        <h1>First build step</h1>
        <FormField
          control={form.control}
          name="username"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Username</FormLabel>
              <FormControl>
                <Input {...field} />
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
                <Input {...field} />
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
                <Input {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="shouldScrape"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Should Scrape</FormLabel>
              <FormControl>
                <Switch
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit">Next</Button>
      </form>
    </Form>
  )
}

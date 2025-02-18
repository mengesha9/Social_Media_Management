"use client"

import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"

import React from "react"
import { Button } from "@/components/ui/button"
import { ArrowUpRightIcon } from "@heroicons/react/24/outline"

const formSchema = z.object({
  email: z.string().email(),
})

const Newsletter = () => {
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: "",
    },
  })

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    console.log("Email submitted:", values.email)
  }

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-row gap-2 items-start"
      >
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem className="space-y-0">
              <FormLabel className="font-medium text-sm">
                Stay up to date
              </FormLabel>
              <FormControl>
                <Input
                  type="email"
                  className="h-9 w-52"
                  placeholder="Enter your email"
                  {...field}
                />
              </FormControl>
            </FormItem>
          )}
        />
        <Button variant="outline" size="icon" className="mt-7">
          <ArrowUpRightIcon className="w-4 h-4" />
        </Button>
      </form>
    </Form>
  )
}

export default Newsletter

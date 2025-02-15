"use client"

import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Form } from "@/components/ui/form"

import React from "react"
import StandardInput from "@/components/agents/build/forms/items/standard-input"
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
        <StandardInput
          label="Stay up to date"
          control={form.control}
          name="email"
          type="email"
          displayType="column"
          className="h-9 w-52"
          placeholder="Enter your email"
          labelClassName="font-medium text-sm"
        />
        <Button variant="outline" size="icon" className="mt-7">
          <ArrowUpRightIcon className="w-4 h-4" />
        </Button>
      </form>
    </Form>
  )
}

export default Newsletter

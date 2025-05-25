"use client"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { createProcess } from "@/mutations/admin/collections/createProcess"
import { toast } from "@/utils/toast"
import { zodResolver } from "@hookform/resolvers/zod"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"

const formSchema = z.object({
  fullName: z.string().min(1),
  email: z.string().email(),
  displayBusinessInterest: z.boolean(),
})

export default function CreateProcess() {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="shadow-none">
          Create Process
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create Process</DialogTitle>
          <DialogDescription>
            Create a new process to start the onboarding process for a new user.
          </DialogDescription>
        </DialogHeader>
        <CreateProcessForm setIsOpen={setIsOpen} />
      </DialogContent>
    </Dialog>
  )
}

function CreateProcessForm({
  setIsOpen,
}: {
  setIsOpen: (isOpen: boolean) => void
}) {
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      fullName: "",
      email: "",
      displayBusinessInterest: false,
    },
  })

  const onSubmit = async (data: z.infer<typeof formSchema>) => {
    try {
      setError(null)
      setIsLoading(true)
      const { fullName, email, displayBusinessInterest } = data
      const result = await createProcess({
        fullName,
        email,
        displayBusinessInterest,
      })

      if (result.error) {
        setError(result.error)
        toast({
          variant: result.success ? "warning" : "destructive",
          title: result.success ? "Partial Success" : "Error",
          description: result.error,
        })

        if (result.success) {
          form.reset()
        }
      } else {
        toast({
          variant: "success",
          title: "Success",
          description: "Process created and welcome email sent successfully",
        })
        form.reset()
        setIsOpen(false)
      }
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "An unknown error occurred"
      setError(errorMessage)
      toast({
        variant: "destructive",
        title: "Error",
        description: errorMessage,
      })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div>
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-4"
        >
          {error && (
            <div className="rounded-md bg-red-50 p-3 text-sm text-red-500">
              {error}
            </div>
          )}
          <FormField
            control={form.control}
            name="fullName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Full Name</FormLabel>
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
            name="displayBusinessInterest"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Display Business Interest</FormLabel>
                <FormControl>
                  <Checkbox
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <Button type="submit" disabled={isLoading}>
            {isLoading ? "Creating..." : "Create Process"}
          </Button>
        </form>
      </Form>
    </div>
  )
}

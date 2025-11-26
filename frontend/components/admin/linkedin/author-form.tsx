"use client"

import { useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { CalendarIcon, Plus, Trash2 } from "lucide-react"
import { format } from "date-fns"
import { cn } from "@/utils/ui/utils"
import { createLinkedInAuthor } from "@/mutations/linkedin/createLinkedInAuthor"
import { createLinkedinAuthorSchema } from "@/lib/validations/linkedin"
import { toast } from "sonner"
import z from "zod"

interface AuthorFormProps {
  onSuccess?: () => void
}

export function AuthorForm({ onSuccess }: AuthorFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)

  const form = useForm<z.infer<typeof createLinkedinAuthorSchema>>({
    resolver: zodResolver(createLinkedinAuthorSchema as any),
    defaultValues: {
      name: "",
      title: "",
      authorURL: "",
      experience: [],
      education: [],
    },
  })

  const educationValues = form.watch("education") || []
  const experienceValues = form.watch("experience") || []

  const onSubmit = async (data: z.infer<typeof createLinkedinAuthorSchema>) => {
    setIsSubmitting(true)
    try {
      const result = await createLinkedInAuthor(data)
      if (result.error) {
        toast.error(result.error)
      } else {
        toast.success("Author created successfully")
        form.reset()
        onSuccess?.()
      }
    } catch (error) {
      toast.error("An unexpected error occurred")
    } finally {
      setIsSubmitting(false)
    }
  }

  const addExperience = () => {
    const currentExperience = form.getValues("experience")
    form.setValue("experience", [
      ...(currentExperience || []),
      {
        company: "",
        isCurrent: false,
        title: "",
        startDate: undefined,
        endDate: undefined,
        location: "",
        description: "",
      },
    ])
  }

  const removeExperience = (index: number) => {
    const currentExperience = form.getValues("experience")
    form.setValue("experience", currentExperience?.filter((_, i) => i !== index) || [])
  }

  const addEducation = () => {
    const currentEducation = form.getValues("education")
    form.setValue("education", [
      ...(currentEducation || []),
      {
        name: "",
        title: "",
        startDate: undefined,
        endDate: undefined,
        description: "",
      },
    ])
  }

  const removeEducation = (index: number) => {
    const currentEducation = form.getValues("education")
    form.setValue("education", currentEducation?.filter((_, i) => i !== index) || [])
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Create New Author</CardTitle>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input placeholder="Enter author name" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Title</FormLabel>
                    <FormControl>
                      <Input placeholder="Enter author title" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="authorURL"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Author URL</FormLabel>
                  <FormControl>
                    <Input placeholder="https://linkedin.com/in/author-profile" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <Separator />

            <div>
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-lg font-semibold">Experience</h3>
                <Button type="button" variant="outline" size="sm" onClick={addExperience}>
                  <Plus className="mr-2 h-4 w-4" />
                  Add Experience
                </Button>
              </div>

              {experienceValues.map((_, index) => (
                <Card key={index} className="mb-4">
                  <CardContent className="pt-6">
                    <div className="mb-4 flex items-start justify-between">
                      <h4 className="font-medium">Experience {index + 1}</h4>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => removeExperience(index)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <FormField
                        control={form.control}
                        name={`experience.${index}.company`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Company</FormLabel>
                            <FormControl>
                              <Input placeholder="Company name" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name={`experience.${index}.title`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Job Title</FormLabel>
                            <FormControl>
                              <Input placeholder="Job title" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name={`experience.${index}.location`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Location</FormLabel>
                            <FormControl>
                              <Input placeholder="Location" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <div className="flex items-center space-x-2 pt-8">
                        <FormField
                          control={form.control}
                          name={`experience.${index}.isCurrent`}
                          render={({ field }) => (
                            <FormItem className="flex flex-row items-center space-y-0 space-x-2">
                              <FormControl>
                                <input
                                  type="checkbox"
                                  checked={field.value}
                                  onChange={field.onChange}
                                  className="rounded"
                                />
                              </FormControl>
                              <FormLabel className="text-sm font-normal">
                                Current Position
                              </FormLabel>
                            </FormItem>
                          )}
                        />
                      </div>

                      <FormField
                        control={form.control}
                        name={`experience.${index}.description`}
                        render={({ field }) => (
                          <FormItem className="col-span-full">
                            <FormLabel>Description</FormLabel>
                            <FormControl>
                              <Textarea
                                placeholder="Job description"
                                className="min-h-[100px]"
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            <Separator />

            <div>
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-lg font-semibold">Education</h3>
                <Button type="button" variant="outline" size="sm" onClick={addEducation}>
                  <Plus className="mr-2 h-4 w-4" />
                  Add Education
                </Button>
              </div>

              {educationValues.map((_, index) => (
                <Card key={index} className="mb-4">
                  <CardContent className="pt-6">
                    <div className="mb-4 flex items-start justify-between">
                      <h4 className="font-medium">Education {index + 1}</h4>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => removeEducation(index)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <FormField
                        control={form.control}
                        name={`education.${index}.name`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Institution</FormLabel>
                            <FormControl>
                              <Input placeholder="Institution name" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name={`education.${index}.title`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Degree/Title</FormLabel>
                            <FormControl>
                              <Input placeholder="Degree or title" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name={`education.${index}.description`}
                        render={({ field }) => (
                          <FormItem className="col-span-full">
                            <FormLabel>Description</FormLabel>
                            <FormControl>
                              <Textarea
                                placeholder="Education description"
                                className="min-h-[100px]"
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            <Button type="submit" disabled={isSubmitting} className="w-full">
              {isSubmitting ? "Creating..." : "Create Author"}
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  )
}

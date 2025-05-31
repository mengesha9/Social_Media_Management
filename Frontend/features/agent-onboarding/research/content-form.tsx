"use client"

import {
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
  Form,
} from "@/components/ui/form"
import InputCollection from "@/components/custom/input-collection"
// import { inspirationSchema } from "@/schemas/onboarding/form-schemas"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { SectionCard } from "@/features/onboarding/content-steps/section-card"
import { UserInfo } from "@/types/user"
import { useDropzone } from "react-dropzone"
import { useCallback } from "react"
import { X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { toast } from "@/utils/toast"
import { updateContentFormStuff } from "@/mutations/onboarding/updateContentFormStuff"

const MAX_FILE_SIZE = 500 * 1024 * 1024 // 500MB
const ACCEPTED_FILE_TYPES = {
  "application/pdf": [".pdf"],
  "text/plain": [".txt"],
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [
    ".docx",
  ],
}

export const inspirationSchema = z.object({
  inspirationWebsites: z.array(z.string()).optional(),
  inspirationAccounts: z
    .array(z.string().min(1, "Account name is required"))
    .min(1, "You must add at least one account"),
  inspirationFiles: z
    .array(z.instanceof(File))
    .max(10, "You can only upload up to 10 files")
    .refine(
      (files) => files.every((file) => file.size <= MAX_FILE_SIZE),
      "Each file must be less than 500MB"
    )
    .refine(
      (files) =>
        files.every((file) =>
          Object.keys(ACCEPTED_FILE_TYPES).includes(file.type)
        ),
      "Only .pdf, .txt, and .docx files are accepted"
    )
    .optional(),
})

export default function ContentForm({ user }: { user: UserInfo }) {
  const form = useForm<z.infer<typeof inspirationSchema>>({
    resolver: zodResolver(inspirationSchema),
    defaultValues: {
      inspirationWebsites: user.business?.inspirationWebsites || [],
      inspirationAccounts: user.business?.inspirationAccounts || [],
      inspirationFiles: user.business?.inspirationFiles || [],
    },
  })
  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      const currentFiles = form.getValues("inspirationFiles") || []
      const newFiles = [...currentFiles, ...acceptedFiles].slice(0, 10)
      form.setValue("inspirationFiles", newFiles, { shouldValidate: true })
    },
    [form]
  )
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: ACCEPTED_FILE_TYPES,
    maxSize: MAX_FILE_SIZE,
    multiple: true,
    noClick: false,
    noKeyboard: false,
  })

  const onSubmit = async (data: z.infer<typeof inspirationSchema>) => {
    const { error } = await updateContentFormStuff(data)
    if (error) {
      toast({
        title: "Failed to update",
        description: "Please try again later.",
        variant: "destructive",
      })
      return
    }
    toast({
      title: "Updated",
      description: "Your content form has been updated.",
    })
  }

  return (
    <div className="h-fit">
      <div className="flex flex-col gap-1">
        <h3 className="text-lg font-medium">Social Media Integration</h3>
        <p className="text-muted-foreground text-sm">
          Connect your Twitter account to help us analyze your current social
          media presence and engagement patterns.
        </p>
      </div>
      <div className="flex flex-col gap-4">
        <div className="mt-6 flex flex-1 flex-col gap-4">
          <SectionCard className="max-w-screen-md">
            <Form {...form}>
              <form
                id="target-form"
                onSubmit={form.handleSubmit(onSubmit)}
                className="space-y-6"
              >
                <FormField
                  control={form.control}
                  name="inspirationWebsites"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        What websites do you want to use as inspiration for your
                        content?
                      </FormLabel>
                      <FormControl>
                        <InputCollection
                          field={field}
                          placeholder="https://www.acme.com"
                          buttonText="Add website"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="inspirationAccounts"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        What X accounts do you want to use as inspiration for
                        your content?
                      </FormLabel>
                      <FormControl>
                        <InputCollection
                          field={field}
                          placeholder="username"
                          buttonText="Add account"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="inspirationFiles"
                  render={({ field: { onChange, value, ...field } }) => (
                    <FormItem>
                      <FormLabel>Upload inspiration files</FormLabel>
                      <FormControl>
                        <div
                          {...getRootProps()}
                          className={`cursor-pointer rounded-lg border-2 border-dashed p-6 text-center transition-colors ${
                            isDragActive
                              ? "border-primary bg-primary/5"
                              : "border-muted-foreground/25 hover:border-primary/50"
                          }`}
                        >
                          <input {...field} {...getInputProps()} />
                          <div className="flex flex-col items-center gap-2">
                            <p className="text-muted-foreground text-sm">
                              {isDragActive
                                ? "Drop the files here"
                                : "Drag & drop files here, or click to select files"}
                            </p>
                            <p className="text-muted-foreground text-xs">
                              Accepted files: PDF, TXT, DOCX (max 500MB each, up
                              to 10 files)
                            </p>
                          </div>
                        </div>
                      </FormControl>
                      {value && value.length > 0 && (
                        <div className="mt-4 space-y-2">
                          {value.map((file, index) => (
                            <div
                              key={index}
                              className="bg-muted/50 flex items-center justify-between rounded p-2 text-sm"
                            >
                              <span className="truncate">{file.name}</span>
                              <div className="flex items-center gap-2">
                                <span className="text-muted-foreground">
                                  {(file.size / (1024 * 1024)).toFixed(2)}MB
                                </span>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-6 w-6"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    const newFiles = value.filter(
                                      (_, i) => i !== index
                                    )
                                    form.setValue(
                                      "inspirationFiles",
                                      newFiles,
                                      { shouldValidate: true }
                                    )
                                  }}
                                >
                                  <X className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button type="submit" loading={form.formState.isSubmitting}>
                  Submit
                </Button>
                {/* TODO: Implement the file upload component here */}
              </form>
            </Form>
          </SectionCard>
        </div>
      </div>
    </div>
  )
}

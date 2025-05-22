import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/components/ui/form"
import InputCollection from "@/features/build/interface/steps/inputs/input-collection"
import { zodResolver } from "@hookform/resolvers/zod"
import { UploadIcon } from "lucide-react"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { SectionCard } from "./section-card"

const formSchema = z.object({
  websiteInspiration: z.array(z.string()).min(1),
  twitterInspiration: z.array(z.string()).min(1),
  csvInspiration: z.array(z.instanceof(File)).min(1),
})

export function PublicInspirationForm() {
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      websiteInspiration: [],
      twitterInspiration: [],
      csvInspiration: [],
    },
  })

  const onSubmit = (data: z.infer<typeof formSchema>) => {
    console.log(data)
  }

  return (
    <SectionCard>
      <Form {...form}>
        <form
          id="formOne"
          onSubmit={form.handleSubmit(onSubmit)}
          className="space-y-6"
        >
          <FormField
            control={form.control}
            name="websiteInspiration"
            render={({ field }) => (
              <FormItem className="space-y-2">
                <FormLabel>
                  What websites do you want to use as inspiration for your
                  content?
                </FormLabel>
                <FormControl>
                  <InputCollection
                    field={field}
                    placeholder="Enter public inspiration"
                    buttonText="Add Public Inspiration"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="twitterInspiration"
            render={({ field }) => (
              <FormItem className="space-y-2">
                <FormLabel>
                  What accounts do you want to use as inspiration for your
                  content?
                </FormLabel>
                <FormControl>
                  <InputCollection
                    field={field}
                    placeholder="Enter account (e.g. @elonmusk)"
                    buttonText="Add Account Inspiration"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="csvInspiration"
            render={({ field: { onChange, value, ...field } }) => (
              <FormItem className="space-y-2">
                <FormLabel>
                  Upload CSV files with additional inspiration
                </FormLabel>
                <div>
                  <label
                    htmlFor="csvInspiration"
                    className="flex h-48 cursor-pointer items-center justify-center gap-2 rounded-md border border-gray-200 p-2 transition-all duration-300 hover:bg-gray-50/50 hover:shadow-xs"
                  >
                    <div className="flex flex-col items-center justify-center gap-4">
                      <div className="flex h-fit w-fit items-center justify-center rounded-md border border-gray-200 p-4">
                        <UploadIcon className="h-6 w-6 text-gray-800" />
                      </div>
                      <div className="flex flex-col items-center gap-2">
                        <div className="text-base font-semibold text-gray-900">
                          Upload your files
                        </div>
                        <p className="text-sm text-gray-500">
                          Drag and drop your CSV, PNG, JPG or PDF files, or
                          click to browse
                        </p>
                        <p className="text-xs text-gray-400">
                          Maximum file size: 10MB
                        </p>
                      </div>
                      {value?.length > 0 && (
                        <div className="text-sm text-gray-500">
                          {value.length} file(s) selected
                        </div>
                      )}
                    </div>
                    <input
                      type="file"
                      className="hidden"
                      multiple
                      accept=".png, .jpg, .pdf"
                      onChange={(e) => {
                        const files = Array.from(e.target.files || [])
                        onChange(files)
                      }}
                      {...field}
                      id="csvInspiration"
                    />
                  </label>
                </div>
                <FormMessage />
              </FormItem>
            )}
          />
        </form>
      </Form>
    </SectionCard>
  )
}
